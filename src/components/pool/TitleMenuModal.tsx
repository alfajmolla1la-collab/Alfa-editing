import React from 'react';
import { Play, Trophy, Users, Bot, Target, WifiOff, Cpu } from 'lucide-react';
import {
  AiDifficulty,
  GameMode,
  GameSettings,
  GraphicsQuality,
  PlayerStats,
  TableThemeId,
} from '../../types/pool';
import { TABLE_THEMES } from '../../game/poolConstants';

interface TitleMenuModalProps {
  settings: GameSettings;
  stats: PlayerStats;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onStartMatch: () => void;
}

const MODE_OPTIONS: { id: GameMode; label: string; icon: React.ReactNode }[] = [
  { id: 'vs_ai', label: 'vs AI', icon: <Bot className="w-3.5 h-3.5" /> },
  { id: 'local_2p', label: '2P Local', icon: <Users className="w-3.5 h-3.5" /> },
  { id: 'practice', label: 'Practice', icon: <Target className="w-3.5 h-3.5" /> },
  { id: 'offline', label: 'Offline', icon: <WifiOff className="w-3.5 h-3.5" /> },
];

const DIFFICULTY_OPTIONS: { id: AiDifficulty; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];

const QUALITY_OPTIONS: { id: GraphicsQuality; label: string }[] = [
  { id: 'high', label: 'High 3D' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'fallback', label: 'Low Fallback' },
];

export const TitleMenuModal: React.FC<TitleMenuModalProps> = ({
  settings,
  stats,
  onUpdateSettings,
  onStartMatch,
}) => {
  const showAiDifficulty = settings.mode === 'vs_ai' || settings.mode === 'offline';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-[3px] p-2.5 sm:p-4">
      <div className="w-full max-w-[740px] max-h-[94vh] overflow-y-auto rounded-2xl border border-emerald-400/25 bg-[#08130f]/92 shadow-[0_24px_60px_rgba(0,0,0,0.75)] text-white p-3.5 sm:p-5">
        <div className="grid grid-cols-1 md:grid-cols-[1.05fr_1.15fr] gap-4 items-center">
          {/* Left brand hero & profile stats */}
          <div className="flex flex-col items-center md:items-start text-center md:text-left">
            <div className="flex items-center gap-3 mb-2.5">
              <img
                src="/assets/pool/alfaj-logo.png"
                alt="ALFAJ 8 Ball Pool"
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover ring-2 ring-emerald-400/40 shadow-lg"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
              <div>
                <h1 className="font-['Outfit'] text-2xl sm:text-3xl font-extrabold tracking-tight leading-none">
                  ALFAJ <span className="text-emerald-400">8 BALL</span>
                </h1>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/85 mt-0.5">
                  Pool Championship
                </p>
              </div>
            </div>

            <p className="text-xs text-white/65 max-w-xs mb-3 leading-relaxed">
              Full 8-ball rules with 3D-shaded rolling physics, cue spin English, smart AI turns, and smooth pull-back power control.
            </p>

            {/* Stats grid */}
            <div className="grid grid-cols-4 gap-1.5 w-full mb-3.5">
              <div className="rounded-xl bg-white/[0.05] border border-white/10 py-1.5 px-2 text-center">
                <div className="text-sm font-bold font-mono text-emerald-300">{stats.wins}</div>
                <div className="text-[9px] uppercase tracking-wider text-white/50">Wins</div>
              </div>
              <div className="rounded-xl bg-white/[0.05] border border-white/10 py-1.5 px-2 text-center">
                <div className="text-sm font-bold font-mono text-white">{stats.matchesPlayed}</div>
                <div className="text-[9px] uppercase tracking-wider text-white/50">Played</div>
              </div>
              <div className="rounded-xl bg-white/[0.05] border border-white/10 py-1.5 px-2 text-center">
                <div className="text-sm font-bold font-mono text-amber-300">{stats.ballsPocketed}</div>
                <div className="text-[9px] uppercase tracking-wider text-white/50">Potted</div>
              </div>
              <div className="rounded-xl bg-white/[0.05] border border-white/10 py-1.5 px-2 text-center">
                <div className="text-sm font-bold font-mono text-sky-300">{stats.bestStreak}</div>
                <div className="text-[9px] uppercase tracking-wider text-white/50">Streak</div>
              </div>
            </div>

            <button
              type="button"
              onClick={onStartMatch}
              className="w-full flex items-center justify-center gap-2 py-3 px-6 rounded-xl font-['Outfit'] text-base font-extrabold tracking-wide text-[#04140d] bg-gradient-to-r from-emerald-400 via-green-400 to-emerald-300 hover:brightness-110 active:scale-[0.98] transition shadow-[0_0_24px_rgba(34,197,94,0.4)]"
            >
              <Play className="w-5 h-5 fill-current" />
              Play Match
            </button>
            <div className="mt-2 flex items-center gap-1.5 text-[10px] text-white/45">
              <Trophy className="w-3 h-3 text-amber-400/80" />
              <span>Drag felt to aim · Pull left cue bar to shoot</span>
            </div>
          </div>

          {/* Right compact configuration selectors */}
          <div className="flex flex-col gap-2.5 bg-black/30 rounded-xl border border-white/10 p-3">
            {/* Game Mode */}
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/55 mb-1.5">
                Game Mode
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {MODE_OPTIONS.map((m) => {
                  const active = settings.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onUpdateSettings({ mode: m.id })}
                      className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-lg text-[10px] font-bold border transition active:scale-95 ${
                        active
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.2)]'
                          : 'bg-white/[0.04] border-white/10 text-white/70 hover:bg-white/[0.08]'
                      }`}
                    >
                      {m.icon}
                      <span className="truncate">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* AI Difficulty */}
            {showAiDifficulty && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/55 mb-1.5">
                  AI Difficulty
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {DIFFICULTY_OPTIONS.map((d) => {
                    const active = settings.aiDifficulty === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => onUpdateSettings({ aiDifficulty: d.id })}
                        className={`py-1.5 rounded-lg text-[11px] font-bold border transition active:scale-95 ${
                          active
                            ? 'bg-amber-400/20 border-amber-300 text-amber-200'
                            : 'bg-white/[0.04] border-white/10 text-white/70 hover:bg-white/[0.08]'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Table Felt Theme */}
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/55 mb-1.5">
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
                      className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[10px] font-bold border transition active:scale-95 ${
                        active
                          ? 'border-emerald-400 bg-white/10 text-white'
                          : 'border-white/10 bg-white/[0.04] text-white/65 hover:bg-white/[0.08]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                        style={{ backgroundColor: t.feltCenter }}
                      />
                      <span className="truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Graphics Quality */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/55 flex items-center gap-1">
                  <Cpu className="w-3 h-3" />
                  Graphics
                </span>
                <span className="text-[9px] text-white/40">OpenGL / Mali safe</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {QUALITY_OPTIONS.map((q) => {
                  const active = settings.graphicsQuality === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onUpdateSettings({ graphicsQuality: q.id })}
                      className={`py-1.5 rounded-lg text-[10px] font-bold border transition active:scale-95 ${
                        active
                          ? 'bg-sky-400/20 border-sky-300 text-sky-200'
                          : 'bg-white/[0.04] border-white/10 text-white/70 hover:bg-white/[0.08]'
                      }`}
                    >
                      {q.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
