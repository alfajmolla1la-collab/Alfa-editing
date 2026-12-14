import React from 'react';
import { Columns2, RotateCcw, Sparkles } from 'lucide-react';
import { DEFAULT_COLOR_GRADE } from '../../data/presets';
import { Project, TimelineClip } from '../../types/editor';

interface EnhanceStudioPanelProps {
  project: Project;
  targetClip: TimelineClip | null;
  beforeAfterSplit: number | null;
  onBeforeAfterChange: (val: number | null) => void;
  onSelectClip: (clipId: string) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
}

export const EnhanceStudioPanel: React.FC<EnhanceStudioPanelProps> = ({
  project,
  targetClip,
  beforeAfterSplit,
  onBeforeAfterChange,
  onSelectClip,
  onUpdateClip,
}) => {
  const visualClips = project.clips.filter((c) => c.type === 'video' || c.type === 'image');
  const clip =
    targetClip && (targetClip.type === 'video' || targetClip.type === 'image')
      ? targetClip
      : visualClips[0] ?? null;

  if (!clip) {
    return (
      <p className="text-xs text-zinc-400">
        Add a video or photo clip first to use Video Enhance Studio.
      </p>
    );
  }

  const grade = { ...DEFAULT_COLOR_GRADE, ...clip.colorGrade };

  const applyOneTap4kUpscale = () => {
    onUpdateClip(
      clip.id,
      (c) => ({
        ...c,
        aiEnhance: 85,
        hdrBoost: 45,
        colorGrade: {
          ...DEFAULT_COLOR_GRADE,
          ...c.colorGrade,
          sharpen: 44,
          denoise: 28,
          contrast: 14,
          saturation: 12,
          highlights: -14,
          shadows: 14,
        },
      }),
      true
    );
    if (beforeAfterSplit === null) {
      onBeforeAfterChange(0.5);
    }
  };

  const resetEnhance = () => {
    onUpdateClip(
      clip.id,
      (c) => ({
        ...c,
        aiEnhance: 0,
        hdrBoost: 0,
        stabilization: 0,
        colorGrade: { ...DEFAULT_COLOR_GRADE },
      }),
      true
    );
  };

  return (
    <div className="space-y-4">
      {/* Layer Switcher */}
      {visualClips.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {visualClips.slice(0, 8).map((vc) => (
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
              {vc.name.slice(0, 15)}
            </button>
          ))}
        </div>
      )}

      {/* AI Upscale One-Tap + Before/After */}
      <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-400" />
            <div>
              <div className="text-xs font-semibold text-white">AI Video Enhance</div>
              <div className="text-[10px] text-zinc-400">4K Clarity · Denoise · HDR Tone</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onBeforeAfterChange(beforeAfterSplit === null ? 0.5 : null)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border flex items-center gap-1 cursor-pointer ${
                beforeAfterSplit !== null
                  ? 'bg-blue-500/20 border-blue-500 text-blue-200'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-300'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>Before/After</span>
            </button>
            <button
              type="button"
              onClick={resetEnhance}
              title="Reset Enhance"
              className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={applyOneTap4kUpscale}
          className="min-h-[42px] w-full rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:brightness-110 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>One-Tap 4K AI Upscale & Enhance</span>
        </button>

        {beforeAfterSplit !== null && (
          <div className="pt-1 space-y-1">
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
      </div>

      {/* Precision Enhancement Controls */}
      <div className="space-y-3">
        {(
          [
            {
              label: 'AI Upscale Clarity',
              val: clip.aiEnhance ?? 0,
              min: 0,
              max: 100,
              unit: '%',
              onChange: (v: number) => onUpdateClip(clip.id, (c) => ({ ...c, aiEnhance: v })),
            },
            {
              label: 'Video Sharpness',
              val: grade.sharpen,
              min: 0,
              max: 100,
              unit: '%',
              onChange: (v: number) =>
                onUpdateClip(clip.id, (c) => ({ ...c, colorGrade: { ...c.colorGrade, sharpen: v } })),
            },
            {
              label: 'Visual Noise Reduction',
              val: grade.denoise ?? 0,
              min: 0,
              max: 100,
              unit: '%',
              onChange: (v: number) =>
                onUpdateClip(clip.id, (c) => ({ ...c, colorGrade: { ...c.colorGrade, denoise: v } })),
            },
            {
              label: 'HDR Dynamic Boost',
              val: clip.hdrBoost ?? 0,
              min: 0,
              max: 100,
              unit: '%',
              onChange: (v: number) => onUpdateClip(clip.id, (c) => ({ ...c, hdrBoost: v })),
            },
            {
              label: 'Stabilization',
              val: clip.stabilization ?? 0,
              min: 0,
              max: 100,
              unit: '%',
              onChange: (v: number) => onUpdateClip(clip.id, (c) => ({ ...c, stabilization: v })),
            },
            {
              label: 'Brightness',
              val: grade.brightness,
              min: -100,
              max: 100,
              unit: '',
              onChange: (v: number) =>
                onUpdateClip(clip.id, (c) => ({ ...c, colorGrade: { ...c.colorGrade, brightness: v } })),
            },
            {
              label: 'Contrast',
              val: grade.contrast,
              min: -100,
              max: 100,
              unit: '',
              onChange: (v: number) =>
                onUpdateClip(clip.id, (c) => ({ ...c, colorGrade: { ...c.colorGrade, contrast: v } })),
            },
            {
              label: 'Saturation',
              val: grade.saturation,
              min: -100,
              max: 100,
              unit: '',
              onChange: (v: number) =>
                onUpdateClip(clip.id, (c) => ({ ...c, colorGrade: { ...c.colorGrade, saturation: v } })),
            },
            {
              label: 'Exposure',
              val: grade.exposure,
              min: -100,
              max: 100,
              unit: '',
              onChange: (v: number) =>
                onUpdateClip(clip.id, (c) => ({ ...c, colorGrade: { ...c.colorGrade, exposure: v } })),
            },
            {
              label: 'Highlights',
              val: grade.highlights ?? 0,
              min: -100,
              max: 100,
              unit: '',
              onChange: (v: number) =>
                onUpdateClip(clip.id, (c) => ({ ...c, colorGrade: { ...c.colorGrade, highlights: v } })),
            },
            {
              label: 'Shadows',
              val: grade.shadows ?? 0,
              min: -100,
              max: 100,
              unit: '',
              onChange: (v: number) =>
                onUpdateClip(clip.id, (c) => ({ ...c, colorGrade: { ...c.colorGrade, shadows: v } })),
            },
            {
              label: 'Temperature',
              val: grade.temperature,
              min: -100,
              max: 100,
              unit: '',
              onChange: (v: number) =>
                onUpdateClip(clip.id, (c) => ({ ...c, colorGrade: { ...c.colorGrade, temperature: v } })),
            },
          ] as const
        ).map((s) => (
          <div key={s.label} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-zinc-300">{s.label}</span>
              <span className="font-mono-tabular text-zinc-400">
                {s.val}
                {s.unit}
              </span>
            </div>
            <input
              type="range"
              min={s.min}
              max={s.max}
              value={s.val}
              onChange={(e) => s.onChange(Number(e.target.value))}
              className="w-full studio-slider"
            />
          </div>
        ))}
      </div>
    </div>
  );
};
