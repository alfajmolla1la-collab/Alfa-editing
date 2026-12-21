import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  AuthProvider,
  GoogleAuthProvider,
  User,
  getRedirectResult,
  linkWithCredential,
  linkWithPopup,
  linkWithRedirect,
  onAuthStateChanged,
  signInAnonymously,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  unlink,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { LinkedProviders, PlayerStats } from '../types/pool';
import {
  OperationType,
  auth,
  db,
  facebookProvider,
  firebaseConfig,
  googleProvider,
  handleFirestoreError,
  testFirestoreConnection,
} from './firebaseClient';
import { mergePlayerStatsSafely } from './poolStorage';

export type FirebaseProviderId = 'google' | 'facebook';

export interface FirebaseAuthResult {
  ok: boolean;
  user?: User;
  isGuest?: boolean;
  localGuestOnly?: boolean;
  redirectStarted?: boolean;
  mergedStats?: PlayerStats;
  displayName?: string;
  linkedProviders?: LinkedProviders;
  linkedExisting?: boolean;
  error?: string;
  code?: string;
  setupRequired?: boolean;
}

const PERMANENT_UID_RE = /^8BK-[0-9]{8}$/;
const GUEST_ENTERED_KEY = '8bk_guest_entered_v1';
const PENDING_REDIRECT_KEY = '8bk_pending_redirect_auth_v1';

interface PendingRedirectIntent {
  provider: FirebaseProviderId;
  linkedExisting: boolean;
  startedAt: number;
}

function savePendingRedirect(intent: PendingRedirectIntent): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(PENDING_REDIRECT_KEY, JSON.stringify(intent));
  } catch {
    // ignore storage limits
  }
}

function consumePendingRedirect(): PendingRedirectIntent | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(PENDING_REDIRECT_KEY);
    if (!raw) return null;
    window.localStorage.removeItem(PENDING_REDIRECT_KEY);
    const parsed = JSON.parse(raw) as Partial<PendingRedirectIntent>;
    if (
      (parsed.provider === 'google' || parsed.provider === 'facebook') &&
      typeof parsed.startedAt === 'number' &&
      Date.now() - parsed.startedAt < 10 * 60 * 1000
    ) {
      return {
        provider: parsed.provider,
        linkedExisting: Boolean(parsed.linkedExisting),
        startedAt: parsed.startedAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function isNativeAndroidRuntime(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function hasEnteredAsGuestLocally(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(GUEST_ENTERED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setGuestEnteredLocally(entered: boolean): void {
  try {
    if (typeof window === 'undefined') return;
    if (entered) window.localStorage.setItem(GUEST_ENTERED_KEY, '1');
    else window.localStorage.removeItem(GUEST_ENTERED_KEY);
  } catch {
    // ignore storage restrictions
  }
}

export function isGuestUser(user: User | null | undefined): boolean {
  return Boolean(user?.isAnonymous);
}

function sanitizePermanentUid(raw: string | undefined): string {
  const clean = (raw || '').trim();
  if (PERMANENT_UID_RE.test(clean)) return clean;
  return `8BK-${Math.floor(10000000 + Math.random() * 89999999)}`;
}

function clampString(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.slice(0, maxLen);
}

function nonNegNum(raw: unknown, fallback = 0): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out as T;
  }
  return value;
}

function sanitizeArray<T>(raw: unknown, maxLen: number): T[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, maxLen).map((item) => stripUndefined(item)) as T[];
}

function sanitizeMap(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries = Object.entries(raw as Record<string, unknown>).slice(0, 180);
  const out: Record<string, unknown> = {};
  for (const [k, v] of entries) {
    if (v !== undefined) out[k] = stripUndefined(v);
  }
  return out;
}

function sanitizePhotoUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString().slice(0, 512);
  } catch {
    return null;
  }
}

