import { DEFAULT_GAME_SETTINGS } from '../game/poolConstants';
import { createStarterMissions } from '../game/tourCatalog';
import { ChestSlot, GameSettings, PlayerStats } from '../types/pool';

const SETTINGS_KEY = 'alfaj_pool_settings_v2';
const STATS_KEY = 'alfaj_pool_stats_v2';

function createDefaultChests(): ChestSlot[] {
  return [
    { slotIndex: 0, tier: 'classic', unlockAtMs: 0, durationSec: 180, empty: true },
    { slotIndex: 1, tier: 'classic', unlockAtMs: 0, durationSec: 180, empty: true },
    { slotIndex: 2, tier: 'rare', unlockAtMs: 0, durationSec: 360, empty: true },
    { slotIndex: 3, tier: 'epic', unlockAtMs: 0, durationSec: 600, empty: true },
  ];
}

function generateUid(prefix: string): string {
  const num = Math.floor(10000000 + Math.random() * 89999999);
  return `${prefix}-${num}`;
}

export const DEFAULT_STATS: PlayerStats = {
  matchesPlayed: 0,
  wins: 0,
  losses: 0,
  ballsPocketed: 0,
  bestStreak: 0,
  currentStreak: 0,
  coins: 25000,
  cash: 25,
  xp: 120,
  level: 1,
  trophies: 0,
  winChips: 0,
  uid: generateUid('ALF'),
  sid: generateUid('SID'),
  avatarId: 'cyber-8',
  rings: [],
  tourTrophies: {},
  equippedCueId: 'cue-001',
  cueLevels: { 'cue-001': 1 },
  chests: createDefaultChests(),
  dailyStreakDay: 1,
  lastDailyClaimDate: '',
  missions: createStarterMissions(),
  claimedTrophyMilestones: [],
  seasonXp: 40,
  seasonClaimedTiers: [],
  lastSpinDate: '',
  activeTourId: 'london',
};

export function loadPoolSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_GAME_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_GAME_SETTINGS,
      ...parsed,
      cuePowerPercent: Math.max(1, Math.min(100, Number(parsed.cuePowerPercent ?? 100))),
    };
  } catch {
    return { ...DEFAULT_GAME_SETTINGS };
  }
}

export function savePoolSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors on restricted webviews
  }
}

export function loadPoolStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) {
      const fresh: PlayerStats = {
        ...DEFAULT_STATS,
        uid: generateUid('ALF'),
        sid: generateUid('SID'),
        chests: createDefaultChests(),
        missions: createStarterMissions(),
        cueLevels: { 'cue-001': 1 },
      };
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    return {
      ...DEFAULT_STATS,
      ...parsed,
      cueLevels: { 'cue-001': 1, ...(parsed.cueLevels || {}) },
      tourTrophies: { ...(parsed.tourTrophies || {}) },
      rings: Array.isArray(parsed.rings) ? parsed.rings : [],
      chests:
        Array.isArray(parsed.chests) && parsed.chests.length === 4
          ? parsed.chests
          : createDefaultChests(),
      missions:
        Array.isArray(parsed.missions) && parsed.missions.length > 0
          ? parsed.missions
          : createStarterMissions(),
      claimedTrophyMilestones: Array.isArray(parsed.claimedTrophyMilestones)
        ? parsed.claimedTrophyMilestones
        : [],
      seasonClaimedTiers: Array.isArray(parsed.seasonClaimedTiers)
        ? parsed.seasonClaimedTiers
        : [],
    };
  } catch {
    return { ...DEFAULT_STATS, missions: createStarterMissions(), chests: createDefaultChests() };
  }
}

export function savePoolStats(stats: PlayerStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

export function formatChips(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n % 1_000 === 0 ? 0 : 1)}K`;
  return String(n);
}
