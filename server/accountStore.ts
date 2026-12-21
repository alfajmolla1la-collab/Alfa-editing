import fs from 'node:fs';
import path from 'node:path';
import type { OAuthProviderName } from './oauthHelpers.ts';

export interface StoredPlayerRecord {
  uid: string;
  updatedAt: number;
  createdAt: number;
  stats: Record<string, unknown>;
  linkedProviders: {
    google?: { providerId: string; email?: string; emailVerified?: boolean; name?: string; avatarUrl?: string; linkedAt: number };
    facebook?: { providerId: string; email?: string; emailVerified?: boolean; name?: string; avatarUrl?: string; linkedAt: number };
  };
}

interface AccountDbShape {
  version: number;
  accountsByUid: Record<string, StoredPlayerRecord>;
  uidByGoogleId: Record<string, string>;
  uidByFacebookId: Record<string, string>;
}

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const DB_FILE = path.join(DATA_DIR, 'player_accounts.json');

function emptyDb(): AccountDbShape {
  return {
    version: 1,
    accountsByUid: {},
    uidByGoogleId: {},
    uidByFacebookId: {},
  };
}

function loadDb(): AccountDbShape {
  try {
    if (!fs.existsSync(DB_FILE)) return emptyDb();
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AccountDbShape>;
    return {
      version: 1,
      accountsByUid: parsed.accountsByUid && typeof parsed.accountsByUid === 'object' ? parsed.accountsByUid : {},
      uidByGoogleId: parsed.uidByGoogleId && typeof parsed.uidByGoogleId === 'object' ? parsed.uidByGoogleId : {},
      uidByFacebookId: parsed.uidByFacebookId && typeof parsed.uidByFacebookId === 'object' ? parsed.uidByFacebookId : {},
    };
  } catch {
    return emptyDb();
  }
}

function saveDb(db: AccountDbShape): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

function mergeArrayUnion(a: unknown, b: unknown): unknown[] {
  const arrA = Array.isArray(a) ? a : [];
  const arrB = Array.isArray(b) ? b : [];
  return Array.from(new Set([...arrA, ...arrB]));
}

function mergeNumericMaxMap(a: unknown, b: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  const mapA = a && typeof a === 'object' ? (a as Record<string, unknown>) : {};
  const mapB = b && typeof b === 'object' ? (b as Record<string, unknown>) : {};
  for (const [k, v] of Object.entries(mapA)) out[k] = Number(v) || 0;
  for (const [k, v] of Object.entries(mapB)) out[k] = Math.max(out[k] ?? 0, Number(v) || 0);
  return out;
}

/**
 * Non-destructive merge: NEVER overwrites existing richer player progress with empty/starter data.
 */
