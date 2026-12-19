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
} from 'lucide-react';
import { GameSettings, GraphicsQuality, TableThemeId } from '../../types/pool';
import { TABLE_THEMES } from '../../game/poolConstants';

interface PauseSettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

const QUALITY_OPTIONS: { id: GraphicsQuality; label: string; hint: string }[] = [
  { id: 'high', label: 'High 3D', hint: 'Grain & shadows' },
  { id: 'balanced', label: 'Balanced', hint: '60 FPS smooth' },
  { id: 'fallback', label: 'Low Fallback', hint: 'Best for Mali-G57' },
];

export const PauseSettingsModal: React.FC<PauseSettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onResume,
  onRestart,
  onMainMenu,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-3">
      <div className="w-full max-w-[540px] max-h-[92vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0a1612]/96 text-white shadow-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-['Outfit'] text-xl font-extrabold tracking-tight">
              Match Paused
            </h2>
            <p className="text-[11px] text-white/50">Settings apply instantly to the table</p>
          </div>
          <button
            type="button"
            onClick={onResume}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-400 text-[#04140d] font-bold text-xs active:scale-95 transition"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Resume
          </button>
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

        {/* Player names */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
              Player 1 Name
            </span>
            <input
              type="text"
              maxLength={14}
              value={settings.player1Name}
              onChange={(e) => onUpdateSettings({ player1Name: e.target.value })}
              className="mt-1 w-full rounded-lg bg-white/[0.07] border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
            />
          </label>
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
              {settings.mode === 'local_2p' ? 'Player 2 Name' : 'Opponent Label'}
            </span>
            <input
              type="text"
              maxLength={14}
              value={settings.player2Name}
              onChange={(e) => onUpdateSettings({ player2Name: e.target.value })}
              className="mt-1 w-full rounded-lg bg-white/[0.07] border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
            />
          </label>
        </div>

        {/* Table theme */}
        <div className="mb-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/50 mb-1.5">
            Table Felt
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(Object.keys(TABLE_THEMES) as TableThemeId[]).map((tid) => {
              const t = TABLE_THEMES[tid];
              const active = settings.tableTheme === tid;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => onUpdateSettings({ tableTheme: tid })}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[10px] font-bold border transition ${
                    active
                      ? 'border-emerald-400 bg-white/10 text-white'
                      : 'border-white/10 bg-white/[0.04] text-white/65'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: t.feltCenter }}
                  />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Graphics mode */}
        <div className="mb-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/50 mb-1.5 flex items-center gap-1">
            <Cpu className="w-3 h-3" />
            Graphics Mode
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {QUALITY_OPTIONS.map((q) => {
              const active = settings.graphicsQuality === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onUpdateSettings({ graphicsQuality: q.id })}
                  className={`py-1.5 px-2 rounded-lg border text-center transition ${
                    active
                      ? 'bg-sky-400/20 border-sky-300 text-sky-100'
                      : 'bg-white/[0.04] border-white/10 text-white/65'
                  }`}
                >
                  <div className="text-[10px] font-bold">{q.label}</div>
                  <div className="text-[8px] opacity-65">{q.hint}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Action buttons */}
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
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
