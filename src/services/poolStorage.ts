import { DEFAULT_GAME_SETTINGS } from '../game/poolConstants';
import { createStarterMissions } from '../game/tourCatalog';
import { ChestSlot, GameSettings, PlayerStats } from '../types/pool';

// NEVER rename these keys — preserves existing player accounts, coins, level & history across updates!
const SETTINGS_KEY = 'alfaj_pool_settings_v2';
const STATS_KEY = 'alfaj_pool_stats_v2';
const PERMANENT_UID_KEY = 'alfaj_permanent_player_id_v1';
const PERMANENT_SID_KEY = 'alfaj_permanent_session_id_v1';
const PENDING_ESCROW_KEY = '8bk_pending_escrow_v1';
const CURRENT_SCHEMA_VERSION = 8;

export interface PendingMatchEscrow {
  matchId: string;
  tourId: string;
  entryFee: number;
  createdAt: number;
}

export function recordPendingEscrow(escrow: PendingMatchEscrow): void {
  try {
    if (!escrow.matchId || !Number.isFinite(escrow.entryFee) || escrow.entryFee <= 0) return;
    localStorage.setItem(PENDING_ESCROW_KEY, JSON.stringify(escrow));
  } catch {
    // ignore storage errors on restricted webviews
  }
}

export function readPendingEscrow(): PendingMatchEscrow | null {
  try {
    const raw = localStorage.getItem(PENDING_ESCROW_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingMatchEscrow>;
    if (
      !parsed ||
      typeof parsed.matchId !== 'string' ||
      typeof parsed.entryFee !== 'number' ||
      !Number.isFinite(parsed.entryFee) ||
      parsed.entryFee <= 0
    ) {
      localStorage.removeItem(PENDING_ESCROW_KEY);
      return null;
    }
    return {
      matchId: parsed.matchId,
      tourId: typeof parsed.tourId === 'string' ? parsed.tourId : '',
      entryFee: Math.round(parsed.entryFee),
      createdAt: Number(parsed.createdAt) || Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearPendingEscrow(matchId?: string): void {
  try {
    if (matchId) {
      const cur = readPendingEscrow();
      if (cur && cur.matchId !== matchId) return;
    }
    localStorage.removeItem(PENDING_ESCROW_KEY);
  } catch {
    // ignore
  }
}

const STARTER_AVATARS = ['king-hustler', 'queen-shark', 'cyber-8', 'emerald-pro', 'neon-crown', 'ice-ace'];
const STARTER_BANNERS = ['royal-purple', 'emerald-hall'];
const STARTER_FRAMES = ['gold-basic', 'silver-chrome'];

function createDefaultChests(): ChestSlot[] {
  return [
    { slotIndex: 0, tier: 'classic', unlockAtMs: 0, durationSec: 180, empty: true },
    { slotIndex: 1, tier: 'classic', unlockAtMs: 0, durationSec: 180, empty: true },
    { slotIndex: 2, tier: 'rare', unlockAtMs: 0, durationSec: 360, empty: true },
    { slotIndex: 3, tier: 'epic', unlockAtMs: 0, durationSec: 600, empty: true },
  ];
}

function generateId(prefix: string): string {
  const num = Math.floor(10000000 + Math.random() * 89999999);
  return `${prefix}-${num}`;
}

/**
 * Guarantees ONE permanent immutable Player ID across every app update or migration.
 * Never overwrites an already-assigned ID.
 */
export function getOrLockPermanentId(existingUid?: string): { uid: string; sid: string } {
  try {
    let uid = localStorage.getItem(PERMANENT_UID_KEY) || '';
    if (!uid && existingUid && existingUid.trim().length > 3) {
      uid = existingUid.trim();
      localStorage.setItem(PERMANENT_UID_KEY, uid);
    }
    if (!uid) {
      uid = generateId('8BK');
      localStorage.setItem(PERMANENT_UID_KEY, uid);
    }

    let sid = localStorage.getItem(PERMANENT_SID_KEY) || '';
    if (!sid) {
      sid = generateId('SID');
      localStorage.setItem(PERMANENT_SID_KEY, sid);
    }
    return { uid, sid };
  } catch {
    return {
      uid: existingUid && existingUid.trim().length > 3 ? existingUid : generateId('8BK'),
      sid: generateId('SID'),
    };
  }
}

export const DEFAULT_STATS: PlayerStats = {
  matchesPlayed: 0,
  wins: 0,
  losses: 0,
  ballsPocketed: 0,
  bestStreak: 0,
  currentStreak: 0,
  coins: 25_000_000, // Starter coins for new installs only; existing saves keep exact saved balance!
  cash: 50,
  xp: 120,
  level: 1,
  trophies: 0,
  winChips: 0, // Strictly accumulated from completed won matches
  uid: '8BK-00000000',
  sid: 'SID-00000000',
  avatarId: 'king-hustler',
  unlockedAvatarIds: [...STARTER_AVATARS],
  bannerId: 'royal-purple',
  unlockedBannerIds: [...STARTER_BANNERS],
  frameId: 'gold-basic',
  unlockedFrameIds: [...STARTER_FRAMES],
  schemaVersion: CURRENT_SCHEMA_VERSION,
  rings: ['royal-purple-ring'],
  claimableRings: [],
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
  claimedInboxIds: [],
  club: null,
  unlockedTableSkins: ['royal_purple', 'emerald', 'tour_blue', 'crimson_filigree', 'arctic_maple', 'obsidian'],
  linkedProviders: {},
};

export function loadPoolSettings(): GameSettings {
  const validModes = ['vs_ai', 'local_2p', 'practice', 'offline'] as const;
  const validDiffs = ['easy', 'medium', 'hard'] as const;
  const validThemes = ['royal_purple', 'emerald', 'tour_blue', 'obsidian', 'crimson_filigree', 'arctic_maple'] as const;
  const validSpeeds = ['slow', 'normal', 'fast', 'ultra_fast'] as const;
  const validQualities = ['high', 'balanced', 'fallback'] as const;
  const validEffects = ['auto', 'fire', 'lightning', 'golden', 'diamond', 'neon', 'rainbow', 'crown'] as const;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_GAME_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_GAME_SETTINGS,
      ...parsed,
      mode: validModes.includes(parsed.mode as (typeof validModes)[number])
        ? parsed.mode!
        : DEFAULT_GAME_SETTINGS.mode,
      aiDifficulty: validDiffs.includes(parsed.aiDifficulty as (typeof validDiffs)[number])
        ? parsed.aiDifficulty!
        : DEFAULT_GAME_SETTINGS.aiDifficulty,
      tableTheme: validThemes.includes(parsed.tableTheme as (typeof validThemes)[number])
        ? parsed.tableTheme!
        : DEFAULT_GAME_SETTINGS.tableTheme,
      ballSpeed: validSpeeds.includes(parsed.ballSpeed as (typeof validSpeeds)[number])
        ? parsed.ballSpeed!
        : DEFAULT_GAME_SETTINGS.ballSpeed,
      graphicsQuality: validQualities.includes(parsed.graphicsQuality as (typeof validQualities)[number])
        ? parsed.graphicsQuality!
        : DEFAULT_GAME_SETTINGS.graphicsQuality,
      cuePowerPercent: Math.max(1, Math.min(100, Number(parsed.cuePowerPercent ?? 100))),
      aimSensitivity: Math.max(0.25, Math.min(2.0, Number(parsed.aimSensitivity ?? 1.0) || 1.0)),
      animationsEnabled: parsed.animationsEnabled !== false,
      effectIntensity: Math.max(0, Math.min(100, Number(parsed.effectIntensity ?? 85))),
      cueEffectOverride: validEffects.includes(parsed.cueEffectOverride as (typeof validEffects)[number])
        ? parsed.cueEffectOverride!
        : 'auto',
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
      const ids = getOrLockPermanentId();
      const fresh: PlayerStats = {
        ...DEFAULT_STATS,
        uid: ids.uid,
        sid: ids.sid,
        chests: createDefaultChests(),
        missions: createStarterMissions(),
        cueLevels: { 'cue-001': 1 },
        unlockedAvatarIds: [...STARTER_AVATARS],
        unlockedBannerIds: [...STARTER_BANNERS],
        unlockedFrameIds: [...STARTER_FRAMES],
        unlockedStickerIds: ['chicken', 'none'],
        customEntryFeeByTour: {},
        matchHistory: [],
        processedMatchIds: [],
        claimedInboxIds: [],
        claimableRings: [],
        club: null,
        unlockedTableSkins: ['royal_purple', 'emerald', 'tour_blue', 'crimson_filigree', 'arctic_maple', 'obsidian'],
        linkedProviders: {},
      };
      savePoolStats(fresh);
      return fresh;
    }

    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    // NEVER overwrite an existing player's permanent UID/SID!
    const ids = getOrLockPermanentId(parsed.uid);

    const existingMissions = Array.isArray(parsed.missions) ? parsed.missions : [];
    const starterMissions = createStarterMissions();
    const mergedMissions = starterMissions.map((sm) => {
      const found = existingMissions.find((em) => em.id === sm.id);
      return found ? { ...sm, ...found, period: sm.period } : sm;
    });

    const unlockedStickers = Array.isArray(parsed.unlockedStickerIds)
      ? Array.from(new Set(['chicken', 'none', ...parsed.unlockedStickerIds]))
      : ['chicken', 'none'];
    const unlockedAvatars = Array.isArray(parsed.unlockedAvatarIds)
      ? Array.from(new Set([...STARTER_AVATARS, ...parsed.unlockedAvatarIds]))
      : [...STARTER_AVATARS];
    const unlockedBanners = Array.isArray(parsed.unlockedBannerIds)
      ? Array.from(new Set([...STARTER_BANNERS, ...parsed.unlockedBannerIds]))
      : [...STARTER_BANNERS];
    const unlockedFrames = Array.isArray(parsed.unlockedFrameIds)
      ? Array.from(new Set([...STARTER_FRAMES, ...parsed.unlockedFrameIds]))
      : [...STARTER_FRAMES];

    const migrated: PlayerStats = {
      ...DEFAULT_STATS,
      ...parsed,
      uid: ids.uid,
      sid: parsed.sid && parsed.sid.trim().length > 3 ? parsed.sid : ids.sid,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      cueLevels: { 'cue-001': 1, ...(parsed.cueLevels || {}) },
      tourTrophies: { ...(parsed.tourTrophies || {}) },
      rings: Array.isArray(parsed.rings)
        ? Array.from(new Set(['royal-purple-ring', ...parsed.rings]))
        : ['royal-purple-ring'],
      claimableRings: Array.isArray(parsed.claimableRings)
        ? Array.from(new Set(parsed.claimableRings))
        : [],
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
      avatarId:
        parsed.avatarId && unlockedAvatars.includes(parsed.avatarId)
          ? parsed.avatarId
          : 'king-hustler',
      unlockedAvatarIds: unlockedAvatars,
      bannerId:
        parsed.bannerId && unlockedBanners.includes(parsed.bannerId)
          ? parsed.bannerId
          : 'royal-purple',
      unlockedBannerIds: unlockedBanners,
      frameId:
        parsed.frameId && unlockedFrames.includes(parsed.frameId)
          ? parsed.frameId
          : 'gold-basic',
      unlockedFrameIds: unlockedFrames,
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
      claimedInboxIds: Array.isArray(parsed.claimedInboxIds)
        ? Array.from(new Set(parsed.claimedInboxIds))
        : [],
      club: parsed.club && typeof parsed.club.name === 'string' ? parsed.club : null,
      unlockedTableSkins: Array.isArray(parsed.unlockedTableSkins)
        ? Array.from(
            new Set([
              'royal_purple',
              'emerald',
              'tour_blue',
              'crimson_filigree',
              'arctic_maple',
              'obsidian',
              ...parsed.unlockedTableSkins,
            ])
          )
        : ['royal_purple', 'emerald', 'tour_blue', 'crimson_filigree', 'arctic_maple', 'obsidian'],
      linkedProviders: parsed.linkedProviders && typeof parsed.linkedProviders === 'object'
        ? { ...parsed.linkedProviders }
        : {},
    };

    // Auto-refund any pending escrow left behind by a crash/reload before a paid match started
    const pendingEscrow = readPendingEscrow();
    if (pendingEscrow) {
      if (!migrated.processedMatchIds.includes(pendingEscrow.matchId)) {
        migrated.coins = Math.max(0, migrated.coins + pendingEscrow.entryFee);
        migrated.processedMatchIds = [...migrated.processedMatchIds, pendingEscrow.matchId].slice(-150);
        savePoolStats(migrated);
      }
      clearPendingEscrow(pendingEscrow.matchId);
    } else if ((parsed.schemaVersion ?? 0) < CURRENT_SCHEMA_VERSION) {
      savePoolStats(migrated);
    }
    return migrated;
  } catch {
    const ids = getOrLockPermanentId();
    return {
      ...DEFAULT_STATS,
      uid: ids.uid,
      sid: ids.sid,
      missions: createStarterMissions(),
      chests: createDefaultChests(),
      unlockedAvatarIds: [...STARTER_AVATARS],
      unlockedBannerIds: [...STARTER_BANNERS],
      unlockedFrameIds: [...STARTER_FRAMES],
      unlockedStickerIds: ['chicken', 'none'],
      customEntryFeeByTour: {},
      matchHistory: [],
      processedMatchIds: [],
      claimedInboxIds: [],
      claimableRings: [],
      club: null,
      unlockedTableSkins: ['royal_purple', 'emerald', 'tour_blue', 'crimson_filigree', 'arctic_maple', 'obsidian'],
      linkedProviders: {},
    };
  }
}

export function savePoolStats(stats: PlayerStats): void {
  try {
    // Always preserve locked permanent ID in dedicated slot
    if (stats.uid && !localStorage.getItem(PERMANENT_UID_KEY)) {
      localStorage.setItem(PERMANENT_UID_KEY, stats.uid);
    }
    localStorage.setItem(STATS_KEY, JSON.stringify({ ...stats, schemaVersion: CURRENT_SCHEMA_VERSION }));
  } catch {
    // ignore
  }
}

export function exportProgressJson(stats: PlayerStats, settings: GameSettings): string {
  return JSON.stringify(
    {
      app: '8 Ball King',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      stats,
      settings,
    },
    null,
    2
  );
}

export function parseImportedProgress(
  raw: string,
  currentUid?: string
): { stats: PlayerStats; settings?: Partial<GameSettings> } | null {
  try {
    const parsed = JSON.parse(raw) as { stats?: Partial<PlayerStats>; settings?: Partial<GameSettings> };
    if (!parsed || !parsed.stats || typeof parsed.stats.coins !== 'number') return null;
    const locked = getOrLockPermanentId(parsed.stats.uid || currentUid);
    const base: PlayerStats = {
      ...DEFAULT_STATS,
      ...parsed.stats,
      // Restore keeps imported account's permanent ID if device had none, or protects existing permanent ID
      uid: parsed.stats.uid && parsed.stats.uid.trim().length > 3 ? parsed.stats.uid : locked.uid,
      sid: parsed.stats.sid && parsed.stats.sid.trim().length > 3 ? parsed.stats.sid : locked.sid,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    };
    base.unlockedStickerIds = Array.from(new Set(['chicken', 'none', ...(base.unlockedStickerIds || [])]));
    base.unlockedAvatarIds = Array.from(new Set([...STARTER_AVATARS, ...(base.unlockedAvatarIds || [])]));
    base.unlockedBannerIds = Array.from(new Set([...STARTER_BANNERS, ...(base.unlockedBannerIds || [])]));
    base.unlockedFrameIds = Array.from(new Set([...STARTER_FRAMES, ...(base.unlockedFrameIds || [])]));
    base.cueLevels = { 'cue-001': 1, ...(base.cueLevels || {}) };
    base.matchHistory = Array.isArray(base.matchHistory) ? base.matchHistory.slice(0, 50) : [];
    base.processedMatchIds = Array.isArray(base.processedMatchIds) ? base.processedMatchIds.slice(-150) : [];
    base.claimedInboxIds = Array.isArray(base.claimedInboxIds) ? base.claimedInboxIds : [];
    base.unlockedTableSkins = Array.from(
      new Set(['royal_purple', 'emerald', 'tour_blue', ...(base.unlockedTableSkins || [])])
    );
    try {
      localStorage.setItem(PERMANENT_UID_KEY, base.uid);
      localStorage.setItem(PERMANENT_SID_KEY, base.sid);
    } catch {
      // ignore
    }
    return { stats: base, settings: parsed.settings };
  } catch {
    return null;
  }
}

export function mergePlayerStatsSafely(local: PlayerStats, incoming: Partial<PlayerStats>): PlayerStats {
  // CRITICAL: NEVER overwrite richer player progress or permanent ID with empty/starter account data!
  const localScore =
    (local.matchesPlayed || 0) * 100 +
    (local.level || 1) * 50 +
    (local.wins || 0) * 40 +
    (local.rings?.length || 0) * 30;
  const incomingScore =
    (Number(incoming.matchesPlayed) || 0) * 100 +
    (Number(incoming.level) || 1) * 50 +
    (Number(incoming.wins) || 0) * 40 +
    (Array.isArray(incoming.rings) ? incoming.rings.length : 0) * 30;
  const incomingIsRicher = incomingScore > localScore;

  const hasValidIncomingUid = Boolean(
    incoming.uid && incoming.uid.startsWith('8BK-') && incoming.uid !== '8BK-00000000'
  );
  const hasValidLocalUid = Boolean(
    local.uid && local.uid.startsWith('8BK-') && local.uid !== '8BK-00000000'
  );
  const preservedUid =
    hasValidLocalUid && !incomingIsRicher
      ? local.uid
      : hasValidIncomingUid
      ? incoming.uid!
      : local.uid;
  const mergedCueLevels: Record<string, number> = { ...local.cueLevels };
  if (incoming.cueLevels) {
    for (const [k, v] of Object.entries(incoming.cueLevels)) {
      mergedCueLevels[k] = Math.max(mergedCueLevels[k] ?? 0, Number(v) || 1);
    }
  }
  const mergedRingWins: Record<string, number> = { ...local.ringWinsByTour };
  if (incoming.ringWinsByTour) {
    for (const [k, v] of Object.entries(incoming.ringWinsByTour)) {
      mergedRingWins[k] = Math.max(mergedRingWins[k] ?? 0, Number(v) || 0);
    }
  }
  const mergedTourTrophies: Record<string, number> = { ...local.tourTrophies };
  if (incoming.tourTrophies) {
    for (const [k, v] of Object.entries(incoming.tourTrophies)) {
      mergedTourTrophies[k] = Math.max(mergedTourTrophies[k] ?? 0, Number(v) || 0);
    }
  }
  const historyMap = new Map<string, (typeof local.matchHistory)[number]>();
  for (const h of [...(local.matchHistory || []), ...(incoming.matchHistory || [])]) {
    if (h?.matchId) historyMap.set(h.matchId, h);
  }
  const mergedHistory = Array.from(historyMap.values())
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 50);

  const mergedRings = Array.from(new Set([...(local.rings || []), ...(incoming.rings || [])]));
  const mergedClaimable = Array.from(
    new Set([...(local.claimableRings || []), ...(incoming.claimableRings || [])])
  ).filter((id) => !mergedRings.includes(id));

  const merged: PlayerStats = {
    ...local,
    ...(incomingIsRicher ? incoming : {}),
    uid: preservedUid,
    sid: local.sid || incoming.sid || generateId('SID'),
    schemaVersion: CURRENT_SCHEMA_VERSION,
    coins: Math.max(local.coins, Number(incoming.coins) || 0),
    cash: Math.max(local.cash, Number(incoming.cash) || 0),
    level: Math.max(local.level, Number(incoming.level) || 1),
    xp: Math.max(local.xp, Number(incoming.xp) || 0),
    trophies: Math.max(local.trophies, Number(incoming.trophies) || 0),
    winChips: Math.max(local.winChips, Number(incoming.winChips) || 0),
    matchesPlayed: Math.max(local.matchesPlayed, Number(incoming.matchesPlayed) || 0),
    wins: Math.max(local.wins, Number(incoming.wins) || 0),
    losses: Math.max(local.losses, Number(incoming.losses) || 0),
    ballsPocketed: Math.max(local.ballsPocketed, Number(incoming.ballsPocketed) || 0),
    bestStreak: Math.max(local.bestStreak, Number(incoming.bestStreak) || 0),
    seasonXp: Math.max(local.seasonXp, Number(incoming.seasonXp) || 0),
    poolPassPremium: Boolean(local.poolPassPremium || incoming.poolPassPremium),
    rings: mergedRings,
    claimableRings: mergedClaimable,
    ringWinsByTour: mergedRingWins,
    tourTrophies: mergedTourTrophies,
    cueLevels: mergedCueLevels,
    unlockedAvatarIds: Array.from(new Set([...(local.unlockedAvatarIds || []), ...(incoming.unlockedAvatarIds || [])])),
    unlockedBannerIds: Array.from(new Set([...(local.unlockedBannerIds || []), ...(incoming.unlockedBannerIds || [])])),
    unlockedFrameIds: Array.from(new Set([...(local.unlockedFrameIds || []), ...(incoming.unlockedFrameIds || [])])),
    unlockedStickerIds: Array.from(new Set([...(local.unlockedStickerIds || []), ...(incoming.unlockedStickerIds || [])])),
    unlockedTableSkins: Array.from(new Set([...(local.unlockedTableSkins || []), ...(incoming.unlockedTableSkins || [])])),
    claimedTrophyMilestones: Array.from(
      new Set([...(local.claimedTrophyMilestones || []), ...(incoming.claimedTrophyMilestones || [])])
    ),
    seasonClaimedTiers: Array.from(new Set([...(local.seasonClaimedTiers || []), ...(incoming.seasonClaimedTiers || [])])),
    seasonPremiumClaimedTiers: Array.from(
      new Set([...(local.seasonPremiumClaimedTiers || []), ...(incoming.seasonPremiumClaimedTiers || [])])
    ),
    claimedInboxIds: Array.from(new Set([...(local.claimedInboxIds || []), ...(incoming.claimedInboxIds || [])])),
    processedMatchIds: Array.from(
      new Set([...(local.processedMatchIds || []), ...(incoming.processedMatchIds || [])])
    ).slice(-150),
    matchHistory: mergedHistory,
    linkedProviders: {
      ...(local.linkedProviders || {}),
      ...(incoming.linkedProviders || {}),
    },
  };
  try {
    localStorage.setItem(PERMANENT_UID_KEY, merged.uid);
  } catch {
    // ignore
  }
  return merged;
}

export function formatChips(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(abs % 1_000_000_000 === 0 ? 0 : 2)}B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(abs % 1_000 === 0 ? 0 : 1)}K`;
  return String(n);
}
