import React from 'react';
import { Wifi, WifiOff, RefreshCw, Play, X, ShieldCheck, AlertTriangle, Loader2 } from 'lucide-react';
import { PlayerStats, TourArena } from '../../types/pool';
import { AVATAR_OPTIONS, PROFILE_FRAMES } from '../../game/tourCatalog';
import { formatChips } from '../../services/poolStorage';

export type MatchStartPhase =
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
  onRetry,
  onPlayAiNow,
  onCancel,
}) => {
  const pAvatar = AVATAR_OPTIONS.find((a) => a.id === stats.avatarId) ?? AVATAR_OPTIONS[0];
  const pFrame = PROFILE_FRAMES.find((f) => f.id === stats.frameId) ?? PROFILE_FRAMES[0];
  const isFailure = phase === 'timeout' || phase === 'error';
  const isBusy = phase === 'connecting' || phase === 'searching' || phase === 'ready_sync' || phase === 'starting';
  const remainingSec = Math.max(0, maxWaitSec - elapsedSec);

  return (
    <div className="fixed inset-0 z-[80] bg-[#06101c]/92 backdrop-blur-md flex flex-col items-center justify-center p-4 text-center">
      <div className="w-full max-w-[440px] rounded-2xl border-2 border-amber-400/50 bg-gradient-to-b from-[#172540] to-[#0a1220] p-5 shadow-2xl">
        <div className="flex items-center justify-center gap-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-amber-300">
          {isFailure ? (
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
          ) : isOnlineAttempt ? (
            <Wifi className="w-3.5 h-3.5 text-sky-300" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
          )}
          {arena.name} · {isOnlineAttempt ? 'Live Matchmaking' : 'Match Ready'}
        </div>

        {/* VS Row */}
        <div className="flex items-center justify-around my-4">
          <div className="flex flex-col items-center w-[110px]">
            <div
              className={`w-14 h-14 rounded-2xl border-2 overflow-hidden flex items-center justify-center text-lg font-black ${pFrame.borderClass}`}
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
            <span className="text-xs font-extrabold mt-1.5 truncate max-w-full">
              {playerName || 'Player'}
            </span>
          </div>

          <div className="text-center">
            <div className="text-xl font-black text-amber-300">VS</div>
            <div className="text-[10px] font-mono text-emerald-300">
              Prize {formatChips(arena.prize)}
            </div>
            <div className="text-[9px] text-white/60 mt-0.5">
              Entry {formatChips(arena.entryFee)}
            </div>
          </div>

          <div className="flex flex-col items-center w-[110px]">
            <div
              className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center text-lg font-black ${
                isFailure
                  ? 'bg-slate-800 border-rose-400/60 text-rose-300'
                  : 'bg-rose-600 border-rose-300 text-white'
              } ${isBusy ? 'animate-pulse' : ''}`}
            >
              {isFailure ? (
                <WifiOff className="w-6 h-6" />
              ) : (
                opponentBadge || arena.ringBadge
              )}
            </div>
            <span className="text-xs font-extrabold mt-1.5 truncate max-w-full">
              {isFailure
                ? 'Not Found'
                : opponentLabel || (isOnlineAttempt ? 'Searching…' : `${arena.aiDifficulty.toUpperCase()} AI`)}
            </span>
          </div>
        </div>

        {/* Status Message + Progress */}
        <div
          className={`rounded-xl px-3 py-2 text-[11px] font-bold border mb-3 flex items-center justify-center gap-2 ${
            isFailure
              ? 'bg-rose-950/60 border-rose-400/40 text-rose-100'
              : 'bg-black/35 border-white/10 text-white/85'
          }`}
        >
          {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300 shrink-0" />}
          <span>{statusText}</span>
        </div>

        {isOnlineAttempt && (phase === 'searching' || phase === 'connecting') && (
          <div className="mb-3">
            <div className="h-1.5 rounded-full bg-black/50 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${Math.max(5, Math.min(100, (remainingSec / maxWaitSec) * 100))}%` }}
              />
            </div>
            <div className="text-[9px] text-white/55 font-mono mt-1">
              Timeout in {remainingSec}s · 0 coins charged until match starts
            </div>
          </div>
        )}

        {/* Action Buttons — Always escapable, zero stuck screens */}
        <div className="flex flex-wrap items-center justify-center gap-2">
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
            Cancel
          </button>
        </div>

        <div className="text-[9px] font-bold text-emerald-300/80 mt-3 flex items-center justify-center gap-1">
          <ShieldCheck className="w-3 h-3" />
          Protected Entry: Coins are only deducted once the match starts.
        </div>
      </div>
    </div>
  );
};
