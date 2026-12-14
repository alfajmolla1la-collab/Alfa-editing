import React, { useRef, useState } from 'react';
import {
  Blend,
  Crosshair,
  Eraser,
  ImagePlus,
  Pipette,
  ScanFace,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { trackMotionRegion, uid } from '../../services/mediaProcessor';
import { mediaPool } from '../../services/storage';
import { BackgroundRemoverConfig, Project, TimelineClip, ToolId } from '../../types/editor';

interface CutoutStudioPanelProps {
  project: Project;
  targetVisualClip: TimelineClip | null;
  currentTime: number;
  initialSubTab?: 'cutout' | 'chroma';
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
  onSelectTool: (tool: ToolId | null) => void;
}

export const CutoutStudioPanel: React.FC<CutoutStudioPanelProps> = ({
  project,
  targetVisualClip,
  initialSubTab = 'cutout',
  onUpdateClip,
  onSelectTool,
}) => {
  const [subTab, setSubTab] = useState<'cutout' | 'chroma'>(initialSubTab);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const bgImgInputRef = useRef<HTMLInputElement>(null);

  if (!targetVisualClip) {
    return (
      <div className="p-4 rounded-xl bg-[#161822] border border-zinc-800 text-xs text-zinc-400">
        Select a video or photo clip on the timeline to use Cutout Studio, Green Screen, Outline, or Background Replacement.
      </div>
    );
  }

  const bg = targetVisualClip.bgRemover;
  const ck = targetVisualClip.chromaKey;

  const updateBg = (patch: Partial<BackgroundRemoverConfig>, commit = false) => {
    onUpdateClip(
      targetVisualClip.id,
      (c) => ({
        ...c,
        bgRemover: { ...c.bgRemover, ...patch },
      }),
      commit
    );
  };

  const handleAutoDetectSubject = async () => {
    if (!targetVisualClip.assetId) return;
    setBusyMsg('detect');
    setStatusNote('Analyzing subject edges & contrast...');
    try {
      const asset = project.assets[targetVisualClip.assetId];
      const url = await mediaPool.resolveAssetUrl(targetVisualClip.assetId, asset?.staticUrl);
      if (!url) throw new Error('Asset URL missing');

      // Capture representative frame onto small 160x160 canvas for fast local saliency & optional AI cutout assist
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 160;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

      if (targetVisualClip.type === 'image') {
        await new Promise<void>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            ctx.drawImage(img, 0, 0, 160, 160);
            resolve();
          };
          img.onerror = () => reject(new Error('Image load failed'));
          img.src = url;
        });
      } else {
        await new Promise<void>((resolve, reject) => {
          const vid = document.createElement('video');
          vid.muted = true;
          vid.playsInline = true;
          vid.crossOrigin = 'anonymous';
          vid.onloadeddata = () => {
            vid.currentTime = Math.min(vid.duration || 1, targetVisualClip.inPoint + 0.25);
          };
          vid.onseeked = () => {
            ctx.drawImage(vid, 0, 0, 160, 160);
            resolve();
          };
          vid.onerror = () => reject(new Error('Video frame capture failed'));
          vid.src = url;
        });
      }

      // 1) Try optional server AI vision subject detection when GEMINI_API_KEY is configured
      try {
        const frameBase64 = canvas.toDataURL('image/jpeg', 0.72).split(',')[1];
        const resp = await fetch('/api/ai/cutout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ frameBase64, cutoutType: bg.cutoutType || 'ai' }),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.subjectBox) {
            updateBg(
              {
                enabled: true,
                subjectBox: data.subjectBox,
                threshold: data.threshold ?? bg.threshold,
              },
              true
            );
            setStatusNote('AI Subject locked & matte refined!');
            setBusyMsg(null);
            return;
          }
        }
      } catch {
        // Silently fall through to deterministic on-device saliency engine
      }

      // 2) On-device saliency bounding box estimation against corner background color
      const imgData = ctx.getImageData(0, 0, 160, 160).data;
      const bgR = imgData[0];
      const bgG = imgData[1];
      const bgB = imgData[2];
      let minX = 160,
        maxX = 0,
        minY = 160,
        maxY = 0,
        hits = 0;
      for (let y = 8; y < 152; y += 2) {
        for (let x = 8; x < 152; x += 2) {
          const idx = (y * 160 + x) * 4;
          const dist = Math.hypot(imgData[idx] - bgR, imgData[idx + 1] - bgG, imgData[idx + 2] - bgB);
          if (dist > 34) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            hits++;
          }
        }
      }

      const subjectBox =
        hits > 40
          ? {
              x: Math.max(0.06, minX / 160),
              y: Math.max(0.06, minY / 160),
              w: Math.max(0.24, Math.min(0.88, (maxX - minX) / 160)),
              h: Math.max(0.28, Math.min(0.88, (maxY - minY) / 160)),
            }
          : { x: 0.2, y: 0.1, w: 0.6, h: 0.78 };

      updateBg({ enabled: true, subjectBox }, true);
      setStatusNote('Auto Subject detected & matte centered!');
    } catch {
      updateBg({ enabled: true, subjectBox: { x: 0.2, y: 0.1, w: 0.6, h: 0.78 } }, true);
      setStatusNote('Applied default center subject mask.');
    } finally {
      setBusyMsg(null);
    }
  };

  const handleTrackSubject = async () => {
    if (!targetVisualClip.assetId || targetVisualClip.type !== 'video') {
      setStatusNote('Subject tracking requires a video clip.');
      return;
    }
    setBusyMsg('track');
    setStatusNote('Tracking subject across frames...');
    try {
      const asset = project.assets[targetVisualClip.assetId];
      const url = await mediaPool.resolveAssetUrl(targetVisualClip.assetId, asset?.staticUrl);
      if (!url) throw new Error('Missing video');
      const pts = await trackMotionRegion(
        url,
        targetVisualClip.duration,
        targetVisualClip.transform.x,
        targetVisualClip.transform.y
      );
      onUpdateClip(
        targetVisualClip.id,
        (c) => ({
          ...c,
          keyframes: pts.map((p) => ({
            id: uid('kf'),
            time: p.time,
            x: p.x,
            y: p.y,
            scale: c.transform.scale,
            rotation: c.transform.rotation,
            opacity: c.opacity,
            easing: 'linear' as const,
          })),
        }),
        true
      );
      setStatusNote(`Tracked subject across ${pts.length} keyframes!`);
    } catch {
      setStatusNote('Could not scan frames for subject tracking.');
    } finally {
      setBusyMsg(null);
    }
  };

  const handleUploadBackdropImage = (file: File) => {
    const url = URL.createObjectURL(file);
    updateBg({ enabled: true, mode: 'image', backdropImageUrl: url }, true);
    setStatusNote(`Backdrop image set: ${file.name}`);
  };

  return (
    <div className="space-y-4">
      <input
        ref={bgImgInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            handleUploadBackdropImage(f);
            e.target.value = '';
          }
        }}
      />

      {/* Mode Switcher: AI & Subject Cutout vs Chroma Key / Green Screen */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#090A0F] border border-zinc-800">
        <button
          type="button"
          onClick={() => setSubTab('cutout')}
          className={`min-h-[34px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
            subTab === 'cutout'
              ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5" />
          <span>AI / Person Cutout</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('chroma')}
          className={`min-h-[34px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
            subTab === 'chroma'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Pipette className="w-3.5 h-3.5" />
          <span>Green Screen</span>
        </button>
      </div>

      {subTab === 'cutout' ? (
        <>
          {/* Master Toggle + Cutout Type */}
          <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-white">Cutout Isolation</div>
                <div className="text-[11px] text-zinc-400">Remove background with smooth matte</div>
              </div>
              <button
                type="button"
                onClick={() => updateBg({ enabled: !bg.enabled }, true)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  bg.enabled ? 'bg-purple-600 text-white' : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                {bg.enabled ? 'Active' : 'Off'}
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { id: 'ai', label: 'AI Auto' },
                  { id: 'person', label: 'Person' },
                  { id: 'object', label: 'Object' },
                  { id: 'manual', label: 'Custom' },
                ] as const
              ).map((ct) => (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => updateBg({ enabled: true, cutoutType: ct.id }, true)}
                  className={`py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                    (bg.cutoutType || 'ai') === ct.id
                      ? 'bg-purple-500/25 border-purple-500 text-white font-semibold'
                      : 'bg-[#090A0F] border-zinc-800 text-zinc-400'
                  }`}
                >
                  {ct.label}
                </button>
              ))}
            </div>

            {/* Auto Subject Detection & Subject Tracking */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={busyMsg === 'detect'}
                onClick={handleAutoDetectSubject}
                className="min-h-[38px] px-2.5 rounded-xl bg-gradient-to-r from-purple-600/80 to-blue-600/80 hover:brightness-110 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ScanFace className="w-3.5 h-3.5" />
                <span>{busyMsg === 'detect' ? 'Detecting...' : 'Auto Subject'}</span>
              </button>
              <button
                type="button"
                disabled={busyMsg === 'track'}
                onClick={handleTrackSubject}
                className="min-h-[38px] px-2.5 rounded-xl bg-[#090A0F] border border-blue-500/40 text-blue-300 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>{busyMsg === 'track' ? 'Tracking...' : 'Subject Track'}</span>
              </button>
            </div>

            {statusNote && (
              <div className="text-[11px] text-purple-200 bg-purple-500/15 border border-purple-500/30 rounded-lg px-2.5 py-1.5">
                {statusNote}
              </div>
            )}
          </div>

          {/* Edge & Hair Refinement */}
          <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
            <div className="text-xs font-semibold text-zinc-300">Edge & Hair Refinement</div>
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-400">Isolation Threshold</span>
                <span className="font-mono-tabular text-zinc-300">{bg.threshold}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={95}
                value={bg.threshold}
                onChange={(e) => updateBg({ enabled: true, threshold: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-400">Feather Edges</span>
                <span className="font-mono-tabular text-zinc-300">{bg.feather}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={bg.feather}
                onChange={(e) => updateBg({ enabled: true, feather: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-400">Hair Edge Refinement</span>
                <span className="font-mono-tabular text-zinc-300">{bg.hairRefine ?? 35}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={bg.hairRefine ?? 35}
                onChange={(e) => updateBg({ enabled: true, hairRefine: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>
          </div>

          {/* Background Replacement */}
          <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
            <div className="text-xs font-semibold text-zinc-300">Background Replacement</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['blur', 'transparent', 'solid', 'gradient', 'image'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    if (m === 'image' && !bg.backdropImageUrl) {
                      bgImgInputRef.current?.click();
                    } else {
                      updateBg({ enabled: true, mode: m }, true);
                    }
                  }}
                  className={`min-h-[34px] rounded-lg border text-[11px] capitalize cursor-pointer ${
                    bg.mode === m
                      ? 'bg-purple-500/20 border-purple-500 text-white font-semibold'
                      : 'bg-[#090A0F] border-zinc-800 text-zinc-300'
                  }`}
                >
                  {m === 'image' ? 'Image' : m}
                </button>
              ))}
              <button
                type="button"
                onClick={() => bgImgInputRef.current?.click()}
                className="min-h-[34px] rounded-lg border border-dashed border-zinc-700 hover:border-purple-500 text-[11px] text-purple-300 flex items-center justify-center gap-1 cursor-pointer"
              >
                <ImagePlus className="w-3 h-3" />
                <span>Upload BG</span>
              </button>
            </div>

            {(bg.mode === 'solid' || bg.mode === 'gradient') && (
              <div className="flex items-center gap-2 pt-1">
                <label className="text-[11px] text-zinc-400">Color 1</label>
                <input
                  type="color"
                  value={bg.backdropColor}
                  onChange={(e) => updateBg({ enabled: true, backdropColor: e.target.value })}
                  className="h-8 w-12 rounded bg-[#090A0F] border border-zinc-800 cursor-pointer"
                />
                {bg.mode === 'gradient' && (
                  <>
                    <label className="text-[11px] text-zinc-400 ml-2">Color 2</label>
                    <input
                      type="color"
                      value={bg.backdropColorEnd}
                      onChange={(e) => updateBg({ enabled: true, backdropColorEnd: e.target.value })}
                      className="h-8 w-12 rounded bg-[#090A0F] border border-zinc-800 cursor-pointer"
                    />
                  </>
                )}
              </div>
            )}
          </div>

          {/* Outline Cutout, Neon Outline & Drop Shadow */}
          <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                <span>Outline & Neon Cutout</span>
              </span>
              <button
                type="button"
                onClick={() => updateBg({ enabled: true, outlineEnabled: !bg.outlineEnabled }, true)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  bg.outlineEnabled ? 'bg-purple-600 text-white' : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {bg.outlineEnabled ? 'On' : 'Off'}
              </button>
            </div>

            {bg.outlineEnabled && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-2">
                  {['#FFFFFF', '#8B5CF6', '#3B82F6', '#EC4899', '#22C55E', '#FACC15'].map((cHex) => (
                    <button
                      key={cHex}
                      type="button"
                      style={{ backgroundColor: cHex }}
                      onClick={() => updateBg({ outlineColor: cHex }, true)}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                        (bg.outlineColor || '#8B5CF6').toUpperCase() === cHex ? 'border-white scale-110' : 'border-zinc-700'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={bg.outlineColor || '#8B5CF6'}
                    onChange={(e) => updateBg({ outlineColor: e.target.value })}
                    className="h-7 flex-1 rounded bg-[#090A0F] border border-zinc-800 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-zinc-400">Neon Glow Edge</span>
                  <button
                    type="button"
                    onClick={() => updateBg({ neonOutline: !bg.neonOutline }, true)}
                    className={`px-2 py-0.5 rounded border text-[11px] cursor-pointer ${
                      bg.neonOutline
                        ? 'bg-cyan-500/20 border-cyan-500 text-cyan-200'
                        : 'bg-[#090A0F] border-zinc-800 text-zinc-400'
                    }`}
                  >
                    {bg.neonOutline ? 'Neon Glow ON' : 'Flat Outline'}
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-zinc-400">Outline Width</span>
                    <span className="font-mono-tabular text-zinc-300">{bg.outlineWidth ?? 6}px</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={24}
                    value={bg.outlineWidth ?? 6}
                    onChange={(e) => updateBg({ outlineWidth: Number(e.target.value) })}
                    className="w-full studio-slider"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1 pt-1 border-t border-zinc-800/80">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-400">Shadow Opacity</span>
                <span className="font-mono-tabular text-zinc-300">{bg.shadowOpacity ?? 0}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={bg.shadowOpacity ?? 0}
                onChange={(e) => updateBg({ enabled: true, shadowOpacity: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>

            {(bg.shadowOpacity ?? 0) > 0 && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-400">Shadow Blur</span>
                  <span className="font-mono-tabular text-zinc-300">{bg.shadowBlur ?? 16}px</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={48}
                  value={bg.shadowBlur ?? 16}
                  onChange={(e) => updateBg({ shadowBlur: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelectTool('mask')}
            className="min-h-[38px] w-full rounded-xl bg-[#161822] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Blend className="w-3.5 h-3.5 text-purple-400" />
            <span>Open Shape Masking Studio</span>
          </button>
        </>
      ) : (
        /* GREEN SCREEN / CHROMA KEY SUB-TAB */
        <div className="space-y-3.5">
          <div className="flex items-center justify-between p-3 rounded-xl bg-[#161822] border border-zinc-800">
            <div>
              <div className="text-xs font-semibold text-white">Green / Blue Screen Key</div>
              <div className="text-[11px] text-zinc-400">Key out backdrop colors cleanly</div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateClip(
                  targetVisualClip.id,
                  (c) => ({ ...c, chromaKey: { ...c.chromaKey, enabled: !c.chromaKey.enabled } }),
                  true
                )
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                ck.enabled ? 'bg-emerald-600 text-white' : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {ck.enabled ? 'Active' : 'Off'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {['#00FF00', '#00B140', '#0000FF', '#0047BB'].map((col) => (
              <button
                key={col}
                type="button"
                style={{ backgroundColor: col }}
                onClick={() =>
                  onUpdateClip(
                    targetVisualClip.id,
                    (c) => ({ ...c, chromaKey: { ...c.chromaKey, color: col, enabled: true } }),
                    true
                  )
                }
                className={`w-9 h-9 rounded-lg border-2 cursor-pointer ${
                  ck.color.toUpperCase() === col ? 'border-white scale-105' : 'border-zinc-700'
                }`}
              />
            ))}
            <input
              type="color"
              value={ck.color}
              onChange={(e) =>
                onUpdateClip(targetVisualClip.id, (c) => ({
                  ...c,
                  chromaKey: { ...c.chromaKey, color: e.target.value, enabled: true },
                }))
              }
              className="h-9 flex-1 rounded-lg bg-[#161822] border border-zinc-800 cursor-pointer"
            />
          </div>

          <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-300">Color Similarity</span>
                <span className="font-mono-tabular text-zinc-400">{ck.similarity}%</span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                value={ck.similarity}
                onChange={(e) =>
                  onUpdateClip(targetVisualClip.id, (c) => ({
                    ...c,
                    chromaKey: { ...c.chromaKey, similarity: Number(e.target.value), enabled: true },
                  }))
                }
                className="w-full studio-slider"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-300">Edge Smoothness</span>
                <span className="font-mono-tabular text-zinc-400">{ck.smoothness}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={ck.smoothness}
                onChange={(e) =>
                  onUpdateClip(targetVisualClip.id, (c) => ({
                    ...c,
                    chromaKey: { ...c.chromaKey, smoothness: Number(e.target.value), enabled: true },
                  }))
                }
                className="w-full studio-slider"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-300">Spill Suppression</span>
                <span className="font-mono-tabular text-zinc-400">{ck.spill}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={ck.spill}
                onChange={(e) =>
                  onUpdateClip(targetVisualClip.id, (c) => ({
                    ...c,
                    chromaKey: { ...c.chromaKey, spill: Number(e.target.value), enabled: true },
                  }))
                }
                className="w-full studio-slider"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => updateBg({ enabled: false }, true)}
            className="min-h-[36px] w-full rounded-xl bg-[#161822] border border-zinc-800 text-xs text-zinc-400 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Clear AI Cutout Matte</span>
          </button>
        </div>
      )}
    </div>
  );
};
