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
  coins: 12_000_000, // 12M starter balance so 1M / 5M / 10M tables are immediately playable
  cash: 50,
  xp: 120,
  level: 1,
  trophies: 0,
  winChips: 0, // Strictly calculated from completed won matches (separate from balance!)
  uid: generateUid('ALF'),
  sid: generateUid('SID'),
  avatarId: 'cyber-8',
  rings: ['royal-purple-ring'],
  equippedRingId: 'royal-purple-ring',
  ringWinsByTour: {},
  tourTrophies: {},
  equippedCueId: 'cue-001',
  cueLevels: { 'cue-001': 1 },
  chests: createDefaultChests(),
  dailyStreakDay: 1,
  lastDailyClaimDate: '',
  missions: createStarterMissions(),
  claimedTrophyMilestones: [],
  seasonXp: 80,
  seasonClaimedTiers: [],
  poolPassPremium: false,
  seasonPremiumClaimedTiers: [],
  lastSpinDate: '',
  activeTourId: 'table-1m',
  selectedStickerId: 'chicken',
  unlockedStickerIds: ['chicken', 'none'],
  customEntryFeeByTour: {},
  matchHistory: [],
  processedMatchIds: [],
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
      return {
        ...DEFAULT_STATS,
        uid: generateUid('ALF'),
        sid: generateUid('SID'),
        chests: createDefaultChests(),
        missions: createStarterMissions(),
        cueLevels: { 'cue-001': 1 },
        unlockedStickerIds: ['chicken', 'none'],
        customEntryFeeByTour: {},
        matchHistory: [],
        processedMatchIds: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    const existingMissions = Array.isArray(parsed.missions) ? parsed.missions : [];
    const starterMissions = createStarterMissions();
    // Preserve player progress while appending any newly introduced weekly missions
    const mergedMissions = starterMissions.map((sm) => {
      const found = existingMissions.find((em) => em.id === sm.id);
      return found ? { ...sm, ...found, period: sm.period } : sm;
    });

    const unlockedStickers = Array.isArray(parsed.unlockedStickerIds)
      ? Array.from(new Set(['chicken', 'none', ...parsed.unlockedStickerIds]))
      : ['chicken', 'none'];

    return {
      ...DEFAULT_STATS,
      ...parsed,
      cueLevels: { 'cue-001': 1, ...(parsed.cueLevels || {}) },
      tourTrophies: { ...(parsed.tourTrophies || {}) },
      rings: Array.isArray(parsed.rings)
        ? Array.from(new Set(['royal-purple-ring', ...parsed.rings]))
        : ['royal-purple-ring'],
      equippedRingId:
        parsed.equippedRingId === null
          ? null
          : parsed.equippedRingId || 'royal-purple-ring',
      ringWinsByTour: { ...(parsed.ringWinsByTour || {}) },
      chests:
        Array.isArray(parsed.chests) && parsed.chests.length === 4
          ? parsed.chests
          : createDefaultChests(),
      missions: mergedMissions,
      claimedTrophyMilestones: Array.isArray(parsed.claimedTrophyMilestones)
        ? parsed.claimedTrophyMilestones
        : [],
      seasonClaimedTiers: Array.isArray(parsed.seasonClaimedTiers)
        ? parsed.seasonClaimedTiers
        : [],
      poolPassPremium: Boolean(parsed.poolPassPremium),
      seasonPremiumClaimedTiers: Array.isArray(parsed.seasonPremiumClaimedTiers)
        ? parsed.seasonPremiumClaimedTiers
        : [],
      selectedStickerId:
        parsed.selectedStickerId && unlockedStickers.includes(parsed.selectedStickerId)
          ? parsed.selectedStickerId
          : 'chicken',
      unlockedStickerIds: unlockedStickers,
      customEntryFeeByTour: { ...(parsed.customEntryFeeByTour || {}) },
      matchHistory: Array.isArray(parsed.matchHistory) ? parsed.matchHistory.slice(0, 50) : [],
      processedMatchIds: Array.isArray(parsed.processedMatchIds)
        ? parsed.processedMatchIds.slice(-150)
        : [],
    };
  } catch {
    return {
      ...DEFAULT_STATS,
      missions: createStarterMissions(),
      chests: createDefaultChests(),
      unlockedStickerIds: ['chicken', 'none'],
      customEntryFeeByTour: {},
      matchHistory: [],
      processedMatchIds: [],
    };
  }
}

export function savePoolStats(stats: PlayerStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

export function exportProgressJson(stats: PlayerStats, settings: GameSettings): string {
  return JSON.stringify({ app: 'ALFAJ 8 Ball Pool', version: 5, exportedAt: new Date().toISOString(), stats, settings }, null, 2);
}

export function parseImportedProgress(raw: string): { stats: PlayerStats; settings?: Partial<GameSettings> } | null {
  try {
    const parsed = JSON.parse(raw) as { stats?: Partial<PlayerStats>; settings?: Partial<GameSettings> };
    if (!parsed || !parsed.stats || typeof parsed.stats.coins !== 'number') return null;
    const base = { ...DEFAULT_STATS, ...parsed.stats };
    base.unlockedStickerIds = Array.from(new Set(['chicken', 'none', ...(base.unlockedStickerIds || [])]));
    base.cueLevels = { 'cue-001': 1, ...(base.cueLevels || {}) };
    base.matchHistory = Array.isArray(base.matchHistory) ? base.matchHistory.slice(0, 50) : [];
    base.processedMatchIds = Array.isArray(base.processedMatchIds) ? base.processedMatchIds.slice(-150) : [];
    return { stats: base, settings: parsed.settings };
  } catch {
    return null;
  }
}

export function formatChips(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(abs % 1_000 === 0 ? 0 : 1)}K`;
  return String(n);
}