export function extractLinkedProvidersFromUser(
  user: User,
  privateData?: Record<string, unknown> | null
): LinkedProviders {
  const out: LinkedProviders = {};
  for (const p of user.providerData) {
    if (p.providerId === 'google.com') {
      out.google = {
        providerId: p.uid || user.uid,
        email: p.email || (typeof privateData?.googleEmail === 'string' ? privateData.googleEmail : undefined) || undefined,
        name: p.displayName || (typeof privateData?.googleName === 'string' ? privateData.googleName : undefined) || undefined,
        avatarUrl: sanitizePhotoUrl(p.photoURL) || undefined,
        linkedAt: Date.now(),
      };
    } else if (p.providerId === 'facebook.com') {
      out.facebook = {
        providerId: p.uid || user.uid,
        email: p.email || (typeof privateData?.facebookEmail === 'string' ? privateData.facebookEmail : undefined) || undefined,
        name: p.displayName || (typeof privateData?.facebookName === 'string' ? privateData.facebookName : undefined) || undefined,
        avatarUrl: sanitizePhotoUrl(p.photoURL) || undefined,
        linkedAt: Date.now(),
      };
    }
  }
  return out;
}

export function formatFirebaseAuthError(
  error: unknown,
  provider: FirebaseProviderId | 'guest'
): {
  message: string;
  code?: string;
  setupRequired?: boolean;
} {
  const label =
    provider === 'facebook' ? 'Facebook' : provider === 'guest' ? 'Guest' : 'Google';
  const errObj = error as { code?: string; message?: string };
  const code = typeof errObj?.code === 'string' ? errObj.code : undefined;

  switch (code) {
    case 'auth/popup-closed-by-user':
      return { code, message: `${label} sign-in was cancelled. Tap Retry to try again.` };
    case 'auth/cancelled-popup-request':
      return { code, message: `Previous ${label} sign-in popup was closed. Please try again.` };
    case 'auth/popup-blocked':
      return { code, message: 'Sign-in popup was blocked by the browser. Allow popups and tap Retry.' };
    case 'auth/operation-not-supported-in-this-environment':
      return {
        code,
        message: `${label} popup sign-in is not supported in this WebView environment. Open in Chrome or continue as Guest while native Firebase SDK is added.`,
      };
    case 'auth/network-request-failed':
      return { code, message: 'Network error connecting to Firebase. Check your internet connection and retry.' };
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return {
        code,
        setupRequired: true,
        message:
          provider === 'facebook'
            ? `Enable Facebook in Firebase Console → Authentication → Sign-in method (Project: ${firebaseConfig.projectId}), enter your Facebook App ID & App Secret, and register https://${firebaseConfig.authDomain}/__/auth/handler in Meta Developer Console.`
            : provider === 'guest'
            ? `Anonymous (Guest) cloud sign-in is not enabled yet in Firebase Console → Authentication → Sign-in method (Project: ${firebaseConfig.projectId}).`
            : `Enable Google in Firebase Console → Authentication → Sign-in method (Project: ${firebaseConfig.projectId}).`,
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        setupRequired: true,
        message: `Add "${typeof window !== 'undefined' ? window.location.hostname : 'this domain'}" under Firebase Console → Authentication → Settings → Authorized domains.`,
      };
    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message:
          'An account already exists with the same email using a different sign-in provider. Sign in with your existing provider first, then link this one so no duplicate account is created.',
      };
    case 'auth/credential-already-in-use':
      return {
        code,
        message: `That ${label} account is already linked to another Firebase profile. Use Switch Account to open it safely.`,
      };
    case 'auth/provider-already-linked':
      return {
        code,
        message: `${label} is already connected to your current account.`,
      };
    case 'auth/user-disabled':
      return { code, message: 'This account has been disabled.' };
    case 'auth/too-many-requests':
      return { code, message: 'Too many sign-in attempts. Please wait a moment and retry.' };
    default: {
      const raw = errObj?.message || `${label} sign-in failed. Please retry.`;
      const lower = raw.toLowerCase();
      if (lower.includes('developer_error') || lower.includes('10:') || lower.includes('statuscode=10')) {
        return {
          code: code || 'DEVELOPER_ERROR_10',
          setupRequired: true,
          message: `Google Sign-In mismatch (Code 10). Register Android package com.alfa.editorpro with this exact APK's SHA-1 & SHA-256 fingerprints in Firebase Console project "${firebaseConfig.projectId}" (using Web Client ID ${firebaseConfig.oAuthClientId}) and add google-services.json.`,
        };
      }
      if (lower.includes('cancel') || lower.includes('12501')) {
        return {
          code: code || 'auth/popup-closed-by-user',
          message: `${label} sign-in was cancelled. Tap Retry to try again.`,
        };
      }
      const withCode = code && !raw.includes(code) ? `[${code}] ${raw}` : raw;
      return { code, message: withCode };
    }
  }
}

