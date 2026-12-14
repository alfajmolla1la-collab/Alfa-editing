import React, { useState } from 'react';
import { Check, Layers, Sparkles } from 'lucide-react';
import { TRANSITION_PRESETS } from '../../data/presets';
import { TimelineClip, TransitionTypeId } from '../../types/editor';

interface TransitionStudioPanelProps {
  targetVisualClip: TimelineClip | null;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
  onApplyToAllCuts: (type: TransitionTypeId, duration: number, direction?: 'left' | 'right' | 'up' | 'down') => void;
}

const CATEGORIES = ['All', 'Basic', 'Camera', 'FX', 'Mask'] as const;

const TRANSITION_GRADIENT: Record<string, string> = {
  none: 'from-zinc-800 to-zinc-900',
  dissolve: 'from-slate-600/40 to-indigo-600/35',
  fade: 'from-zinc-700/50 to-black',
  smoothZoom: 'from-purple-600/50 to-blue-600/45',
  cameraSwipe: 'from-blue-500/50 to-cyan-500/40',
  spin: 'from-violet-600/50 to-fuchsia-500/45',
  flash: 'from-amber-200/50 to-white/30',
  glitch: 'from-purple-600/55 to-cyan-400/45',
  blur: 'from-sky-500/45 to-slate-700/55',
  rgb: 'from-rose-500/50 to-blue-500/50',
  flip3d: 'from-indigo-500/55 to-purple-500/50',
  shake: 'from-orange-500/50 to-red-600/45',
  lightLeak: 'from-amber-500/55 to-pink-500/45',
  maskReveal: 'from-teal-500/50 to-blue-600/45',
  pullIn: 'from-blue-600/50 to-violet-600/45',
  pullOut: 'from-indigo-600/50 to-cyan-600/45',
  whipPan: 'from-cyan-500/50 to-purple-600/45',
  slideLeft: 'from-blue-600/45 to-indigo-700/45',
  slideRight: 'from-purple-600/45 to-blue-700/45',
  push: 'from-violet-500/50 to-sky-500/45',
  wipeUp: 'from-emerald-500/45 to-cyan-600/45',
  zoomIn: 'from-purple-500/50 to-blue-500/45',
  dipBlack: 'from-zinc-900 to-black',
};

export const TransitionStudioPanel: React.FC<TransitionStudioPanelProps> = ({
  targetVisualClip,
  onUpdateClip,
  onApplyToAllCuts,
}) => {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [appliedAllToast, setAppliedAllToast] = useState(false);

  if (!targetVisualClip) {
    return (
      <div className="p-4 rounded-xl bg-[#161822] border border-zinc-800 text-xs text-zinc-400">
        Add or select a video or image clip on the timeline to apply transitions.
      </div>
    );
  }

  const tr = targetVisualClip.transitionIn;
  const filtered =
    category === 'All'
      ? TRANSITION_PRESETS
      : TRANSITION_PRESETS.filter((item) => item.category === category);

  const setTransition = (patch: Partial<TimelineClip['transitionIn']>, commit = false) => {
    onUpdateClip(
      targetVisualClip.id,
      (c) => ({
        ...c,
        transitionIn: { ...c.transitionIn, ...patch },
      }),
      commit
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white truncate">{targetVisualClip.name}</div>
          <div className="text-[11px] text-blue-300">CapCut In-Transition ({tr.type})</div>
        </div>
        <button
          type="button"
          onClick={() => {
            onApplyToAllCuts(tr.type, tr.duration, tr.direction);
            setAppliedAllToast(true);
            window.setTimeout(() => setAppliedAllToast(false), 1800);
          }}
          className="px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-[11px] font-semibold text-white flex items-center gap-1 shrink-0 cursor-pointer"
        >
          {appliedAllToast ? <Check className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
          <span>{appliedAllToast ? 'Applied!' : 'Apply to All'}</span>
        </button>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap cursor-pointer ${
              category === cat
                ? 'bg-purple-600/25 border-purple-500 text-white'
                : 'bg-[#141620] border-zinc-800 text-zinc-400 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Transition Cards Grid */}
      <div className="grid grid-cols-3 gap-2">
        {filtered.map((item) => {
          const isActive = tr.type === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTransition({ type: item.id }, true)}
              className={`rounded-xl p-2 border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                isActive
                  ? 'bg-purple-600/20 border-purple-500 ring-1 ring-purple-400/50'
                  : 'bg-[#141620] border-zinc-800 hover:border-zinc-600'
              }`}
            >
              <div
                className={`h-9 w-full rounded-lg bg-gradient-to-br ${
                  TRANSITION_GRADIENT[item.id] || 'from-purple-600/40 to-blue-600/40'
                } flex items-center justify-center relative`}
              >
                <Layers className="w-3.5 h-3.5 text-white/90" />
                {item.category !== 'Basic' && (
                  <span className="absolute top-1 right-1 px-1 rounded bg-black/55 text-[8px] text-zinc-300">
                    {item.category}
                  </span>
                )}
              </div>
              <div className="text-[11px] font-semibold text-white truncate">{item.name}</div>
            </button>
          );
        })}
      </div>

      {/* Duration & Direction */}
      <div className="p-3 rounded-xl bg-[#141620] border border-zinc-800 space-y-3">
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-zinc-300">Duration</span>
            <span className="font-mono-tabular text-zinc-400">{tr.duration.toFixed(1)}s</span>
          </div>
          <input
            type="range"
            min={0.2}
            max={2.0}
            step={0.1}
            value={tr.duration}
            onChange={(e) => setTransition({ duration: Number(e.target.value) })}
            className="w-full studio-slider"
          />
        </div>

        <div className="space-y-1.5">
          <div className="text-xs text-zinc-300">Direction</div>
          <div className="grid grid-cols-4 gap-1.5">
            {(['left', 'right', 'up', 'down'] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setTransition({ direction: dir }, true)}
                className={`py-1.5 rounded-lg border text-[11px] capitalize cursor-pointer ${
                  (tr.direction || 'left') === dir
                    ? 'bg-blue-600/25 border-blue-500 text-white font-semibold'
                    : 'bg-[#090A0F] border-zinc-800 text-zinc-400'
                }`}
              >
                {dir}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
