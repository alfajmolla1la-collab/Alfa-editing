import React, { useState } from 'react';
import {
  X,
  Target,
  Gift,
  Medal,
  Crown,
  Check,
  Trophy,
  Lock,
  ChevronLeft,
  Info,
  Package,
  Coins,
  Banknote,
  Shield,
  ArrowUp,
} from 'lucide-react';
import { GameSettings, PlayerStats } from '../../types/pool';
import {
  AVATAR_OPTIONS,
  DAILY_REWARDS_TABLE,
  POOL_PASS_MAX_XP,
  POOL_PASS_PREMIUM_COST_CASH,
  PROFILE_BANNERS,
  PROFILE_FRAMES,
  SEASON_PASS_TIERS,
  SPECIAL_RINGS,
  buildLeaderboard,
} from '../../game/tourCatalog';
import { getCueById } from '../../game/cueCatalog';
import { getStickerById } from '../../game/stickerCatalog';
import { formatChips } from '../../services/poolStorage';
import { TableRingBadge } from './TableRingBadge';

export type HubTab = 'missions' | 'rewards' | 'seasons' | 'leaderboard';

interface MissionsRewardsModalProps {
  tab: HubTab;
  stats: PlayerStats;
  settings: GameSettings;
  dailyReady: boolean;
  onChangeTab: (t: HubTab) => void;
  onClose: () => void;
  onClaimMission: (missionId: string) => void;
  onClaimDaily: () => void;
  onClaimSeasonTier: (tier: number, track: 'free' | 'premium') => void;
  onUnlockPremiumPass: () => void;
}

