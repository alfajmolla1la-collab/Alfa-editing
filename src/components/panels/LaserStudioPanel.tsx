import React, { useState } from 'react';
import { Crosshair, Diamond, Layers, Plus, Sparkles, Trash2, Zap } from 'lucide-react';
import {
  DEFAULT_LASER_CONFIG,
  LASER_CATEGORIES,
  LASER_PRESETS,
  LaserPresetDef,
  LaserStudioCategory,
} from '../../data/laserPresets';
import { uid } from '../../services/mediaProcessor';
import { LaserBeamConfig, Project, TimelineClip, TrackingTrack } from '../../types/editor';

interface LaserStudioPanelProps {
  project: Project;
  selectedClip: TimelineClip | null;
  currentTime: number;
  onSelectClip: (clipId: string) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
  onAddLaserLayerClip?: (preset: LaserPresetDef) => string;
}

const LaserSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step = 1, unit = '', onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-xs">
      <span className="text-zinc-300 font-medium">{label}</span>
      <span className="font-mono-tabular text-blue-300">
        {Number.isInteger(step) ? Math.round(value) : value.toFixed(2)}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full studio-slider"
    />
  </div>
);

export const LaserStudioPanel: React.FC<LaserStudioPanelProps> = ({
  project,
  selectedClip,
  currentTime,
  onSelectClip,
  onUpdateClip,
  onAddLaserLayerClip,
}) => {
  const [category, setCategory] = useState<LaserStudioCategory>('All');

  const targetClip =
    selectedClip &&
    (selectedClip.type === 'video' ||
      selectedClip.type === 'image' ||
      (selectedClip.type === 'effect' && Boolean(selectedClip.laser)))
      ? selectedClip
      : project.clips.find((c) => c.type === 'effect' && c.laser?.enabled) ??
        project.clips.find((c) => c.type === 'video' || c.type === 'image') ??
        null;

  if (!targetClip) {
    return (
      <p className="text-xs text-zinc-400">
        Import or add a video or photo first to attach Laser FX beams and cutting arcs.
      </p>
    );
  }

  const cfg: LaserBeamConfig = targetClip.laser ?? { ...DEFAULT_LASER_CONFIG };

  const availableTracks: TrackingTrack[] = project.clips.flatMap((c) => c.trackingTracks ?? []);

  const updateLaser = (patch: Partial<LaserBeamConfig>, commit = false) => {
    onUpdateClip(
      targetClip.id,
      (c) => {
        const cur = c.laser ?? { ...DEFAULT_LASER_CONFIG };
        return {
          ...c,
          laser: { ...cur, ...patch },
        };
      },
      commit
    );
  };

  const applyPreset = (preset: LaserPresetDef) => {
    updateLaser(
      {
        enabled: true,
        presetId: preset.id,
        color: preset.defaultColor,
        secondaryColor: preset.secondaryColor,
        thickness: preset.defaultThickness,
        glowIntensity: preset.defaultGlow,
        brightness: preset.defaultBrightness,
        length: preset.defaultLength,
        speed: preset.defaultSpeed,
        angle: preset.defaultAngle,
        cutMode: preset.id === 'laser-cutting' ? true : cfg.cutMode,
      },
      true
    );
  };

  const handleAddKeyframe = () => {
    const localT = Number(Math.max(0, Math.min(targetClip.duration, currentTime - targetClip.startTime)).toFixed(2));
    const existing = cfg.keyframes.find((k) => Math.abs(k.time - localT) < 0.08);
    const nextKfs = existing
      ? cfg.keyframes.map((k) =>
          k.id === existing.id
            ? {
                ...k,
                x: cfg.x,
                y: cfg.y,
                angle: cfg.angle,
                length: cfg.length,
                thickness: cfg.thickness,
                intensity: cfg.brightness,
              }
            : k
        )
      : [
          ...cfg.keyframes,
          {
            id: uid('lkf'),
            time: localT,
            x: cfg.x,
            y: cfg.y,
            angle: cfg.angle,
            length: cfg.length,
            thickness: cfg.thickness,
            intensity: cfg.brightness,
          },
        ];
    updateLaser({ enabled: true, keyframes: nextKfs }, true);
  };

  const visiblePresets = LASER_PRESETS.filter(
    (p) => category === 'All' || p.category === category
  );

  return (
    <div className="space-y-4">
      {/* Header Status & + Timeline Laser Layer */}
      <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Zap className="w-4 h-4 text-blue-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{targetClip.name}</div>
              <div className="text-[10px] text-zinc-400">
                Tap or drag preview canvas to aim emitter
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => updateLaser({ enabled: !cfg.enabled }, true)}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
              cfg.enabled
                ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white'
                : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            {cfg.enabled ? 'Laser ON' : 'Enable'}
          </button>
        </div>

        {onAddLaserLayerClip && (
          <button
            type="button"
            onClick={() => {
              const def = LASER_PRESETS.find((p) => p.id === cfg.presetId) ?? LASER_PRESETS[0];
              const newId = onAddLaserLayerClip(def);
              onSelectClip(newId);
            }}
            className="min-h-[36px] w-full rounded-xl bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/40 text-blue-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>+ Add Laser as Timeline Effect Layer</span>
          </button>
        )}
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {LASER_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 border cursor-pointer ${
              category === cat
                ? 'bg-gradient-to-r from-purple-600 to-blue-600 border-transparent text-white'
                : 'bg-[#161822] border-zinc-800 text-zinc-400 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* 20 Laser Beam Presets Grid */}
      <div className="grid grid-cols-2 gap-2">
        {visiblePresets.map((preset) => {
          const active = cfg.enabled && cfg.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className={`rounded-xl border overflow-hidden text-left bg-[#161822] transition-all cursor-pointer ${
                active ? 'border-blue-400 ring-1 ring-blue-500/60' : 'border-zinc-800 hover:border-zinc-600'
              }`}
            >
              <div
                className="h-10 relative flex items-center px-2.5 overflow-hidden"
                style={{
                  background: `radial-gradient(circle at 20% 50%, ${preset.defaultColor}55, #090A10 75%)`,
                }}
              >
                <div
                  className="w-full h-1 rounded-full"
                  style={{
                    background: `linear-gradient(90deg, #FFFFFF, ${preset.defaultColor}, ${preset.secondaryColor})`,
                    boxShadow: `0 0 10px ${preset.defaultColor}`,
                    transform: `rotate(${Math.max(-18, Math.min(18, preset.defaultAngle * 0.4))}deg)`,
                  }}
                />
              </div>
              <div className="p-2">
                <div className="text-[11px] font-semibold text-white truncate">{preset.name}</div>
                <div className="text-[10px] text-zinc-400 truncate">{preset.description}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Laser Optics, Colors & Position Controls */}
      <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-white flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
            <span>Beam Controls</span>
          </span>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-[10px] text-zinc-400">
              <span>Core</span>
              <input
                type="color"
                value={cfg.color}
                onChange={(e) => updateLaser({ enabled: true, color: e.target.value })}
                className="w-7 h-6 rounded bg-[#0D0E14] border border-zinc-700 cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-1 text-[10px] text-zinc-400">
              <span>Glow</span>
              <input
                type="color"
                value={cfg.secondaryColor || '#FFFFFF'}
                onChange={(e) => updateLaser({ enabled: true, secondaryColor: e.target.value })}
                className="w-7 h-6 rounded bg-[#0D0E14] border border-zinc-700 cursor-pointer"
              />
            </label>
          </div>
        </div>

        <LaserSlider
          label="Origin X"
          value={Math.round(cfg.x * 100)}
          min={-95}
          max={95}
          unit="%"
          onChange={(v) => updateLaser({ enabled: true, x: v / 100 })}
        />
        <LaserSlider
          label="Origin Y"
          value={Math.round(cfg.y * 100)}
          min={-95}
          max={95}
          unit="%"
          onChange={(v) => updateLaser({ enabled: true, y: v / 100 })}
        />
        <LaserSlider
          label="Angle"
          value={cfg.angle}
          min={-180}
          max={180}
          unit="°"
          onChange={(v) => updateLaser({ enabled: true, angle: v })}
        />
        <LaserSlider
          label="Thickness"
          value={cfg.thickness}
          min={2}
          max={60}
          unit="px"
          onChange={(v) => updateLaser({ enabled: true, thickness: v })}
        />
        <LaserSlider
          label="Glow Intensity"
          value={cfg.glowIntensity}
          min={0}
          max={150}
          unit="%"
          onChange={(v) => updateLaser({ enabled: true, glowIntensity: v })}
        />
        <LaserSlider
          label="Brightness"
          value={cfg.brightness}
          min={20}
          max={150}
          unit="%"
          onChange={(v) => updateLaser({ enabled: true, brightness: v })}
        />
        <LaserSlider
          label="Beam Length"
          value={cfg.length}
          min={20}
          max={150}
          unit="%"
          onChange={(v) => updateLaser({ enabled: true, length: v })}
        />
        <LaserSlider
          label="Pulse / Sweep Speed"
          value={cfg.speed}
          min={0.2}
          max={4.0}
          step={0.1}
          unit="x"
          onChange={(v) => updateLaser({ enabled: true, speed: v })}
        />

        <div className="flex items-center justify-between pt-1 border-t border-zinc-800/80">
          <span className="text-xs text-zinc-300">Laser Cutting Sparks Mode</span>
          <button
            type="button"
            onClick={() => updateLaser({ enabled: true, cutMode: !cfg.cutMode }, true)}
            className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
              cfg.cutMode ? 'bg-amber-500/25 border border-amber-500 text-amber-200' : 'bg-zinc-800 text-zinc-400'
            }`}
          >
            {cfg.cutMode ? 'Sparks ON' : 'Off'}
          </button>
        </div>

        {availableTracks.length > 0 && (
          <div className="space-y-1 pt-1 border-t border-zinc-800/80">
            <label className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Crosshair className="w-3 h-3 text-cyan-400" />
              <span>Attach Emitter to Motion Track</span>
            </label>
            <select
              value={cfg.attachTrackId || ''}
              onChange={(e) => updateLaser({ enabled: true, attachTrackId: e.target.value || undefined }, true)}
              className="w-full h-9 rounded-lg bg-[#0D0E14] border border-zinc-800 px-2.5 text-xs text-white"
            >
              <option value="">Manual Origin (Free)</option>
              {availableTracks.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {tr.name} ({tr.points.length} pts)
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Laser Keyframes */}
      <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white flex items-center gap-1.5">
            <Diamond className="w-3.5 h-3.5 text-amber-400" />
            <span>Laser Path Keyframes ({cfg.keyframes.length})</span>
          </span>
          <button
            type="button"
            onClick={handleAddKeyframe}
            className="px-2.5 py-1 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/40 text-[11px] font-semibold text-purple-200 flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Keyframe</span>
          </button>
        </div>

        {cfg.keyframes.length === 0 ? (
          <p className="text-[11px] text-zinc-500">
            Move playhead and tap + Keyframe to animate beam sweeps, angle, and position over time.
          </p>
        ) : (
          <div className="space-y-1.5">
            {[...cfg.keyframes]
              .sort((a, b) => a.time - b.time)
              .map((kf) => (
                <div
                  key={kf.id}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0D0E14] border border-zinc-800 flex items-center justify-between gap-2 text-[11px]"
                >
                  <span className="font-mono-tabular text-amber-400">{kf.time.toFixed(2)}s</span>
                  <span className="text-zinc-400 truncate">
                    ({Math.round(kf.x * 100)}%, {Math.round(kf.y * 100)}%) · {Math.round(kf.angle)}°
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateLaser({ keyframes: cfg.keyframes.filter((k) => k.id !== kf.id) }, true)
                    }
                    className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};
