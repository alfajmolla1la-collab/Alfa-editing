import React from 'react';
import { Columns2, Layers } from 'lucide-react';
import { BLEND_MODE_OPTIONS } from '../../data/presets';
import { BlendModeId, Project, TimelineClip } from '../../types/editor';

interface BlendStudioPanelProps {
  project: Project;
  targetClip: TimelineClip | null;
  beforeAfterSplit: number | null;
  onBeforeAfterChange: (val: number | null) => void;
  onSelectClip: (clipId: string) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
}

export const BlendStudioPanel: React.FC<BlendStudioPanelProps> = ({
  project,
  targetClip,
  beforeAfterSplit,
  onBeforeAfterChange,
  onSelectClip,
  onUpdateClip,
}) => {
  const blendableClips = project.clips.filter(
    (c) => c.type === 'video' || c.type === 'image' || c.type === 'text' || c.type === 'sticker'
  );
  const clip =
    targetClip && targetClip.type !== 'audio' && targetClip.type !== 'effect'
      ? targetClip
      : blendableClips[0] ?? null;

  if (!clip) {
    return (
      <p className="text-xs text-zinc-400">
        Add a video, overlay, text, or sticker clip first to apply Blend Modes.
      </p>
    );
  }

  const opacityPct = Math.round((clip.opacity ?? 1) * 100);

  return (
    <div className="space-y-4">
      {/* Layer Switcher */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-zinc-400">Blend Layer</span>
          <button
            type="button"
            onClick={() => onBeforeAfterChange(beforeAfterSplit === null ? 0.5 : null)}
            className={`px-2 py-1 rounded-lg text-[11px] font-medium border flex items-center gap-1 cursor-pointer ${
              beforeAfterSplit !== null
                ? 'bg-blue-500/20 border-blue-500 text-blue-200'
                : 'bg-[#161822] border-zinc-800 text-zinc-300'
            }`}
          >
            <Columns2 className="w-3 h-3" />
            <span>Compare</span>
          </button>
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {blendableClips.slice(0, 10).map((bc) => (
            <button
              key={bc.id}
              type="button"
              onClick={() => onSelectClip(bc.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap shrink-0 cursor-pointer ${
                bc.id === clip.id
                  ? 'bg-purple-500/20 border-purple-500 text-purple-200'
                  : 'bg-[#161822] border-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              {bc.type.toUpperCase()}: {bc.name.slice(0, 14)}
            </button>
          ))}
        </div>
      </div>

      {/* Blend Opacity Control */}
      <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-zinc-200 font-semibold">
            <Layers className="w-3.5 h-3.5 text-purple-400" />
            <span>Blend Opacity</span>
          </div>
          <span className="font-mono-tabular text-purple-300 font-semibold">{opacityPct}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={opacityPct}
          onChange={(e) =>
            onUpdateClip(clip.id, (c) => ({ ...c, opacity: Number(e.target.value) / 100 }))
          }
          className="w-full studio-slider"
        />
      </div>

      {/* 12 Blend Mode Thumbnail Cards */}
      <div className="grid grid-cols-2 gap-2">
        {BLEND_MODE_OPTIONS.map((mode) => {
          const active = (clip.blendMode || 'source-over') === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() =>
                onUpdateClip(
                  clip.id,
                  (c) => ({ ...c, blendMode: mode.id as BlendModeId }),
                  true
                )
              }
              className={`min-h-[58px] p-2.5 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                active
                  ? 'bg-purple-500/18 border-purple-500 text-white'
                  : 'bg-[#161822] border-zinc-800 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              {/* Dual-layer miniature blend preview swatch */}
              <div className="relative w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 via-purple-600 to-amber-500 overflow-hidden shrink-0 border border-white/15">
                <div
                  className="absolute inset-1 rounded-md bg-gradient-to-tr from-emerald-400 to-rose-500"
                  style={{ mixBlendMode: mode.previewCss as React.CSSProperties['mixBlendMode'] }}
                />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{mode.label}</div>
                <div className="text-[10px] text-zinc-400 truncate">{mode.desc}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
