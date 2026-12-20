import React, { useState } from 'react';
import {
  ChevronLeft,
  Trophy,
  Coins,
  Play,
  Gauge,
  Zap,
  Crown,
  Wifi,
  Lock,
  ShieldCheck,
  Crosshair,
  Sparkles,
} from 'lucide-react';
import { BallSpeedMode, GameSettings, LobbyModal, PlayerStats, TourArena } from '../../types/pool';
import { BALL_SPEED_CONFIGS } from '../../game/poolConstants';
import { CLASSIC_TOUR_TABLES, FIXED_RING_TABLES } from '../../game/tourCatalog';
import { formatChips } from '../../services/poolStorage';
import { LobbyTopBar } from './LobbyTopBar';
import { TableRingBadge } from './TableRingBadge';

interface MatchLobbyCarouselProps {
  stats: PlayerStats;
  settings: GameSettings;
  claimableMissions: number;
  isStartingMatch?: boolean;
  onBack: () => void;
  onOpenProfile: () => void;
  onOpenModal: (modal: LobbyModal) => void;
  onOpenSettings: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onSelectArena: (arena: TourArena) => void;
  onFindOnlineArena?: (arena: TourArena) => void;
  onSetEntryFee?: (tourId: string, fee: number) => void;
  onClaimRing?: (ringId: string) => void;
}

const SPEED_MODES: BallSpeedMode[] = ['slow', 'normal', 'fast'];

