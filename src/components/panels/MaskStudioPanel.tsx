import React from 'react';
import { Diamond, FlipHorizontal2, RotateCcw, Trash2 } from 'lucide-react';
import { DEFAULT_MASK } from '../../data/presets';
import { uid } from '../../services/mediaProcessor';
import { formatTimecode } from '../../services/renderEngine';
import { MaskConfig, MaskKeyframe, MaskShapeId, Project, TimelineClip } from '../../types/editor';

interface MaskStudioPanelProps {
  project: Project;
  targetClip: TimelineClip | null;
  currentTime: number;
  onSelectClip: (clipId: string) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
  onSeek: (time: number) => void;
}

const MASK_SHAPES: Array<{ id: MaskShapeId; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'circle', label: 'Circle' },
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'linear', label: 'Linear' },
  { id: 'mirror', label: 'Mirror' },
  { id: 'split', label: 'Split' },
  { id: 'heart', label: 'Heart' },
  { id: 'star', label: 'Star' },
  { id: 'custom', label: 'Custom' },
];

const MaskThumbnailSvg: React.FC<{ shape: MaskShapeId; active: boolean }> = ({ shape, active }) => {
  const stroke = active ? '#C084FC' : '#94A3B8';
  const fill = active ? 'rgba(139, 92, 246, 0.32)' : 'rgba(148, 163, 184, 0.16)';

  return (
    <svg viewBox="0 0 36 28" className="w-9 h-7 shrink-0">
      <rect x="2" y="2" width="32" height="24" rx="4" fill="#090A10" stroke="#27272A" strokeWidth="1.2" />
      {shape === 'none' && (
        <line x1="8" y1="20" x2="28" y2="8" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
      )}
      {shape === 'circle' && (
        <circle cx="18" cy="14" r="8" fill={fill} stroke={stroke} strokeWidth="1.6" />
      )}
      {shape === 'rectangle' && (
        <rect x="8" y="7" width="20" height="14" rx="2" fill={fill} stroke={stroke} strokeWidth="1.6" />
      )}
      {shape === 'linear' && (
        <>
          <rect x="3" y="3" width="30" height="11" rx="2" fill={fill} />
          <line x1="5" y1="14" x2="31" y2="14" stroke={stroke} strokeWidth="1.6" />
        </>
      )}
      {shape === 'mirror' && (
        <>
          <rect x="6" y="9" width="24" height="10" rx="1.5" fill={fill} stroke={stroke} strokeWidth="1.5" />
          <line x1="6" y1="9" x2="30" y2="9" stroke={stroke} strokeWidth="1.2" strokeDasharray="2 2" />
        </>
      )}
      {shape === 'split' && (
        <>
          <rect x="3" y="3" width="15" height="22" rx="2" fill={fill} />
          <line x1="18" y1="4" x2="18" y2="24" stroke={stroke} strokeWidth="1.6" />
        </>
      )}
      {shape === 'heart' && (
        <path
          d="M18 22 C18 22 9 16.2 9 11.4 C9 8.8 11.1 7 13.5 7 C15.2 7 16.9 8 18 9.6 C19.1 8 20.8 7 22.5 7 C24.9 7 27 8.8 27 11.4 C27 16.2 18 22 18 22 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
      {shape === 'star' && (
        <polygon
          points="18,5 20.8,11 27.3,11.8 22.5,16.3 23.7,22.8 18,19.6 12.3,22.8 13.5,16.3 8.7,11.8 15.2,11"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}
      {shape === 'custom' && (
        <polygon
          points="18,5.5 25.5,9.8 25.5,18.2 18,22.5 10.5,18.2 10.5,9.8"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

export const MaskStudioPanel: React.FC<MaskStudioPanelProps> = ({
  project,
  targetClip,
  currentTime,
  onSelectClip,
  onUpdateClip,
  onSeek,
}) => {
  const visualClips = project.clips.filter((c) => c.type === 'video' || c.type === 'image');
  const clip =
    targetClip && (targetClip.type === 'video' || targetClip.type === 'image')
      ? targetClip
      : visualClips[0] ?? null;

  if (!clip) {
    return (
      <p className="text-xs text-zinc-400">
        Add a video or photo clip first to configure Mask Studio shapes and keyframes.
      </p>
    );
  }

  const mask: MaskConfig = { ...DEFAULT_MASK, ...clip.mask };
  const rotation = mask.rotation ?? 0;
  const centerX = mask.centerX ?? 0;
  const centerY = mask.centerY ?? 0;
  const customSides = mask.customSides ?? 6;
  const customStar = Boolean(mask.customStar);
  const keyframes = mask.keyframes ?? [];
  const localTime = Math.max(0, Math.min(clip.duration, currentTime - clip.startTime));

  const updateMask = (patch: Partial<MaskConfig>, commit = false) => {
    onUpdateClip(
      clip.id,
      (c) => ({
        ...c,
        mask: { ...DEFAULT_MASK, ...c.mask, ...patch },
      }),
      commit
    );
  };

  const handleAddOrUpdateKeyframe = () => {
    const nextKf: MaskKeyframe = {
      id: uid('mkf'),
      time: Number(localTime.toFixed(2)),
      centerX,
      centerY,
      size: mask.size,
      rotation,
      feather: mask.feather,
    };

    onUpdateClip(
      clip.id,
      (c) => {
        const curMask = { ...DEFAULT_MASK, ...c.mask };
        const curKfs = curMask.keyframes ?? [];
        const existing = curKfs.find((k) => Math.abs(k.time - localTime) < 0.08);
        const updated = existing
          ? curKfs.map((k) => (k.id === existing.id ? { ...nextKf, id: existing.id } : k))
          : [...curKfs, nextKf];
        return {
          ...c,
          mask: {
            ...curMask,
            keyframes: updated.sort((a, b) => a.time - b.time),
          },
        };
      },
      true
    );
  };

  return (
    <div className="space-y-4">
      {/* Layer Switcher */}
      {visualClips.length > 1 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-zinc-400">Target Clip</div>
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
                {vc.name.slice(0, 16)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Shape Picker Grid */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-300">Mask Shape</span>
          <button
            type="button"
            onClick={() => updateMask({ ...DEFAULT_MASK, keyframes: [] }, true)}
            className="text-[11px] text-purple-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {MASK_SHAPES.map((s) => {
            const active = mask.shape === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => updateMask({ shape: s.id }, true)}
                className={`min-h-[58px] p-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                  active
                    ? 'bg-purple-500/20 border-purple-500 text-white'
                    : 'bg-[#161822] border-zinc-800 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <MaskThumbnailSvg shape={s.id} active={active} />
                <span className="text-[11px] font-medium">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Shape Geometry Options */}
      {mask.shape === 'custom' && (
        <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-zinc-300 font-medium">Custom Geometry</span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => updateMask({ customStar: false }, true)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                  !customStar
                    ? 'bg-purple-600 text-white'
                    : 'bg-[#0D0E14] border border-zinc-800 text-zinc-400'
                }`}
              >
                Polygon
              </button>
              <button
                type="button"
                onClick={() => updateMask({ customStar: true }, true)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                  customStar
                    ? 'bg-purple-600 text-white'
                    : 'bg-[#0D0E14] border border-zinc-800 text-zinc-400'
                }`}
              >
                Starburst
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-zinc-300">Polygon Sides</span>
              <span className="font-mono-tabular text-zinc-400">{customSides}</span>
            </div>
            <input
              type="range"
              min={3}
              max={12}
              step={1}
              value={customSides}
              onChange={(e) => updateMask({ customSides: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>
        </div>
      )}

      {/* Mask Transform & Feather Sliders */}
      <div className="space-y-3">
        {[
          { key: 'size', label: 'Mask Size', min: 10, max: 100, step: 1, val: mask.size, unit: '%' },
          { key: 'feather', label: 'Feather Softness', min: 0, max: 100, step: 1, val: mask.feather, unit: '%' },
          { key: 'rotation', label: 'Mask Rotation', min: -180, max: 180, step: 1, val: rotation, unit: '°' },
          { key: 'centerX', label: 'Position X', min: -100, max: 100, step: 1, val: Math.round(centerX * 100), unit: '%' },
          { key: 'centerY', label: 'Position Y', min: -100, max: 100, step: 1, val: Math.round(centerY * 100), unit: '%' },
          { key: 'blurAmount', label: 'Gaussian Blur', min: 0, max: 40, step: 1, val: mask.blurAmount, unit: 'px' },
        ].map((item) => (
          <div key={item.key} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-zinc-300">{item.label}</span>
              <span className="font-mono-tabular text-zinc-400">
                {item.val}
                {item.unit}
              </span>
            </div>
            <input
              type="range"
              min={item.min}
              max={item.max}
              step={item.step}
              value={item.val}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (item.key === 'centerX') updateMask({ centerX: n / 100 });
                else if (item.key === 'centerY') updateMask({ centerY: n / 100 });
                else updateMask({ [item.key]: n } as Partial<MaskConfig>);
              }}
              className="w-full studio-slider"
            />
          </div>
        ))}
      </div>

      {/* Invert Mask Button */}
      <button
        type="button"
        onClick={() => updateMask({ invert: !mask.invert }, true)}
        className={`min-h-[42px] w-full rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
          mask.invert
            ? 'bg-gradient-to-r from-purple-600 to-blue-600 border-transparent text-white'
            : 'bg-[#161822] border-zinc-800 text-zinc-200 hover:border-zinc-700'
        }`}
      >
        <FlipHorizontal2 className="w-4 h-4" />
        <span>{mask.invert ? 'Invert Mask: ON' : 'Invert Mask'}</span>
      </button>

      {/* Animated Mask Keyframes */}
      <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-200 font-semibold">Animated Mask Keyframes</span>
          <span className="font-mono-tabular text-purple-400">{keyframes.length} keys</span>
        </div>
        <button
          type="button"
          disabled={mask.shape === 'none'}
          onClick={handleAddOrUpdateKeyframe}
          className="min-h-[40px] w-full px-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 disabled:opacity-45 text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Diamond className="w-3.5 h-3.5" />
          <span>Add Keyframe @ {formatTimecode(localTime)}</span>
        </button>

        {keyframes.length > 0 && (
          <div className="space-y-1.5 max-h-36 overflow-y-auto pt-1">
            {[...keyframes]
              .sort((a, b) => a.time - b.time)
              .map((kf) => (
                <div
                  key={kf.id}
                  className="p-2 rounded-lg bg-[#0D0E14] border border-zinc-800 flex items-center justify-between gap-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onSeek(clip.startTime + kf.time)}
                    className="font-mono-tabular text-amber-400 hover:underline cursor-pointer"
                  >
                    {kf.time.toFixed(2)}s
                  </button>
                  <span className="text-[11px] text-zinc-400 truncate">
                    {kf.size}% · {kf.rotation}° · ({Math.round(kf.centerX * 100)}, {Math.round(kf.centerY * 100)})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateMask(
                        { keyframes: keyframes.filter((item) => item.id !== kf.id) },
                        true
                      )
                    }
                    className="p-1 text-zinc-400 hover:text-rose-400 cursor-pointer"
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
