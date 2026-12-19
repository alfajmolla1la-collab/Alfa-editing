import React from 'react';
import { Trophy, RotateCcw, Home, Award } from 'lucide-react';
import { GameOverSummary, PlayerStats } from '../../types/pool';

interface GameOverModalProps {
  summary: GameOverSummary;
  stats: PlayerStats;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  summary,
  stats,
  onPlayAgain,
  onMainMenu,
}) => {
  const p1Won = summary.winner === 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3">
      <div className="w-full max-w-[430px] rounded-2xl border border-amber-300/30 bg-[#081510]/96 text-white shadow-[0_24px_70px_rgba(0,0,0,0.85)] p-5 text-center">
        <div
          className={`w-14 h-14 mx-auto mb-2.5 rounded-2xl flex items-center justify-center shadow-lg ${
            p1Won
              ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-[#1b1202]'
              : 'bg-gradient-to-br from-emerald-500/30 to-slate-700 text-white border border-white/20'
          }`}
        >
          {p1Won ? <Trophy className="w-8 h-8" /> : <Award className="w-8 h-8" />}
        </div>

        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">
          Rack Complete
        </div>
        <h2 className="font-['Outfit'] text-2xl font-extrabold mt-0.5">
          {summary.winnerName} Wins!
        </h2>
        <p className="text-xs text-white/65 mt-1 mb-4">{summary.reason}</p>

        <div className="grid grid-cols-4 gap-2 mb-4">
          <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2 px-1">
            <div className="text-sm font-mono font-bold text-white">{summary.shotsTaken}</div>
            <div className="text-[9px] uppercase text-white/50">Shots</div>
          </div>
          <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2 px-1">
            <div className="text-sm font-mono font-bold text-rose-300">{summary.foulsCommitted}</div>
            <div className="text-[9px] uppercase text-white/50">Fouls</div>
          </div>
          <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2 px-1">
            <div className="text-sm font-mono font-bold text-emerald-300">
              {summary.ballsPocketedByP1}
            </div>
            <div className="text-[9px] uppercase text-white/50">P1 Pot</div>
          </div>
          <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2 px-1">
            <div className="text-sm font-mono font-bold text-sky-300">
              {summary.ballsPocketedByP2}
            </div>
            <div className="text-[9px] uppercase text-white/50">P2 Pot</div>
          </div>
        </div>

        <div className="text-[11px] text-white/55 mb-4">
          Career record:{' '}
          <span className="font-bold text-emerald-300">{stats.wins} Wins</span> ·{' '}
          <span>{stats.matchesPlayed} Played</span> · Best Streak{' '}
          <span className="font-bold text-amber-300">{stats.bestStreak}</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-bold text-sm text-[#04140d] bg-gradient-to-r from-emerald-400 to-green-300 hover:brightness-110 active:scale-95 transition shadow-[0_0_18px_rgba(34,197,94,0.3)]"
          >
            <RotateCcw className="w-4 h-4" />
            Play Again
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-bold text-sm bg-white/10 hover:bg-white/15 border border-white/15 active:scale-95 transition"
          >
            <Home className="w-4 h-4" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
