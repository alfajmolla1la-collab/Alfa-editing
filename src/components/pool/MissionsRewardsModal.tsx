import React from 'react';
import { X, Target, Gift, Medal, Crown, Check, Trophy } from 'lucide-react';
import { GameSettings, PlayerStats } from '../../types/pool';
import {
  DAILY_REWARDS_TABLE,
  SEASON_PASS_TIERS,
  buildLeaderboard,
} from '../../game/tourCatalog';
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
  onClaimSeasonTier: (tier: number) => void;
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
}) => {
  const leaderboard = buildLeaderboard(
    settings.player1Name || 'Alfaj',
    stats.level,
    stats.trophies,
    stats.winChips
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2.5 sm:p-4">
      <div className="w-full max-w-[780px] h-[90vh] max-h-[500px] rounded-2xl border border-sky-400/35 bg-[#121629] text-white flex flex-col overflow-hidden shadow-2xl">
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
              {stats.missions.map((m) => {
                const done = m.progress >= m.target;
                const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                return (
                  <div
                    key={m.id}
                    className="rounded-xl bg-white/[0.05] border border-white/10 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-extrabold">{m.title}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <div className="flex-1 h-2.5 rounded-full bg-black/50 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-500 to-lime-300"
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
                        <span className="text-sky-300 font-bold">+{m.rewardXp} XP</span>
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
                      {m.claimed ? 'Claimed' : done ? 'Claim' : 'In Progress'}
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
            <div className="flex flex-col gap-2">
              <div className="rounded-xl bg-gradient-to-r from-amber-500/25 to-purple-900/50 border border-amber-400/40 p-3 flex items-center justify-between mb-1">
                <div>
                  <div className="text-sm font-black text-amber-200">Season of Legends</div>
                  <div className="text-[11px] text-white/75">Win matches & complete missions for Pool Pass XP</div>
                </div>
                <span className="font-mono font-black text-base text-amber-300">
                  {stats.seasonXp}/1000 XP
                </span>
              </div>
              {SEASON_PASS_TIERS.map((t) => {
                const unlocked = stats.seasonXp >= t.xpNeeded;
                const claimed = stats.seasonClaimedTiers.includes(t.tier);
                return (
                  <div
                    key={t.tier}
                    className="rounded-xl bg-white/[0.05] border border-white/10 p-2.5 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-lg bg-amber-400/20 border border-amber-300/40 flex items-center justify-center font-black text-amber-200 text-xs">
                        T{t.tier}
                      </span>
                      <div>
                        <div className="text-xs font-extrabold">
                          +{formatChips(t.coins)} Coins · +{t.cash} Cash
                        </div>
                        <div className="text-[10px] text-white/55">Requires {t.xpNeeded} Season XP</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!unlocked || claimed}
                      onClick={() => onClaimSeasonTier(t.tier)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black ${
                        claimed
                          ? 'bg-white/10 text-white/40'
                          : unlocked
                          ? 'bg-amber-400 text-[#1e1202] active:scale-95'
                          : 'bg-white/5 text-white/40'
                      }`}
                    >
                      {claimed ? 'Claimed' : unlocked ? 'Claim' : 'Locked'}
                    </button>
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
