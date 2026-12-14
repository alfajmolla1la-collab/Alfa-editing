import React from 'react';
import { Maximize2, Monitor, Smartphone, Square } from 'lucide-react';
import { AspectRatio, Project, TimelineClip } from '../../types/editor';

interface CanvasStudioPanelProps {
  project: Project;
  selectedClip: TimelineClip | null;
  onUpdateProject: (updater: (p: Project) => Project) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
  onMatchVideoAspectRatio?: () => void;
}

const ASPECT_PRESETS: Array<{
  id: AspectRatio;
  label: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: '9:16', label: '9:16', sub: 'Reels / Shorts', icon: Smartphone },
  { id: '16:9', label: '16:9', sub: 'YouTube HD', icon: Monitor },
  { id: '1:1', label: '1:1', sub: 'Instagram Square', icon: Square },
  { id: '4:5', label: '4:5', sub: 'Feed Portrait', icon: Smartphone },
  { id: 'custom', label: 'Custom', sub: 'Any W × H', icon: Maximize2 },
];

const CANVAS_BG_COLORS = [
  '#050507',
  '#000000',
  '#FFFFFF',
  '#111827',
  '#1E1B4B',
  '#3B0764',
  '#450A0A',
  '#064E3B',
];

export const CanvasStudioPanel: React.FC<CanvasStudioPanelProps> = ({
  project,
  selectedClip,
  onUpdateProject,
  onUpdateClip,
  onMatchVideoAspectRatio,
}) => {
  const customW = project.customWidth || 1080;
  const customH = project.customHeight || 1350;
  const bg = project.canvasBackground || '#050507';

  return (
    <div className="space-y-4">
      {/* Aspect Ratio Grid */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-300">Canvas Aspect Ratio</span>
          {onMatchVideoAspectRatio && (
            <button
              type="button"
              onClick={onMatchVideoAspectRatio}
              className="text-[11px] font-semibold text-purple-300 hover:text-purple-200 cursor-pointer"
            >
              Match Video
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {ASPECT_PRESETS.map((ap) => {
            const Icon = ap.icon;
            const active = project.aspectRatio === ap.id;
            return (
              <button
                key={ap.id}
                type="button"
                onClick={() =>
                  onUpdateProject((p) => ({
                    ...p,
                    aspectRatio: ap.id,
                    customWidth: p.customWidth || 1080,
                    customHeight: p.customHeight || 1350,
                  }))
                }
                className={`min-h-[54px] p-2 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-br from-purple-600/25 to-blue-600/25 border-purple-500 text-white shadow'
                    : 'bg-[#161822] border-zinc-800 text-zinc-300 hover:border-zinc-600'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-purple-300' : 'text-zinc-400'}`} />
                  <span className="text-xs font-bold">{ap.label}</span>
                </div>
                <span className="text-[10px] text-zinc-400 truncate">{ap.sub}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Canvas Size Inputs */}
      {project.aspectRatio === 'custom' && (
        <div className="p-3 rounded-xl bg-[#161822] border border-purple-500/40 space-y-2.5">
          <div className="text-xs font-semibold text-purple-200">Custom Canvas Dimensions</div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] text-zinc-400 mb-1">Width (px)</label>
              <input
                type="number"
                min={240}
                max={4096}
                step={2}
                value={customW}
                onChange={(e) =>
                  onUpdateProject((p) => ({
                    ...p,
                    aspectRatio: 'custom',
                    customWidth: Math.max(240, Math.min(4096, Number(e.target.value) || 1080)),
                  }))
                }
                className="w-full h-9 px-2.5 rounded-lg bg-[#0B0C11] border border-zinc-700 text-xs font-mono-tabular text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] text-zinc-400 mb-1">Height (px)</label>
              <input
                type="number"
                min={240}
                max={4096}
                step={2}
                value={customH}
                onChange={(e) =>
                  onUpdateProject((p) => ({
                    ...p,
                    aspectRatio: 'custom',
                    customHeight: Math.max(240, Math.min(4096, Number(e.target.value) || 1350)),
                  }))
                }
                className="w-full h-9 px-2.5 rounded-lg bg-[#0B0C11] border border-zinc-700 text-xs font-mono-tabular text-white"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {[
              { label: '2.35:1 Cinema', w: 1920, h: 816 },
              { label: '4:3 Classic', w: 1440, h: 1080 },
              { label: '3:4 Vertical', w: 1080, h: 1440 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() =>
                  onUpdateProject((proj) => ({
                    ...proj,
                    aspectRatio: 'custom',
                    customWidth: p.w,
                    customHeight: p.h,
                  }))
                }
                className="px-2 py-1 rounded-lg bg-[#0B0C11] border border-zinc-700 hover:border-purple-400 text-[10px] text-zinc-300 cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Timeline Frame Rate (30 FPS / 60 FPS) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-300">Timeline Frame Rate</span>
          <span className="text-[11px] font-mono-tabular text-blue-300">{project.fps} FPS</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {([24, 30, 60] as const).map((fpsOpt) => (
            <button
              key={fpsOpt}
              type="button"
              onClick={() => onUpdateProject((p) => ({ ...p, fps: fpsOpt }))}
              className={`min-h-[38px] rounded-xl border text-xs font-semibold font-mono-tabular cursor-pointer ${
                project.fps === fpsOpt
                  ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white border-transparent'
                  : 'bg-[#161822] border-zinc-800 text-zinc-300'
              }`}
            >
              {fpsOpt} FPS
            </button>
          ))}
        </div>
      </div>

      {/* Canvas Background Fill */}
      <div className="space-y-2">
        <span className="text-xs font-semibold text-zinc-300 block">Canvas Background Color</span>
        <div className="flex items-center gap-2 flex-wrap">
          {CANVAS_BG_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onUpdateProject((p) => ({ ...p, canvasBackground: c }))}
              style={{ backgroundColor: c }}
              aria-label={`Canvas background ${c}`}
              className={`w-8 h-8 rounded-full border-2 cursor-pointer transition-transform ${
                bg === c ? 'border-white scale-110 shadow' : 'border-zinc-700'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Selected Clip Fit / Zoom inside Canvas */}
      {selectedClip && (selectedClip.type === 'video' || selectedClip.type === 'image') && (
        <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
          <div className="text-xs font-semibold text-white">Clip Canvas Framing</div>
          <div className="grid grid-cols-2 gap-2">
            {(['fit', 'fill'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() =>
                  onUpdateClip(
                    selectedClip.id,
                    (c) => ({ ...c, transform: { ...c.transform, fitMode: mode } }),
                    true
                  )
                }
                className={`min-h-[36px] rounded-lg border text-xs font-semibold capitalize cursor-pointer ${
                  (selectedClip.transform.fitMode ?? 'fit') === mode
                    ? 'bg-purple-600/25 border-purple-500 text-white'
                    : 'bg-[#0B0C11] border-zinc-800 text-zinc-400'
                }`}
              >
                {mode === 'fit' ? 'Fit Inside' : 'Fill Frame'}
              </button>
            ))}
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300">Canvas Zoom</span>
              <span className="font-mono-tabular text-zinc-400">
                {selectedClip.transform.scale.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.4}
              step={0.02}
              value={selectedClip.transform.scale}
              onChange={(e) =>
                onUpdateClip(selectedClip.id, (c) => ({
                  ...c,
                  transform: { ...c.transform, scale: Number(e.target.value) },
                }))
              }
              className="w-full studio-slider"
            />
          </div>
        </div>
      )}
    </div>
  );
};
