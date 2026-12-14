import React, { useState } from 'react';
import {
  Diamond,
  Film,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { CLIP_ANIMATION_PRESETS, DEFAULT_CLIP_ANIMATION } from '../../data/presets';
import {
  ClipAnimationDirection,
  ClipAnimationPresetId,
  ClipAnimationSlotConfig,
  TimelineClip,
  ToolId,
} from '../../types/editor';

export type AnimationSlotTab = 'in' | 'out' | 'combo' | 'custom';

interface AnimationStudioPanelProps {
  targetClip: TimelineClip | null;
  activeTab?: AnimationSlotTab;
  onTabChange?: (tab: AnimationSlotTab) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
  onAddAnimationLayerClip?: (
    presetId: ClipAnimationPresetId,
    speed: number,
    intensity: number,
    direction: ClipAnimationDirection
  ) => void;
  onSelectTool: (tool: ToolId | null) => void;
}

const SLOT_TABS: Array<{ id: AnimationSlotTab; label: string }> = [
  { id: 'in', label: 'In' },
  { id: 'out', label: 'Out' },
  { id: 'combo', label: 'Combo' },
  { id: 'custom', label: 'Custom' },
];

const DIRECTIONS: Array<{ id: ClipAnimationDirection; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
  { id: 'up', label: 'Up' },
  { id: 'down', label: 'Down' },
];

const PRESET_VISUAL_ACCENT: Record<ClipAnimationPresetId, string> = {
  none: 'from-zinc-800 to-zinc-900',
  'fade-in': 'from-slate-600/40 to-purple-600/30',
  'fade-out': 'from-purple-600/30 to-slate-800/60',
  'zoom-in': 'from-purple-600/45 to-blue-600/40',
  'zoom-out': 'from-blue-600/45 to-indigo-600/40',
  'slide-left': 'from-indigo-600/45 to-purple-500/35',
  'slide-right': 'from-purple-500/45 to-cyan-500/35',
  'slide-up': 'from-violet-600/45 to-blue-500/35',
  'slide-down': 'from-blue-600/45 to-violet-500/35',
  rotate: 'from-amber-500/40 to-purple-600/40',
  bounce: 'from-pink-500/40 to-purple-600/40',
  shake: 'from-rose-500/45 to-orange-500/35',
  swing: 'from-emerald-500/35 to-blue-500/40',
  'pop-up': 'from-fuchsia-500/45 to-indigo-500/40',
  spin: 'from-cyan-500/45 to-purple-600/45',
  'flip-3d': 'from-blue-600/50 to-purple-600/45',
  elastic: 'from-violet-500/45 to-pink-500/40',
  'smooth-zoom': 'from-sky-500/45 to-indigo-600/40',
  'camera-movement': 'from-teal-500/40 to-blue-600/45',
  'motion-blur': 'from-blue-500/45 to-slate-700/50',
  'glitch-anim': 'from-purple-600/50 to-cyan-400/40',
};

export const AnimationStudioPanel: React.FC<AnimationStudioPanelProps> = ({
  targetClip,
  activeTab,
  onTabChange,
  onUpdateClip,
  onAddAnimationLayerClip,
  onSelectTool,
}) => {
  const [localTab, setLocalTab] = useState<AnimationSlotTab>('in');
  const slotTab = activeTab ?? localTab;
  const setSlotTab = (t: AnimationSlotTab) => {
    setLocalTab(t);
    onTabChange?.(t);
  };

  if (!targetClip) {
    return (
      <div className="p-4 rounded-xl bg-[#161822] border border-zinc-800 text-xs text-zinc-400 space-y-2">
        <div className="font-semibold text-white">No Visual Clip Selected</div>
        <p>Tap any video or photo clip on the timeline (or split a clip) to apply In, Out, Combo, or Custom animations.</p>
      </div>
    );
  }

  const clipAnim = targetClip.clipAnimation ?? DEFAULT_CLIP_ANIMATION;
  const currentSlot: ClipAnimationSlotConfig = clipAnim[slotTab];

  const updateSlot = (patch: Partial<ClipAnimationSlotConfig>, commit = false) => {
    onUpdateClip(
      targetClip.id,
      (c) => {
        const prevAnim = c.clipAnimation ?? DEFAULT_CLIP_ANIMATION;
        return {
          ...c,
          clipAnimation: {
            ...prevAnim,
            [slotTab]: {
              ...prevAnim[slotTab],
              ...patch,
            },
          },
        };
      },
      commit
    );
  };

  const resetAllAnimations = () => {
    onUpdateClip(
      targetClip.id,
      (c) => ({
        ...c,
        clipAnimation: JSON.parse(JSON.stringify(DEFAULT_CLIP_ANIMATION)),
      }),
      true
    );
  };

  const activeCount = (['in', 'out', 'combo', 'custom'] as AnimationSlotTab[]).filter(
    (s) => clipAnim[s]?.presetId && clipAnim[s].presetId !== 'none'
  ).length;

  return (
    <div className="space-y-4">
      {/* Header status + reset */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white truncate">{targetClip.name}</div>
          <div className="text-[11px] text-cyan-300">
            {activeCount > 0 ? `${activeCount} active animation slot${activeCount > 1 ? 's' : ''}` : 'Tap any preset below'}
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onAddAnimationLayerClip && currentSlot.presetId !== 'none' && (
            <button
              type="button"
              onClick={() =>
                onAddAnimationLayerClip(
                  currentSlot.presetId,
                  currentSlot.speed,
                  currentSlot.intensity,
                  currentSlot.direction
                )
              }
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-[11px] font-semibold text-emerald-200 flex items-center gap-1 cursor-pointer"
            >
              <Layers className="w-3 h-3" />
              <span>+ Track Layer</span>
            </button>
          )}
          {activeCount > 0 && (
            <button
              type="button"
              onClick={resetAllAnimations}
              className="px-2.5 py-1.5 rounded-lg bg-[#161822] hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-300 flex items-center gap-1 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-tabs: In | Out | Combo | Custom */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#090A0F] border border-zinc-800">
        {SLOT_TABS.map((t) => {
          const isSelected = slotTab === t.id;
          const hasPreset = clipAnim[t.id]?.presetId && clipAnim[t.id].presetId !== 'none';
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSlotTab(t.id)}
              className={`min-h-[34px] rounded-lg text-xs font-semibold relative flex items-center justify-center gap-1 transition-all cursor-pointer ${
                isSelected
                  ? 'bg-cyan-500 text-zinc-950 font-bold shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span>{t.label}</span>
              {hasPreset && (
                <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-zinc-950' : 'bg-cyan-400'}`} />
              )}
            </button>
          );
        })}
      </div>

      {/* 21 Animation Presets Grid */}
      <div className="grid grid-cols-3 gap-2">
        {CLIP_ANIMATION_PRESETS.map((preset) => {
          const isActive = currentSlot.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => updateSlot({ presetId: preset.id }, true)}
              className={`group rounded-xl p-2 border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                isActive
                  ? 'bg-cyan-500/15 border-cyan-400 ring-1 ring-cyan-400/50'
                  : 'bg-[#141620] border-zinc-800 hover:border-zinc-600'
              }`}
            >
              <div
                className={`h-10 w-full rounded-lg bg-gradient-to-br ${
                  PRESET_VISUAL_ACCENT[preset.id]
                } flex items-center justify-center relative overflow-hidden`}
              >
                <Play
                  className={`w-3.5 h-3.5 transition-transform duration-300 ${
                    isActive ? 'text-white scale-110' : 'text-zinc-200/80 group-hover:scale-110'
                  }`}
                />
                {preset.slotHint !== 'In' && (
                  <span className="absolute top-1 right-1 px-1 rounded bg-black/55 text-[8px] font-mono-tabular text-zinc-300">
                    {preset.slotHint}
                  </span>
                )}
              </div>
              <div className="text-[11px] font-semibold text-white truncate">{preset.name}</div>
            </button>
          );
        })}
      </div>

      {/* Duration, Speed, Direction, Intensity Controls */}
      {currentSlot.presetId !== 'none' && (
        <div className="p-3 rounded-xl bg-[#141620] border border-zinc-800 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-purple-300">
              {CLIP_ANIMATION_PRESETS.find((p) => p.id === currentSlot.presetId)?.name} Settings
            </span>
            <button
              type="button"
              onClick={() => updateSlot({ presetId: 'none' }, true)}
              className="text-[11px] text-rose-400 hover:underline cursor-pointer"
            >
              Clear {slotTab.toUpperCase()}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-zinc-300">Duration</span>
              <span className="font-mono-tabular text-zinc-400">{currentSlot.duration.toFixed(2)}s</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={Math.max(1.5, Math.min(5, targetClip.duration))}
              step={0.05}
              value={currentSlot.duration}
              onChange={(e) => updateSlot({ duration: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-zinc-300">Speed</span>
              <span className="font-mono-tabular text-zinc-400">{currentSlot.speed.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={3.0}
              step={0.1}
              value={currentSlot.speed}
              onChange={(e) => updateSlot({ speed: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-zinc-300">Intensity</span>
              <span className="font-mono-tabular text-zinc-400">{currentSlot.intensity}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={1}
              value={currentSlot.intensity}
              onChange={(e) => updateSlot({ intensity: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-xs text-zinc-300">Direction</div>
            <div className="grid grid-cols-5 gap-1">
              {DIRECTIONS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => updateSlot({ direction: d.id }, true)}
                  className={`py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                    currentSlot.direction === d.id
                      ? 'bg-purple-600/25 border-purple-500 text-white'
                      : 'bg-[#090A0F] border-zinc-800 text-zinc-400'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick Cross-Jump Studio Links */}
      <div className="grid grid-cols-3 gap-1.5 pt-1">
        <button
          type="button"
          onClick={() => onSelectTool('keyframes')}
          className="min-h-[36px] rounded-xl bg-[#161822] hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-200 flex items-center justify-center gap-1 cursor-pointer"
        >
          <Diamond className="w-3.5 h-3.5 text-amber-400" />
          <span>Keyframes</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTool('transitions')}
          className="min-h-[36px] rounded-xl bg-[#161822] hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-200 flex items-center justify-center gap-1 cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5 text-blue-400" />
          <span>Transition</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTool('effects')}
          className="min-h-[36px] rounded-xl bg-[#161822] hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-200 flex items-center justify-center gap-1 cursor-pointer"
        >
          <Wand2 className="w-3.5 h-3.5 text-purple-400" />
          <span>Effects</span>
        </button>
      </div>

      {/* Tip for Glow & 3D FX */}
      <div className="p-2.5 rounded-xl bg-gradient-to-r from-purple-950/40 to-blue-950/40 border border-purple-500/25 flex items-center justify-between gap-2">
        <div className="text-[11px] text-zinc-300 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-purple-400 shrink-0" />
          <span>Pair animations with 3D Effects or Glow</span>
        </div>
        <button
          type="button"
          onClick={() => onSelectTool('glow')}
          className="px-2.5 py-1 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 text-[11px] font-semibold text-purple-200 shrink-0 cursor-pointer flex items-center gap-1"
        >
          <Film className="w-3 h-3" />
          <span>Glow</span>
        </button>
      </div>
    </div>
  );
};