export function mergeStatsServerSide(
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
  lockedUid: string
): Record<string, unknown> {
  const existingHistory = Array.isArray(existing['matchHistory']) ? existing['matchHistory'] : [];
  const incomingHistory = Array.isArray(incoming['matchHistory']) ? incoming['matchHistory'] : [];
  const histMap = new Map<string, Record<string, unknown>>();
  for (const item of [...existingHistory, ...incomingHistory]) {
    if (item && typeof item === 'object' && typeof (item as Record<string, unknown>)['matchId'] === 'string') {
      const rec = item as Record<string, unknown>;
      histMap.set(String(rec['matchId']), rec);
    }
  }
  const mergedHistory = Array.from(histMap.values())
    .sort((a, b) => (Number(b['timestamp']) || 0) - (Number(a['timestamp']) || 0))
    .slice(0, 50);

  const mergedRings = mergeArrayUnion(existing['rings'], incoming['rings']).map(String);
  const mergedClaimable = mergeArrayUnion(existing['claimableRings'], incoming['claimableRings'])
    .map(String)
    .filter((id) => !mergedRings.includes(id));

  return {
    ...existing,
    ...incoming,
    uid: lockedUid,
    sid: typeof existing['sid'] === 'string' && existing['sid'] ? existing['sid'] : incoming['sid'],
    coins: Math.max(Number(existing['coins']) || 0, Number(incoming['coins']) || 0),
    cash: Math.max(Number(existing['cash']) || 0, Number(incoming['cash']) || 0),
    level: Math.max(1, Number(existing['level']) || 1, Number(incoming['level']) || 1),
    xp: Math.max(Number(existing['xp']) || 0, Number(incoming['xp']) || 0),
    trophies: Math.max(Number(existing['trophies']) || 0, Number(incoming['trophies']) || 0),
    winChips: Math.max(Number(existing['winChips']) || 0, Number(incoming['winChips']) || 0),
    matchesPlayed: Math.max(Number(existing['matchesPlayed']) || 0, Number(incoming['matchesPlayed']) || 0),
    wins: Math.max(Number(existing['wins']) || 0, Number(incoming['wins']) || 0),
    losses: Math.max(Number(existing['losses']) || 0, Number(incoming['losses']) || 0),
    ballsPocketed: Math.max(Number(existing['ballsPocketed']) || 0, Number(incoming['ballsPocketed']) || 0),
    bestStreak: Math.max(Number(existing['bestStreak']) || 0, Number(incoming['bestStreak']) || 0),
    seasonXp: Math.max(Number(existing['seasonXp']) || 0, Number(incoming['seasonXp']) || 0),
    poolPassPremium: Boolean(existing['poolPassPremium'] || incoming['poolPassPremium']),
    rings: mergedRings,
    claimableRings: mergedClaimable,
    ringWinsByTour: mergeNumericMaxMap(existing['ringWinsByTour'], incoming['ringWinsByTour']),
    tourTrophies: mergeNumericMaxMap(existing['tourTrophies'], incoming['tourTrophies']),
    cueLevels: mergeNumericMaxMap(existing['cueLevels'], incoming['cueLevels']),
    unlockedAvatarIds: mergeArrayUnion(existing['unlockedAvatarIds'], incoming['unlockedAvatarIds']),
    unlockedBannerIds: mergeArrayUnion(existing['unlockedBannerIds'], incoming['unlockedBannerIds']),
    unlockedFrameIds: mergeArrayUnion(existing['unlockedFrameIds'], incoming['unlockedFrameIds']),
    unlockedStickerIds: mergeArrayUnion(existing['unlockedStickerIds'], incoming['unlockedStickerIds']),
    unlockedTableSkins: mergeArrayUnion(existing['unlockedTableSkins'], incoming['unlockedTableSkins']),
    claimedTrophyMilestones: mergeArrayUnion(existing['claimedTrophyMilestones'], incoming['claimedTrophyMilestones']),
    seasonClaimedTiers: mergeArrayUnion(existing['seasonClaimedTiers'], incoming['seasonClaimedTiers']),
    seasonPremiumClaimedTiers: mergeArrayUnion(existing['seasonPremiumClaimedTiers'], incoming['seasonPremiumClaimedTiers']),
    claimedInboxIds: mergeArrayUnion(existing['claimedInboxIds'], incoming['claimedInboxIds']),
    processedMatchIds: mergeArrayUnion(existing['processedMatchIds'], incoming['processedMatchIds']).slice(-150),
    matchHistory: mergedHistory,
  };
}

