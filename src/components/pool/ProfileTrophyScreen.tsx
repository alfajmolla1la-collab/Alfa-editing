import React, { useState } from 'react';
import {
  ChevronLeft,
  Trophy,
  Copy,
  Check,
  Shield,
  Coins,
  Banknote,
  Settings,
  Star,
  Gift,
} from 'lucide-react';
import { GameSettings, PlayerStats } from '../../types/pool';
import {
  AVATAR_OPTIONS,
  TOUR_ARENAS,
  TROPHY_MILESTONES,
  xpRequiredForLevel,
} from '../../game/tourCatalog';
import { computeGlobalCollectionPower, CUE_CATALOG, getCueById } from '../../game/cueCatalog';
import { formatChips } from '../../services/poolStorage';

interface ProfileTrophyScreenProps {
  stats: PlayerStats;
  settings: GameSettings;
  onBack: () => void;
  onOpenSettings: () => void;
  onOpenCues: () => void;
  onUpdateName: (name: string) => void;
  onSelectAvatar: (avatarId: string) => void;
  onClaimMilestone: (trophiesRequired: number) => void;
}

export const ProfileTrophyScreen: React.FC<ProfileTrophyScreenProps> = ({
  stats,
  settings,
  onBack,
  onOpenSettings,
  onOpenCues,
  onUpdateName,
  onSelectAvatar,
  onClaimMilestone,
}) => {
  const [tab, setTab] = useState<'profile' | 'trophy_road'>('profile');
  const [copiedUid, setCopiedUid] = useState(false);
  const [pickingAvatar, setPickingAvatar] = useState(false);

  const avatar = AVATAR_OPTIONS.find((a) => a.id === stats.avatarId) ?? AVATAR_OPTIONS[0];
  const xpReq = xpRequiredForLevel(stats.level);
  const xpPct = Math.min(100, Math.round((stats.xp / xpReq) * 100));
  const trophyPct = Math.min(100, Math.round((stats.trophies / 1750) * 100));
  const winRate =
    stats.matchesPlayed > 0
      ? ((stats.wins / stats.matchesPlayed) * 100).toFixed(1)
      : '0.0';
  const gcp = computeGlobalCollectionPower(stats.cueLevels);
  const ownedCues = Object.keys(stats.cueLevels).map((id) => getCueById(id));

  const handleCopyUid = () => {
    try {
      navigator.clipboard?.writeText(stats.uid);
    } catch {
      // ignore
    }
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 1500);
  };

  return (
    <div className="fixed inset-0 flex flex-col bg-[#1e1e36] text-white overflow-hidden select-none">
      {/* Top Bar matching Screenshot 2 */}
      <header className="h-12 shrink-0 px-2.5 flex items-center justify-between gap-2 bg-gradient-to-b from-[#3d3a64] to-[#262344] border-b border-white/10">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="w-8 h-8 rounded-lg bg-gradient-to-b from-rose-500 to-red-700 flex items-center justify-center shadow active:scale-95 transition"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-1 bg-black/30 p-0.5 rounded-xl border border-white/10">
            <button
              type="button"
              onClick={() => setTab('profile')}
              className={`px-3 py-1 rounded-lg text-xs font-extrabold transition ${
                tab === 'profile'
                  ? 'bg-indigo-500 text-white shadow'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              Profile
            </button>
            <button
              type="button"
              onClick={() => setTab('trophy_road')}
              className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-extrabold transition ${
                tab === 'trophy_road'
                  ? 'bg-amber-500 text-[#1e1202] shadow'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              Trophy Road
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-black/40 border border-amber-400/35 text-[11px] font-mono font-black text-amber-200">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            {formatChips(stats.coins)}
          </div>
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-black/40 border border-emerald-400/35 text-[11px] font-mono font-black text-emerald-200">
            <Banknote className="w-3.5 h-3.5 text-emerald-400" />
            {stats.cash}
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center active:scale-95 transition"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4">
        {tab === 'profile' ? (
          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-3.5 max-w-[920px] mx-auto">
            {/* Left Identity Card */}
            <div className="rounded-2xl bg-[#141428] border border-white/10 p-3.5 flex flex-col items-center">
              <div className="relative mb-3">
                <button
                  type="button"
                  onClick={() => setPickingAvatar((v) => !v)}
                  className="w-24 h-24 rounded-2xl border-4 border-amber-400 flex items-center justify-center text-4xl font-black shadow-[0_0_24px_rgba(251,191,36,0.35)] active:scale-95 transition"
                  style={{
                    background: `linear-gradient(135deg, ${avatar.bgFrom}, ${avatar.bgTo})`,
                  }}
                >
                  {avatar.symbol}
                </button>
                <span className="absolute -bottom-1.5 right-0 px-1.5 py-0.5 rounded bg-sky-500 text-[9px] font-black">
                  Edit
                </span>
              </div>

              {pickingAvatar && (
                <div className="grid grid-cols-3 gap-1.5 mb-3 w-full">
                  {AVATAR_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onSelectAvatar(opt.id);
                        setPickingAvatar(false);
                      }}
                      className={`h-10 rounded-lg border-2 flex items-center justify-center font-black text-base transition ${
                        opt.id === stats.avatarId ? 'border-amber-300 scale-105' : 'border-white/15'
                      }`}
                      style={{
                        background: `linear-gradient(135deg, ${opt.bgFrom}, ${opt.bgTo})`,
                      }}
                    >
                      {opt.symbol}
                    </button>
                  ))}
                </div>
              )}

              <input
                type="text"
                maxLength={14}
                value={settings.player1Name}
                onChange={(e) => onUpdateName(e.target.value)}
                aria-label="Player Username"
                className="w-full text-center font-['Outfit'] text-base font-extrabold rounded-xl bg-white/[0.06] border border-white/15 px-2.5 py-1.5 focus:outline-none focus:border-amber-400 mb-2.5"
              />

              <button
                type="button"
                onClick={handleCopyUid}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.05] text-[10px] font-mono text-white/75 mb-1.5 hover:bg-white/[0.1]"
              >
                <span>UID: {stats.uid}</span>
                {copiedUid ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-sky-300" />
                )}
              </button>
              <div className="w-full px-2.5 py-1 rounded-lg bg-white/[0.04] text-[10px] font-mono text-white/55 mb-2">
                SID: {stats.sid}
              </div>
              <div className="text-[9px] text-white/40 mt-auto">ALFAJ 8 Ball Pool v5.0</div>
            </div>

            {/* Right Stats, Rings & Cue Collections */}
            <div className="flex flex-col gap-3">
              {/* Level Progress & Trophies */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-[#272746] border border-white/10 p-2.5">
                  <div className="flex items-center justify-between text-[10px] font-bold mb-1">
                    <span className="flex items-center gap-1 text-sky-300">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      Level Progress
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-sky-500 text-white font-black">
                      LV {stats.level}
                    </span>
                  </div>
                  <div className="relative h-4 rounded-full bg-black/50 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-sky-500 to-cyan-300"
                      style={{ width: `${Math.max(4, xpPct)}%` }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-[9px] font-mono font-black drop-shadow">
                      {stats.xp}/{xpReq} XP
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#272746] border border-white/10 p-2.5">
                  <div className="flex items-center justify-between text-[10px] font-bold mb-1">
                    <span className="flex items-center gap-1 text-amber-300">
                      <Trophy className="w-3.5 h-3.5" />
                      Trophies
                    </span>
                    <span className="text-amber-200 font-mono">{stats.trophies}/1750</span>
                  </div>
                  <div className="relative h-4 rounded-full bg-black/50 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-yellow-200"
                      style={{ width: `${Math.max(4, trophyPct)}%` }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-[9px] font-mono font-black drop-shadow">
                      {trophyPct}% Road
                    </span>
                  </div>
                </div>
              </div>

              {/* Stage Stats Panel matching Screenshot 2 */}
              <div className="rounded-xl bg-[#272746] border border-white/10 p-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <div className="text-[10px] text-white/55">Total Matches</div>
                  <div className="font-mono font-black text-base text-white">
                    {stats.matchesPlayed}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-white/55">Win Rate</div>
                  <div className="font-mono font-black text-base text-emerald-300">{winRate}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-white/55">Win Streak</div>
                  <div className="font-mono font-black text-base text-amber-300">
                    {stats.currentStreak} (Best {stats.bestStreak})
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-white/55">Win Chips</div>
                  <div className="font-mono font-black text-sm text-amber-200">
                    {stats.winChips.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-white/55">Owned Chips</div>
                  <div className="font-mono font-black text-sm text-yellow-300">
                    {stats.coins.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-white/55">Balls Potted</div>
                  <div className="font-mono font-black text-sm text-sky-300">
                    {stats.ballsPocketed}
                  </div>
                </div>
              </div>

              {/* Championship Ring Collection */}
              <div className="rounded-xl bg-[#272746] border border-white/10 p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold">Championship Rings</span>
                  <span className="text-[10px] font-mono text-amber-300">
                    {stats.rings.length}/{TOUR_ARENAS.length} Owned
                  </span>
                </div>
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                  {TOUR_ARENAS.map((a) => {
                    const owned = stats.rings.includes(a.id);
                    return (
                      <div key={a.id} className="flex flex-col items-center shrink-0">
                        <div
                          className={`w-12 h-12 rounded-full border-4 flex items-center justify-center shadow-lg transition ${
                            owned ? 'opacity-100 scale-100' : 'opacity-30 grayscale'
                          }`}
                          style={{
                            borderColor: a.ringColor,
                            background: `radial-gradient(circle at 35% 30%, ${a.ringGem}, #09090b 85%)`,
                          }}
                        >
                          <span className="text-[9px] font-black text-white">{a.ringBadge}</span>
                        </div>
                        <span className="text-[8px] font-bold text-white/75 mt-1 truncate max-w-[54px]">
                          {a.ringName.replace(' Ring', '')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Global Collection Power + Cue Collections */}
              <button
                type="button"
                onClick={onOpenCues}
                className="rounded-xl bg-gradient-to-r from-[#322959] to-[#233252] border border-amber-400/35 p-3 flex items-center justify-between hover:brightness-110 active:scale-[0.99] transition text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-b from-amber-300 to-amber-600 text-[#1e1202] flex flex-col items-center justify-center font-black">
                    <Shield className="w-4 h-4" />
                    <span className="text-[10px] leading-none">{gcp}</span>
                  </div>
                  <div>
                    <div className="text-xs font-extrabold">Global Cue Collection</div>
                    <div className="text-[10px] text-white/65">
                      {ownedCues.length} / {CUE_CATALOG.length} cues unlocked · Tap to customize
                    </div>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-lg bg-amber-400 text-[#1e1202] text-[10px] font-black">
                  Open Cues
                </span>
              </button>
            </div>
          </div>
        ) : (
          /* Trophy Road Tab */
          <div className="max-w-[780px] mx-auto flex flex-col gap-2.5">
            <div className="rounded-xl bg-[#272746] border border-amber-400/30 p-3 flex items-center justify-between">
              <div>
                <h2 className="font-['Outfit'] text-base font-black text-amber-300">
                  Trophy Road Milestones
                </h2>
                <p className="text-[11px] text-white/65">
                  Win 1v1 matches to earn trophies and unlock rewards
                </p>
              </div>
              <div className="flex items-center gap-1.5 font-mono font-black text-lg text-amber-300">
                <Trophy className="w-5 h-5" />
                {stats.trophies}
              </div>
            </div>

            {TROPHY_MILESTONES.map((m) => {
              const reached = stats.trophies >= m.trophiesRequired;
              const claimed = stats.claimedTrophyMilestones.includes(m.trophiesRequired);
              return (
                <div
                  key={m.trophiesRequired}
                  className={`rounded-xl border p-3 flex items-center justify-between gap-3 ${
                    reached
                      ? 'bg-emerald-950/55 border-emerald-400/45'
                      : 'bg-[#272746] border-white/10 opacity-75'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-black/40 border border-amber-400/40 flex flex-col items-center justify-center shrink-0">
                      <Trophy className="w-4 h-4 text-amber-300" />
                      <span className="text-[10px] font-mono font-black text-amber-200">
                        {m.trophiesRequired}
                      </span>
                    </div>
                    <div>
                      <div className="text-xs font-extrabold">{m.label}</div>
                      <div className="text-[11px] text-white/70 flex items-center gap-2 mt-0.5">
                        <span className="text-amber-300 font-bold">
                          +{formatChips(m.rewardCoins)} Coins
                        </span>
                        <span className="text-emerald-300 font-bold">+{m.rewardCash} Cash</span>
                        {m.rewardCueId && (
                          <span className="text-pink-300 font-bold flex items-center gap-0.5">
                            <Gift className="w-3 h-3" /> Royal Reign Cue
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!reached || claimed}
                    onClick={() => onClaimMilestone(m.trophiesRequired)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black transition ${
                      claimed
                        ? 'bg-white/10 text-white/45 cursor-default'
                        : reached
                        ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-[#1e1202] active:scale-95'
                        : 'bg-white/5 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    {claimed ? 'Claimed' : reached ? 'Claim' : 'Locked'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};