function buildProfilePayload(
  user: User,
  stats: PlayerStats,
  displayName: string,
  includeCreatedAt: boolean
): Record<string, unknown> {
  const permanentUid = sanitizePermanentUid(stats.uid);
  const linkedProviderIds = user.providerData
    .map((p) => p.providerId)
    .filter((id): id is string => typeof id === 'string' && id.length > 0)
    .slice(0, 4);

  const safeName = clampString(displayName || user.displayName || 'Player', 24, 'Player').trim() || 'Player';
  const payload: Record<string, unknown> = {
    ownerUid: user.uid,
    permanentUid,
    sid: clampString(stats.sid || 'SID-00000000', 32, 'SID-00000000').replace(/[^a-zA-Z0-9_-]/g, ''),
    displayName: safeName,
    avatarId: clampString(stats.avatarId || 'king-hustler', 64, 'king-hustler'),
    bannerId: clampString(stats.bannerId || 'royal-purple', 64, 'royal-purple'),
    frameId: clampString(stats.frameId || 'gold-basic', 64, 'gold-basic'),
    photoUrl: sanitizePhotoUrl(user.photoURL),
    coins: nonNegNum(stats.coins, 0),
    cash: nonNegNum(stats.cash, 0),
    xp: nonNegNum(stats.xp, 0),
    level: Math.max(1, nonNegNum(stats.level, 1)),
    trophies: nonNegNum(stats.trophies, 0),
    winChips: nonNegNum(stats.winChips, 0),
    matchesPlayed: nonNegNum(stats.matchesPlayed, 0),
    wins: nonNegNum(stats.wins, 0),
    losses: nonNegNum(stats.losses, 0),
    ballsPocketed: nonNegNum(stats.ballsPocketed, 0),
    bestStreak: nonNegNum(stats.bestStreak, 0),
    currentStreak: nonNegNum(stats.currentStreak, 0),
    schemaVersion: nonNegNum(stats.schemaVersion, 8),
    seasonXp: nonNegNum(stats.seasonXp, 0),
    poolPassPremium: Boolean(stats.poolPassPremium),
    equippedCueId: clampString(stats.equippedCueId || 'cue-001', 64, 'cue-001'),
    equippedRingId: stats.equippedRingId ? clampString(stats.equippedRingId, 64) : null,
    activeTourId: clampString(stats.activeTourId || 'table-1m', 64, 'table-1m'),
    selectedStickerId: clampString(stats.selectedStickerId || 'chicken', 64, 'chicken'),
    dailyStreakDay: nonNegNum(stats.dailyStreakDay, 1),
    lastDailyClaimDate: clampString(stats.lastDailyClaimDate || '', 20),
    lastSpinDate: clampString(stats.lastSpinDate || '', 20),
    rings: sanitizeArray<string>(stats.rings, 60),
    claimableRings: sanitizeArray<string>(stats.claimableRings, 60),
    unlockedAvatarIds: sanitizeArray<string>(stats.unlockedAvatarIds, 60),
    unlockedBannerIds: sanitizeArray<string>(stats.unlockedBannerIds, 40),
    unlockedFrameIds: sanitizeArray<string>(stats.unlockedFrameIds, 40),
    unlockedStickerIds: sanitizeArray<string>(stats.unlockedStickerIds, 60),
    unlockedTableSkins: sanitizeArray<string>(stats.unlockedTableSkins, 20),
    claimedTrophyMilestones: sanitizeArray<number>(stats.claimedTrophyMilestones, 40),
    seasonClaimedTiers: sanitizeArray<number>(stats.seasonClaimedTiers, 80),
    seasonPremiumClaimedTiers: sanitizeArray<number>(stats.seasonPremiumClaimedTiers, 80),
    claimedInboxIds: sanitizeArray<string>(stats.claimedInboxIds, 100),
    processedMatchIds: sanitizeArray<string>(stats.processedMatchIds, 160),
    cueLevels: sanitizeMap(stats.cueLevels),
    ringWinsByTour: sanitizeMap(stats.ringWinsByTour),
    tourTrophies: sanitizeMap(stats.tourTrophies),
    customEntryFeeByTour: sanitizeMap(stats.customEntryFeeByTour),
    chests: sanitizeArray(stats.chests, 4),
    missions: sanitizeArray(stats.missions, 20),
    matchHistory: sanitizeArray(stats.matchHistory, 50),
    club: stats.club && typeof stats.club === 'object' ? sanitizeMap(stats.club) : null,
    linkedProviderIds,
    updatedAt: serverTimestamp(),
  };

  if (includeCreatedAt) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

function buildPrivateInfoPayload(user: User, isCreate: boolean): Record<string, unknown> {
  const google = user.providerData.find((p) => p.providerId === 'google.com');
  const facebook = user.providerData.find((p) => p.providerId === 'facebook.com');
  const out: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (isCreate) out.ownerUid = user.uid;
  if (user.email) out.email = clampString(user.email, 254);
  if (google?.email) out.googleEmail = clampString(google.email, 254);
  if (google?.displayName) out.googleName = clampString(google.displayName, 120);
  if (facebook?.email) out.facebookEmail = clampString(facebook.email, 254);
  if (facebook?.displayName) out.facebookName = clampString(facebook.displayName, 120);
  return out;
}

export async function loadPlayerFromCloud(user: User): Promise<{
  exists: boolean;
  stats: Partial<PlayerStats> | null;
  displayName?: string;
  linkedProviders: LinkedProviders;
}> {
  const profilePath = `players/${user.uid}`;
  let profileData: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(doc(db, 'players', user.uid));
    if (snap.exists()) {
      profileData = snap.data() as Record<string, unknown>;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  let privateData: Record<string, unknown> | null = null;
  if (profileData) {
    const privatePath = `players/${user.uid}/private/info`;
    try {
      const privSnap = await getDoc(doc(db, 'players', user.uid, 'private', 'info'));
      if (privSnap.exists()) {
        privateData = privSnap.data() as Record<string, unknown>;
      }
    } catch {
      // Optional private doc; do not block player data restoration if missing
      privateData = null;
    }
  }

  const linkedProviders = extractLinkedProvidersFromUser(user, privateData);
  if (!profileData) {
    return { exists: false, stats: null, linkedProviders };
  }

  const restored: Partial<PlayerStats> = {
    uid: typeof profileData.permanentUid === 'string' ? profileData.permanentUid : undefined,
    sid: typeof profileData.sid === 'string' ? profileData.sid : undefined,
    avatarId: typeof profileData.avatarId === 'string' ? profileData.avatarId : undefined,
    bannerId: typeof profileData.bannerId === 'string' ? profileData.bannerId : undefined,
    frameId: typeof profileData.frameId === 'string' ? profileData.frameId : undefined,
    coins: nonNegNum(profileData.coins, 0),
    cash: nonNegNum(profileData.cash, 0),
    xp: nonNegNum(profileData.xp, 0),
    level: Math.max(1, nonNegNum(profileData.level, 1)),
    trophies: nonNegNum(profileData.trophies, 0),
    winChips: nonNegNum(profileData.winChips, 0),
    matchesPlayed: nonNegNum(profileData.matchesPlayed, 0),
    wins: nonNegNum(profileData.wins, 0),
    losses: nonNegNum(profileData.losses, 0),
    ballsPocketed: nonNegNum(profileData.ballsPocketed, 0),
    bestStreak: nonNegNum(profileData.bestStreak, 0),
    currentStreak: nonNegNum(profileData.currentStreak, 0),
    schemaVersion: nonNegNum(profileData.schemaVersion, 8),
    seasonXp: nonNegNum(profileData.seasonXp, 0),
    poolPassPremium: Boolean(profileData.poolPassPremium),
    equippedCueId: typeof profileData.equippedCueId === 'string' ? profileData.equippedCueId : undefined,
    equippedRingId:
      profileData.equippedRingId === null
        ? null
        : typeof profileData.equippedRingId === 'string'
        ? profileData.equippedRingId
        : undefined,
    activeTourId: typeof profileData.activeTourId === 'string' ? profileData.activeTourId : undefined,
    selectedStickerId: typeof profileData.selectedStickerId === 'string' ? profileData.selectedStickerId : undefined,
    dailyStreakDay: nonNegNum(profileData.dailyStreakDay, 1),
    lastDailyClaimDate: typeof profileData.lastDailyClaimDate === 'string' ? profileData.lastDailyClaimDate : '',
    lastSpinDate: typeof profileData.lastSpinDate === 'string' ? profileData.lastSpinDate : '',
    rings: sanitizeArray<string>(profileData.rings, 60),
    claimableRings: sanitizeArray<string>(profileData.claimableRings, 60),
    unlockedAvatarIds: sanitizeArray<string>(profileData.unlockedAvatarIds, 60),
    unlockedBannerIds: sanitizeArray<string>(profileData.unlockedBannerIds, 40),
    unlockedFrameIds: sanitizeArray<string>(profileData.unlockedFrameIds, 40),
    unlockedStickerIds: sanitizeArray<string>(profileData.unlockedStickerIds, 60),
    unlockedTableSkins: sanitizeArray(profileData.unlockedTableSkins, 20) as PlayerStats['unlockedTableSkins'],
    claimedTrophyMilestones: sanitizeArray<number>(profileData.claimedTrophyMilestones, 40),
    seasonClaimedTiers: sanitizeArray<number>(profileData.seasonClaimedTiers, 80),
    seasonPremiumClaimedTiers: sanitizeArray<number>(profileData.seasonPremiumClaimedTiers, 80),
    claimedInboxIds: sanitizeArray<string>(profileData.claimedInboxIds, 100),
    processedMatchIds: sanitizeArray<string>(profileData.processedMatchIds, 160),
    cueLevels: sanitizeMap(profileData.cueLevels) as Record<string, number>,
    ringWinsByTour: sanitizeMap(profileData.ringWinsByTour) as Record<string, number>,
    tourTrophies: sanitizeMap(profileData.tourTrophies) as Record<string, number>,
    customEntryFeeByTour: sanitizeMap(profileData.customEntryFeeByTour) as Record<string, number>,
    chests: sanitizeArray(profileData.chests, 4) as PlayerStats['chests'],
    missions: sanitizeArray(profileData.missions, 20) as PlayerStats['missions'],
    matchHistory: sanitizeArray(profileData.matchHistory, 50) as PlayerStats['matchHistory'],
    club: (profileData.club && typeof profileData.club === 'object'
      ? profileData.club
      : null) as PlayerStats['club'],
    linkedProviders,
  };

  return {
    exists: true,
    stats: restored,
    displayName: typeof profileData.displayName === 'string' ? profileData.displayName : undefined,
    linkedProviders,
  };
}

export async function syncPlayerToCloud(
  user: User,
  localStats: PlayerStats,
  displayName: string
): Promise<{
  ok: boolean;
  mergedStats?: PlayerStats;
  displayName?: string;
  linkedProviders?: LinkedProviders;
  error?: string;
}> {
  const profileRef = doc(db, 'players', user.uid);
  const privateRef = doc(db, 'players', user.uid, 'private', 'info');

  try {
    const existing = await loadPlayerFromCloud(user);
    const mergedStats = existing.stats
      ? mergePlayerStatsSafely(localStats, existing.stats)
      : { ...localStats, uid: sanitizePermanentUid(localStats.uid), linkedProviders: existing.linkedProviders };

    mergedStats.linkedProviders = existing.linkedProviders;
    const effectiveName = displayName || existing.displayName || user.displayName || 'Player';

    const batch = writeBatch(db);
    if (!existing.exists) {
      batch.set(profileRef, buildProfilePayload(user, mergedStats, effectiveName, true));
      batch.set(privateRef, buildPrivateInfoPayload(user, true));
      // Reserve the permanent 8BK-XXXXXXXX ID atomically
      const indexRef = doc(db, 'playerIdIndex', sanitizePermanentUid(mergedStats.uid));
      batch.set(indexRef, {
        ownerUid: user.uid,
        permanentUid: sanitizePermanentUid(mergedStats.uid),
        createdAt: serverTimestamp(),
      });
    } else {
      batch.update(profileRef, buildProfilePayload(user, mergedStats, effectiveName, false));
      const privSnap = await getDoc(privateRef);
      if (privSnap.exists()) {
        batch.update(privateRef, buildPrivateInfoPayload(user, false));
      } else {
        batch.set(privateRef, buildPrivateInfoPayload(user, true));
      }
    }

    await batch.commit();
    return {
      ok: true,
      mergedStats,
      displayName: effectiveName,
      linkedProviders: existing.linkedProviders,
    };
  } catch (error) {
    // Handle permanentUid collision gracefully without overwriting someone else's reservation
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      try {
        handleFirestoreError(error, OperationType.WRITE, `players/${user.uid}`);
      } catch (wrapped) {
        return {
          ok: false,
          error: 'Cloud Firestore denied the save. Verify you are signed in and try again.',
        };
      }
    }
    return {
      ok: false,
      error: msg || 'Could not sync progress to Cloud Firestore right now.',
    };
  }
}

function getProviderObject(provider: FirebaseProviderId): AuthProvider {
  return provider === 'facebook' ? facebookProvider : googleProvider;
}

export async function connectFirebaseProvider(
  provider: FirebaseProviderId,
  localStats: PlayerStats,
  displayName: string,
  options?: { switchAccount?: boolean; linkIfSignedIn?: boolean }
): Promise<FirebaseAuthResult> {
  const providerKey = provider === 'facebook' ? 'facebook.com' : 'google.com';
  const authProvider = getProviderObject(provider);

  try {
    let user: User;
    let linkedExisting = false;
    const current = auth.currentUser;

    const alreadyLinked = Boolean(current?.providerData.some((p) => p.providerId === providerKey));
    const shouldLink = Boolean(
      current &&
        options?.linkIfSignedIn &&
        !options?.switchAccount &&
        !alreadyLinked
    );

    if (isNativeAndroidRuntime() && provider === 'google') {
      // Native Capacitor Android Google Sign-In: never opens /__/auth/handler or embedded WebView OAuth.
      let nativeRes;
      try {
        nativeRes = await FirebaseAuthentication.signInWithGoogle({
          skipNativeAuth: true,
          useCredentialManager: true,
        });
      } catch (cmErr) {
        const cmMsg = cmErr instanceof Error ? cmErr.message : String(cmErr);
        const lower = cmMsg.toLowerCase();
        const isCancel =
          lower.includes('cancel') ||
          lower.includes('12501') ||
          lower.includes('dismiss');
        const isDeveloperError =
          lower.includes('10:') ||
          lower.includes('statuscode=10') ||
          lower.includes('developer_error');
        if (isCancel || isDeveloperError) {
          throw cmErr;
        }
        // Fallback once to classic GoogleSignInClient if Credential Manager has no credentials/is unsupported
        nativeRes = await FirebaseAuthentication.signInWithGoogle({
          skipNativeAuth: true,
          useCredentialManager: false,
        });
      }

      const idToken = nativeRes?.credential?.idToken;
      if (!idToken) {
        throw new Error(
          `Native Google Sign-In returned no ID token. Verify package com.alfa.editorpro, SHA-1/SHA-256 fingerprints, and Web Client ID (${firebaseConfig.oAuthClientId}) in Firebase Console.`
        );
      }

      const googleCredential = GoogleAuthProvider.credential(idToken);
      if (shouldLink && current) {
        const cred = await linkWithCredential(current, googleCredential);
        user = cred.user;
        linkedExisting = true;
      } else {
        const cred = await signInWithCredential(auth, googleCredential);
        user = cred.user;
      }
    } else if (isNativeAndroidRuntime()) {
      // Keep Facebook redirect flow unchanged until Meta native SDK App ID/Key Hash are configured.
      savePendingRedirect({
        provider,
        linkedExisting: shouldLink,
        startedAt: Date.now(),
      });
      if (shouldLink && current) {
        await linkWithRedirect(current, authProvider);
      } else {
        await signInWithRedirect(auth, authProvider);
      }
      return {
        ok: true,
        redirectStarted: true,
        linkedExisting: shouldLink,
      };
    } else if (shouldLink && current) {
      const cred = await linkWithPopup(current, authProvider);
      user = cred.user;
      linkedExisting = true;
    } else {
      const cred = await signInWithPopup(auth, authProvider);
      user = cred.user;
    }

    const synced = await syncPlayerToCloud(user, localStats, displayName || user.displayName || 'Player');
    if (!synced.ok) {
      return {
        ok: true,
        user,
        linkedProviders: extractLinkedProvidersFromUser(user),
        mergedStats: {
          ...localStats,
          linkedProviders: extractLinkedProvidersFromUser(user),
        },
        displayName: user.displayName || displayName,
        linkedExisting,
        error: synced.error,
      };
    }

    setGuestEnteredLocally(false);
    return {
      ok: true,
      user,
      isGuest: false,
      mergedStats: synced.mergedStats,
      displayName: synced.displayName,
      linkedProviders: synced.linkedProviders,
      linkedExisting,
    };
  } catch (error) {
    consumePendingRedirect();
    const formatted = formatFirebaseAuthError(error, provider);
    return {
      ok: false,
      error: formatted.message,
      code: formatted.code,
      setupRequired: formatted.setupRequired,
    };
  }
}

export async function handleFirebaseRedirectResult(
  localStats: PlayerStats,
  displayName: string
): Promise<FirebaseAuthResult | null> {
  const pending = consumePendingRedirect();
  try {
    const result = await getRedirectResult(auth);
    if (!result?.user) return null;

    const user = result.user;
    const provider: FirebaseProviderId =
      result.providerId === 'facebook.com' || pending?.provider === 'facebook'
        ? 'facebook'
        : 'google';
    const synced = await syncPlayerToCloud(
      user,
      localStats,
      displayName || user.displayName || 'Player'
    );
    setGuestEnteredLocally(false);
    return {
      ok: true,
      user,
      isGuest: false,
      linkedExisting: pending?.linkedExisting ?? false,
      mergedStats: synced.mergedStats ?? {
        ...localStats,
        linkedProviders: extractLinkedProvidersFromUser(user),
      },
      displayName: synced.displayName || user.displayName || displayName,
      linkedProviders: synced.linkedProviders ?? extractLinkedProvidersFromUser(user),
      error: synced.ok ? undefined : synced.error,
    };
  } catch (error) {
    const formatted = formatFirebaseAuthError(error, pending?.provider ?? 'google');
    return {
      ok: false,
      error: formatted.message,
      code: formatted.code,
      setupRequired: formatted.setupRequired,
    };
  }
}

export async function signInAsGuestFirebase(
  localStats: PlayerStats,
  displayName: string
): Promise<FirebaseAuthResult> {
  const safeGuestName = (displayName || '').trim() || `Guest-${sanitizePermanentUid(localStats.uid).slice(-4)}`;
  setGuestEnteredLocally(true);
  try {
    let user = auth.currentUser;
    if (!user) {
      const cred = await signInAnonymously(auth);
      user = cred.user;
    }
    const synced = await syncPlayerToCloud(user, localStats, safeGuestName);
    return {
      ok: true,
      user,
      isGuest: user.isAnonymous,
      localGuestOnly: false,
      mergedStats: synced.mergedStats ?? {
        ...localStats,
        uid: sanitizePermanentUid(localStats.uid),
        linkedProviders: extractLinkedProvidersFromUser(user),
      },
      displayName: synced.displayName || safeGuestName,
      linkedProviders: synced.linkedProviders ?? extractLinkedProvidersFromUser(user),
      error: synced.ok ? undefined : synced.error,
    };
  } catch (error) {
    // Allow real local Guest play with preserved Permanent UID even if Anonymous Auth
    // is disabled in Firebase Console or the device is temporarily offline.
    const formatted = formatFirebaseAuthError(error, 'guest');
    return {
      ok: true,
      isGuest: true,
      localGuestOnly: true,
      mergedStats: {
        ...localStats,
        uid: sanitizePermanentUid(localStats.uid),
      },
      displayName: safeGuestName,
      code: formatted.code,
      setupRequired: formatted.setupRequired,
      error: formatted.message,
    };
  }
}

export async function unlinkFirebaseProvider(
  provider: FirebaseProviderId
): Promise<{ ok: boolean; linkedProviders?: LinkedProviders; error?: string }> {
  const user = auth.currentUser;
  if (!user) {
    return { ok: false, error: 'You are not signed in.' };
  }
  const providerKey = provider === 'facebook' ? 'facebook.com' : 'google.com';
  if (user.providerData.length <= 1) {
    return {
      ok: false,
      error: 'Link another sign-in provider (Google or Facebook) before disconnecting your last one, or tap Logout instead.',
    };
  }
  try {
    const updated = await unlink(user, providerKey);
    return { ok: true, linkedProviders: extractLinkedProvidersFromUser(updated) };
  } catch (error) {
    const formatted = formatFirebaseAuthError(error, provider);
    return { ok: false, error: formatted.message };
  }
}

export async function signOutFirebase(): Promise<{ ok: boolean; error?: string }> {
  try {
    setGuestEnteredLocally(false);
    if (isNativeAndroidRuntime()) {
      await FirebaseAuthentication.signOut().catch(() => {});
    }
    await signOut(auth);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Logout failed.' };
  }
}

export function subscribeFirebaseAuth(
  callback: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function checkFirebaseHealth(): Promise<{ ok: boolean; projectId: string; error?: string }> {
  const res = await testFirestoreConnection();
  return {
    ok: res.ok,
    projectId: firebaseConfig.projectId,
    error: res.error,
  };
}

export function getFirebaseProjectInfo(): { projectId: string; authDomain: string; databaseId: string } {
  return {
    projectId: firebaseConfig.projectId,
    authDomain: firebaseConfig.authDomain,
    databaseId: firebaseConfig.firestoreDatabaseId,
  };
}