export function resolveOrLinkOAuthAccount(params: {
  provider: OAuthProviderName;
  providerUserId: string;
  email?: string;
  emailVerified?: boolean;
  name?: string;
  avatarUrl?: string;
  linkUid?: string;
}): StoredPlayerRecord & { existed: boolean; linkedByEmail: boolean } {
  const db = loadDb();
  const mapKey = params.provider === 'google' ? 'uidByGoogleId' : 'uidByFacebookId';
  const otherProvider: OAuthProviderName = params.provider === 'google' ? 'facebook' : 'google';
  const existingUidForProvider = db[mapKey][params.providerUserId];
  const normalizedEmail = params.email ? params.email.trim().toLowerCase() : undefined;

  // Prevent duplicate accounts across Google & Facebook when verified email matches
  let matchedByEmailUid: string | undefined;
  if (!existingUidForProvider && normalizedEmail && params.emailVerified) {
    for (const [uid, rec] of Object.entries(db.accountsByUid)) {
      const otherLink = rec.linkedProviders[otherProvider];
      if (
        otherLink?.email &&
        otherLink.emailVerified === true &&
        otherLink.email.trim().toLowerCase() === normalizedEmail
      ) {
        matchedByEmailUid = uid;
        break;
      }
    }
  }

  const candidateUid =
    existingUidForProvider ||
    matchedByEmailUid ||
    (params.linkUid && params.linkUid.startsWith('8BK-') && params.linkUid !== '8BK-00000000'
      ? params.linkUid
      : `8BK-${Math.floor(10000000 + Math.random() * 89999999)}`);

  const now = Date.now();
  const existingRecord = db.accountsByUid[candidateUid];
  const existed = Boolean((existingUidForProvider || matchedByEmailUid) && existingRecord);
  const linkedByEmail = Boolean(!existingUidForProvider && matchedByEmailUid && existingRecord);
  const prevLink = existingRecord?.linkedProviders[params.provider];
  const updatedLink = {
    providerId: params.providerUserId,
    email: params.email ?? prevLink?.email,
    emailVerified: params.emailVerified ?? prevLink?.emailVerified,
    name: params.name ?? prevLink?.name,
    avatarUrl: params.avatarUrl ?? prevLink?.avatarUrl,
    linkedAt: prevLink?.linkedAt ?? now,
  };

  const mergedProviders = existingRecord
    ? { ...existingRecord.linkedProviders, [params.provider]: updatedLink }
    : { [params.provider]: updatedLink };

  const record: StoredPlayerRecord = existingRecord
    ? {
        ...existingRecord,
        updatedAt: now,
        // NEVER overwrite existing player stats when re-logging or linking an existing account!
        stats: {
          ...existingRecord.stats,
          uid: existingRecord.uid,
          linkedProviders: mergedProviders,
        },
        linkedProviders: mergedProviders,
      }
    : {
        uid: candidateUid,
        createdAt: now,
        updatedAt: now,
        stats: {
          uid: candidateUid,
          linkedProviders: mergedProviders,
        },
        linkedProviders: mergedProviders,
      };

  // Update reverse provider index without ever breaking existing account links
  db[mapKey][params.providerUserId] = record.uid;
  db.accountsByUid[record.uid] = record;
  saveDb(db);
  return { ...record, existed, linkedByEmail };
}

export function getAccountByUid(uid: string): StoredPlayerRecord | null {
  if (!uid) return null;
  const db = loadDb();
  return db.accountsByUid[uid] ?? null;
}

export function syncAccountStats(
  uid: string,
  incomingStats: Record<string, unknown>
): StoredPlayerRecord {
  const db = loadDb();
  const now = Date.now();
  const existing = db.accountsByUid[uid];
  if (!existing) {
    const fresh: StoredPlayerRecord = {
      uid,
      createdAt: now,
      updatedAt: now,
      stats: { ...incomingStats, uid },
      linkedProviders: {},
    };
    db.accountsByUid[uid] = fresh;
    saveDb(db);
    return fresh;
  }

  existing.stats = mergeStatsServerSide(existing.stats, incomingStats, uid);
  existing.stats['linkedProviders'] = existing.linkedProviders;
  existing.updatedAt = now;
  db.accountsByUid[uid] = existing;
  saveDb(db);
  return existing;
}

export function unlinkProviderFromAccount(uid: string, provider: OAuthProviderName): StoredPlayerRecord | null {
  const db = loadDb();
  const existing = db.accountsByUid[uid];
  if (!existing) return null;
  const linked = existing.linkedProviders[provider];
  if (linked) {
    const mapKey = provider === 'google' ? 'uidByGoogleId' : 'uidByFacebookId';
    if (db[mapKey][linked.providerId] === uid) {
      delete db[mapKey][linked.providerId];
    }
    delete existing.linkedProviders[provider];
    existing.stats['linkedProviders'] = existing.linkedProviders;
    existing.updatedAt = Date.now();
    db.accountsByUid[uid] = existing;
    saveDb(db);
  }
  return existing;
}
