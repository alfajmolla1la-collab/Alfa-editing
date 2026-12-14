import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Film, Share2, X } from 'lucide-react';
import { ExportProgress, ExportResolution, ExportSettings, Project } from '../types/editor';
import { exportProjectToMp4 } from '../services/exporter';
import { getExportDimensions, getProjectDuration } from '../services/renderEngine';

interface ExportModalProps {
  project: Project;
  onClose: () => void;
  onExportComplete: () => void;
}

const RESOLUTIONS: Array<{ id: ExportResolution; label: string; tag: string; defaultBitrate: number }> = [
  { id: '720p', label: '720p HD', tag: 'Fast mobile', defaultBitrate: 8 },
  { id: '1080p', label: '1080p Full HD', tag: 'Recommended', defaultBitrate: 16 },
  { id: '2k', label: '2K QHD', tag: 'Crisp detail', defaultBitrate: 28 },
  { id: '4k', label: '4K UHD', tag: 'Ultra Cinema', defaultBitrate: 48 },
  { id: '480p', label: '480p SD', tag: 'Compact size', defaultBitrate: 4 },
  { id: 'custom', label: 'Custom W×H', tag: 'Manual pixels', defaultBitrate: 20 },
];

export const ExportModal: React.FC<ExportModalProps> = ({ project, onClose, onExportComplete }) => {
  const [settings, setSettings] = useState<ExportSettings>({
    resolution: '1080p',
    customWidth: 1080,
    customHeight: 1920,
    fps: project.fps,
    bitrateMbps: 16,
    format: 'mp4',
  });
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outputSizeMb, setOutputSizeMb] = useState<number>(0);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (outputUrl) URL.revokeObjectURL(outputUrl);
    };
  }, [outputUrl]);

  const dims = getExportDimensions(
    project.aspectRatio,
    settings.resolution,
    settings.customWidth,
    settings.customHeight
  );
  const duration = getProjectDuration(project);
  const estimatedMb = Math.max(0.4, (duration * settings.bitrateMbps) / 8);

  const getFileName = () => {
    const cleanName = project.name.replace(/[^a-z0-9-_ ]/gi, '').trim() || 'alfa-export';
    return `${cleanName}-${settings.resolution}-${settings.fps}fps.mp4`;
  };

  const triggerDownload = (url: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = getFileName();
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSaveToAndroidGallery = async () => {
    if (!outputBlob || !outputUrl) return;
    setSaveNotice(null);
    const fileName = getFileName();

    // 1. Try Android Web Share API with File so user can save directly into Photos/Gallery
    if (typeof navigator.share === 'function') {
      try {
        const file = new File([outputBlob], fileName, { type: 'video/mp4' });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: project.name,
            text: 'Exported from ALFA EDITOR PRO',
          });
          setSaveNotice('Shared to device gallery / Photos.');
          return;
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    // 2. Try File System Access API (Chrome Android / Desktop)
    const winPicker = window as unknown as {
      showSaveFilePicker?: (opts: {
        suggestedName: string;
        types: Array<{ description: string; accept: Record<string, string[]> }>;
      }) => Promise<{ createWritable: () => Promise<{ write: (b: Blob) => Promise<void>; close: () => Promise<void> }> }>;
    };
    if (typeof winPicker.showSaveFilePicker === 'function') {
      try {
        const handle = await winPicker.showSaveFilePicker({
          suggestedName: fileName,
          types: [{ description: 'MP4 Video', accept: { 'video/mp4': ['.mp4'] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(outputBlob);
        await writable.close();
        setSaveNotice('MP4 saved to your selected device folder.');
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    // 3. Fallback standard browser download to Downloads / Gallery indexed folder
    triggerDownload(outputUrl);
    setSaveNotice('Downloaded MP4 into your device Movies / Downloads gallery.');
  };

  const handleStartExport = async () => {
    if (project.clips.length === 0) {
      setErrorMsg('Timeline has no clips to export.');
      return;
    }

    setErrorMsg(null);
    setSaveNotice(null);
    setExporting(true);
    if (outputUrl) {
      URL.revokeObjectURL(outputUrl);
      setOutputUrl(null);
    }

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const blob = await exportProjectToMp4(
        project,
        settings,
        (p) => setProgress(p),
        controller.signal
      );
      const url = URL.createObjectURL(blob);
      setOutputBlob(blob);
      setOutputUrl(url);
      setOutputSizeMb(Number((blob.size / (1024 * 1024)).toFixed(2)));
      onExportComplete();
      triggerDownload(url);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Export failed.';
      if (msg !== 'Export cancelled') {
        setErrorMsg(msg);
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-[#101118] border border-zinc-800 p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Export Video · MP4</h2>
            <p className="text-xs text-zinc-400 font-mono-tabular mt-0.5">
              {dims.width} × {dims.height} · {settings.fps} FPS · {duration.toFixed(1)}s · MP4 (H.264)
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              abortRef.current?.abort();
              onClose();
            }}
            className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!exporting && !outputUrl && (
          <>
            {/* Resolution Grid */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-zinc-400">Resolution</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {RESOLUTIONS.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() =>
                      setSettings((s) => ({
                        ...s,
                        resolution: res.id,
                        bitrateMbps: res.defaultBitrate,
                      }))
                    }
                    className={`min-h-[52px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      settings.resolution === res.id
                        ? 'bg-purple-500/18 border-purple-500 text-white'
                        : 'bg-[#181A24] border-zinc-800 text-zinc-300'
                    }`}
                  >
                    <div className="text-xs font-semibold">{res.label}</div>
                    <div className="text-[10px] text-zinc-400">{res.tag}</div>
                  </button>
                ))}
              </div>
            </div>

            {settings.resolution === 'custom' && (
              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#181A24] border border-zinc-800">
                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400">Width (px)</label>
                  <input
                    type="number"
                    min={256}
                    max={4096}
                    step={2}
                    value={settings.customWidth || 1080}
                    onChange={(e) => setSettings((s) => ({ ...s, customWidth: Number(e.target.value) }))}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#0E0F14] border border-zinc-700 text-xs font-mono-tabular text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400">Height (px)</label>
                  <input
                    type="number"
                    min={256}
                    max={4096}
                    step={2}
                    value={settings.customHeight || 1920}
                    onChange={(e) => setSettings((s) => ({ ...s, customHeight: Number(e.target.value) }))}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#0E0F14] border border-zinc-700 text-xs font-mono-tabular text-white"
                  />
                </div>
              </div>
            )}

            {/* Frame Rate */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-zinc-400">Frame Rate (24 · 30 · 60 · 120 FPS)</div>
              <div className="grid grid-cols-4 gap-2">
                {([24, 30, 60, 120] as const).map((fps) => (
                  <button
                    key={fps}
                    type="button"
                    onClick={() => setSettings((s) => ({ ...s, fps }))}
                    className={`min-h-[42px] rounded-xl border font-mono-tabular text-xs font-semibold cursor-pointer ${
                      settings.fps === fps
                        ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white border-transparent'
                        : 'bg-[#181A24] border-zinc-800 text-zinc-300'
                    }`}
                  >
                    {fps} FPS
                  </button>
                ))}
              </div>
            </div>

            {/* Bitrate Control & Estimated File Size */}
            <div className="p-3 rounded-xl bg-[#181A24] border border-zinc-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300 font-medium">Bitrate Control</span>
                <span className="font-mono-tabular text-purple-300 font-semibold">
                  {settings.bitrateMbps} Mbps · Est. ~{estimatedMb.toFixed(1)} MB
                </span>
              </div>
              <input
                type="range"
                min={4}
                max={80}
                step={2}
                value={settings.bitrateMbps}
                onChange={(e) => setSettings((s) => ({ ...s, bitrateMbps: Number(e.target.value) }))}
                className="w-full studio-slider"
              />
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: 'Compact', mbps: 8 },
                  { label: 'High', mbps: 16 },
                  { label: 'Pro 2K', mbps: 28 },
                  { label: 'Master 4K', mbps: 50 },
                ].map((b) => (
                  <button
                    key={b.label}
                    type="button"
                    onClick={() => setSettings((s) => ({ ...s, bitrateMbps: b.mbps }))}
                    className={`py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                      settings.bitrateMbps === b.mbps
                        ? 'bg-purple-500/20 border-purple-500 text-white'
                        : 'bg-[#0E0F14] border-zinc-800 text-zinc-400'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/30 text-xs text-rose-300">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={handleStartExport}
              className="min-h-[48px] w-full rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:brightness-110 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_20px_rgba(139,92,246,0.35)]"
            >
              <Film className="w-4 h-4" />
              <span>Export MP4 (~{estimatedMb.toFixed(1)} MB)</span>
            </button>
          </>
        )}

        {/* Active Export Progress */}
        {exporting && progress && (
          <div className="space-y-4 py-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-200 font-medium">{progress.message}</span>
              <span className="font-mono-tabular text-purple-400 font-semibold text-sm">{progress.percent}%</span>
            </div>
            <div className="h-3.5 rounded-full bg-zinc-900 border border-zinc-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-blue-500 transition-all duration-150"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs font-mono-tabular text-zinc-400">
              <span>
                Frame {progress.currentFrame} / {progress.totalFrames}
              </span>
              <span>ETA {progress.etaSeconds}s</span>
            </div>
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="min-h-[44px] w-full rounded-xl bg-[#181A24] border border-zinc-800 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
            >
              Cancel Export
            </button>
          </div>
        )}

        {/* Completed Preview & Save to Android Gallery */}
        {!exporting && outputUrl && (
          <div className="space-y-3.5">
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div className="text-xs text-zinc-200">
                Exported MP4 ({dims.width}×{dims.height} · {settings.fps} FPS · {outputSizeMb} MB)
              </div>
            </div>

            <video
              src={outputUrl}
              controls
              playsInline
              className="w-full max-h-56 rounded-xl bg-black border border-zinc-800"
            />

            {saveNotice && (
              <div className="p-2.5 rounded-xl bg-blue-500/15 border border-blue-500/30 text-xs text-blue-200">
                {saveNotice}
              </div>
            )}

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleSaveToAndroidGallery}
                className="min-h-[48px] w-full rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:brightness-110 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_18px_rgba(139,92,246,0.35)]"
              >
                <Share2 className="w-4 h-4" />
                <span>Save to Android Gallery</span>
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => triggerDownload(outputUrl)}
                  className="min-h-[44px] flex-1 rounded-xl bg-[#181A24] border border-zinc-700 text-xs font-semibold text-zinc-100 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download MP4</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOutputUrl(null)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#181A24] border border-zinc-800 text-xs font-medium text-zinc-300 cursor-pointer"
                >
                  New Settings
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
