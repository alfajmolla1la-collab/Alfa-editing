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
  CheckCircle2,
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
  const [selectedArenaId, setSelectedArenaId] = useState<string>(FIXED_RING_TABLES[0].id);

  const openArenaConfirm = (arena: TourArena) => {
    setSelectedArenaId(arena.id);
    onSelectArena({ ...arena, entryFee: arena.entryFee, prize: arena.prize });
  };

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
      <div className="relative z-10 shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-1 bg-black/45 border-b border-white/10">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setCategory('fixed');
              setSelectedArenaId(FIXED_RING_TABLES[0].id);
            }}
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
            onClick={() => {
              setCategory('classic');
              setSelectedArenaId(CLASSIC_TOUR_TABLES[0].id);
            }}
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

      {/* Permanent Ring Table Selection Cards — Compact on short mobile landscape so START MATCH is ALWAYS visible */}
      <main className="relative z-10 flex-1 min-h-0 flex items-center overflow-x-auto overflow-y-hidden px-3 sm:px-4 py-1.5 sm:py-3 gap-3 sm:gap-4 snap-x snap-mandatory">
        {tables.map((arena: TourArena) => {
          const curWins = stats.ringWinsByTour[arena.id] ?? 0;
          const winsReq = arena.ringWinsRequired ?? 5;
          const winsRemaining = Math.max(0, winsReq - curWins);
          const hasRing = stats.rings.includes(arena.id);
          const isClaimable = !hasRing && (stats.claimableRings ?? []).includes(arena.id);
          // Fixed Ring Tables NEVER mutate entryFee or prize randomly, and 5-win ring progress NEVER locks match entry!
          const entry = arena.entryFee;
          const prize = arena.prize;
          const canAfford = stats.coins >= entry;
          const isSelected = selectedArenaId === arena.id;
          const pct = Math.min(100, Math.round((curWins / winsReq) * 100));

          return (
            <div
              key={arena.id}
              role="button"
              tabIndex={0}
              aria-label={`Select ${arena.name} table`}
              onClick={() => openArenaConfirm(arena)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openArenaConfirm(arena);
                }
              }}
              className={`snap-center shrink-0 w-[238px] sm:w-[272px] h-full max-h-[304px] rounded-2xl border-2 p-2 sm:p-3 flex flex-col justify-between gap-1 sm:gap-1.5 relative overflow-hidden cursor-pointer text-left transition-transform active:scale-[0.985] ${
                isClaimable
                  ? 'border-yellow-300 shadow-[0_0_24px_rgba(250,204,21,0.5)]'
                  : isSelected
                  ? 'border-emerald-300 shadow-[0_0_22px_rgba(52,211,153,0.45)]'
                  : canAfford
                  ? 'border-amber-300/70 shadow-[0_14px_30px_rgba(0,0,0,0.62)]'
                  : 'border-white/25 shadow-[0_14px_30px_rgba(0,0,0,0.62)]'
              }`}
              style={{
                background: `linear-gradient(155deg, ${arena.cardFrom}, ${arena.cardTo})`,
              }}
            >
              {/* Top Status Strip */}
              <div className="shrink-0 flex items-center justify-between gap-1 text-[8.5px] sm:text-[9px] font-black uppercase">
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
                      ? 'bg-emerald-950/80 border-emerald-400/60 text-emerald-200'
                      : 'bg-rose-950/80 border-rose-400/55 text-rose-200'
                  }`}
                >
                  {isClaimable ? (
                    'Ring Ready!'
                  ) : hasRing ? (
                    'Ring Owned'
                  ) : canAfford ? (
                    <>
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      {isSelected ? 'Selected' : 'Unlocked'}
                    </>
                  ) : (
                    <>
                      <Lock className="w-2.5 h-2.5" />
                      Locked · {formatChips(entry)}
                    </>
                  )}
                </span>
              </div>

              {/* Title + Trophy Ring Badge */}
              <div className="shrink-0 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-['Outfit'] text-[15px] sm:text-lg font-black leading-none drop-shadow truncate">
                    {arena.name}
                  </h3>
                  <div className="text-[9.5px] sm:text-[10px] font-semibold text-white/85 truncate mt-0.5">
                    {arena.subtitle}
                  </div>
                  <div className="hidden [@media(min-height:500px)]:block text-[8.5px] font-bold text-amber-200/90 mt-0.5 truncate">
                    {arena.ringName}
                  </div>
                </div>
                <TableRingBadge
                  badge={arena.ringBadge}
                  ringColor={arena.ringColor}
                  ringGem={arena.ringGem}
                  rarity={arena.ringRarity}
                  size="sm"
                  owned={hasRing || isClaimable}
                  equipped={stats.equippedRingId === arena.id}
                />
              </div>

              {/* Optional Ring Bonus Progress (clearly separate from match entry) */}
              <div className="shrink-0 bg-black/35 rounded-lg px-2 py-1 border border-white/15">
                <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-bold leading-tight mb-0.5">
                  <span className="flex items-center gap-1 text-amber-300 truncate">
                    <Trophy className="w-2.5 h-2.5 shrink-0" />
                    {hasRing
                      ? 'Champion Ring!'
                      : isClaimable
                      ? 'Bonus Ring Ready'
                      : `Ring: ${winsRemaining} win${winsRemaining === 1 ? '' : 's'} left`}
                  </span>
                  <span className="font-mono text-white shrink-0">
                    {Math.min(curWins, winsReq)}/{winsReq}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-black/60 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-yellow-200 transition-all"
                    style={{
                      width: `${Math.max(hasRing || isClaimable ? 100 : curWins > 0 ? 12 : 4, pct)}%`,
                    }}
                  />
                </div>
              </div>

              {/* Guaranteed Fixed Prize & Entry Fee */}
              <div className="shrink-0 flex items-center justify-between bg-black/35 rounded-lg px-2 py-1 border border-white/10">
                <div className="min-w-0">
                  <div className="text-[7.5px] font-bold uppercase tracking-wider text-white/70 leading-none">
                    Prize Pool
                  </div>
                  <div className="flex items-center gap-1 text-sm sm:text-lg font-mono font-black text-amber-300 leading-tight">
                    <Coins className="w-3.5 h-3.5 shrink-0" />
                    {formatChips(prize)}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[7.5px] font-bold uppercase tracking-wider text-white/70 leading-none">
                    Entry Fee
                  </div>
                  <div className="text-xs sm:text-sm font-mono font-black text-emerald-300 leading-tight">
                    {formatChips(entry)}
                  </div>
                </div>
              </div>

              {/* Action Buttons — Always shrink-0 so START MATCH is NEVER clipped on mobile landscape */}
              <div className="shrink-0 flex flex-col gap-1">
                {isClaimable && onClaimRing && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClaimRing(arena.id);
                    }}
                    className="w-full flex items-center justify-center gap-1 py-1 rounded-lg font-['Outfit'] text-[10px] sm:text-[11px] font-black bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 text-[#1e1202] shadow-[0_0_14px_rgba(250,204,21,0.5)] animate-pulse active:scale-95 transition"
                  >
                    <Sparkles className="w-3 h-3" />
                    Claim Ring!
                  </button>
                )}

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isStartingMatch}
                    onClick={(e) => {
                      e.stopPropagation();
                      openArenaConfirm(arena);
                    }}
                    aria-label={
                      canAfford
                        ? `Start match on ${arena.name}`
                        : `Unlock requirement for ${arena.name}`
                    }
                    className={`flex-1 flex items-center justify-center gap-1 py-1.5 sm:py-2 rounded-xl font-['Outfit'] text-[11px] sm:text-xs font-black uppercase tracking-wide shadow-lg active:scale-95 transition disabled:opacity-50 disabled:cursor-not-allowed ${
                      canAfford
                        ? 'bg-gradient-to-r from-emerald-400 to-green-300 text-[#03140b] border border-emerald-100/80 shadow-[0_4px_14px_rgba(52,211,153,0.4)] hover:brightness-110'
                        : 'bg-black/45 text-rose-100 border border-rose-300/45 hover:bg-black/60'
                    }`}
                  >
                    {canAfford ? (
                      <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                    ) : (
                      <Lock className="w-3 h-3 shrink-0" />
                    )}
                    <span className="truncate">
                      {isStartingMatch
                        ? 'Starting…'
                        : canAfford
                        ? 'START MATCH'
                        : `Need ${formatChips(entry - stats.coins)}`}
                    </span>
                  </button>
                  {onFindOnlineArena && canAfford && (
                    <button
                      type="button"
                      disabled={isStartingMatch}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedArenaId(arena.id);
                        onFindOnlineArena({ ...arena, entryFee: entry, prize });
                      }}
                      title="Find live WebSocket opponent on this exact table"
                      aria-label={`Find online opponent for ${arena.name}`}
                      className="px-2 py-1.5 sm:py-2 rounded-xl bg-sky-500/90 hover:bg-sky-400 border border-sky-200/60 text-[#041624] font-black text-[10px] flex items-center gap-1 shadow-lg active:scale-95 transition disabled:opacity-55 shrink-0"
                    >
                      <Wifi className="w-3.5 h-3.5" />
                      Live
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </main>

      {/* Bottom Navigation */}
      <footer className="relative z-10 shrink-0 px-3 py-1.5 sm:py-2 flex items-center justify-between bg-black/45 border-t border-white/10">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-b from-rose-500 to-red-700 border border-rose-300/60 font-bold text-xs shadow active:scale-95 transition"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Lobby
        </button>
        <div className="text-[10px] font-semibold text-white/75 hidden sm:block">
          Tap any unlocked table or START MATCH · 5–6 wins award a bonus ring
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
