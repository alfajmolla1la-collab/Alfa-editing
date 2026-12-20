import React, { useEffect, useState } from 'react';
import {
  Trophy,
  Target,
  ShoppingBag,
  Settings,
  Plus,
  Medal,
  Coins,
  Gem,
  Shield,
  Mail,
} from 'lucide-react';
import { GameSettings, LobbyModal, PlayerStats } from '../../types/pool';
import {
  AVATAR_OPTIONS,
  INBOX_MESSAGES,
  PROFILE_FRAMES,
  SPECIAL_RINGS,
  TOUR_ARENAS,
  xpRequiredForLevel,
} from '../../game/tourCatalog';
import { computeGlobalCollectionPower, CUE_CATALOG } from '../../game/cueCatalog';
import { formatChips } from '../../services/poolStorage';
import { TableRingBadge } from './TableRingBadge';

interface LobbyTopBarProps {
  stats: PlayerStats;
  settings: GameSettings;
  claimableMissions: number;
  onOpenProfile: () => void;
  onOpenModal: (modal: LobbyModal) => void;
  onOpenSettings: () => void;
}

export const LobbyTopBar: React.FC<LobbyTopBarProps> = ({
  stats,
  settings,
  claimableMissions,
  onOpenProfile,
  onOpenModal,
  onOpenSettings,
}) => {
  const avatar = AVATAR_OPTIONS.find((a) => a.id === stats.avatarId) ?? AVATAR_OPTIONS[0];
  const frame = PROFILE_FRAMES.find((f) => f.id === stats.frameId) ?? PROFILE_FRAMES[0];
  const gcp = computeGlobalCollectionPower(stats.cueLevels);
  const ownedCount = Object.keys(stats.cueLevels).length;
  const xpReq = xpRequiredForLevel(stats.level);
  const xpPct = Math.min(100, Math.round((stats.xp / xpReq) * 100));
  const trophyPct = Math.min(100, Math.round((stats.trophies / 1750) * 100));

  const unreadInbox = INBOX_MESSAGES.filter(
    (m) => !(stats.claimedInboxIds || []).includes(m.id)
  ).length;
  const equippedRing = stats.equippedRingId
    ? TOUR_ARENAS.find((a) => a.id === stats.equippedRingId) ??
      SPECIAL_RINGS.find((r) => r.id === stats.equippedRingId) ??
      null
    : null;
  const socialPhoto =
    stats.linkedProviders?.facebook?.avatarUrl ||
    stats.linkedProviders?.google?.avatarUrl ||
    null;
  const [socialPhotoFailed, setSocialPhotoFailed] = useState(false);
  useEffect(() => {
    setSocialPhotoFailed(false);
  }, [socialPhoto]);

  return (
    <header className="h-11 sm:h-13 shrink-0 pl-safe pr-safe flex items-center justify-between gap-1.5 bg-gradient-to-b from-[#4c2f6e] via-[#34204f] to-[#1e1233] border-b border-white/15 shadow-lg z-20 overflow-x-auto no-scrollbar">
      {/* Left: Clubs + Player Mini Card + Golden Cues Button */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onOpenModal('clubs')}
          className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-gradient-to-b from-amber-300 to-amber-600 border border-amber-200/70 text-[#231502] flex flex-col items-center justify-center shadow active:scale-95 transition shrink-0"
          title="Clubs"
        >
          <span className="text-[11px] font-black leading-none">
            {stats.club ? stats.club.tag.slice(0, 2) : '8'}
          </span>
          <span className="text-[7px] font-extrabold uppercase tracking-tight leading-none mt-0.5">
            Club
          </span>
        </button>

        {/* Player Profile Trigger */}
        <button
          type="button"
          onClick={onOpenProfile}
          className="flex items-center gap-1.5 pr-2 py-0.5 pl-0.5 rounded-xl bg-black/35 border border-white/15 hover:bg-black/50 active:scale-95 transition shrink-0"
        >
          <div
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg border-2 flex items-center justify-center font-['Outfit'] font-black text-sm shadow-inner shrink-0 overflow-hidden ${frame.borderClass}`}
            style={{
              background: `linear-gradient(135deg, ${avatar.bgFrom}, ${avatar.bgTo})`,
              boxShadow: `0 0 10px ${frame.glow}`,
            }}
          >
            {socialPhoto && !socialPhotoFailed ? (
              <img
                src={socialPhoto}
                alt={settings.player1Name || 'Player'}
                referrerPolicy="no-referrer"
                onError={() => setSocialPhotoFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : avatar.imageUrl ? (
              <img
                src={avatar.imageUrl}
                alt={avatar.label}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="drop-shadow">{avatar.symbol}</span>
            )}
          </div>
          <div className="flex flex-col items-start min-w-[78px] sm:min-w-[100px]">
            <div className="flex items-center gap-1 w-full">
              <span className="px-1 rounded bg-sky-500 text-[9px] font-black text-white leading-tight">
                {stats.level}
              </span>
              <span className="text-[10px] sm:text-[11px] font-extrabold text-white truncate max-w-[66px] sm:max-w-[82px]">
                {settings.player1Name || 'Alfaj'}
              </span>
            </div>
            {/* Level XP progress bar */}
            <div className="relative w-full h-3 rounded-full bg-black/60 border border-sky-400/40 overflow-hidden mt-0.5">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-emerald-400"
                style={{ width: `${Math.max(4, xpPct)}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center text-[7.5px] font-mono font-black text-white drop-shadow">
                XP {stats.xp}/{xpReq}
              </span>
            </div>
            <div className="hidden">{trophyPct}</div>
          </div>
          {equippedRing && (
            <TableRingBadge
              badge={'ringBadge' in equippedRing ? equippedRing.ringBadge : equippedRing.badge}
              ringColor={equippedRing.ringColor}
              ringGem={equippedRing.ringGem}
              rarity={
                'ringRarity' in equippedRing
                  ? equippedRing.ringRarity
                  : 'rarity' in equippedRing
                  ? equippedRing.rarity
                  : undefined
              }
              size="xs"
              owned
              equipped
              animated={settings.animationsEnabled ?? true}
              className="ml-0.5"
            />
          )}
        </button>

        {/* Golden Cues Button (matches screenshot!) */}
        <button
          type="button"
          onClick={() => onOpenModal('cues')}
          className="relative flex items-center gap-1.5 h-9 sm:h-10 px-2 sm:px-2.5 rounded-xl bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] border border-yellow-100/80 text-[#2b1702] shadow-[0_2px_12px_rgba(250,204,21,0.35)] active:scale-95 transition shrink-0"
        >
          <span className="text-sm leading-none">🥢</span>
          <div className="flex flex-col items-start leading-none">
            <span className="text-[11px] font-black tracking-tight">Cues</span>
            <span className="text-[8px] font-extrabold text-[#451a03]/85">
              {ownedCount}/{CUE_CATALOG.length}
            </span>
          </div>
          <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#2b1702] text-amber-300 text-[9px] font-black">
            <Shield className="w-2.5 h-2.5" />
            {gcp}
          </span>
        </button>
      </div>

      {/* Center Nav Shortcuts */}
      <div className="hidden md:flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onOpenModal('missions')}
          className="relative flex flex-col items-center justify-center px-2.5 h-10 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 active:scale-95 transition"
        >
          <Target className="w-4 h-4 text-emerald-300" />
          <span className="text-[9px] font-bold text-white/90">Missions</span>
          {claimableMissions > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center border border-white">
              {claimableMissions}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => onOpenModal('leaderboard')}
          className="flex flex-col items-center justify-center px-2.5 h-10 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 active:scale-95 transition"
        >
          <Medal className="w-4 h-4 text-amber-300" />
          <span className="text-[9px] font-bold text-white/90">Leaders</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenModal('shop')}
          className="flex flex-col items-center justify-center px-2.5 h-10 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 active:scale-95 transition"
        >
          <ShoppingBag className="w-4 h-4 text-lime-300" />
          <span className="text-[9px] font-bold text-white/90">Shop</span>
        </button>
      </div>

      {/* Right Currency + Settings */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Diamonds */}
        <button
          type="button"
          onClick={() => onOpenModal('shop')}
          title="Diamonds"
          aria-label="Diamonds"
          className="flex items-center gap-1 h-8 pl-2 pr-1 rounded-lg bg-black/50 border border-cyan-400/40 hover:bg-black/70 active:scale-95 transition"
        >
          <Gem className="w-3.5 h-3.5 text-cyan-300" />
          <span className="font-mono text-[11px] font-black text-white">{stats.cash}</span>
          <span className="w-4 h-4 rounded bg-emerald-500 text-[#03140b] flex items-center justify-center">
            <Plus className="w-3 h-3 stroke-[3]" />
          </span>
        </button>

        {/* Chips / Coins */}
        <button
          type="button"
          onClick={() => onOpenModal('shop')}
          className="flex items-center gap-1 h-8 pl-2 pr-1 rounded-lg bg-black/50 border border-amber-400/40 hover:bg-black/70 active:scale-95 transition"
        >
          <Coins className="w-3.5 h-3.5 text-amber-400" />
          <span className="font-mono text-[11px] font-black text-amber-200">
            {formatChips(stats.coins)}
          </span>
          <span className="w-4 h-4 rounded bg-emerald-500 text-[#03140b] flex items-center justify-center">
            <Plus className="w-3 h-3 stroke-[3]" />
          </span>
        </button>

        {/* Compact mobile trophy/shop icon */}
        <button
          type="button"
          onClick={onOpenProfile}
          className="md:hidden w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center active:scale-95 transition"
          aria-label="Trophy Road"
        >
          <Trophy className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onOpenModal('inbox')}
          aria-label="Inbox"
          title="Inbox & Rewards"
          className="relative w-8 h-8 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-300/40 flex items-center justify-center text-sky-200 active:scale-95 transition"
        >
          <Mail className="w-4 h-4" />
          {unreadInbox > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[14px] h-3.5 px-0.5 rounded-full bg-rose-500 text-white text-[8px] font-black flex items-center justify-center border border-white">
              {unreadInbox}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Settings"
          className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white active:scale-95 transition"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
