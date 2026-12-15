import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Film,
  FolderCheck,
  Play,
  RotateCcw,
  Share2,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ExportCodec,
  ExportProgress,
  ExportQualityPreset,
  ExportResolution,
  ExportSettings,
  Project,
} from '../types/editor';
import { exportProjectToMp4, renderExportPreviewThumbnail } from '../services/exporter';
import {
  DeviceExportCapabilities,
  GallerySaveResult,
  getDeviceExportCapabilities,
  openGalleryVideoNative,
  saveMp4ToGalleryNative,
  shareGalleryVideoNative,
} from '../services/nativeGallery';
import { formatTimecode, getExportDimensions, getProjectDuration } from '../services/renderEngine';

interface ExportModalProps {
  project: Project;
  onClose: () => void;
  onExportComplete: () => void;
}

const PRIMARY_RESOLUTIONS: Array<{
  id: ExportResolution;
  label: string;
  sub: string;
  defaultBitrate: number;
}> = [
  { id: '720p', label: '720p', sub: 'HD Fast', defaultBitrate: 8 },
  { id: '1080p', label: '1080p', sub: 'Full HD', defaultBitrate: 16 },
  { id: '2k', label: '2K', sub: 'QHD Crisp', defaultBitrate: 28 },
  { id: '4k', label: '4K', sub: 'Ultra HD', defaultBitrate: 48 },
];

const QUALITY_PRESETS: Array<{
  id: ExportQualityPreset;
  label: string;
  resolution: ExportResolution;
  bitrateMbps: number;
}> = [
  { id: 'recommended', label: 'Recommended', resolution: '1080p', bitrateMbps: 16 },
  { id: 'high', label: 'High', resolution: '2k', bitrateMbps: 28 },
  { id: 'ultra', label: 'Ultra', resolution: '4k', bitrateMbps: 48 },
];

