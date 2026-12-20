import React from 'react';
import {
  Play,
  RotateCcw,
  Home,
  Volume2,
  VolumeX,
  Music,
  Crosshair,
  Cpu,
  Gauge,
  Zap,
  Sparkles,
} from 'lucide-react';
import {
  BallSpeedMode,
  CueEffectStyle,
  GameSettings,
  GraphicsQuality,
  TableThemeId,
} from '../../types/pool';
import { BALL_SPEED_CONFIGS, TABLE_THEMES } from '../../game/poolConstants';
import { CUE_EFFECT_META } from '../../game/poolEffects';

interface PauseSettingsModalProps {
  settings: GameSettings;
  isInMatch: boolean;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

const QUALITY_OPTIONS: { id: GraphicsQuality; label: string; hint: string }[] = [
  { id: 'fallback', label: 'Low', hint: 'Mali-G57 safe' },
  { id: 'balanced', label: 'Medium', hint: '60 FPS smooth' },
  { id: 'high', label: 'High', hint: 'Full 3D sheen' },
];

const SPEED_OPTIONS: BallSpeedMode[] = ['slow', 'normal', 'fast'];
const EFFECT_OPTIONS: CueEffectStyle[] = [
  'auto',
  'fire',
  'lightning',
  'golden',
  'diamond',
  'neon',
  'rainbow',
  'crown',
];

export const PauseSettingsModal: React.FC<PauseSettingsModalProps> = ({
  settings,
  isInMatch,
  onUpdateSettings,
  onResume,
  onRestart,
  onMainMenu,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2.5 sm:p-3">
      <div className="w-full max-w-[560px] max-h-[92vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0e1424]/98 text-white shadow-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-['Outfit'] text-xl font-black tracking-tight">
              {isInMatch ? 'Match Settings & Pause' : 'Game Settings'}
            </h2>
            <p className="text-[11px] text-white/55">
              Adjust ball speed, cue power force, table felt, audio & graphics live
            </p>
          </div>
          <button
            type="button"
            onClick={onResume}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-400 text-[#04140d] font-black text-xs active:scale-95 transition"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isInMatch ? 'Resume' : 'Done'}
          </button>
        </div>

        {/* Ball Speed Mode Control */}
        <div className="mb-3 rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5" /> Ball Speed
            </span>
            <span className="text-[10px] font-mono text-white/60">
              {BALL_SPEED_CONFIGS[settings.ballSpeed].shortLabel} Controlled Roll
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {SPEED_OPTIONS.map((id) => {
              const cfg = BALL_SPEED_CONFIGS[id];
              const active = settings.ballSpeed === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onUpdateSettings({ ballSpeed: id })}
                  className={`py-1.5 px-1 rounded-lg text-[10px] font-extrabold border transition active:scale-95 ${
                    active
                      ? 'bg-amber-400 text-[#1e1202] border-yellow-200'
                      : 'bg-white/5 text-white/70 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div>{cfg.label}</div>
                  <div className="text-[8px] opacity-75">{cfg.shortLabel}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Cue Power Force (1% to 100%) */}
        <div className="mb-3 rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5" /> Cue Power Force Limit
            </span>
            <span className="font-mono text-xs font-black text-amber-300">
              {settings.cuePowerPercent}%
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={100}
            step={1}
            value={settings.cuePowerPercent}
            onChange={(e) => onUpdateSettings({ cuePowerPercent: Number(e.target.value) })}
            className="w-full accent-emerald-400 cursor-pointer"
          />
          <div className="flex justify-between text-[9px] text-white/45 mt-0.5">
            <span>1% Soft Touch</span>
            <span>50% Medium</span>
            <span>100% Max Power</span>
          </div>
        </div>

        {/* Aim Sensitivity Slider (0.25x to 2.0x) */}
        <div className="mb-3 rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1">
              <Crosshair className="w-3.5 h-3.5" /> Aim Sensitivity (Wheel & Touch)
            </span>
            <span className="font-mono text-xs font-black text-sky-200">
              {(settings.aimSensitivity ?? 1).toFixed(2)}×
            </span>
          </div>
          <input
            type="range"
            min={0.25}
            max={2.0}
            step={0.05}
            value={settings.aimSensitivity ?? 1}
            onChange={(e) => onUpdateSettings({ aimSensitivity: Number(e.target.value) })}
            className="w-full accent-sky-400 cursor-pointer"
          />
          <div className="flex justify-between text-[9px] text-white/45 mt-0.5">
            <span>0.25× Ultra Fine</span>
            <span>1.0× Balanced</span>
            <span>2.0× Fast Turn</span>
          </div>
        </div>

        {/* Audio & Guide toggles */}
        <div className="grid grid-cols-3 gap-2 mb-3">
          <button
            type="button"
            onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
            className={`flex flex-col items-center gap-1 py-2 px-2 rounded-xl border text-[10px] font-bold transition ${
              settings.soundEnabled
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                : 'bg-white/[0.04] border-white/10 text-white/55'
            }`}
          >
            {settings.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            SFX {settings.soundEnabled ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={() => onUpdateSettings({ musicEnabled: !settings.musicEnabled })}
            className={`flex flex-col items-center gap-1 py-2 px-2 rounded-xl border text-[10px] font-bold transition ${
              settings.musicEnabled
                ? 'bg-amber-400/20 border-amber-300/60 text-amber-200'
                : 'bg-white/[0.04] border-white/10 text-white/55'
            }`}
          >
            <Music className="w-4 h-4" />
            Music {settings.musicEnabled ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={() => onUpdateSettings({ showAimGuide: !settings.showAimGuide })}
            className={`flex flex-col items-center gap-1 py-2 px-2 rounded-xl border text-[10px] font-bold transition ${
              settings.showAimGuide
                ? 'bg-sky-400/20 border-sky-300/60 text-sky-200'
                : 'bg-white/[0.04] border-white/10 text-white/55'
            }`}
          >
            <Crosshair className="w-4 h-4" />
            Aim Line {settings.showAimGuide ? 'On' : 'Off'}
          </button>
        </div>

        {/* Cue Animation & Visual Effects Controls */}
        <div className="mb-3 rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-fuchsia-300 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Cue Animations & FX
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ animationsEnabled: !(settings.animationsEnabled ?? true) })
              }
              className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black border transition ${
                (settings.animationsEnabled ?? true)
                  ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                  : 'bg-white/5 border-white/15 text-white/55'
              }`}
            >
              {(settings.animationsEnabled ?? true) ? 'Effects ON' : 'Effects OFF'}
            </button>
          </div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[9px] font-bold uppercase text-white/60 w-20 shrink-0">
              Intensity
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={settings.effectIntensity ?? 85}
              disabled={!(settings.animationsEnabled ?? true)}
              onChange={(e) => onUpdateSettings({ effectIntensity: Number(e.target.value) })}
              className="flex-1 accent-fuchsia-400 cursor-pointer disabled:opacity-40"
            />
            <span className="font-mono text-[10px] font-black text-fuchsia-200 w-9 text-right">
              {settings.effectIntensity ?? 85}%
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {EFFECT_OPTIONS.map((fx) => {
              const meta = CUE_EFFECT_META[fx];
              const active = (settings.cueEffectOverride ?? 'auto') === fx;
              return (
                <button
                  key={fx}
                  type="button"
                  onClick={() => onUpdateSettings({ cueEffectOverride: fx })}
                  className={`py-1 px-1 rounded-lg text-[9px] font-extrabold border transition ${
                    active
                      ? 'bg-fuchsia-500/30 border-fuchsia-300 text-white'
                      : 'bg-white/[0.04] border-white/10 text-white/60 hover:bg-white/[0.08]'
                  }`}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Table theme & Graphics mode */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-white/50 mb-1">
              Table Felt
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(Object.keys(TABLE_THEMES) as TableThemeId[]).map((tid) => {
                const t = TABLE_THEMES[tid];
                const active = settings.tableTheme === tid;
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => onUpdateSettings({ tableTheme: tid })}
                    className={`py-1.5 px-1 rounded-lg text-[9px] font-bold border transition ${
                      active
                        ? 'border-emerald-400 bg-white/10 text-white'
                        : 'border-white/10 bg-white/[0.04] text-white/65'
                    }`}
                  >
                    {t.label.split(' ')[1] || t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-white/50 mb-1 flex items-center gap-1">
              <Cpu className="w-3 h-3" /> Graphics (OpenGL ES)
            </div>
            <div className="grid grid-cols-3 gap-1">
              {QUALITY_OPTIONS.map((q) => {
                const active = settings.graphicsQuality === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onUpdateSettings({ graphicsQuality: q.id })}
                    className={`py-1 px-1 rounded-lg border text-center transition ${
                      active
                        ? 'bg-sky-400/20 border-sky-300 text-sky-100'
                        : 'bg-white/[0.04] border-white/10 text-white/65'
                    }`}
                  >
                    <div className="text-[9px] font-bold">{q.label}</div>
                    <div className="text-[7px] opacity-65">{q.hint}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Action buttons */}
        {isInMatch && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold active:scale-95 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restart Rack
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/35 text-rose-200 text-xs font-bold active:scale-95 transition"
            >
              <Home className="w-3.5 h-3.5" />
              Back to Lobby
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
