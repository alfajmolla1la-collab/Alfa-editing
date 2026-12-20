import React from 'react';
import {
  Wifi,
  WifiOff,
  RefreshCw,
  Play,
  X,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  Coins,
  Trophy,
  Lock,
  ShoppingBag,
  Crosshair,
} from 'lucide-react';
import { PlayerStats, TourArena } from '../../types/pool';
import { AVATAR_OPTIONS, PROFILE_FRAMES } from '../../game/tourCatalog';
import { formatChips } from '../../services/poolStorage';

export type MatchStartPhase =
  | 'confirm'
  | 'locked'
  | 'connecting'
  | 'searching'
  | 'ready_sync'
  | 'starting'
  | 'timeout'
  | 'error';

export interface MatchStartModalProps {
  arena: TourArena;
  phase: MatchStartPhase;
  statusText: string;
  elapsedSec: number;
  maxWaitSec: number;
  stats: PlayerStats;
  playerName: string;
  opponentLabel?: string;
  opponentBadge?: string;
  isOnlineAttempt: boolean;
  onConfirmPlay?: () => void;
  onFindOnline?: () => void;
  onOpenShop?: () => void;
  onStartPractice?: () => void;
  onRetry: () => void;
  onPlayAiNow: () => void;
  onCancel: () => void;
}