export const MatchLobbyCarousel: React.FC<MatchLobbyCarouselProps> = ({
  stats,
  settings,
  claimableMissions,
  isStartingMatch = false,
  onBack,
  onOpenProfile,
  onOpenModal,
  onOpenSettings,
  onUpdateSettings,
  onSelectArena,
  onFindOnlineArena,
  onClaimRing,
}) => {
  const [category, setCategory] = useState<'fixed' | 'classic'>('fixed');
  const tables = category === 'fixed' ? FIXED_RING_TABLES : CLASSIC_TOUR_TABLES;

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden select-none text-white bg-[#0a2d1b]">
      {/* Green Pool Table Background */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: 'url(/assets/pool/hero-table.jpg)' }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#2b1044]/80 via-[#072617]/72 to-[#030e09]/95" />

      <LobbyTopBar
        stats={stats}
        settings={settings}
        claimableMissions={claimableMissions}
        onOpenProfile={onOpenProfile}
        onOpenModal={onOpenModal}
        onOpenSettings={onOpenSettings}
      />

      {/* Category Switcher + Quick Physics & Aim Strip */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-black/45 border-b border-white/10">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategory('fixed')}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border transition flex items-center gap-1 ${
              category === 'fixed'
                ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-[#1e1202] border-yellow-100 shadow'
                : 'bg-white/10 text-white/75 border-white/10 hover:bg-white/20'
            }`}
          >
            <Crown className="w-3 h-3" />
            Fixed Ring Tables (1M–1B)
          </button>
          <button
            type="button"
            onClick={() => setCategory('classic')}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border transition ${
              category === 'classic'
                ? 'bg-sky-400 text-[#04141d] border-sky-200 shadow'
                : 'bg-white/10 text-white/75 border-white/10 hover:bg-white/20'
            }`}
          >
            Classic Tours
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <Gauge className="w-3.5 h-3.5 text-amber-300" />
            {SPEED_MODES.map((m) => {
              const cfg = BALL_SPEED_CONFIGS[m];
              const active = settings.ballSpeed === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => onUpdateSettings({ ballSpeed: m })}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold border transition active:scale-95 ${
                    active
                      ? 'bg-emerald-400 text-[#03140b] border-emerald-200'
                      : 'bg-white/10 text-white/75 border-white/10 hover:bg-white/20'
                  }`}
                >
                  {cfg.label}
                </button>
              );
            })}
          </div>

          <div className="hidden md:flex items-center gap-1.5">
            <Crosshair className="w-3.5 h-3.5 text-sky-300" />
            <span className="text-[9px] font-bold uppercase text-white/70">Aim</span>
            <input
              type="range"
              min={0.25}
              max={2.0}
              step={0.05}
              value={settings.aimSensitivity ?? 1}
              onChange={(e) => onUpdateSettings({ aimSensitivity: Number(e.target.value) })}
              className="w-20 accent-sky-400 cursor-pointer"
            />
            <span className="font-mono text-[10px] font-black text-sky-200 w-8 text-right">
              {(settings.aimSensitivity ?? 1).toFixed(1)}×
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-yellow-300" />
            <input
              type="range"
              min={10}
              max={100}
              step={1}
              value={settings.cuePowerPercent}
              onChange={(e) => onUpdateSettings({ cuePowerPercent: Number(e.target.value) })}
              className="w-20 accent-emerald-400 cursor-pointer"
            />
            <span className="font-mono text-[10px] font-black text-amber-300 w-8 text-right">
              {settings.cuePowerPercent}%
            </span>
          </div>
        </div>
      </div>

      {/* Permanent Ring Table Selection Cards */}
      <main className="relative z-10 flex-1 min-h-0 flex items-center overflow-x-auto px-4 py-3 gap-3 sm:gap-4 snap-x snap-mandatory">
        {tables.map((arena: TourArena) => {
          const curWins = stats.ringWinsByTour[arena.id] ?? 0;
          const winsReq = arena.ringWinsRequired ?? 5;
          const winsRemaining = Math.max(0, winsReq - curWins);
          const hasRing = stats.rings.includes(arena.id);
          const isClaimable = !hasRing && (stats.claimableRings ?? []).includes(arena.id);
          // Fixed Ring Tables NEVER mutate entryFee or prize randomly, and ALL tables are unlocked!
          const entry = arena.entryFee;
          const prize = arena.prize;
          const canAfford = stats.coins >= entry;
          const pct = Math.min(100, Math.round((curWins / winsReq) * 100));

          return (
            <div
              key={arena.id}
              className={`snap-center shrink-0 w-[244px] sm:w-[272px] h-full max-h-[304px] rounded-2xl border-2 shadow-[0_16px_38px_rgba(0,0,0,0.68)] p-3 flex flex-col justify-between relative overflow-hidden ${
                isClaimable
                  ? 'border-yellow-300 shadow-[0_0_24px_rgba(250,204,21,0.45)]'
                  : canAfford
                  ? 'border-amber-300/65'
                  : 'border-emerald-300/35'
              }`}
              style={{
                background: `linear-gradient(155deg, ${arena.cardFrom}, ${arena.cardTo})`,
              }}
            >
              {/* Top Status Strip */}
              <div className="flex items-center justify-between gap-1 text-[9px] font-black uppercase">
                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/45 border border-white/15 text-amber-200">
                  <ShieldCheck className="w-2.5 h-2.5 text-emerald-300" />
                  {arena.ringRarity ? arena.ringRarity : arena.isFixed ? 'Fixed' : 'Classic'}
                </span>
                <span
                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded border ${
                    isClaimable
                      ? 'bg-amber-400 text-[#1e1202] border-yellow-100 animate-pulse'
                      : hasRing
                      ? 'bg-purple-900/80 border-purple-300/60 text-purple-100'
                      : canAfford
                      ? 'bg-emerald-950/75 border-emerald-400/50 text-emerald-200'
                      : 'bg-sky-950/75 border-sky-400/50 text-sky-200'
                  }`}
                >
                  {isClaimable
                    ? 'Ring Ready!'
                    : hasRing
                    ? 'Ring Owned'
                    : canAfford
                    ? 'Unlocked · Ready'
                    : `Need ${formatChips(entry - stats.coins)}`}
                </span>
              </div>

              {/* Title + Trophy Ring Badge */}
              <div className="flex items-start justify-between gap-2 my-1">
                <div className="min-w-0">
                  <h3 className="font-['Outfit'] text-base sm:text-lg font-black leading-tight drop-shadow truncate">
                    {arena.name}
                  </h3>
                  <div className="text-[10px] font-semibold text-white/80 truncate">
                    {arena.subtitle}
                  </div>
                  <div className="text-[8.5px] font-bold text-amber-200/90 mt-0.5">
                    {arena.ringName} · {arena.ruleLabel}
                  </div>
                </div>
                <TableRingBadge
                  badge={arena.ringBadge}
                  ringColor={arena.ringColor}
                  ringGem={arena.ringGem}
                  rarity={arena.ringRarity}
                  size="md"
                  owned={hasRing || isClaimable}
                  equipped={stats.equippedRingId === arena.id}
                />
              </div>

              {/* Tournament Ring Progress (0/5 or 0/6 wins) */}
              <div className="bg-black/35 rounded-xl p-2 border border-white/15">
                <div className="flex items-center justify-between text-[10px] font-bold mb-1">
                  <span className="flex items-center gap-1 text-amber-300">
                    <Trophy className="w-3 h-3" />
                    {hasRing
                      ? 'Champion Ring!'
                      : isClaimable
                      ? 'Tap Claim Ring'
                      : `${winsRemaining} win${winsRemaining === 1 ? '' : 's'} to ring`}
                  </span>
                  <span className="font-mono text-white">
                    {Math.min(curWins, winsReq)}/{winsReq}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-black/60 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-yellow-200 transition-all"
                    style={{ width: `${Math.max(hasRing || isClaimable ? 100 : curWins > 0 ? 12 : 4, pct)}%` }}
                  />
                </div>
              </div>

              {/* Guaranteed Fixed Prize & Entry Fee */}
              <div className="text-center bg-black/30 rounded-xl py-1.5 px-2 border border-white/10">
                <div className="text-[8.5px] font-bold uppercase tracking-widest text-white/75">
                  Fixed Prize Pool
                </div>
                <div className="flex items-center justify-center gap-1 text-lg sm:text-xl font-mono font-black text-amber-300 leading-tight">
                  <Coins className="w-4 h-4" />
                  {formatChips(prize)}
                </div>
                <div className="text-[10px] font-bold text-white/85 mt-0.5">
                  Entry Fee: <span className="text-emerald-300 font-mono">{formatChips(entry)}</span> ·{' '}
                  {arena.aiDifficulty.toUpperCase()}
                </div>
              </div>

              {/* Action Buttons */}
              {isClaimable && onClaimRing ? (
                <button
                  type="button"
                  onClick={() => onClaimRing(arena.id)}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl font-['Outfit'] text-xs sm:text-sm font-black bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 text-[#1e1202] shadow-[0_0_20px_rgba(250,204,21,0.55)] animate-pulse active:scale-95 transition"
                >
                  <Sparkles className="w-4 h-4" />
                  Claim Ring!
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isStartingMatch}
                    onClick={() => onSelectArena({ ...arena, entryFee: entry, prize })}
                    className={`flex-1 flex items-center justify-center gap-1 py-2 rounded-xl font-['Outfit'] text-xs sm:text-sm font-black shadow-lg active:scale-95 transition disabled:opacity-50 disabled:cursor-not-allowed ${
                      canAfford
                        ? 'bg-gradient-to-r from-emerald-400 to-green-300 text-[#03140b]'
                        : 'bg-white/15 text-white border border-white/25 hover:bg-white/25'
                    }`}
                  >
                    {hasRing ? (
                      <Crown className="w-3.5 h-3.5" />
                    ) : canAfford ? (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 opacity-70" />
                    )}
                    {isStartingMatch
                      ? 'Starting…'
                      : canAfford
                      ? 'Start Match'
                      : `Need ${formatChips(entry - stats.coins)}`}
                  </button>
                  {onFindOnlineArena && canAfford && (
                    <button
                      type="button"
                      disabled={isStartingMatch}
                      onClick={() => onFindOnlineArena({ ...arena, entryFee: entry, prize })}
                      title="Find live WebSocket opponent on this exact table"
                      aria-label={`Find online opponent for ${arena.name}`}
                      className="px-2.5 py-2 rounded-xl bg-sky-500/85 hover:bg-sky-400 border border-sky-200/60 text-[#041624] font-black text-[10px] flex items-center gap-1 shadow-lg active:scale-95 transition disabled:opacity-55 shrink-0"
                    >
                      <Wifi className="w-3.5 h-3.5" />
                      Live
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </main>

      {/* Bottom Navigation */}
      <footer className="relative z-10 px-3 py-2 flex items-center justify-between bg-black/45 border-t border-white/10">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-rose-500 to-red-700 border border-rose-300/60 font-bold text-xs shadow active:scale-95 transition"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Lobby
        </button>
        <div className="text-[10px] font-semibold text-white/70 hidden sm:block">
          Permanent Fixed Ring Tables (1M–1B) · Entry fees and prizes never change randomly
        </div>
        <button
          type="button"
          onClick={() => onOpenModal('minigames')}
          className="px-3 py-1.5 rounded-xl bg-teal-600/85 border border-teal-300/50 text-xs font-bold active:scale-95 transition"
        >
          Practice Mode
        </button>
      </footer>
    </div>
  );
};
