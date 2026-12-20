import React from 'react';
import { Trophy, RotateCcw, Home, Award, Coins, Star, PackageOpen, Sparkles, Check } from 'lucide-react';
import { GameOverSummary, PlayerStats } from '../../types/pool';
import { formatChips } from '../../services/poolStorage';

interface GameOverModalProps {
  summary: GameOverSummary;
  stats: PlayerStats;
  onPlayAgain: () => void;
  onMainMenu: () => void;
  onClaimRing?: (ringId: string) => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  summary,
  stats,
  onPlayAgain,
  onMainMenu,
  onClaimRing,
}) => {
  const p1Won = summary.winner === 0;
  const claimableRingId = summary.ringClaimableId ?? null;
  const alreadyClaimed = claimableRingId ? stats.rings.includes(claimableRingId) : false;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3">
      <div className="w-full max-w-[450px] rounded-2xl border border-amber-300/35 bg-[#101628]/98 text-white shadow-[0_24px_70px_rgba(0,0,0,0.85)] p-5 text-center">
        <div
          className={`w-14 h-14 mx-auto mb-2 rounded-2xl flex items-center justify-center shadow-lg ${
            p1Won
              ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-[#1b1202]'
              : 'bg-gradient-to-br from-rose-500/30 to-slate-800 text-white border border-white/20'
          }`}
        >
          {p1Won ? <Trophy className="w-8 h-8" /> : <Award className="w-8 h-8" />}
        </div>

        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">
          {summary.ringEarnedName
            ? `RING UNLOCKED: ${summary.ringEarnedName}!`
            : summary.ringProgressText
            ? `Tournament Progress: ${summary.ringProgressText}`
            : 'Match Complete'}
        </div>
        <h2 className="font-['Outfit'] text-2xl font-black mt-0.5">
          {summary.winnerName} Wins!
        </h2>
        <p className="text-xs text-white/65 mt-0.5 mb-3">{summary.reason}</p>

        {/* Claim Ring Celebration Banner */}
        {claimableRingId && onClaimRing && (
          <div className="mb-3 rounded-xl border border-yellow-300/70 bg-gradient-to-r from-amber-500/25 via-yellow-400/20 to-amber-500/25 p-2.5">
            {alreadyClaimed ? (
              <div className="flex items-center justify-center gap-1.5 text-xs font-black text-emerald-300">
                <Check className="w-4 h-4" /> Ring Claimed & Equipped!
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onClaimRing(claimableRingId)}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl font-['Outfit'] text-sm font-black bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 text-[#1e1202] shadow-[0_0_24px_rgba(250,204,21,0.55)] animate-pulse active:scale-95 transition"
              >
                <Sparkles className="w-4 h-4" />
                Claim {summary.ringEarnedName || 'Championship Ring'}!
              </button>
            )}
          </div>
        )}

        {/* Reward Badges */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-3.5">
          <span
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-black border ${
              summary.coinsDelta >= 0
                ? 'bg-amber-400/20 border-amber-300/50 text-amber-200'
                : 'bg-rose-500/20 border-rose-400/40 text-rose-200'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            {summary.coinsDelta >= 0 ? `+${formatChips(summary.coinsDelta)}` : formatChips(summary.coinsDelta)}
          </span>
          <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-black border bg-sky-500/20 border-sky-400/40 text-sky-200">
            <Trophy className="w-3.5 h-3.5" />
            {summary.trophiesDelta >= 0 ? `+${summary.trophiesDelta}` : summary.trophiesDelta}
          </span>
          <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-black border bg-emerald-500/20 border-emerald-400/40 text-emerald-200">
            <Star className="w-3.5 h-3.5" />+{summary.xpEarned} XP
          </span>
          {summary.chestEarned && (
            <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black border bg-purple-500/25 border-purple-300/50 text-purple-200">
              <PackageOpen className="w-3.5 h-3.5" /> +1 Chest!
            </span>
          )}
        </div>

        <div className="grid grid-cols-4 gap-2 mb-4">
          <div className="rounded-xl bg-white/[0.05] border border-white/10 py-1.5 px-1">
            <div className="text-sm font-mono font-bold text-white">{summary.shotsTaken}</div>
            <div className="text-[9px] uppercase text-white/50">Shots</div>
          </div>
          <div className="rounded-xl bg-white/[0.05] border border-white/10 py-1.5 px-1">
            <div className="text-sm font-mono font-bold text-rose-300">{summary.foulsCommitted}</div>
            <div className="text-[9px] uppercase text-white/50">Fouls</div>
          </div>
          <div className="rounded-xl bg-white/[0.05] border border-white/10 py-1.5 px-1">
            <div className="text-sm font-mono font-bold text-emerald-300">
              {summary.ballsPocketedByP1}
            </div>
            <div className="text-[9px] uppercase text-white/50">P1 Pot</div>
          </div>
          <div className="rounded-xl bg-white/[0.05] border border-white/10 py-1.5 px-1">
            <div className="text-sm font-mono font-bold text-sky-300">
              {summary.ballsPocketedByP2}
            </div>
            <div className="text-[9px] uppercase text-white/50">P2 Pot</div>
          </div>
        </div>

        <div className="text-[11px] text-white/55 mb-3.5">
          Career: <span className="font-bold text-emerald-300">{stats.wins}W</span> /{' '}
          <span>{stats.losses}L</span> · Streak{' '}
          <span className="font-bold text-amber-300">{stats.currentStreak}</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-black text-sm text-[#04140d] bg-gradient-to-r from-emerald-400 to-green-300 hover:brightness-110 active:scale-95 transition"
          >
            <RotateCcw className="w-4 h-4" />
            Rematch
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-black text-sm bg-white/10 hover:bg-white/15 border border-white/15 active:scale-95 transition"
          >
            <Home className="w-4 h-4" />
            Home Lobby
          </button>
        </div>
      </div>
    </div>
  );
};