export const MatchStartModal: React.FC<MatchStartModalProps> = ({
  arena,
  phase,
  statusText,
  elapsedSec,
  maxWaitSec,
  stats,
  playerName,
  opponentLabel,
  opponentBadge,
  isOnlineAttempt,
  onConfirmPlay,
  onFindOnline,
  onOpenShop,
  onStartPractice,
  onRetry,
  onPlayAiNow,
  onCancel,
}) => {
  const pAvatar = AVATAR_OPTIONS.find((a) => a.id === stats.avatarId) ?? AVATAR_OPTIONS[0];
  const pFrame = PROFILE_FRAMES.find((f) => f.id === stats.frameId) ?? PROFILE_FRAMES[0];
  const isConfirm = phase === 'confirm';
  const isLocked = phase === 'locked';
  const isFailure = phase === 'timeout' || phase === 'error';
  const isBusy =
    phase === 'connecting' ||
    phase === 'searching' ||
    phase === 'ready_sync' ||
    phase === 'starting';
  const remainingSec = Math.max(0, maxWaitSec - elapsedSec);
  const curWins = stats.ringWinsByTour[arena.id] ?? 0;
  const winsReq = arena.ringWinsRequired ?? 5;
  const coinShortfall = Math.max(0, arena.entryFee - stats.coins);

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#06101c]/90 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 text-center"
      role="dialog"
      aria-modal="true"
      aria-label={`${arena.name} match confirmation`}
    >
      <div className="w-full max-w-[460px] max-h-[94vh] overflow-y-auto rounded-2xl border-2 border-amber-400/60 bg-gradient-to-b from-[#172540] to-[#0a1220] p-3.5 sm:p-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-black uppercase tracking-[0.16em] text-amber-300">
            {isLocked ? (
              <Lock className="w-3.5 h-3.5 text-rose-300" />
            ) : isFailure ? (
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
            ) : isOnlineAttempt ? (
              <Wifi className="w-3.5 h-3.5 text-sky-300" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
            )}
            <span>
              {arena.name} ·{' '}
              {isConfirm
                ? 'Confirm Match'
                : isLocked
                ? 'Unlock Requirement'
                : isOnlineAttempt
                ? 'Live Matchmaking'
                : 'Starting Match'}
            </span>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close match dialog"
            className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 active:scale-95 transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* VS Row */}
        <div className="flex items-center justify-around my-2.5 sm:my-4">
          <div className="flex flex-col items-center w-[104px] sm:w-[116px]">
            <div
              className={`w-11 h-11 sm:w-14 sm:h-14 rounded-2xl border-2 overflow-hidden flex items-center justify-center text-base sm:text-lg font-black ${pFrame.borderClass}`}
              style={{
                background: `linear-gradient(135deg, ${pAvatar.bgFrom}, ${pAvatar.bgTo})`,
                boxShadow: `0 0 16px ${pFrame.glow}`,
              }}
            >
              {pAvatar.imageUrl ? (
                <img
                  src={pAvatar.imageUrl}
                  alt={pAvatar.label}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                pAvatar.symbol
              )}
            </div>
            <span className="text-[11px] sm:text-xs font-extrabold mt-1 truncate max-w-full">
              {playerName || 'Player'}
            </span>
            <span className="text-[9px] text-amber-300/90 font-mono font-bold">
              Lv.{stats.level} · {formatChips(stats.coins)}
            </span>
          </div>

          <div className="text-center px-1">
            <div className="text-lg sm:text-xl font-black text-amber-300 leading-none">VS</div>
            <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/75 border border-emerald-400/40 text-[10px] font-mono font-black text-emerald-300">
              <Coins className="w-3 h-3" />
              {formatChips(arena.prize)}
            </div>
            <div className="text-[9.5px] font-bold text-white/75 mt-0.5">
              Entry {formatChips(arena.entryFee)}
            </div>
          </div>

          <div className="flex flex-col items-center w-[104px] sm:w-[116px]">
            <div
              className={`w-11 h-11 sm:w-14 sm:h-14 rounded-2xl border-2 flex items-center justify-center text-sm sm:text-base font-black ${
                isFailure
                  ? 'bg-slate-800 border-rose-400/60 text-rose-300'
                  : isLocked
                  ? 'bg-slate-800 border-amber-400/50 text-amber-200'
                  : 'bg-rose-600 border-rose-300 text-white'
              } ${isBusy ? 'animate-pulse' : ''}`}
            >
              {isFailure ? (
                <WifiOff className="w-5 h-5" />
              ) : isLocked ? (
                <Lock className="w-5 h-5" />
              ) : (
                opponentBadge || arena.ringBadge
              )}
            </div>
            <span className="text-[11px] sm:text-xs font-extrabold mt-1 truncate max-w-full">
              {isFailure
                ? 'Not Found'
                : opponentLabel ||
                  (isOnlineAttempt
                    ? 'Searching…'
                    : `${arena.aiDifficulty.toUpperCase()} AI`)}
            </span>
            <span className="text-[9px] text-white/65 font-semibold">
              {isOnlineAttempt ? 'Live Opponent' : 'Instant Match'}
            </span>
          </div>
        </div>

        {/* Table Summary Grid (confirm & locked) */}
        {(isConfirm || isLocked) && (
          <div className="grid grid-cols-3 gap-1.5 mb-2.5 text-center">
            <div className="rounded-xl bg-black/40 border border-white/10 py-1.5 px-1.5">
              <div className="text-[8px] font-bold uppercase tracking-wider text-white/60">
                Table
              </div>
              <div className="text-[10.5px] sm:text-xs font-black text-white truncate">
                {arena.name}
              </div>
            </div>
            <div className="rounded-xl bg-black/40 border border-white/10 py-1.5 px-1.5">
              <div className="text-[8px] font-bold uppercase tracking-wider text-white/60">
                Entry Fee
              </div>
              <div
                className={`text-[10.5px] sm:text-xs font-mono font-black ${
                  isLocked ? 'text-rose-300' : 'text-amber-300'
                }`}
              >
                {formatChips(arena.entryFee)}
              </div>
            </div>
            <div className="rounded-xl bg-black/40 border border-white/10 py-1.5 px-1.5">
              <div className="text-[8px] font-bold uppercase tracking-wider text-white/60">
                Prize Pool
              </div>
              <div className="text-[10.5px] sm:text-xs font-mono font-black text-emerald-300">
                {formatChips(arena.prize)}
              </div>
            </div>
          </div>
        )}

        {/* Status / Unlock / Ring Progress Strip */}
        <div
          className={`rounded-xl px-3 py-1.5 sm:py-2 text-[10.5px] sm:text-[11px] font-bold border mb-2.5 flex items-center justify-center gap-2 ${
            isFailure || isLocked
              ? 'bg-rose-950/60 border-rose-400/45 text-rose-100'
              : 'bg-black/35 border-white/10 text-white/90'
          }`}
        >
          {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300 shrink-0" />}
          {isConfirm && <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
          {isLocked && <Lock className="w-3.5 h-3.5 text-rose-300 shrink-0" />}
          <span>
            {isConfirm
              ? `Bonus Ring Progress: ${Math.min(curWins, winsReq)}/${winsReq} wins — No 5-win lock to play!`
              : isLocked
              ? `Need ${formatChips(coinShortfall)} more coins to enter ${arena.name} (your balance: ${formatChips(stats.coins)}).`
              : statusText}
          </span>
        </div>

        {isOnlineAttempt && (phase === 'searching' || phase === 'connecting') && (
          <div className="mb-2.5">
            <div className="h-1.5 rounded-full bg-black/50 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
                style={{
                  width: `${Math.max(5, Math.min(100, (remainingSec / maxWaitSec) * 100))}%`,
                }}
              />
            </div>
            <div className="text-[9px] text-white/55 font-mono mt-1">
              Timeout in {remainingSec}s · 0 coins charged until match starts
            </div>
          </div>
        )}

        {/* Action Buttons — Always visible & escapable */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {isConfirm && (
            <>
              <button
                type="button"
                onClick={onConfirmPlay ?? onPlayAiNow}
                className="flex-1 min-w-[160px] flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 via-green-300 to-emerald-400 hover:brightness-110 text-[#03140b] font-['Outfit'] font-black text-sm shadow-[0_0_20px_rgba(52,211,153,0.4)] active:scale-95 transition"
              >
                <Play className="w-4 h-4 fill-current" />
                CONFIRM & PLAY
              </button>
              {onFindOnline && (
                <button
                  type="button"
                  onClick={onFindOnline}
                  className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-[#04141d] font-black text-xs active:scale-95 transition"
                >
                  <Wifi className="w-3.5 h-3.5" />
                  Live Match
                </button>
              )}
            </>
          )}

          {isLocked && (
            <>
              {onOpenShop && (
                <button
                  type="button"
                  onClick={onOpenShop}
                  className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#1e1202] font-black text-xs active:scale-95 transition"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Get Coins
                </button>
              )}
              {onStartPractice && (
                <button
                  type="button"
                  onClick={onStartPractice}
                  className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#041a18] font-black text-xs active:scale-95 transition"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  Free Practice
                </button>
              )}
            </>
          )}

          {isFailure && (
            <button
              type="button"
              onClick={onRetry}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-[#04141d] font-black text-xs active:scale-95 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          )}

          {(isFailure || (isOnlineAttempt && phase === 'searching')) && (
            <button
              type="button"
              onClick={onPlayAiNow}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-green-300 text-[#03140b] font-black text-xs active:scale-95 transition"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Play vs AI Now
            </button>
          )}

          <button
            type="button"
            onClick={onCancel}
            className="flex items-center gap-1 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-xs active:scale-95 transition"
          >
            <X className="w-3.5 h-3.5" />
            {isLocked ? 'Close' : 'Cancel'}
          </button>
        </div>

        <div className="text-[9px] font-bold text-emerald-300/85 mt-2 flex items-center justify-center gap-1">
          <ShieldCheck className="w-3 h-3 shrink-0" />
          Protected Entry: Coins are only deducted after you tap CONFIRM & PLAY.
        </div>
      </div>
    </div>
  );
};