export const MissionsRewardsModal: React.FC<MissionsRewardsModalProps> = ({
  tab,
  stats,
  settings,
  dailyReady,
  onChangeTab,
  onClose,
  onClaimMission,
  onClaimDaily,
  onClaimSeasonTier,
  onUnlockPremiumPass,
}) => {
  const [missionPeriod, setMissionPeriod] = useState<'all' | 'daily' | 'weekly'>('all');
  const [showPassInfo, setShowPassInfo] = useState(false);
  const [showPastSeasons, setShowPastSeasons] = useState(false);
  const [passRangeIdx, setPassRangeIdx] = useState<number>(() => {
    const tier = Math.min(100, Math.floor(stats.seasonXp / 100));
    return Math.min(3, Math.floor(tier / 25));
  });

  const leaderboard = buildLeaderboard(
    settings.player1Name || 'Alfaj',
    stats.level,
    stats.trophies,
    stats.winChips
  );

  const visibleMissions = stats.missions.filter((m) => {
    const p = m.period ?? 'daily';
    if (missionPeriod === 'all') return true;
    return p === missionPeriod;
  });

  // Compute current reached tier for the Pool Pass bar
  const reachedTier = SEASON_PASS_TIERS.reduce(
    (acc, t) => (stats.seasonXp >= t.xpNeeded ? t.tier : acc),
    0
  );
  const nextTierObj = SEASON_PASS_TIERS.find((t) => stats.seasonXp < t.xpNeeded);
  const prevXpThreshold = reachedTier > 0 ? SEASON_PASS_TIERS[reachedTier - 1].xpNeeded : 0;
  const nextXpThreshold = nextTierObj ? nextTierObj.xpNeeded : POOL_PASS_MAX_XP;
  const segSpan = Math.max(1, nextXpThreshold - prevXpThreshold);
  const segProgress = Math.max(0, Math.min(1, (stats.seasonXp - prevXpThreshold) / segSpan));
  const totalTrackPct = Math.min(
    100,
    ((reachedTier + (nextTierObj ? segProgress : 0)) / SEASON_PASS_TIERS.length) * 100
  );
  const rangeStart = passRangeIdx * 25;
  const visiblePassTiers = SEASON_PASS_TIERS.slice(rangeStart, rangeStart + 25);
  const passGridCols = 'grid-cols-[120px_repeat(25,minmax(98px,1fr))]';

  // Full-bleed Horizontal Two-Track 100-LEVEL POOL PASS screen
  if (tab === 'seasons') {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-[#0b1512] text-white select-none overflow-hidden">
        {/* Blurred Pool Hall Background */}
        <div
          className="absolute inset-0 bg-cover bg-center scale-105 opacity-45"
          style={{ backgroundImage: 'url(/assets/pool/hero-table.jpg)' }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#1a1308]/88 via-[#0d1f18]/78 to-[#070b12]/94" />

        {/* Top Header Bar */}
        <header className="relative z-20 shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b border-amber-400/25 bg-black/50 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to lobby"
              className="w-9 h-9 rounded-lg bg-gradient-to-b from-rose-500 to-red-700 border border-rose-300/70 flex items-center justify-center shadow-lg active:scale-95 transition"
            >
              <ChevronLeft className="w-5 h-5 stroke-[3]" />
            </button>
            <button
              type="button"
              onClick={() => setShowPassInfo((v) => !v)}
              aria-label="Pool Pass info"
              className="w-8 h-8 rounded-lg bg-gradient-to-b from-sky-400 to-blue-700 border border-sky-200/70 flex items-center justify-center shadow active:scale-95 transition"
            >
              <Info className="w-4 h-4 stroke-[2.5]" />
            </button>
            <div className="hidden sm:flex flex-col leading-tight ml-1">
              <span className="text-[9px] font-bold text-white/65 uppercase">Season Ends:</span>
              <span className="text-[11px] font-mono font-black text-amber-200">
                01d 20h 26m
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center text-center leading-none">
            <h1 className="font-['Outfit'] text-xl sm:text-3xl font-black italic tracking-wide text-transparent bg-clip-text bg-gradient-to-b from-yellow-100 via-amber-400 to-amber-600 drop-shadow-[0_3px_6px_rgba(0,0,0,0.9)]">
              POOL PASS
            </h1>
            <span className="text-[9px] sm:text-[11px] font-extrabold text-white/90 drop-shadow mt-0.5">
              100 Free & Premium Tiers · Tier {reachedTier}/100 ({stats.seasonXp}/{POOL_PASS_MAX_XP} XP)
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setShowPastSeasons((v) => !v)}
              className="hidden md:flex flex-col items-center px-2.5 py-1 rounded-lg bg-gradient-to-b from-amber-300 to-amber-600 border border-yellow-100/80 text-[#231302] text-[9px] font-black leading-tight shadow active:scale-95 transition"
            >
              <span>Past Season</span>
              <span>Rewards!</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('missions')}
              className="px-3 py-2 rounded-lg bg-gradient-to-b from-lime-400 to-emerald-600 border border-lime-100/80 text-[#05240f] text-xs font-black shadow-lg active:scale-95 transition"
            >
              Missions
            </button>
          </div>
        </header>

        {/* Tier Range Quick Selector (1-25, 26-50, 51-75, 76-100) */}
        <div className="relative z-20 shrink-0 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-black/45 border-b border-white/10">
          {['Tiers 1–25', 'Tiers 26–50', 'Tiers 51–75', 'Tiers 76–100'].map((lbl, idx) => (
            <button
              key={lbl}
              type="button"
              onClick={() => setPassRangeIdx(idx)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black border transition ${
                passRangeIdx === idx
                  ? 'bg-amber-400 text-[#1e1202] border-yellow-100 shadow'
                  : 'bg-white/5 text-white/70 border-white/10 hover:bg-white/15'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {/* Optional Info Popover */}
        {showPassInfo && (
          <div className="relative z-30 mx-auto mt-2 max-w-[540px] px-4 py-2 rounded-xl bg-black/85 border border-sky-400/50 text-[11px] text-white/85 text-center shadow-2xl">
            Play 1v1, 1M–1B Fixed Ring Tables, and complete Daily/Weekly missions to earn Pass XP across 100 tiers. Free track unlocks automatically; unlock Premium ({POOL_PASS_PREMIUM_COST_CASH} Cash) for Legendary cues, Avatars, Banners, Golden Frames, Table Skins, Mystery Boxes & Rings!
          </div>
        )}

        {/* Past Seasons Mini Panel */}
        {showPastSeasons && (
          <div className="relative z-30 mx-auto mt-2 max-w-[600px] px-4 py-2.5 rounded-xl bg-[#19152c]/95 border border-amber-400/50 flex items-center justify-between gap-3 text-xs shadow-2xl">
            <div>
              <div className="font-black text-amber-300">Past Season Archive</div>
              <div className="text-[10px] text-white/70">
                Season 1: Emerald Classics — Gothic 8 Ring unlocked in your Ring Collection!
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPastSeasons(false)}
              className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold"
            >
              Close
            </button>
          </div>
        )}

        {/* Main Horizontal Two-Track Pool Pass Board */}
        <main className="relative z-10 flex-1 min-h-0 flex items-center overflow-x-auto overflow-y-hidden px-3 sm:px-5 py-2">
          <div className="flex flex-col justify-center gap-2 min-w-[2720px] w-full mx-auto">
            {/* ROW 1 — FREE TRACK */}
            <div className={`grid ${passGridCols} gap-1.5 items-stretch`}>
              {/* Left Free Badge */}
              <div className="rounded-xl bg-black/55 border border-white/15 flex flex-col items-center justify-center p-2 shadow-inner">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-b from-purple-400 via-purple-600 to-indigo-900 border-2 border-purple-200 flex items-center justify-center shadow-[0_0_16px_rgba(168,85,247,0.5)]">
                  <Shield className="w-7 h-7 text-white fill-white/15" />
                  <span className="absolute font-black text-sm text-white drop-shadow">8</span>
                </div>
                <span className="text-xs font-black text-white mt-1 tracking-wide">Free</span>
              </div>

              {visiblePassTiers.map((t) => {
                const unlocked = stats.seasonXp >= t.xpNeeded;
                const claimed = stats.seasonClaimedTiers.includes(t.tier);
                const freeCue = t.freeCueId ? getCueById(t.freeCueId) : null;
                const freeSticker = t.freeStickerId ? getStickerById(t.freeStickerId) : null;

                return (
                  <button
                    key={`free-${t.tier}`}
                    type="button"
                    disabled={!unlocked || claimed}
                    onClick={() => onClaimSeasonTier(t.tier, 'free')}
                    className={`relative rounded-xl border-2 p-1.5 flex flex-col items-center justify-between min-h-[88px] transition ${
                      claimed
                        ? 'bg-emerald-950/55 border-emerald-500/40 opacity-80'
                        : unlocked
                        ? 'bg-gradient-to-b from-sky-500/90 to-blue-700/90 border-lime-300 shadow-[0_0_16px_rgba(132,204,22,0.45)] active:scale-95'
                        : t.freeBox
                        ? 'bg-gradient-to-b from-blue-600/80 to-indigo-900/85 border-sky-300/40'
                        : freeCue
                        ? 'bg-gradient-to-b from-sky-600/80 to-slate-900/85 border-cyan-300/50'
                        : freeSticker
                        ? 'bg-gradient-to-b from-emerald-500/80 to-emerald-900/85 border-emerald-200/50'
                        : 'bg-gradient-to-b from-amber-500/80 to-amber-900/85 border-amber-300/45'
                    }`}
                  >
                    {/* Top Action Badge */}
                    {claimed ? (
                      <span className="w-full py-0.5 rounded bg-emerald-400/25 text-emerald-200 text-[9px] font-black flex items-center justify-center gap-0.5">
                        <Check className="w-2.5 h-2.5" /> Done
                      </span>
                    ) : unlocked ? (
                      <span className="w-full py-0.5 rounded bg-gradient-to-b from-lime-300 to-emerald-500 text-[#03140b] text-[9px] font-black shadow">
                        Collect
                      </span>
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-white/75 absolute top-1.5 right-1.5 drop-shadow" />
                    )}

                    {/* Center Icon */}
                    <div className="my-auto flex flex-col items-center justify-center py-0.5">
                      {t.freeBox ? (
                        <Package className="w-7 h-7 text-sky-100 drop-shadow" />
                      ) : freeCue ? (
                        <div className="flex flex-col items-center">
                          <span className="w-12 h-1.5 rounded-full bg-gradient-to-r from-amber-200 via-cyan-300 to-blue-600 -rotate-12 shadow" />
                          <span className="text-[7px] font-black text-cyan-200 mt-1 truncate max-w-[82px]">
                            {freeCue.name}
                          </span>
                        </div>
                      ) : freeSticker ? (
                        <span className="text-2xl leading-none drop-shadow">{freeSticker.emoji}</span>
                      ) : (
                        <Coins className="w-7 h-7 text-amber-300 drop-shadow" />
                      )}
                    </div>

                    <span className="font-mono text-[10px] font-black text-white drop-shadow leading-none">
                      {freeSticker ? freeSticker.name.split(' ')[0] : freeCue ? 'x1 Cue' : t.freeBox ? 'x1 Box' : formatChips(t.coins)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* ROW 2 — XP LEVEL BAR */}
            <div className={`grid ${passGridCols} gap-1.5 items-center py-1`}>
              <div className="flex items-center justify-between gap-1 px-2 py-1 rounded-lg bg-black/70 border border-white/15">
                <span className="font-mono text-[10px] font-black text-white">
                  {stats.seasonXp}/{nextXpThreshold}
                </span>
                <span className="w-6 h-6 rounded-md bg-gradient-to-b from-sky-400 to-blue-700 border border-sky-200 flex items-center justify-center font-mono text-[10px] font-black shadow">
                  {reachedTier}
                </span>
              </div>

              <div className="col-span-25 relative h-7 rounded-md bg-black/75 border border-white/15 overflow-visible flex items-center">
                {/* Green Fill Bar */}
                <div
                  className="absolute inset-y-0 left-0 rounded-md bg-gradient-to-r from-lime-400 via-emerald-500 to-green-400 shadow-[0_0_12px_rgba(74,222,128,0.65)] transition-all duration-300"
                  style={{ width: `${Math.max(2, totalTrackPct)}%` }}
                />

                {/* Tier Numbers for visible 25-tier page */}
                <div className="relative z-10 w-full grid grid-cols-25">
                  {visiblePassTiers.map((t) => {
                    const isNext = nextTierObj?.tier === t.tier;
                    const reached = stats.seasonXp >= t.xpNeeded;
                    return (
                      <div key={`bar-${t.tier}`} className="relative flex items-center justify-center">
                        <span
                          className={`font-mono text-xs font-black drop-shadow ${
                            reached ? 'text-[#05240e]' : 'text-white/90'
                          }`}
                        >
                          {t.tier}
                        </span>
                        {isNext && (
                          <span className="absolute -top-6 flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500 border border-lime-200 text-[8px] font-black text-white shadow-lg whitespace-nowrap animate-bounce">
                            <ArrowUp className="w-2.5 h-2.5" />
                            Level Up!
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* ROW 3 — PREMIUM GOLDEN TRACK */}
            <div className="rounded-2xl bg-gradient-to-b from-amber-500/85 via-amber-700/85 to-yellow-900/90 border-2 border-amber-200/80 p-2 shadow-[0_12px_32px_rgba(0,0,0,0.65)]">
              <div className={`grid ${passGridCols} gap-1.5 items-stretch`}>
                {/* Left Golden Pool Pass Emblem & CTA */}
                <div className="flex flex-col items-center justify-center gap-1.5 px-1 text-center">
                  <div className="flex flex-col items-center leading-none">
                    <Crown className="w-7 h-7 text-yellow-200 drop-shadow" />
                    <span className="font-['Outfit'] text-sm font-black italic text-yellow-100 drop-shadow">
                      POOL
                    </span>
                    <span className="font-['Outfit'] text-sm font-black italic text-amber-300 -mt-1 drop-shadow">
                      PASS
                    </span>
                  </div>
                  {stats.poolPassPremium ? (
                    <span className="w-full py-1.5 rounded-lg bg-emerald-400 text-[#05240f] text-[10px] font-black flex items-center justify-center gap-1 shadow">
                      <Check className="w-3 h-3" /> Active
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={stats.cash < POOL_PASS_PREMIUM_COST_CASH}
                      onClick={onUnlockPremiumPass}
                      className={`w-full py-1.5 px-1 rounded-lg text-[9px] font-black leading-tight shadow-lg border transition active:scale-95 ${
                        stats.cash >= POOL_PASS_PREMIUM_COST_CASH
                          ? 'bg-gradient-to-b from-lime-400 to-emerald-600 border-lime-100 text-[#05240e]'
                          : 'bg-black/45 border-white/20 text-white/60 cursor-not-allowed'
                      }`}
                    >
                      Get the Pool Pass
                      <div className="font-mono text-[8px] opacity-90">
                        {POOL_PASS_PREMIUM_COST_CASH} Cash
                      </div>
                    </button>
                  )}
                </div>

                {/* 25 Dual-Reward Premium Columns per page */}
                {visiblePassTiers.map((t) => {
                  const unlocked = stats.seasonXp >= t.xpNeeded;
                  const claimed = stats.seasonPremiumClaimedTiers.includes(t.tier);
                  const canClaim = stats.poolPassPremium && unlocked && !claimed;
                  const premCue = t.premiumCueId ? getCueById(t.premiumCueId) : null;
                  const premSticker = t.premiumStickerId ? getStickerById(t.premiumStickerId) : null;
                  const premRing = t.premiumRingId
                    ? SPECIAL_RINGS.find((r) => r.id === t.premiumRingId)
                    : null;
                  const premAvatar = t.premiumAvatarId
                    ? AVATAR_OPTIONS.find((a) => a.id === t.premiumAvatarId)
                    : null;
                  const premBanner = t.premiumBannerId
                    ? PROFILE_BANNERS.find((b) => b.id === t.premiumBannerId)
                    : null;
                  const premFrame = t.premiumFrameId
                    ? PROFILE_FRAMES.find((f) => f.id === t.premiumFrameId)
                    : null;

                  return (
                    <button
                      key={`prem-${t.tier}`}
                      type="button"
                      disabled={!canClaim}
                      onClick={() => onClaimSeasonTier(t.tier, 'premium')}
                      className={`relative rounded-xl border border-amber-100/35 bg-black/35 p-1 flex flex-col gap-1 min-h-[124px] transition ${
                        canClaim
                          ? 'ring-2 ring-lime-300 shadow-[0_0_18px_rgba(163,230,53,0.5)] active:scale-95'
                          : ''
                      }`}
                    >
                      {/* Top Slot: Cue / Table Ring / Loot Box / Sticker */}
                      <div
                        className={`flex-1 rounded-lg p-1 flex flex-col items-center justify-center relative ${
                          premRing
                            ? 'bg-gradient-to-b from-purple-600/85 to-indigo-950/90'
                            : premCue
                            ? 'bg-gradient-to-b from-sky-500/85 to-indigo-900/90'
                            : t.premiumBox
                            ? 'bg-gradient-to-b from-blue-600/85 to-slate-900/90'
                            : 'bg-gradient-to-b from-amber-500/80 to-orange-900/90'
                        }`}
                      >
                        {!stats.poolPassPremium && !claimed && (
                          <Lock className="w-3 h-3 text-white/80 absolute top-1 right-1" />
                        )}
                        {claimed && (
                          <Check className="w-3.5 h-3.5 text-emerald-300 absolute top-1 right-1" />
                        )}
                        {premRing ? (
                          <TableRingBadge
                            badge={premRing.badge}
                            ringColor={premRing.ringColor}
                            ringGem={premRing.ringGem}
                            size="xs"
                          />
                        ) : premCue ? (
                          <span
                            className="w-12 h-2 rounded-full -rotate-12 shadow-md"
                            style={{
                              background: `linear-gradient(90deg, ${premCue.shaftColor}, ${premCue.collarColor}, ${premCue.buttPrimary})`,
                              boxShadow: premCue.glowColor ? `0 0 8px ${premCue.glowColor}` : undefined,
                            }}
                          />
                        ) : t.premiumBox ? (
                          <Package className="w-6 h-6 text-sky-100" />
                        ) : premSticker ? (
                          <span className="text-xl leading-none">{premSticker.emoji}</span>
                        ) : (
                          <Coins className="w-6 h-6 text-amber-300" />
                        )}
                        <span className="text-[8px] font-black text-white/95 truncate max-w-[82px] mt-0.5">
                          {premRing ? premRing.name.split(' ')[0] + ' Ring' : premCue ? premCue.tier.toUpperCase() : t.premiumBox ? 'x1 Box' : premSticker ? premSticker.name.split(' ')[0] : 'Bonus'}
                        </span>
                        {(premAvatar || premBanner || premFrame || t.premiumTableSkin) && (
                          <div className="flex flex-wrap items-center justify-center gap-0.5 mt-0.5">
                            {premAvatar && (
                              <span className="px-1 rounded bg-fuchsia-500/80 text-[6.5px] font-black text-white">
                                +Avatar
                              </span>
                            )}
                            {premBanner && (
                              <span className="px-1 rounded bg-sky-500/80 text-[6.5px] font-black text-white">
                                +Banner
                              </span>
                            )}
                            {premFrame && (
                              <span className="px-1 rounded bg-amber-400/90 text-[6.5px] font-black text-[#1e1202]">
                                +Frame
                              </span>
                            )}
                            {t.premiumTableSkin && (
                              <span className="px-1 rounded bg-emerald-400/90 text-[6.5px] font-black text-[#03140b]">
                                +Skin
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Bottom Slot: Coins + Cash Stack */}
                      <div className="h-[46px] rounded-lg bg-gradient-to-b from-emerald-600/85 to-emerald-950/90 p-1 flex flex-col items-center justify-center">
                        <div className="flex items-center gap-1 text-[9px] font-mono font-black text-amber-200">
                          <Coins className="w-3 h-3 text-amber-300" />
                          {formatChips(t.premiumCoins)}
                        </div>
                        <div className="flex items-center gap-0.5 text-[9px] font-mono font-black text-lime-200">
                          <Banknote className="w-3 h-3 text-lime-300" />
                          +{t.premiumCash} Cash
                        </div>
                      </div>

                      {canClaim && (
                        <span className="w-full py-0.5 rounded bg-lime-400 text-[#05240e] text-[8px] font-black">
                          Collect
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </main>

        {/* Bottom Subtle Footer */}
        <footer className="relative z-20 shrink-0 text-center py-1.5 text-[10px] font-bold text-white/75 bg-black/55 border-t border-white/10">
          {stats.poolPassPremium
            ? 'Pool Pass Premium is Active — Swipe horizontally to collect your cues, boxes & Table Rings!'
            : 'Get the Pool Pass to unlock premium Legendary cues, Loot Boxes & exclusive Table Rings!'}
        </footer>
      </div>
    );
  }

  // Standard Tabs Modal for Missions, Daily Rewards, and Leaderboards
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2.5 sm:p-4">
      <div className="w-full max-w-[820px] h-[90vh] max-h-[520px] rounded-2xl border border-sky-400/35 bg-[#121629] text-white flex flex-col overflow-hidden shadow-2xl">
        {/* Tabs Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#1c2340] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-1 overflow-x-auto">
            {[
              { id: 'missions' as HubTab, label: 'Missions', icon: <Target className="w-3.5 h-3.5" /> },
              { id: 'rewards' as HubTab, label: 'Daily Rewards', icon: <Gift className="w-3.5 h-3.5" /> },
              { id: 'seasons' as HubTab, label: 'Pool Pass', icon: <Crown className="w-3.5 h-3.5" /> },
              { id: 'leaderboard' as HubTab, label: 'Leaderboards', icon: <Medal className="w-3.5 h-3.5" /> },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTab(t.id)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold shrink-0 transition ${
                  tab === t.id
                    ? 'bg-amber-400 text-[#1e1202]'
                    : 'bg-white/5 text-white/70 hover:bg-white/10'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5">
          {tab === 'missions' && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 mb-1">
                {(['all', 'daily', 'weekly'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setMissionPeriod(p)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border transition ${
                      missionPeriod === p
                        ? 'bg-sky-400 text-[#04141d] border-sky-200'
                        : 'bg-white/5 text-white/65 border-white/10'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              {visibleMissions.map((m) => {
                const done = m.progress >= m.target;
                const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                const isWeekly = m.period === 'weekly';
                return (
                  <div
                    key={m.id}
                    className={`rounded-xl border p-2.5 flex items-center justify-between gap-3 ${
                      isWeekly
                        ? 'bg-purple-500/10 border-purple-400/30'
                        : 'bg-white/[0.05] border-white/10'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${
                            isWeekly
                              ? 'bg-purple-400/30 text-purple-200'
                              : 'bg-emerald-400/20 text-emerald-200'
                          }`}
                        >
                          {isWeekly ? 'Weekly' : 'Daily'}
                        </span>
                        <div className="text-xs font-extrabold truncate">{m.title}</div>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <div className="flex-1 h-2 rounded-full bg-black/50 overflow-hidden">
                          <div
                            className={`h-full bg-gradient-to-r ${
                              isWeekly ? 'from-purple-500 to-amber-300' : 'from-emerald-500 to-lime-300'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono text-white/80 shrink-0">
                          {Math.min(m.progress, m.target)}/{m.target}
                        </span>
                      </div>
                      <div className="text-[10px] mt-1 text-white/60">
                        Reward: <span className="text-amber-300 font-bold">+{formatChips(m.rewardCoins)}</span> ·{' '}
                        <span className="text-emerald-300 font-bold">+{m.rewardCash} Cash</span> ·{' '}
                        <span className="text-sky-300 font-bold">+{m.rewardXp} Pass XP</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!done || m.claimed}
                      onClick={() => onClaimMission(m.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black shrink-0 ${
                        m.claimed
                          ? 'bg-white/10 text-white/45'
                          : done
                          ? 'bg-emerald-400 text-[#03140b] active:scale-95'
                          : 'bg-white/5 text-white/40 cursor-not-allowed'
                      }`}
                    >
                      {m.claimed ? 'Claimed' : done ? 'Claim' : 'Go'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'rewards' && (
            <div>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 mb-3">
                {DAILY_REWARDS_TABLE.map((r) => {
                  const isToday = r.day === stats.dailyStreakDay;
                  const claimedBefore = r.day < stats.dailyStreakDay;
                  return (
                    <div
                      key={r.day}
                      className={`rounded-xl border p-2 flex flex-col items-center text-center ${
                        isToday && dailyReady
                          ? 'bg-amber-400/25 border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
                          : claimedBefore
                          ? 'bg-emerald-900/35 border-emerald-400/35 opacity-80'
                          : 'bg-white/[0.04] border-white/10'
                      }`}
                    >
                      <span className="text-[9px] font-black uppercase text-white/60">Day {r.day}</span>
                      <Gift className={`w-6 h-6 my-1 ${isToday ? 'text-amber-300' : 'text-sky-300'}`} />
                      <span className="text-[10px] font-black text-amber-200">{r.label}</span>
                      <span className="text-[8px] text-emerald-300 font-bold">+{r.cash} Cash</span>
                      {claimedBefore && <Check className="w-3.5 h-3.5 text-emerald-400 mt-0.5" />}
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={!dailyReady}
                onClick={onClaimDaily}
                className={`w-full py-2.5 rounded-xl font-black text-sm transition ${
                  dailyReady
                    ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-[#1e1202] active:scale-[0.98]'
                    : 'bg-white/10 text-white/45 cursor-not-allowed'
                }`}
              >
                {dailyReady ? `Claim Day ${stats.dailyStreakDay} Reward!` : 'Daily Reward Claimed — Come Back Tomorrow'}
              </button>
            </div>
          )}

          {tab === 'leaderboard' && (
            <div className="flex flex-col gap-1.5">
              {leaderboard.map((row) => (
                <div
                  key={`${row.rank}-${row.name}`}
                  className={`rounded-xl px-3 py-2 flex items-center justify-between border ${
                    row.isPlayer
                      ? 'bg-emerald-500/20 border-emerald-400 text-white'
                      : 'bg-white/[0.04] border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono font-black text-xs ${
                        row.rank === 1
                          ? 'bg-amber-400 text-[#1e1202]'
                          : row.rank === 2
                          ? 'bg-slate-300 text-slate-900'
                          : row.rank === 3
                          ? 'bg-orange-400 text-[#1e1202]'
                          : 'bg-white/10 text-white/75'
                      }`}
                    >
                      #{row.rank}
                    </span>
                    <div>
                      <div className="text-xs font-extrabold flex items-center gap-1.5">
                        {row.name}
                        <span className="text-[9px] px-1 rounded bg-white/10 text-white/70">
                          LV {row.level}
                        </span>
                      </div>
                      <div className="text-[10px] text-white/55">
                        {formatChips(row.winChips)} Win Chips
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 font-mono text-xs font-black text-amber-300">
                    <Trophy className="w-3.5 h-3.5" />
                    {row.trophies}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
