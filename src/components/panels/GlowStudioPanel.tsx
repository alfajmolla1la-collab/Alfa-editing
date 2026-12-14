import React, { useState } from 'react';
import { Columns2, Sparkles } from 'lucide-react';
import { DEFAULT_GLOW, GLOW_PRESETS } from '../../data/presets';
import { GlowAnimationType, GlowConfig, Project, TimelineClip } from '../../types/editor';

interface GlowStudioPanelProps {
  project: Project;
  targetClip: TimelineClip | null;
  beforeAfterSplit: number | null;
  onBeforeAfterChange: (val: number | null) => void;
  onSelectClip: (clipId: string) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
}

export const GlowStudioPanel: React.FC<GlowStudioPanelProps> = ({
  project,
  targetClip,
  beforeAfterSplit,
  onBeforeAfterChange,
  onSelectClip,
  onUpdateClip,
}) => {
  const [category, setCategory] = useState<'All' | 'Color' | 'Edge' | 'Cinema' | 'Dynamic'>('All');

  const visualOrOverlayClips = project.clips.filter(
    (c) => c.type === 'video' || c.type === 'image' || c.type === 'text' || c.type === 'sticker'
  );
  const clip =
    targetClip && targetClip.type !== 'audio'
      ? targetClip
      : visualOrOverlayClips[0] ?? null;

  if (!clip) {
    return (
      <p className="text-xs text-zinc-400">
        Add a video, photo, text, or sticker clip first to apply GPU Glow Effects.
      </p>
    );
  }

  const glow: GlowConfig = clip.glow ?? { ...DEFAULT_GLOW };
  const updateGlow = (patch: Partial<GlowConfig>, commit = false) => {
    onUpdateClip(
      clip.id,
      (c) => ({
        ...c,
        glow: { ...(c.glow ?? DEFAULT_GLOW), ...patch },
      }),
      commit
    );
  };

  const filteredPresets = GLOW_PRESETS.filter(
    (p) => category === 'All' || p.category === category
  );

  return (
    <div className="space-y-4">
      {/* Target Object Switcher */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-medium text-zinc-400">Apply Glow To Layer</div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {visualOrOverlayClips.slice(0, 8).map((vc) => (
            <button
              key={vc.id}
              type="button"
              onClick={() => onSelectClip(vc.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap shrink-0 cursor-pointer ${
                vc.id === clip.id
                  ? 'bg-purple-500/20 border-purple-500 text-purple-200'
                  : 'bg-[#161822] border-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              {vc.type.toUpperCase()}: {vc.name.slice(0, 14)}
            </button>
          ))}
        </div>
      </div>

      {/* Master Enable + Before/After Toggle */}
      <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#161822] border border-zinc-800">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-purple-400" />
          <div>
            <div className="text-xs font-semibold text-white">GPU Glow Studio</div>
            <div className="text-[10px] text-zinc-400">WebGL Shader Bloom & Edge</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onBeforeAfterChange(beforeAfterSplit === null ? 0.5 : null)}
            title="Before / After Comparison"
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border flex items-center gap-1 cursor-pointer ${
              beforeAfterSplit !== null
                ? 'bg-blue-500/20 border-blue-500 text-blue-200'
                : 'bg-zinc-900 border-zinc-700 text-zinc-300'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>Compare</span>
          </button>
          <button
            type="button"
            onClick={() => updateGlow({ enabled: !glow.enabled }, true)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              glow.enabled
                ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white'
                : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            {glow.enabled ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      {beforeAfterSplit !== null && (
        <div className="p-2.5 rounded-xl bg-blue-950/30 border border-blue-500/30 space-y-1">
          <div className="flex justify-between text-[11px] text-blue-200">
            <span>Before / After Split</span>
            <span className="font-mono-tabular">{Math.round(beforeAfterSplit * 100)}%</span>
          </div>
          <input
            type="range"
            min={5}
            max={95}
            value={Math.round(beforeAfterSplit * 100)}
            onChange={(e) => onBeforeAfterChange(Number(e.target.value) / 100)}
            className="w-full studio-slider"
          />
        </div>
      )}

      {/* Glow Category Filter */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {(['All', 'Color', 'Edge', 'Cinema', 'Dynamic'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border whitespace-nowrap cursor-pointer ${
              category === cat
                ? 'bg-purple-500/20 border-purple-500 text-white'
                : 'bg-[#161822] border-zinc-800 text-zinc-400'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Glow Presets Thumbnail Grid */}
      <div className="grid grid-cols-2 gap-2">
        {filteredPresets.map((preset) => {
          const active = glow.enabled && glow.presetId === preset.id;
          const isInner = preset.id === 'inner-glow';
          const isOuter = preset.id === 'outer-glow';
          const isEdge = preset.id === 'edge-glow' || preset.id === 'neon-outline';
          const isRgb = preset.id === 'rgb-glow';
          const isLens = preset.id === 'laser-glow' || preset.id === 'lens-glow';
          const isSoft = preset.id === 'soft-glow' || preset.id === 'bloom-effect' || preset.id === 'soft-light-glow';

          return (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                updateGlow(
                  {
                    enabled: true,
                    presetId: preset.id,
                    color: preset.color,
                    intensity: preset.intensity,
                    radius: preset.radius,
                    blurAmount: preset.blurAmount,
                    brightness: preset.brightness,
                    animation:
                      preset.id === 'rgb-glow'
                        ? 'rgbCycle'
                        : preset.id === 'pulse-glow'
                        ? 'pulse'
                        : preset.id === 'animated-glow'
                        ? 'breathe'
                        : glow.animation,
                  },
                  true
                )
              }
              className={`min-h-[54px] px-2.5 py-2 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                active
                  ? 'bg-purple-500/18 border-purple-500 text-white'
                  : 'bg-[#161822] border-zinc-800 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              {/* Miniature Glow Shader Thumbnail */}
              <div
                className="relative w-9 h-9 rounded-lg bg-[#08090F] border border-white/10 flex items-center justify-center overflow-hidden shrink-0"
                style={
                  isInner
                    ? { boxShadow: `inset 0 0 11px ${preset.color}` }
                    : isEdge
                    ? { borderColor: preset.color, boxShadow: `0 0 8px ${preset.color}` }
                    : isOuter
                    ? { boxShadow: `0 0 12px ${preset.color}` }
                    : undefined
                }
              >
                {isRgb ? (
                  <div
                    className="w-5 h-5 rounded-full"
                    style={{
                      background: 'conic-gradient(#8B5CF6, #3B82F6, #06B6D4, #EC4899, #8B5CF6)',
                      boxShadow: '0 0 10px rgba(139,92,246,0.75)',
                    }}
                  />
                ) : isLens ? (
                  <div
                    className="w-7 h-1.5 rounded-full"
                    style={{
                      backgroundColor: '#FFFFFF',
                      boxShadow: `0 0 10px 2px ${preset.color}`,
                    }}
                  />
                ) : (
                  <div
                    className="w-4 h-4 rounded-full"
                    style={{
                      backgroundColor: isInner ? 'transparent' : preset.color,
                      border: isEdge || isOuter ? `2px solid ${preset.color}` : undefined,
                      opacity: isSoft ? 0.72 : 1,
                      boxShadow: `0 0 ${isSoft ? 14 : 10}px ${isSoft ? 3 : 1}px ${preset.color}`,
                    }}
                  />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold truncate">{preset.name}</div>
                <div className="text-[9px] text-zinc-400 uppercase tracking-wide">{preset.category}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Custom Controls */}
      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-zinc-300 font-medium">Custom Glow Color</span>
          <input
            type="color"
            value={glow.color}
            onChange={(e) => updateGlow({ color: e.target.value, enabled: true })}
            className="h-8 w-20 rounded-lg bg-[#161822] border border-zinc-800 cursor-pointer"
          />
        </div>

        {(
          [
            { key: 'intensity', label: 'Glow Intensity', min: 0, max: 200, unit: '%' },
            { key: 'radius', label: 'Glow Radius', min: 0, max: 80, unit: 'px' },
            { key: 'blurAmount', label: 'Blur Amount', min: 0, max: 60, unit: 'px' },
            { key: 'brightness', label: 'Glow Brightness', min: -50, max: 100, unit: '' },
            { key: 'opacity', label: 'Glow Opacity', min: 0, max: 100, unit: '%' },
          ] as const
        ).map((s) => (
          <div key={s.key} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-zinc-300">{s.label}</span>
              <span className="font-mono-tabular text-zinc-400">
                {glow[s.key]}
                {s.unit}
              </span>
            </div>
            <input
              type="range"
              min={s.min}
              max={s.max}
              value={glow[s.key]}
              onChange={(e) => updateGlow({ [s.key]: Number(e.target.value), enabled: true })}
              className="w-full studio-slider"
            />
          </div>
        ))}

        {/* Glow Animation & Speed */}
        <div className="space-y-1.5">
          <div className="text-xs text-zinc-400">Glow Animation</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(['none', 'pulse', 'breathe', 'strobe', 'rgbCycle', 'flicker'] as GlowAnimationType[]).map(
              (anim) => (
                <button
                  key={anim}
                  type="button"
                  onClick={() => updateGlow({ animation: anim, enabled: true }, true)}
                  className={`min-h-[34px] rounded-lg border text-[11px] capitalize cursor-pointer ${
                    glow.animation === anim
                      ? 'bg-gradient-to-r from-purple-600 to-blue-600 border-transparent text-white font-semibold'
                      : 'bg-[#161822] border-zinc-800 text-zinc-300'
                  }`}
                >
                  {anim}
                </button>
              )
            )}
          </div>
        </div>

        {glow.animation !== 'none' && (
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-zinc-300">Animation Speed</span>
              <span className="font-mono-tabular text-zinc-400">{glow.speed.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={5}
              step={0.1}
              value={glow.speed}
              onChange={(e) => updateGlow({ speed: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>
        )}
      </div>
    </div>
  );
};