export const ExportModal: React.FC<ExportModalProps> = ({
  project,
  onClose,
  onExportComplete,
}) => {
  const safeInitialFps = (project.fps === 24 || project.fps === 30 || project.fps === 60
    ? project.fps
    : 30) as 24 | 30 | 60;

  const [settings, setSettings] = useState<ExportSettings>({
    resolution: '1080p',
    customWidth: project.customWidth || 1080,
    customHeight: project.customHeight || 1920,
    fps: safeInitialFps,
    bitrateMbps: 16,
    format: 'mp4',
    codec: 'h264',
    qualityPreset: 'recommended',
    smartHdr: false,
  });

  const [capabilities, setCapabilities] = useState<DeviceExportCapabilities | null>(null);
  const [previewThumb, setPreviewThumb] = useState<string | null>(project.thumbnail || null);
  const [showCustomRes, setShowCustomRes] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outputSizeMb, setOutputSizeMb] = useState<number>(0);
  const [galleryResult, setGalleryResult] = useState<GallerySaveResult | null>(null);
  const [playingInline, setPlayingInline] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  // Probe hardware capabilities (4K, 2K, 60fps, H.265, Smart HDR) once on open
  useEffect(() => {
    let mounted = true;
    getDeviceExportCapabilities().then((caps) => {
      if (mounted) setCapabilities(caps);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Render live project thumbnail matching Smart HDR setting
  useEffect(() => {
    let cancelled = false;
    const dur = getProjectDuration(project);
    const sampleTime = Math.min(dur * 0.25, Math.max(0, dur - 0.1));
    renderExportPreviewThumbnail(project, sampleTime, Boolean(settings.smartHdr)).then((url) => {
      if (!cancelled && url) setPreviewThumb(url);
    });
    return () => {
      cancelled = true;
    };
  }, [project, settings.smartHdr]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (outputUrl) URL.revokeObjectURL(outputUrl);
    };
  }, [outputUrl]);

  const primarySourceAsset = useMemo(
    () =>
      project.clips
        .filter((c) => (c.type === 'video' || c.type === 'image') && c.assetId)
        .map((c) => (c.assetId ? project.assets[c.assetId] : undefined))
        .find((a) => a && a.width && a.height),
    [project.clips, project.assets]
  );

  const dims =
    settings.resolution === 'original'
      ? getExportDimensions(
          project.aspectRatio,
          'original',
          primarySourceAsset?.width || settings.customWidth,
          primarySourceAsset?.height || settings.customHeight,
          project.customWidth,
          project.customHeight
        )
      : getExportDimensions(
          project.aspectRatio,
          settings.resolution,
          settings.customWidth,
          settings.customHeight,
          project.customWidth,
          project.customHeight
        );

  const duration = getProjectDuration(project);

  // H.265 delivers equivalent visual density at ~25% smaller file footprint
  const codecFactor = settings.codec === 'h265' ? 0.78 : 1;
  const estimatedMb = Math.max(0.4, ((duration * settings.bitrateMbps) / 8) * codecFactor);

  // Estimate export render duration cleanly from pixel load × fps × timeline duration
  const pixelRatio = (dims.width * dims.height) / (1920 * 1080);
  const fpsFactor = settings.fps / 30;
  const estSeconds = Math.max(3, Math.round(duration * Math.max(0.7, pixelRatio * fpsFactor * 1.15) + 2));

  const getDesiredFileName = () => {
    const cleanName = project.name.replace(/[^a-z0-9-_ ]/gi, '').trim() || 'ALFA-Video';
    return `${cleanName}-${settings.resolution}-${settings.fps}fps.mp4`;
  };

  const applyQualityPreset = (presetId: ExportQualityPreset) => {
    const preset = QUALITY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    let targetRes = preset.resolution;
    let targetBitrate = preset.bitrateMbps;
    if (targetRes === '4k' && capabilities && !capabilities.supports4k) {
      targetRes = capabilities.supports2k ? '2k' : '1080p';
      targetBitrate = targetRes === '2k' ? 28 : 22;
    }
    setShowCustomRes(false);
    setSettings((s) => ({
      ...s,
      qualityPreset: presetId,
      resolution: targetRes,
      bitrateMbps: targetBitrate,
    }));
  };

  const handleStartExport = async () => {
    if (project.clips.length === 0) {
      setErrorMsg('Add at least one video, photo, or clip before exporting.');
      return;
    }

    setErrorMsg(null);
    setActionNotice(null);
    setPlayingInline(false);
    setGalleryResult(null);
    setExporting(true);
    setProgress({
      phase: 'preparing',
      currentFrame: 0,
      totalFrames: Math.max(1, Math.ceil(duration * settings.fps)),
      percent: 1,
      etaSeconds: estSeconds,
      message: 'Preparing encoder & timeline assets...',
    });

    if (outputUrl) {
      URL.revokeObjectURL(outputUrl);
      setOutputUrl(null);
    }

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      // 1. Render & mux complete MP4 with AAC audio first (never write partial files)
      const blob = await exportProjectToMp4(
        project,
        settings,
        (p) => setProgress(p),
        controller.signal
      );

      if (controller.signal.aborted) {
        throw new Error('Export cancelled');
      }
      if (!blob || blob.size < 128) {
        throw new Error('Rendered MP4 output was empty. Please try 1080p H.264.');
      }

      // 2. Save ONLY after full MP4 render succeeds -> direct MediaStore save to Movies/ALFA Editor
      setProgress({
        phase: 'saving',
        currentFrame: Math.ceil(duration * settings.fps),
        totalFrames: Math.ceil(duration * settings.fps),
        percent: 95,
        etaSeconds: 1,
        message: 'Saving to Movies/ALFA Editor Gallery...',
      });

      const saved = await saveMp4ToGalleryNative(blob, getDesiredFileName(), (chunkPct) => {
        setProgress({
          phase: 'saving',
          currentFrame: Math.ceil(duration * settings.fps),
          totalFrames: Math.ceil(duration * settings.fps),
          percent: Math.min(99, 95 + Math.round(chunkPct * 0.04)),
          etaSeconds: 0,
          message: 'Saving directly to Android Gallery...',
        });
      });

      const url = URL.createObjectURL(blob);
      setOutputBlob(blob);
      setOutputUrl(url);
      setOutputSizeMb(Number((blob.size / (1024 * 1024)).toFixed(2)));
      setGalleryResult(saved);
      setProgress({
        phase: 'done',
        currentFrame: Math.ceil(duration * settings.fps),
        totalFrames: Math.ceil(duration * settings.fps),
        percent: 100,
        etaSeconds: 0,
        message: 'Export complete!',
      });
      onExportComplete();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Export failed.';
      if (msg !== 'Export cancelled') {
        setErrorMsg(msg);
      }
    } finally {
      setExporting(false);
    }
  };

  const handlePlayExported = async () => {
    setActionNotice(null);
    if (galleryResult?.savedToNativeGallery && galleryResult.contentUri && !playingInline) {
      const opened = await openGalleryVideoNative(galleryResult.contentUri);
      if (opened) return;
    }
    setPlayingInline(true);
  };

  const handleShareExported = async () => {
    if (!outputBlob) return;
    setActionNotice(null);
    const mode = await shareGalleryVideoNative(
      outputBlob,
      galleryResult?.fileName || getDesiredFileName(),
      project.name,
      galleryResult?.contentUri
    );
    if (mode === 'download') {
      setActionNotice('Saved MP4 file for sharing.');
    }
  };

  // Circular SVG ring math
  const ringRadius = 72;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const activePercent = progress ? Math.max(0, Math.min(100, progress.percent)) : 0;
  const ringOffset = ringCircumference * (1 - activePercent / 100);

  return (
    <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#0A0B0F] border border-zinc-800/90 shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Clean Top Header Bar */}
        <div className="h-14 shrink-0 px-5 border-b border-zinc-800/80 flex items-center justify-between">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-white truncate">
              {exporting ? 'Exporting Video' : outputUrl ? 'Export Complete' : 'Export Settings'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close export"
            onClick={() => {
              abortRef.current?.abort();
              onClose();
            }}
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-full hover:bg-zinc-900 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* 1. CONFIGURATION VIEW (CapCut Style) */}
          {!exporting && !outputUrl && (
            <>
              {/* Large Video Preview Thumbnail + Summary Metadata */}
              <div className="flex flex-col items-center gap-3">
                <div className="w-full max-w-[230px] aspect-video sm:aspect-[4/3] rounded-2xl bg-[#11131A] border border-zinc-800/90 overflow-hidden relative flex items-center justify-center shadow-lg">
                  {previewThumb ? (
                    <img
                      src={previewThumb}
                      alt={project.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain bg-black"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-zinc-500">
                      <Film className="w-8 h-8" />
                      <span className="text-xs font-medium">Video Preview</span>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex items-end justify-between px-3 pb-2 text-[11px] font-mono tabular-nums text-zinc-200">
                    <span>{formatTimecode(duration, settings.fps)}</span>
                    <span>{dims.width}×{dims.height}</span>
                  </div>
                </div>

                {/* Unboxed clean typographic spec line (Zero-pill discipline) */}
                <div className="flex items-center justify-center flex-wrap gap-2 text-xs text-zinc-400 font-mono tabular-nums">
                  <span className="text-zinc-200 font-medium">{project.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{settings.fps} FPS</span>
                  <span aria-hidden="true">·</span>
                  <span>{settings.codec === 'h265' ? 'H.265' : 'H.264'}</span>
                  <span aria-hidden="true">·</span>
                  <span>~{estimatedMb.toFixed(1)} MB</span>
                  <span aria-hidden="true">·</span>
                  <span>~{estSeconds}s</span>
                </div>
              </div>

              {/* Quality Tier Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300 font-medium">Quality</span>
                  <span className="text-zinc-500 text-[11px]">MP4 · AAC Audio</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#12141C] border border-zinc-800/80">
                  {QUALITY_PRESETS.map((q) => {
                    const active = settings.qualityPreset === q.id && !showCustomRes;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => applyQualityPreset(q.id)}
                        className={`min-h-[44px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          active
                            ? 'bg-white text-black shadow-sm'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {q.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Resolution Selection (Original, 720p, 1080p, 2K, 4K) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300 font-medium">Resolution</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !showCustomRes;
                      setShowCustomRes(next);
                      if (next) {
                        setSettings((s) => ({ ...s, resolution: 'custom' }));
                      } else {
                        setSettings((s) => ({ ...s, resolution: '1080p', bitrateMbps: 16 }));
                      }
                    }}
                    className="text-[11px] text-zinc-400 hover:text-white underline-offset-2 hover:underline cursor-pointer"
                  >
                    {showCustomRes ? 'Standard Presets' : 'Custom Pixels'}
                  </button>
                </div>

                {!showCustomRes ? (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSettings((s) => ({
                          ...s,
                          resolution: 'original',
                          bitrateMbps: 24,
                        }))
                      }
                      className={`min-h-[54px] px-2 py-2 rounded-2xl border text-center transition-colors cursor-pointer ${
                        settings.resolution === 'original'
                          ? 'bg-cyan-400/15 border-cyan-400 text-white'
                          : 'bg-[#12141C] border-zinc-800/90 text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      <div className="text-xs font-semibold whitespace-nowrap">Original</div>
                      <div className="text-[10px] text-zinc-400 font-mono tabular-nums whitespace-nowrap">
                        {primarySourceAsset?.width || 1080}×{primarySourceAsset?.height || 1920}
                      </div>
                    </button>
                    {PRIMARY_RESOLUTIONS.map((res) => {
                      const unsupported4k = res.id === '4k' && capabilities && !capabilities.supports4k;
                      const unsupported2k = res.id === '2k' && capabilities && !capabilities.supports2k;
                      const isDisabled = Boolean(unsupported4k || unsupported2k);
                      const active = settings.resolution === res.id;
                      return (
                        <button
                          key={res.id}
                          type="button"
                          disabled={isDisabled}
                          onClick={() =>
                            setSettings((s) => ({
                              ...s,
                              resolution: res.id,
                              bitrateMbps: res.defaultBitrate,
                            }))
                          }
                          className={`min-h-[54px] px-2 py-2 rounded-2xl border text-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                            active
                              ? 'bg-cyan-400/15 border-cyan-400 text-white'
                              : 'bg-[#12141C] border-zinc-800/90 text-zinc-300 hover:border-zinc-700'
                          }`}
                        >
                          <div className="text-xs font-semibold font-mono tabular-nums whitespace-nowrap">
                            {res.label}
                          </div>
                          <div className="text-[10px] text-zinc-400 whitespace-nowrap">
                            {isDisabled ? 'Unsupported' : res.sub}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSettings((s) => ({ ...s, resolution: 'original', bitrateMbps: 24 }))
                        }
                        className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${
                          settings.resolution === 'original'
                            ? 'bg-cyan-400/15 border-cyan-400 text-white'
                            : 'bg-[#12141C] border-zinc-800 text-zinc-300'
                        }`}
                      >
                        Original ({primarySourceAsset?.width || 1080}×{primarySourceAsset?.height || 1920})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings((s) => ({ ...s, resolution: 'custom' }))}
                        className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${
                          settings.resolution === 'custom'
                            ? 'bg-cyan-400/15 border-cyan-400 text-white'
                            : 'bg-[#12141C] border-zinc-800 text-zinc-300'
                        }`}
                      >
                        Custom Pixels
                      </button>
                    </div>
                    {settings.resolution === 'custom' && (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          min={256}
                          max={4096}
                          step={2}
                          value={settings.customWidth || 1080}
                          onChange={(e) =>
                            setSettings((s) => ({ ...s, customWidth: Number(e.target.value) }))
                          }
                          aria-label="Width pixels"
                          className="h-11 px-3 rounded-xl bg-[#12141C] border border-zinc-800 text-xs font-mono tabular-nums text-white"
                        />
                        <input
                          type="number"
                          min={256}
                          max={4096}
                          step={2}
                          value={settings.customHeight || 1920}
                          onChange={(e) =>
                            setSettings((s) => ({ ...s, customHeight: Number(e.target.value) }))
                          }
                          aria-label="Height pixels"
                          className="h-11 px-3 rounded-xl bg-[#12141C] border border-zinc-800 text-xs font-mono tabular-nums text-white"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Frame Rate (24, 30, 60 FPS) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300 font-medium">Frame Rate</span>
                  <span className="text-[11px] text-zinc-500 font-mono tabular-nums">
                    {settings.fps} FPS
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {([24, 30, 60] as const).map((fps) => {
                    const active = settings.fps === fps;
                    const disabled60 = fps === 60 && capabilities && !capabilities.supports60fps;
                    return (
                      <button
                        key={fps}
                        type="button"
                        disabled={Boolean(disabled60)}
                        onClick={() => setSettings((s) => ({ ...s, fps }))}
                        className={`min-h-[44px] rounded-2xl border font-mono tabular-nums text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors disabled:opacity-35 ${
                          active
                            ? 'bg-cyan-400/15 border-cyan-400 text-white'
                            : 'bg-[#12141C] border-zinc-800/90 text-zinc-300 hover:border-zinc-700'
                        }`}
                      >
                        {fps} FPS
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Codec + Smart HDR Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <span className="block text-xs text-zinc-300 font-medium">Codec</span>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#12141C] border border-zinc-800/80">
                    {(
                      [
                        { id: 'h264', label: 'H.264' },
                        { id: 'h265', label: 'H.265' },
                      ] as Array<{ id: ExportCodec; label: string }>
                    ).map((c) => {
                      const unsupportedHevc = c.id === 'h265' && capabilities && !capabilities.supportsH265;
                      const active = (settings.codec ?? 'h264') === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          disabled={Boolean(unsupportedHevc)}
                          onClick={() => setSettings((s) => ({ ...s, codec: c.id }))}
                          title={unsupportedHevc ? 'H.265 hardware encoding unavailable on this device' : c.label}
                          className={`min-h-[40px] rounded-xl text-xs font-semibold font-mono whitespace-nowrap cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                            active ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs text-zinc-300 font-medium">Smart HDR</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(settings.smartHdr)}
                    onClick={() => setSettings((s) => ({ ...s, smartHdr: !s.smartHdr }))}
                    className={`min-h-[48px] w-full px-3.5 rounded-2xl border flex items-center justify-between cursor-pointer transition-colors ${
                      settings.smartHdr
                        ? 'bg-cyan-400/15 border-cyan-400 text-white'
                        : 'bg-[#12141C] border-zinc-800/90 text-zinc-300'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-xs font-semibold whitespace-nowrap">
                      <Sparkles className="w-4 h-4 text-cyan-300" />
                      <span>Dynamic HDR</span>
                    </span>
                    <span
                      className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                        settings.smartHdr ? 'bg-cyan-400 justify-end' : 'bg-zinc-700 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow" />
                    </span>
                  </button>
                </div>
              </div>

              {/* Bitrate Slider & Estimates */}
              <div className="py-3 border-t border-b border-zinc-800/80 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-zinc-300 font-medium">
                    <Sliders className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Bitrate</span>
                  </span>
                  <span className="font-mono tabular-nums text-white font-semibold">
                    {settings.bitrateMbps} Mbps
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={64}
                  step={2}
                  value={settings.bitrateMbps}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, bitrateMbps: Number(e.target.value) }))
                  }
                  aria-label="Bitrate adjustment slider"
                  className="w-full studio-slider"
                />
                <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono tabular-nums">
                  <span>Est. size: ~{estimatedMb.toFixed(1)} MB</span>
                  <span>Est. time: ~{estSeconds}s</span>
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
                  {errorMsg}
                </div>
              )}

              {/* Primary Export CTA */}
              <button
                type="button"
                onClick={handleStartExport}
                className="min-h-[52px] w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 active:scale-[0.99] text-black font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-transform shadow-lg shadow-cyan-500/20"
              >
                <span>Export to Gallery · ~{estimatedMb.toFixed(1)} MB</span>
              </button>
            </>
          )}

          {/* 2. EXPORTING PROGRESS VIEW (Circular Ring + Live Progress) */}
          {exporting && progress && (
            <div className="py-4 flex flex-col items-center text-center space-y-6">
              <div className="relative w-44 h-44 flex items-center justify-center">
                {previewThumb && (
                  <img
                    src={previewThumb}
                    alt={project.name}
                    referrerPolicy="no-referrer"
                    className="w-28 h-28 rounded-full object-cover opacity-25 blur-[1px]"
                  />
                )}
                <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 176 176">
                  <defs>
                    <linearGradient id="alfaExportRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#22D3EE" />
                      <stop offset="100%" stopColor="#3B82F6" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="88"
                    cy="88"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="9"
                  />
                  <circle
                    cx="88"
                    cy="88"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#alfaExportRingGrad)"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-[stroke-dashoffset] duration-200 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-3xl font-bold text-white font-mono tabular-nums">
                    {activePercent}%
                  </span>
                  <span className="text-[11px] text-zinc-400 font-mono tabular-nums mt-0.5">
                    {progress.etaSeconds > 0 ? `~${progress.etaSeconds}s left` : 'Finishing...'}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-sm font-semibold text-white">{progress.message}</div>
                <div className="text-xs text-zinc-400 font-mono tabular-nums">
                  Frame {progress.currentFrame} / {progress.totalFrames} · {dims.width}×{dims.height}
                </div>
                <p className="text-xs text-zinc-500 pt-1">
                  Video saves automatically to Movies/ALFA Editor once export finishes.
                </p>
              </div>

              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="min-h-[46px] w-full max-w-xs rounded-2xl bg-[#14161F] hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 cursor-pointer"
              >
                Cancel Export
              </button>
            </div>
          )}

          {/* 3. EXPORT COMPLETE VIEW */}
          {!exporting && outputUrl && (
            <div className="space-y-5 py-1">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-400/50 flex items-center justify-center animate-bounce [animation-iteration-count:1]">
                  <Check className="w-7 h-7 text-emerald-400 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-white">Ready to Watch</h3>
                  <div className="flex items-center justify-center gap-1.5 text-xs text-emerald-300 mt-1">
                    <FolderCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {galleryResult?.savedToNativeGallery
                        ? `Saved to Gallery · ${galleryResult.relativePath}`
                        : `Saved MP4 (${outputSizeMb} MB)`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Thumbnail or Inline Video Player */}
              <div className="w-full rounded-2xl bg-black border border-zinc-800 overflow-hidden">
                {playingInline ? (
                  <video
                    src={outputUrl}
                    controls
                    autoPlay
                    playsInline
                    className="w-full max-h-60 bg-black"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={handlePlayExported}
                    className="relative w-full aspect-video flex items-center justify-center bg-black cursor-pointer group"
                  >
                    {previewThumb ? (
                      <img
                        src={previewThumb}
                        alt={project.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Film className="w-10 h-10 text-zinc-600" />
                    )}
                    <div className="absolute inset-0 bg-black/30 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                      <span className="w-14 h-14 rounded-full bg-white/95 text-black flex items-center justify-center shadow-xl">
                        <Play className="w-6 h-6 fill-current ml-0.5" />
                      </span>
                    </div>
                    <div className="absolute inset-x-0 bottom-0 px-3 py-2 bg-gradient-to-t from-black/90 to-transparent flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-200">
                      <span>{dims.width}×{dims.height} · {settings.fps} FPS</span>
                      <span>{outputSizeMb} MB</span>
                    </div>
                  </button>
                )}
              </div>

              {actionNotice && (
                <div className="text-center text-xs text-zinc-300">{actionNotice}</div>
              )}

              {/* Play & Share Primary Row */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handlePlayExported}
                  className="min-h-[48px] rounded-2xl bg-white hover:bg-zinc-200 text-black font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Play Video</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareExported}
                  className="min-h-[48px] rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-black font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Share Video</span>
                </button>
              </div>

              {/* Done & Export Again Secondary Row */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setPlayingInline(false);
                    setOutputUrl(null);
                    setOutputBlob(null);
                    setGalleryResult(null);
                  }}
                  className="min-h-[44px] rounded-2xl bg-[#12141C] hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Export Again</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-2xl bg-[#12141C] hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-white cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
