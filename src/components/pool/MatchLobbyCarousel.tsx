import React from 'react';
import { ChevronLeft, Trophy, Coins, Play, Gauge, Zap, Crown, Wifi } from 'lucide-react';
import { BallSpeedMode, GameSettings, LobbyModal, PlayerStats, TourArena } from '../../types/pool';
import { BALL_SPEED_CONFIGS } from '../../game/poolConstants';
import { TOUR_ARENAS } from '../../game/tourCatalog';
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
  onSetEntryFee,
}) => {
  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden select-none text-white bg-[#0a2d1b]">
      {/* Green Pool Table Background */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: 'url(/assets/pool/hero-table.jpg)' }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#2b1044]/75 via-[#072617]/65 to-[#030e09]/92" />

      <LobbyTopBar
        stats={stats}
        settings={settings}
        claimableMissions={claimableMissions}
        onOpenProfile={onOpenProfile}
        onOpenModal={onOpenModal}
        onOpenSettings={onOpenSettings}
      />

      {/* Quick Ball Speed & Cue Power Strip */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-black/40 border-b border-white/10">
        <div className="flex items-center gap-1.5">
          <Gauge className="w-3.5 h-3.5 text-amber-300" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-white/70">
            Ball Speed
          </span>
          <div className="flex items-center gap-1">
            {SPEED_MODES.map((m) => {
              const cfg = BALL_SPEED_CONFIGS[m];
              const active = settings.ballSpeed === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => onUpdateSettings({ ballSpeed: m })}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border transition active:scale-95 ${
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
        </div>

        <div className="flex items-center gap-2">
          <Zap className="w-3.5 h-3.5 text-yellow-300" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-white/70">
            Max Power
          </span>
          <input
            type="range"
            min={10}
            max={100}
            step={1}
            value={settings.cuePowerPercent}
            onChange={(e) => onUpdateSettings({ cuePowerPercent: Number(e.target.value) })}
            className="w-24 sm:w-28 accent-emerald-400 cursor-pointer"
          />
          <span className="font-mono text-[11px] font-black text-amber-300 w-9 text-right">
            {settings.cuePowerPercent}%
          </span>
        </div>
      </div>

      {/* Horizontal Arena Cards Carousel (mirrors Screenshot 3!) */}
      <main className="relative z-10 flex-1 min-h-0 flex items-center overflow-x-auto px-4 py-3 gap-3 sm:gap-4 snap-x snap-mandatory">
        {TOUR_ARENAS.map((arena) => {
          const curTrophies = stats.tourTrophies[arena.id] ?? 0;
          const hasRing = stats.rings.includes(arena.id);
          const effectiveEntry = stats.customEntryFeeByTour[arena.id] ?? arena.entryFee;
          const effectivePrize = effectiveEntry * 2;
          const canAfford = stats.coins >= effectiveEntry;
          const pct = Math.min(100, Math.round((curTrophies / arena.trophyTarget) * 100));
          const isMidHighStake = arena.id === 'table-1m' || arena.id === 'table-5m' || arena.id === 'table-10m';
          const isUltraHighStake = arena.id === 'table-50m' || arena.id === 'table-100m' || arena.id === 'table-200m';
          const stakeChoices = isUltraHighStake
            ? [50_000_000, 100_000_000, 200_000_000]
            : isMidHighStake
            ? [1_000_000, 5_000_000, 10_000_000]
            : null;

          return (
            <div
              key={arena.id}
              className="snap-center shrink-0 w-[235px] sm:w-[270px] h-full max-h-[280px] rounded-2xl border-2 border-white/30 shadow-[0_16px_38px_rgba(0,0,0,0.65)] p-3 flex flex-col justify-between relative overflow-hidden"
              style={{
                background: `linear-gradient(155deg, ${arena.cardFrom}, ${arena.cardTo})`,
              }}
            >
              {/* Top title + Ring showcase */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-['Outfit'] text-base sm:text-lg font-black leading-tight drop-shadow truncate">
                    {arena.name}
                  </h3>
                  <div className="text-[10px] font-semibold text-white/80">{arena.subtitle}</div>
                </div>
                <TableRingBadge
                  badge={arena.ringBadge}
                  ringColor={arena.ringColor}
                  ringGem={arena.ringGem}
                  size="md"
                  owned={hasRing}
                  equipped={stats.equippedRingId === arena.id}
                />
              </div>

              {/* Trophy progress bar */}
              <div className="bg-black/35 rounded-xl p-2 border border-white/15">
                <div className="flex items-center justify-between text-[10px] font-bold mb-1">
                  <span className="flex items-center gap-1 text-amber-300">
                    <Trophy className="w-3 h-3" />
                    {hasRing ? 'Ring Earned!' : `+${arena.trophyWin} / -${arena.trophyLoss}`}
                  </span>
                  <span className="font-mono text-white">
                    {curTrophies}/{arena.trophyTarget}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-black/60 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-yellow-200 transition-all"
                    style={{ width: `${Math.max(hasRing ? 100 : 4, pct)}%` }}
                  />
                </div>
              </div>

              {/* Prize & Configurable Entry Fee */}
              <div className="text-center bg-black/25 rounded-xl py-1.5 px-2 border border-white/10">
                <div className="text-[9px] font-bold uppercase tracking-widest text-white/75">
                  Match Prize
                </div>
                <div className="flex items-center justify-center gap-1 text-lg sm:text-xl font-mono font-black text-amber-300 leading-tight">
                  <Coins className="w-4 h-4" />
                  {formatChips(effectivePrize)}
                </div>
                <div className="flex items-center justify-center gap-1 mt-0.5 text-[10px] font-bold text-white/85">
                  <span>Entry: {formatChips(effectiveEntry)} · {arena.aiDifficulty.toUpperCase()}</span>
                </div>
                {stakeChoices && onSetEntryFee && (
                  <div className="flex items-center justify-center gap-1 mt-1">
                    {stakeChoices.map((fee) => (
                      <button
                        key={fee}
                        type="button"
                        onClick={() => onSetEntryFee(arena.id, fee)}
                        className={`px-1.5 py-0.5 rounded text-[8px] font-black border transition ${
                          effectiveEntry === fee
                            ? 'bg-amber-400 text-[#1e1202] border-yellow-200'
                            : 'bg-black/35 text-white/75 border-white/15 hover:bg-black/55'
                        }`}
                      >
                        {formatChips(fee)}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Play Actions (guarded against duplicate taps) */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isStartingMatch}
                  onClick={() =>
                    onSelectArena({ ...arena, entryFee: effectiveEntry, prize: effectivePrize })
                  }
                  className={`flex-1 flex items-center justify-center gap-1 py-2 rounded-xl font-['Outfit'] text-xs sm:text-sm font-black shadow-lg active:scale-95 transition disabled:opacity-55 disabled:cursor-wait ${
                    canAfford
                      ? 'bg-gradient-to-r from-emerald-400 to-green-300 text-[#03140b]'
                      : 'bg-white/20 text-white border border-white/25'
                  }`}
                >
                  {hasRing ? <Crown className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                  {isStartingMatch
                    ? 'Starting…'
                    : canAfford
                    ? 'Play 1 on 1'
                    : `Need ${formatChips(effectiveEntry - stats.coins)}`}
                </button>
                {onFindOnlineArena && canAfford && (
                  <button
                    type="button"
                    disabled={isStartingMatch}
                    onClick={() =>
                      onFindOnlineArena({ ...arena, entryFee: effectiveEntry, prize: effectivePrize })
                    }
                    title="Search for a real online player on this table"
                    aria-label={`Find online opponent for ${arena.name}`}
                    className="px-2.5 py-2 rounded-xl bg-sky-500/85 hover:bg-sky-400 border border-sky-200/60 text-[#041624] font-black text-[10px] flex items-center gap-1 shadow-lg active:scale-95 transition disabled:opacity-55 shrink-0"
                  >
                    <Wifi className="w-3.5 h-3.5" />
                    Live
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </main>

      {/* Bottom Bar with Red Back Button matching Screenshot 3 */}
      <footer className="relative z-10 px-3 py-2 flex items-center justify-between bg-black/45 border-t border-white/10">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-rose-500 to-red-700 border border-rose-300/60 font-bold text-xs shadow active:scale-95 transition"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Lobby
        </button>
        <div className="text-[10px] font-semibold text-white/65 hidden sm:block">
          Swipe left/right to pick an arena · Win trophies to earn championship rings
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
