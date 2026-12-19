import React, { useState } from 'react';
import { X, Target, Gift, Medal, Crown, Check, Trophy, Lock, Sparkles } from 'lucide-react';
import { GameSettings, PlayerStats } from '../../types/pool';
import {
  DAILY_REWARDS_TABLE,
  POOL_PASS_MAX_XP,
  POOL_PASS_PREMIUM_COST_CASH,
  SEASON_PASS_TIERS,
  buildLeaderboard,
} from '../../game/tourCatalog';
import { getCueById } from '../../game/cueCatalog';
import { getStickerById } from '../../game/stickerCatalog';
import { formatChips } from '../../services/poolStorage';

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

  const passPct = Math.min(100, Math.round((stats.seasonXp / POOL_PASS_MAX_XP) * 100));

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

          {tab === 'seasons' && (
            <div className="flex flex-col gap-2.5">
              {/* Pool Pass Hero Banner */}
              <div className="rounded-xl bg-gradient-to-r from-amber-500/25 via-purple-900/60 to-indigo-900/60 border border-amber-400/45 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-amber-300" />
                    <span className="text-sm font-black text-amber-200">Pool Pass: Legendary Cues</span>
                    {stats.poolPassPremium && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#1e1202] text-[8px] font-black uppercase">
                        Premium Active
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1.5">
                    <div className="flex-1 h-2.5 rounded-full bg-black/55 overflow-hidden border border-white/10">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400 via-yellow-300 to-fuchsia-400"
                        style={{ width: `${Math.max(3, passPct)}%` }}
                      />
                    </div>
                    <span className="font-mono text-[10px] font-black text-amber-200 shrink-0">
                      {stats.seasonXp}/{POOL_PASS_MAX_XP} XP
                    </span>
                  </div>
                </div>
                {!stats.poolPassPremium && (
                  <button
                    type="button"
                    disabled={stats.cash < POOL_PASS_PREMIUM_COST_CASH}
                    onClick={onUnlockPremiumPass}
                    className={`px-3 py-2 rounded-xl text-[11px] font-black shrink-0 flex items-center gap-1 active:scale-95 transition ${
                      stats.cash >= POOL_PASS_PREMIUM_COST_CASH
                        ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-[#1e1202] shadow-lg'
                        : 'bg-white/10 text-white/45 cursor-not-allowed'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Unlock Premium ({POOL_PASS_PREMIUM_COST_CASH} Cash)
                  </button>
                )}
              </div>

              {/* Track Column Labels */}
              <div className="grid grid-cols-[54px_1fr_1fr] gap-2 px-1 text-[9px] font-black uppercase tracking-wider text-white/55">
                <div>Tier</div>
                <div>Free Track</div>
                <div className="text-amber-300">Premium Track (Cues & Stickers)</div>
              </div>

              {SEASON_PASS_TIERS.map((t) => {
                const unlocked = stats.seasonXp >= t.xpNeeded;
                const freeClaimed = stats.seasonClaimedTiers.includes(t.tier);
                const premClaimed = stats.seasonPremiumClaimedTiers.includes(t.tier);
                const freeCue = t.freeCueId ? getCueById(t.freeCueId) : null;
                const freeSticker = t.freeStickerId ? getStickerById(t.freeStickerId) : null;
                const premCue = t.premiumCueId ? getCueById(t.premiumCueId) : null;
                const premSticker = t.premiumStickerId ? getStickerById(t.premiumStickerId) : null;

                return (
                  <div
                    key={t.tier}
                    className="grid grid-cols-[54px_1fr_1fr] gap-2 items-stretch"
                  >
                    <div className="rounded-xl bg-black/40 border border-white/10 flex flex-col items-center justify-center p-1">
                      <span className="font-mono font-black text-xs text-amber-300">T{t.tier}</span>
                      <span className="text-[8px] font-mono text-white/50">{t.xpNeeded} XP</span>
                    </div>

                    {/* Free Track Cell */}
                    <div className="rounded-xl bg-white/[0.04] border border-white/10 p-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-extrabold truncate">
                          +{formatChips(t.coins)} · +{t.cash} Cash
                        </div>
                        {freeCue && (
                          <div className="text-[9px] text-sky-300 font-bold truncate">
                            Cue: {freeCue.name}
                          </div>
                        )}
                        {freeSticker && (
                          <div className="text-[9px] text-emerald-300 font-bold truncate">
                            {freeSticker.emoji} {freeSticker.name}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!unlocked || freeClaimed}
                        onClick={() => onClaimSeasonTier(t.tier, 'free')}
                        className={`px-2 py-1 rounded-lg text-[10px] font-black shrink-0 ${
                          freeClaimed
                            ? 'bg-white/10 text-white/40'
                            : unlocked
                            ? 'bg-emerald-400 text-[#03140b] active:scale-95'
                            : 'bg-white/5 text-white/35'
                        }`}
                      >
                        {freeClaimed ? '✓' : unlocked ? 'Claim' : 'Lock'}
                      </button>
                    </div>

                    {/* Premium Track Cell */}
                    <div className="rounded-xl bg-gradient-to-r from-amber-500/12 to-purple-500/15 border border-amber-400/35 p-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-extrabold text-amber-200 truncate">
                          +{formatChips(t.premiumCoins)} · +{t.premiumCash} Cash
                        </div>
                        {premCue && (
                          <div className="text-[9px] text-fuchsia-300 font-black truncate">
                            ★ {premCue.tier.toUpperCase()}: {premCue.name}
                          </div>
                        )}
                        {premSticker && (
                          <div className="text-[9px] text-yellow-200 font-bold truncate">
                            {premSticker.emoji} {premSticker.name}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!stats.poolPassPremium || !unlocked || premClaimed}
                        onClick={() => onClaimSeasonTier(t.tier, 'premium')}
                        className={`px-2 py-1 rounded-lg text-[10px] font-black shrink-0 flex items-center gap-0.5 ${
                          premClaimed
                            ? 'bg-white/10 text-white/40'
                            : stats.poolPassPremium && unlocked
                            ? 'bg-amber-400 text-[#1e1202] active:scale-95'
                            : 'bg-black/40 text-white/45'
                        }`}
                      >
                        {!stats.poolPassPremium && <Lock className="w-2.5 h-2.5" />}
                        {premClaimed ? '✓' : stats.poolPassPremium && unlocked ? 'Claim' : 'VIP'}
                      </button>
                    </div>
                  </div>
                );
              })}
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
