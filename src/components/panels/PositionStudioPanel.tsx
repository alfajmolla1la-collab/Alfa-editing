import React, { useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Crosshair,
  Diamond,
  FlipHorizontal,
  FlipVertical,
  Lock,
  Maximize,
  Minimize2,
  Move,
  RotateCcw,
  RotateCw,
  Scan,
  Unlock,
} from 'lucide-react';
import { DEFAULT_TRANSFORM } from '../../data/presets';
import { uid } from '../../services/mediaProcessor';
import { getClipCanvasBounds, getExportDimensions } from '../../services/renderEngine';
import { CropTransformConfig, Project, TimelineClip } from '../../types/editor';

interface PositionStudioPanelProps {
  project: Project;
  selectedClip: TimelineClip | null;
  currentTime: number;
  onSelectClip: (clipId: string) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
  onSeek: (time: number) => void;
  onMatchVideoAspectRatio?: () => void;
}

export const PositionStudioPanel: React.FC<PositionStudioPanelProps> = ({
  project,
  selectedClip,
  currentTime,
  onSelectClip,
  onUpdateClip,
  onSeek,
  onMatchVideoAspectRatio,
}) => {
  const [nudgeStep, setNudgeStep] = useState<number>(0.02); // 0.02 = 1% of canvas dimension

  const positionableClips = project.clips.filter((c) => c.type !== 'audio');
  const targetClip =
    selectedClip && selectedClip.type !== 'audio'
      ? selectedClip
      : positionableClips.find((c) => currentTime >= c.startTime && currentTime <= c.startTime + c.duration) ??
        positionableClips[0] ??
        null;

  if (!targetClip) {
    return (
      <div className="p-4 rounded-xl bg-[#161822] border border-zinc-800 text-xs text-zinc-400">
        Import a video, photo, text, sticker, or effect layer to adjust its manual position, size, and rotation.
      </div>
    );
  }

  const tr = targetClip.transform;
  const isLocked = Boolean(tr.locked);
  const scaleX = tr.scaleX ?? 1;
  const scaleY = tr.scaleY ?? 1;
  const isOverlay = project.tracks.find((t) => t.id === targetClip.trackId)?.kind === 'overlay';
  const localT = Math.max(0, Math.min(targetClip.duration, currentTime - targetClip.startTime));
  const exportDims = getExportDimensions(project.aspectRatio, '1080p');
  const bounds = getClipCanvasBounds(
    targetClip,
    project,
    null,
    exportDims.width,
    exportDims.height,
    localT
  );
  const isOutOfClip = currentTime < targetClip.startTime || currentTime > targetClip.startTime + targetClip.duration;

  const patchTransform = (patch: Partial<CropTransformConfig>, commit = false) => {
    if (patch.locked === undefined && isLocked) return;
    onUpdateClip(
      targetClip.id,
      (c) => {
        const nextTransform: CropTransformConfig = {
          ...c.transform,
          ...patch,
        };
        // Keep matching keyframe in sync if keyframes are present near current playhead
        let nextKeyframes = c.keyframes;
        if (c.keyframes.length > 0 && patch.locked === undefined) {
          const nearIdx = c.keyframes.findIndex((k) => Math.abs(k.time - localT) < 0.14);
          if (nearIdx >= 0) {
            nextKeyframes = c.keyframes.map((k, idx) =>
              idx === nearIdx
                ? {
                    ...k,
                    x: nextTransform.x,
                    y: nextTransform.y,
                    scale: nextTransform.scale,
                    rotation: nextTransform.rotation,
                  }
                : k
            );
          }
        }
        return {
          ...c,
          transform: nextTransform,
          keyframes: nextKeyframes,
        };
      },
      commit
    );
  };

  const nudge = (dx: number, dy: number) => {
    if (isLocked) return;
    const nx = Math.max(-1.4, Math.min(1.4, Number((tr.x + dx).toFixed(3))));
    const ny = Math.max(-1.4, Math.min(1.4, Number((tr.y + dy).toFixed(3))));
    patchTransform({ x: nx, y: ny }, true);
  };

  const alignToEdge = (edge: 'left' | 'right' | 'centerX' | 'top' | 'bottom' | 'centerY' | 'centerAll') => {
    if (isLocked) return;
    const rad = (bounds.rotationDeg * Math.PI) / 180;
    const effW = Math.abs(bounds.boxW * Math.cos(rad)) + Math.abs(bounds.boxH * Math.sin(rad));
    const effH = Math.abs(bounds.boxW * Math.sin(rad)) + Math.abs(bounds.boxH * Math.cos(rad));
    const maxEdgeX = Math.max(0, 1 - effW / exportDims.width);
    const maxEdgeY = Math.max(0, 1 - effH / exportDims.height);

    switch (edge) {
      case 'left':
        patchTransform({ x: Number((-maxEdgeX).toFixed(3)) }, true);
        break;
      case 'right':
        patchTransform({ x: Number(maxEdgeX.toFixed(3)) }, true);
        break;
      case 'centerX':
        patchTransform({ x: 0 }, true);
        break;
      case 'top':
        patchTransform({ y: Number((-maxEdgeY).toFixed(3)) }, true);
        break;
      case 'bottom':
        patchTransform({ y: Number(maxEdgeY.toFixed(3)) }, true);
        break;
      case 'centerY':
        patchTransform({ y: 0 }, true);
        break;
      case 'centerAll':
        patchTransform({ x: 0, y: 0 }, true);
        break;
    }
  };

  return (
    <div className="space-y-4">
      {/* Layer Switcher for positioning video, image, text, sticker, or effect */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-zinc-400">
          <span className="font-semibold flex items-center gap-1.5 text-zinc-300">
            <Move className="w-3.5 h-3.5 text-purple-400" />
            <span>Active Layer ({targetClip.type})</span>
          </span>
          <button
            type="button"
            onClick={() => patchTransform({ locked: !isLocked }, true)}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
              isLocked
                ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                : 'bg-[#161822] border-zinc-800 text-zinc-300 hover:text-white'
            }`}
          >
            {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
            <span>{isLocked ? 'Position Locked' : 'Unlocked'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {positionableClips.map((c) => {
            const active = c.id === targetClip.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectClip(c.id)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-purple-600/30 to-blue-600/30 border-purple-500 text-white'
                    : 'bg-[#161822] border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <span className="uppercase text-[9px] text-purple-300 mr-1">{c.type}</span>
                <span>{c.name.slice(0, 14)}</span>
              </button>
            );
          })}
        </div>

        {isOutOfClip && (
          <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-2 text-[11px] text-amber-200">
            <span>Playhead is outside this clip.</span>
            <button
              type="button"
              onClick={() => onSeek(Number((targetClip.startTime + 0.05).toFixed(2)))}
              className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-100 font-semibold shrink-0 cursor-pointer"
            >
              Jump to Clip
            </button>
          </div>
        )}
      </div>

      {/* Fit / Fill / Original Canvas Modes (Visual Clips) */}
      {(targetClip.type === 'video' || targetClip.type === 'image') && (
        <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-300 font-semibold flex items-center gap-1.5">
              <Scan className="w-3.5 h-3.5 text-blue-400" />
              <span>Canvas Framing</span>
            </span>
            {onMatchVideoAspectRatio && (
              <button
                type="button"
                onClick={onMatchVideoAspectRatio}
                className="px-2 py-1 rounded-lg bg-blue-500/20 hover:bg-blue-500/35 border border-blue-500/40 text-[10px] font-semibold text-blue-200 cursor-pointer"
              >
                Match Video Ratio
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'fit', label: 'Fit to Canvas', icon: Minimize2 },
                { id: 'fill', label: 'Fill Canvas', icon: Maximize },
                { id: 'original', label: 'Original Size', icon: Scan },
              ] as const
            ).map((fm) => {
              const Icon = fm.icon;
              const active = (tr.fitMode ?? 'fit') === fm.id;
              return (
                <button
                  key={fm.id}
                  type="button"
                  disabled={isLocked}
                  onClick={() =>
                    patchTransform(
                      {
                        fitMode: fm.id,
                        aspectCrop: 'free',
                        scale: fm.id === 'fit' && isOverlay ? Number((1 / 0.45).toFixed(2)) : 1,
                        scaleX: 1,
                        scaleY: 1,
                        x: 0,
                        y: 0,
                      },
                      true
                    )
                  }
                  className={`min-h-[36px] px-2 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 disabled:opacity-45 cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white border-transparent'
                      : 'bg-[#0D0E14] border-zinc-800 text-zinc-300 hover:text-white'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span className="truncate">{fm.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Manual Move: Directional Arrows + Alignment + Exact X / Y */}
      <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white">Position &amp; Alignment</span>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => patchTransform({ x: 0, y: 0 }, true)}
            className="text-[11px] text-purple-400 hover:underline disabled:opacity-40 cursor-pointer"
          >
            Reset Position
          </button>
        </div>

        {/* Center Horizontally / Vertically / Edges */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={isLocked}
            onClick={() => alignToEdge('centerX')}
            className="min-h-[34px] px-2 rounded-lg bg-[#0D0E14] hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-200 flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <AlignCenterHorizontal className="w-3.5 h-3.5 text-purple-400" />
            <span>Center H</span>
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => alignToEdge('centerY')}
            className="min-h-[34px] px-2 rounded-lg bg-[#0D0E14] hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-200 flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <AlignCenterVertical className="w-3.5 h-3.5 text-purple-400" />
            <span>Center V</span>
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => alignToEdge('centerAll')}
            className="min-h-[34px] px-2 rounded-lg bg-purple-600/20 hover:bg-purple-600/35 border border-purple-500/45 text-[11px] font-semibold text-purple-200 flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>Auto Center</span>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            disabled={isLocked}
            onClick={() => alignToEdge('left')}
            className="min-h-[32px] px-1.5 rounded-lg bg-[#0D0E14] hover:bg-zinc-800 border border-zinc-800 text-[10px] text-zinc-300 flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <AlignStartVertical className="w-3 h-3" />
            <span>Left</span>
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => alignToEdge('right')}
            className="min-h-[32px] px-1.5 rounded-lg bg-[#0D0E14] hover:bg-zinc-800 border border-zinc-800 text-[10px] text-zinc-300 flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <AlignEndVertical className="w-3 h-3" />
            <span>Right</span>
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => alignToEdge('top')}
            className="min-h-[32px] px-1.5 rounded-lg bg-[#0D0E14] hover:bg-zinc-800 border border-zinc-800 text-[10px] text-zinc-300 flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <AlignStartHorizontal className="w-3 h-3" />
            <span>Top</span>
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => alignToEdge('bottom')}
            className="min-h-[32px] px-1.5 rounded-lg bg-[#0D0E14] hover:bg-zinc-800 border border-zinc-800 text-[10px] text-zinc-300 flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <AlignEndHorizontal className="w-3 h-3" />
            <span>Bottom</span>
          </button>
        </div>

        {/* Directional Nudge Pad + Step Precision */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="grid grid-cols-3 gap-1 w-28 shrink-0">
            <div />
            <button
              type="button"
              disabled={isLocked}
              title="Move Up"
              onClick={() => nudge(0, -nudgeStep)}
              className="h-8 rounded-lg bg-[#0D0E14] hover:bg-zinc-800 border border-zinc-700 text-zinc-200 flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <div />
            <button
              type="button"
              disabled={isLocked}
              title="Move Left"
              onClick={() => nudge(-nudgeStep, 0)}
              className="h-8 rounded-lg bg-[#0D0E14] hover:bg-zinc-800 border border-zinc-700 text-zinc-200 flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={isLocked}
              title="Center (0, 0)"
              onClick={() => alignToEdge('centerAll')}
              className="h-8 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/50 text-purple-200 flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={isLocked}
              title="Move Right"
              onClick={() => nudge(nudgeStep, 0)}
              className="h-8 rounded-lg bg-[#0D0E14] hover:bg-zinc-800 border border-zinc-700 text-zinc-200 flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <div />
            <button
              type="button"
              disabled={isLocked}
              title="Move Down"
              onClick={() => nudge(0, nudgeStep)}
              className="h-8 rounded-lg bg-[#0D0E14] hover:bg-zinc-800 border border-zinc-700 text-zinc-200 flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            <div />
          </div>

          <div className="flex-1 space-y-2">
            <div className="flex items-center justify-between text-[10px] text-zinc-400">
              <span>Nudge Step</span>
              <div className="flex gap-1">
                {[
                  { val: 0.01, label: 'Fine' },
                  { val: 0.04, label: 'Med' },
                  { val: 0.1, label: 'Fast' },
                ].map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => setNudgeStep(s.val)}
                    className={`px-1.5 py-0.5 rounded border text-[10px] cursor-pointer ${
                      Math.abs(nudgeStep - s.val) < 0.005
                        ? 'bg-purple-600/30 border-purple-500 text-white'
                        : 'bg-[#0D0E14] border-zinc-800 text-zinc-400'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <div className="space-y-0.5">
                <label className="text-[10px] text-zinc-400">Exact X (%)</label>
                <input
                  type="number"
                  disabled={isLocked}
                  min={-150}
                  max={150}
                  step={1}
                  value={Math.round(tr.x * 100)}
                  onChange={(e) => {
                    const v = Math.max(-1.5, Math.min(1.5, Number(e.target.value) / 100));
                    if (!Number.isNaN(v)) patchTransform({ x: Number(v.toFixed(3)) }, true);
                  }}
                  className="w-full h-8 px-2 rounded-lg bg-[#0D0E14] border border-zinc-700 text-xs font-mono-tabular text-white disabled:opacity-45"
                />
              </div>
              <div className="space-y-0.5">
                <label className="text-[10px] text-zinc-400">Exact Y (%)</label>
                <input
                  type="number"
                  disabled={isLocked}
                  min={-150}
                  max={150}
                  step={1}
                  value={Math.round(tr.y * 100)}
                  onChange={(e) => {
                    const v = Math.max(-1.5, Math.min(1.5, Number(e.target.value) / 100));
                    if (!Number.isNaN(v)) patchTransform({ y: Number(v.toFixed(3)) }, true);
                  }}
                  className="w-full h-8 px-2 rounded-lg bg-[#0D0E14] border border-zinc-700 text-xs font-mono-tabular text-white disabled:opacity-45"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Fine X & Y Sliders */}
        <div className="space-y-2">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-zinc-300">Horizontal X</span>
              <span className="font-mono-tabular text-zinc-400">{Math.round(tr.x * 100)}%</span>
            </div>
            <input
              type="range"
              disabled={isLocked}
              min={-120}
              max={120}
              step={1}
              value={Math.round(tr.x * 100)}
              onChange={(e) => patchTransform({ x: Number((Number(e.target.value) / 100).toFixed(3)) })}
              className="w-full studio-slider"
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-zinc-300">Vertical Y</span>
              <span className="font-mono-tabular text-zinc-400">{Math.round(tr.y * 100)}%</span>
            </div>
            <input
              type="range"
              disabled={isLocked}
              min={-120}
              max={120}
              step={1}
              value={Math.round(tr.y * 100)}
              onChange={(e) => patchTransform({ y: Number((Number(e.target.value) / 100).toFixed(3)) })}
              className="w-full studio-slider"
            />
          </div>
        </div>
      </div>

      {/* Size: Scale + Manual Width & Height */}
      <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-white">Size (Width &amp; Height)</div>
            <div className="text-[10px] font-mono-tabular text-zinc-400">
              Rendered ~{Math.round(bounds.boxW)} × {Math.round(bounds.boxH)} px
            </div>
          </div>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => patchTransform({ scale: 1, scaleX: 1, scaleY: 1 }, true)}
            className="text-[11px] text-purple-400 hover:underline disabled:opacity-40 cursor-pointer"
          >
            Reset Size
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-zinc-300">Uniform Scale</span>
            <span className="font-mono-tabular text-zinc-300">{Math.round(tr.scale * 100)}% ({tr.scale.toFixed(2)}x)</span>
          </div>
          <input
            type="range"
            disabled={isLocked}
            min={0.2}
            max={4}
            step={0.02}
            value={tr.scale}
            onChange={(e) => patchTransform({ scale: Number(e.target.value) })}
            className="w-full studio-slider"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-zinc-300">Width</span>
              <span className="font-mono-tabular text-zinc-400">{Math.round(scaleX * 100)}%</span>
            </div>
            <input
              type="range"
              disabled={isLocked}
              min={20}
              max={300}
              step={1}
              value={Math.round(scaleX * 100)}
              onChange={(e) => patchTransform({ scaleX: Number((Number(e.target.value) / 100).toFixed(2)) })}
              className="w-full studio-slider"
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-zinc-300">Height</span>
              <span className="font-mono-tabular text-zinc-400">{Math.round(scaleY * 100)}%</span>
            </div>
            <input
              type="range"
              disabled={isLocked}
              min={20}
              max={300}
              step={1}
              value={Math.round(scaleY * 100)}
              onChange={(e) => patchTransform({ scaleY: Number((Number(e.target.value) / 100).toFixed(2)) })}
              className="w-full studio-slider"
            />
          </div>
        </div>
      </div>

      {/* Rotate (-360° to +360°) & Flip */}
      <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white">Rotate &amp; Flip</span>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => patchTransform({ rotation: 0 }, true)}
            className="text-[11px] text-purple-400 hover:underline disabled:opacity-40 cursor-pointer"
          >
            Reset Rotation
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-zinc-300">Angle (-360° to +360°)</span>
            <input
              type="number"
              disabled={isLocked}
              min={-360}
              max={360}
              step={1}
              value={Math.round(tr.rotation)}
              onChange={(e) => {
                const v = Math.max(-360, Math.min(360, Number(e.target.value)));
                if (!Number.isNaN(v)) patchTransform({ rotation: v }, true);
              }}
              className="w-16 h-6 px-1.5 rounded bg-[#0D0E14] border border-zinc-700 text-right font-mono-tabular text-xs text-white"
            />
          </div>
          <input
            type="range"
            disabled={isLocked}
            min={-360}
            max={360}
            step={1}
            value={Math.max(-360, Math.min(360, tr.rotation))}
            onChange={(e) => patchTransform({ rotation: Number(e.target.value) })}
            className="w-full studio-slider"
          />
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            disabled={isLocked}
            onClick={() => patchTransform({ rotation: Math.max(-360, tr.rotation - 90) }, true)}
            className="min-h-[36px] rounded-lg bg-[#0D0E14] border border-zinc-800 text-[11px] text-zinc-200 flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>-90°</span>
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => patchTransform({ rotation: Math.min(360, tr.rotation + 90) }, true)}
            className="min-h-[36px] rounded-lg bg-[#0D0E14] border border-zinc-800 text-[11px] text-zinc-200 flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>+90°</span>
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => patchTransform({ flipH: !tr.flipH }, true)}
            className={`min-h-[36px] rounded-lg border text-[11px] flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer ${
              tr.flipH ? 'bg-purple-500/20 border-purple-500 text-white' : 'bg-[#0D0E14] border-zinc-800 text-zinc-200'
            }`}
          >
            <FlipHorizontal className="w-3.5 h-3.5" />
            <span>Flip H</span>
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => patchTransform({ flipV: !tr.flipV }, true)}
            className={`min-h-[36px] rounded-lg border text-[11px] flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer ${
              tr.flipV ? 'bg-purple-500/20 border-purple-500 text-white' : 'bg-[#0D0E14] border-zinc-800 text-zinc-200'
            }`}
          >
            <FlipVertical className="w-3.5 h-3.5" />
            <span>Flip V</span>
          </button>
        </div>
      </div>

      {/* Aspect Crop Frame (Visual Clips) */}
      {(targetClip.type === 'video' || targetClip.type === 'image') && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-zinc-400">Aspect Crop Mask</div>
          <div className="flex flex-wrap gap-1.5">
            {(['free', '16:9', '9:16', '1:1', '4:5'] as const).map((ar) => (
              <button
                key={ar}
                type="button"
                disabled={isLocked}
                onClick={() => patchTransform({ aspectCrop: ar }, true)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-mono-tabular uppercase disabled:opacity-40 cursor-pointer ${
                  tr.aspectCrop === ar
                    ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white border-transparent font-bold'
                    : 'bg-[#161822] border-zinc-800 text-zinc-300'
                }`}
              >
                {ar}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Keyframe Snapshot + Reset Transform */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={() => {
            onUpdateClip(
              targetClip.id,
              (c) => {
                const existing = c.keyframes.find((k) => Math.abs(k.time - localT) < 0.08);
                if (existing) {
                  return {
                    ...c,
                    keyframes: c.keyframes.map((k) =>
                      k.id === existing.id
                        ? {
                            ...k,
                            x: c.transform.x,
                            y: c.transform.y,
                            scale: c.transform.scale,
                            rotation: c.transform.rotation,
                            opacity: c.opacity,
                          }
                        : k
                    ),
                  };
                }
                return {
                  ...c,
                  keyframes: [
                    ...c.keyframes,
                    {
                      id: uid('kf'),
                      time: Number(localT.toFixed(2)),
                      x: c.transform.x,
                      y: c.transform.y,
                      scale: c.transform.scale,
                      rotation: c.transform.rotation,
                      opacity: c.opacity,
                      easing: 'easeInOut',
                    },
                  ],
                };
              },
              true
            );
          }}
          className="min-h-[38px] px-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-amber-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Diamond className="w-3.5 h-3.5" />
          <span>Keyframe ({targetClip.keyframes.length})</span>
        </button>

        <button
          type="button"
          disabled={isLocked}
          onClick={() => patchTransform({ ...DEFAULT_TRANSFORM, locked: false }, true)}
          className="min-h-[38px] px-2.5 rounded-xl bg-[#161822] hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 disabled:opacity-40 cursor-pointer"
        >
          Reset Transform
        </button>
      </div>
    </div>
  );
};
