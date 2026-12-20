import React, { useEffect, useState } from 'react';
import {
  Gift,
  Sparkles,
  PiggyBank,
  ShoppingBag,
  Gamepad2,
  Lock,
  PackageOpen,
  Flame,
  Trophy,
  Target,
  Crown,
  Shield,
  Medal,
} from 'lucide-react';
import { ChestSlot, GameSettings, LobbyModal, PlayerStats } from '../../types/pool';
import { BALL_SPEED_CONFIGS } from '../../game/poolConstants';
import { POOL_PASS_MAX_XP } from '../../game/tourCatalog';
import { getStickerById } from '../../game/stickerCatalog';
import { LobbyTopBar } from './LobbyTopBar';

interface HomeLobbyScreenProps {
  stats: PlayerStats;
  settings: GameSettings;
  claimableMissions: number;
  dailyReady: boolean;
  onOpenMatchLobby: () => void;
  onOpenProfile: () => void;
  onOpenModal: (modal: LobbyModal) => void;
  onOpenSettings: () => void;
  onOpenChest: (slotIndex: number) => void;
  onOpenCueById: (cueId: string) => void;
}

function formatChestTimer(unlockAtMs: number, now: number): string {
  const remSec = Math.max(0, Math.ceil((unlockAtMs - now) / 1000));
  const m = Math.floor(remSec / 60);
  const s = remSec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export const HomeLobbyScreen: React.FC<HomeLobbyScreenProps> = ({
  stats,
  settings,
  claimableMissions,
  dailyReady,
  onOpenMatchLobby,
  onOpenProfile,
  onOpenModal,
  onOpenSettings,
  onOpenChest,
  onOpenCueById,
}) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const firstMission = stats.missions.find((m) => !m.claimed) ?? stats.missions[0];
  const speedLabel = BALL_SPEED_CONFIGS[settings.ballSpeed].label;

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden select-none text-white bg-[#0a2d1b]">
      {/* Green Pool Lounge Background matching Screenshot 1 */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: 'url(/assets/pool/hero-table.jpg)' }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#2b1044]/75 via-[#09321e]/55 to-[#04140c]/90" />

      <LobbyTopBar
        stats={stats}
        settings={settings}
        claimableMissions={claimableMissions}
        onOpenProfile={onOpenProfile}
        onOpenModal={onOpenModal}
        onOpenSettings={onOpenSettings}
      />

      {/* Main Lobby Body */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col justify-between px-2.5 sm:px-5 py-2 sm:py-3">
        {/* Sub-bar: Left shortcuts | Center Logo | Right Pool Pass */}
        <div className="flex items-start justify-between gap-2">
          {/* Left Quick Action Badges */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => onOpenModal('shop')}
              className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl bg-gradient-to-b from-sky-500/80 to-blue-800/85 border border-sky-200/40 shadow-md active:scale-95 transition"
            >
              <PiggyBank className="w-4 h-4 text-amber-300" />
              <span className="text-[8px] sm:text-[9px] font-extrabold leading-none">Bank</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('rewards')}
              className="relative flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl bg-gradient-to-b from-amber-400/90 to-orange-700/90 border border-yellow-100/50 shadow-md active:scale-95 transition"
            >
              <Gift className="w-4 h-4 text-white" />
              <span className="text-[8px] sm:text-[9px] font-extrabold leading-none">Daily</span>
              {dailyReady && (
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 border border-white text-[8px] font-black flex items-center justify-center">
                  !
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('minigames')}
              className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl bg-gradient-to-b from-fuchsia-500/85 to-purple-900/90 border border-pink-200/40 shadow-md active:scale-95 transition"
            >
              <Sparkles className="w-4 h-4 text-yellow-200" />
              <span className="text-[8px] sm:text-[9px] font-extrabold leading-none">Spin</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('clubs')}
              className="hidden sm:flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl bg-gradient-to-b from-amber-500/80 to-amber-900/90 border border-amber-200/40 shadow-md active:scale-95 transition"
            >
              <Shield className="w-4 h-4 text-yellow-200" />
              <span className="text-[8px] sm:text-[9px] font-extrabold leading-none">Clubs</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('leaderboard')}
              className="hidden sm:flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl bg-gradient-to-b from-emerald-500/80 to-teal-900/90 border border-emerald-200/40 shadow-md active:scale-95 transition"
            >
              <Medal className="w-4 h-4 text-amber-200" />
              <span className="text-[8px] sm:text-[9px] font-extrabold leading-none">Leaders</span>
            </button>
          </div>

          {/* Center Glossy 8-Ball Logo */}
          <div className="flex flex-col items-center text-center pointer-events-none">
            <div className="flex items-center gap-2">
              <img
                src="/assets/pool/8ball-king-logo.jpg"
                alt="8 Ball King"
                className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl object-cover ring-2 ring-amber-300/80 shadow-[0_0_20px_rgba(250,204,21,0.45)]"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
              <div className="text-left">
                <h1 className="font-['Outfit'] text-lg sm:text-2xl font-black tracking-tight leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  8 BALL <span className="text-amber-300">KING</span>
                </h1>
                <div className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-[0.2em] text-emerald-300 drop-shadow">
                  Pro Arena · {speedLabel} · {settings.cuePowerPercent}%
                </div>
              </div>
            </div>
          </div>

          {/* Right Season Pass Card */}
          <button
            type="button"
            onClick={() => onOpenModal('seasons')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 border border-yellow-100/80 text-[#2b1702] shadow-lg active:scale-95 transition shrink-0"
          >
            <Crown className="w-4 h-4 shrink-0" />
            <div className="flex flex-col items-start leading-none">
              <span className="text-[9px] sm:text-[10px] font-black uppercase">
                {stats.poolPassPremium ? 'VIP Pass' : 'Pool Pass'}
              </span>
              <span className="text-[8px] font-bold opacity-85 mt-0.5">
                {stats.seasonXp}/{POOL_PASS_MAX_XP} XP
              </span>
            </div>
          </button>
        </div>

        {/* Center Hero Colorful Mode Cards (1v1, 1M/5M/10M Tables, Table & Stickers, Shop, Minigames) */}
        <div className="grid grid-cols-5 gap-2 sm:gap-3 max-w-[960px] w-full mx-auto my-auto py-1.5">
          {/* Play 1 on 1 */}
          <button
            type="button"
            onClick={onOpenMatchLobby}
            className="group relative h-24 sm:h-32 rounded-2xl border-2 border-lime-300/85 bg-gradient-to-b from-[#4ade80] via-[#16a34a] to-[#0f5b28] shadow-[0_10px_28px_rgba(22,163,74,0.5)] flex flex-col items-center justify-center p-2 hover:brightness-110 active:scale-[0.97] transition overflow-hidden"
          >
            <Trophy className="w-7 h-7 sm:w-9 sm:h-9 text-white/95 drop-shadow mb-1" />
            <span className="font-['Outfit'] text-sm sm:text-xl font-black leading-tight text-white drop-shadow">
              Play
            </span>
            <span className="font-['Outfit'] text-xs sm:text-base font-extrabold text-lime-100 leading-none">
              1 on 1
            </span>
          </button>

          {/* Permanent Fixed Ring Tables (1M to 1B) */}
          <button
            type="button"
            onClick={onOpenMatchLobby}
            className="relative h-24 sm:h-32 rounded-2xl border-2 border-amber-300/90 bg-gradient-to-b from-[#f59e0b] via-[#b45309] to-[#451a03] shadow-[0_10px_24px_rgba(217,119,6,0.45)] flex flex-col items-center justify-center p-2 hover:brightness-110 active:scale-[0.97] transition overflow-hidden"
          >
            <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-emerald-400 text-[#03140b] text-[7px] sm:text-[8px] font-black uppercase">
              Fixed
            </span>
            <Flame className="w-6 h-6 sm:w-8 sm:h-8 text-yellow-200 drop-shadow mb-1" />
            <span className="font-['Outfit'] text-[11px] sm:text-sm font-black leading-tight text-center text-white drop-shadow">
              1M–1B Rings
            </span>
            <span className="text-[8px] sm:text-[10px] font-bold text-amber-200 mt-0.5">
              Permanent Tables
            </span>
          </button>

          {/* Table Collection & Stickers (Chicken Sticker!) */}
          <button
            type="button"
            onClick={() => onOpenModal('tables')}
            className="relative h-24 sm:h-32 rounded-2xl border-2 border-yellow-200/80 bg-gradient-to-b from-[#0ea5e9] via-[#1d4ed8] to-[#1e1b4b] shadow-[0_10px_24px_rgba(29,78,216,0.45)] flex flex-col items-center justify-center p-2 hover:brightness-110 active:scale-[0.97] transition overflow-hidden"
          >
            <span className="text-2xl sm:text-3xl leading-none mb-1 drop-shadow">
              {getStickerById(stats.selectedStickerId).emoji}
            </span>
            <span className="font-['Outfit'] text-[11px] sm:text-sm font-black leading-tight text-center text-white drop-shadow">
              Tables & Rings
            </span>
            <span className="text-[8px] sm:text-[10px] font-bold text-amber-200 mt-0.5">
              {stats.rings.length} Rings · {stats.unlockedStickerIds.length} Decals
            </span>
          </button>

          {/* Legendary Cues & Shop */}
          <button
            type="button"
            onClick={() => onOpenModal('shop')}
            className="relative h-24 sm:h-32 rounded-2xl border-2 border-sky-300/80 bg-gradient-to-b from-[#38bdf8] via-[#2563eb] to-[#172554] shadow-[0_10px_24px_rgba(37,99,235,0.42)] flex flex-col items-center justify-center p-2 hover:brightness-110 active:scale-[0.97] transition overflow-hidden"
          >
            <ShoppingBag className="w-6 h-6 sm:w-8 sm:h-8 text-amber-300 drop-shadow mb-1" />
            <span className="font-['Outfit'] text-[11px] sm:text-sm font-black leading-tight text-center text-white drop-shadow">
              Shop & Cues
            </span>
            <span className="text-[8px] sm:text-[10px] font-bold text-sky-100 mt-0.5">
              Coins & Felt
            </span>
          </button>

          {/* Minigames / Practice / Leaderboards */}
          <button
            type="button"
            onClick={() => onOpenModal('minigames')}
            className="relative h-24 sm:h-32 rounded-2xl border-2 border-teal-200/80 bg-gradient-to-b from-[#2dd4bf] via-[#0d9488] to-[#115e59] shadow-[0_10px_24px_rgba(13,148,136,0.45)] flex flex-col items-center justify-center p-2 hover:brightness-110 active:scale-[0.97] transition overflow-hidden"
          >
            <Gamepad2 className="w-6 h-6 sm:w-8 sm:h-8 text-white drop-shadow mb-1" />
            <span className="font-['Outfit'] text-xs sm:text-base font-black leading-tight text-white drop-shadow">
              Lucky Spin
            </span>
            <span className="font-['Outfit'] text-[10px] sm:text-sm font-extrabold text-teal-100 leading-none">
              & Practice
            </span>
          </button>
        </div>

        {/* Bottom Row: Mission Tracker | 4 Victory Chest Slots | Featured Mythic Cue */}
        <div className="flex items-end justify-between gap-2">
          {/* Active Mission Pill */}
          <button
            type="button"
            onClick={() => onOpenModal('missions')}
            className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-blue-950/85 border border-sky-400/45 shadow-md active:scale-95 transition max-w-[180px]"
          >
            <Target className="w-4 h-4 text-emerald-300 shrink-0" />
            <div className="text-left min-w-0">
              <div className="text-[9px] font-bold text-white truncate">
                {firstMission?.title}
              </div>
              <div className="text-[9px] font-mono font-black text-amber-300">
                {firstMission ? `${Math.min(firstMission.progress, firstMission.target)}/${firstMission.target}` : 'Done'}
              </div>
            </div>
          </button>

          {/* 4 Blue Victory Chest Slots */}
          <div className="flex-1 flex items-center justify-center gap-1.5 sm:gap-2.5">
            {stats.chests.map((chest: ChestSlot) => {
              const ready = !chest.empty && chest.unlockAtMs > 0 && chest.unlockAtMs <= now;
              const waiting = !chest.empty && chest.unlockAtMs === 0;
              const counting = !chest.empty && chest.unlockAtMs > now;
              return (
                <button
                  key={chest.slotIndex}
                  type="button"
                  onClick={() => onOpenChest(chest.slotIndex)}
                  className={`flex flex-col items-center justify-center w-16 sm:w-20 py-1.5 px-1 rounded-xl border transition active:scale-95 ${
                    chest.empty
                      ? 'bg-black/45 border-white/15 text-white/40'
                      : ready
                      ? 'bg-gradient-to-b from-amber-400 to-emerald-600 border-yellow-200 text-white shadow-[0_0_16px_rgba(251,191,36,0.6)] animate-pulse'
                      : waiting
                      ? 'bg-gradient-to-b from-sky-500/85 to-blue-900 border-sky-300/70 text-white'
                      : 'bg-gradient-to-b from-blue-600/80 to-slate-900 border-sky-400/50 text-sky-100'
                  }`}
                >
                  {chest.empty ? (
                    <Lock className="w-4 h-4 mb-0.5" />
                  ) : (
                    <PackageOpen className="w-4 h-4 mb-0.5 text-amber-200" />
                  )}
                  <span className="text-[8px] sm:text-[9px] font-black uppercase leading-none">
                    {chest.empty
                      ? 'Win Box'
                      : ready
                      ? 'Open!'
                      : waiting
                      ? 'Unlock'
                      : formatChestTimer(chest.unlockAtMs, now)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Featured Mythic Cue Card (like Royal Reign in Screenshot 1!) */}
          <button
            type="button"
            onClick={() => onOpenCueById('cue-royal-reign')}
            className="hidden sm:flex flex-col items-center justify-center px-3 py-1.5 rounded-xl bg-gradient-to-br from-fuchsia-900/90 via-purple-950/90 to-indigo-950 border border-pink-400/55 shadow-lg active:scale-95 transition"
          >
            <span className="text-[9px] font-black uppercase tracking-wider text-amber-300">
              Royal Reign
            </span>
            <span className="text-[8px] font-semibold text-pink-200">
              Mythic Cue · View
            </span>
          </button>
        </div>
      </main>
    </div>
  );
};
