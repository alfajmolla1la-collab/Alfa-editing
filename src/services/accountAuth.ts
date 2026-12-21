import { Capacitor } from '@capacitor/core';
import { LinkedProviders, PlayerStats } from '../types/pool';

export type AuthProviderId = 'google' | 'facebook';

export interface ProviderInfo {
  configured: boolean;
  envVars: string[];
  callbackPath: string;
  redirectUri?: string;
}

export interface ProviderAvailability {
  reachable: boolean;
  error?: string;
  serverOrigin?: string;
  apiBaseUrl: string;
  google: ProviderInfo;
  facebook: ProviderInfo;
}

export interface AuthSessionStatus {
  authenticated: boolean;
  provider?: AuthProviderId;
  email?: string;
  name?: string;
  avatarUrl?: string;
  uid?: string;
  linkedProviders?: LinkedProviders;
  restoredStats?: Partial<PlayerStats> | null;
}

const AUTH_SERVER_URL_KEY = '8bk_auth_server_url';
const AUTH_SESSION_TOKEN_KEY = '8bk_auth_session_token';
const REQUEST_TIMEOUT_MS = 10_000;

export function isNativeAppRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (Capacitor.isNativePlatform()) return true;
  } catch {
    // ignore
  }
  const proto = window.location?.protocol || '';
  return proto === 'capacitor:' || proto === 'file:';
}

export function normalizeServerBaseUrl(raw: string | undefined | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed || trimmed === 'MY_APP_URL') return '';
  try {
    const parsed = new URL(trimmed);
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (parsed.protocol !== 'https:' && !isLocalHttp) return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

export function getStoredAuthServerUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    return normalizeServerBaseUrl(window.localStorage.getItem(AUTH_SERVER_URL_KEY));
  } catch {
    return '';
  }
}

export function setStoredAuthServerUrl(rawUrl: string): { ok: boolean; normalized: string; error?: string } {
  if (typeof window === 'undefined') return { ok: false, normalized: '', error: 'Storage unavailable.' };
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    try {
      window.localStorage.removeItem(AUTH_SERVER_URL_KEY);
    } catch {
      // ignore
    }
    return { ok: true, normalized: '' };
  }
  const normalized = normalizeServerBaseUrl(trimmed);
  if (!normalized) {
    return {
      ok: false,
      normalized: '',
      error: 'Enter a valid HTTPS server URL (for example, https://your-app.run.app).',
    };
  }
  try {
    window.localStorage.setItem(AUTH_SERVER_URL_KEY, normalized);
  } catch {
    return { ok: false, normalized: '', error: 'Could not save server URL on this device.' };
  }
  return { ok: true, normalized };
}

export function getEnvAuthServerUrl(): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  return (
    normalizeServerBaseUrl(env?.VITE_AUTH_API_BASE_URL) ||
    normalizeServerBaseUrl(env?.VITE_API_BASE_URL)
  );
}

/**
 * Returns the explicit remote backend origin when configured, or '' for same-origin web requests.
 */
export function resolveAuthApiBaseUrl(): string {
  return getStoredAuthServerUrl() || getEnvAuthServerUrl() || '';
}

export function isAuthBackendConfigured(): boolean {
  if (!isNativeAppRuntime()) return true;
  return Boolean(resolveAuthApiBaseUrl());
}

export function getAuthApiUrl(path: string): string {
  const base = resolveAuthApiBaseUrl();
  return `${base}${path}`;
}

export function getStoredSessionToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(AUTH_SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveStoredSessionToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) window.localStorage.setItem(AUTH_SESSION_TOKEN_KEY, token);
    else window.localStorage.removeItem(AUTH_SESSION_TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function isTrustedOAuthOrigin(origin: string): boolean {
  if (typeof window === 'undefined') return false;
  if (origin === window.location.origin) return true;
  const base = resolveAuthApiBaseUrl();
  return Boolean(base && origin === base);
}

interface SafeJsonResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
  networkError?: boolean;
}

function buildMissingNativeServerMessage(): string {
  return 'This Android app needs a live HTTPS authentication server URL. Publish the server, enter its HTTPS URL below, and tap Retry Connection.';
}

async function authFetchJson<T>(
  path: string,
  init?: RequestInit
): Promise<SafeJsonResult<T>> {
  if (!isAuthBackendConfigured()) {
    return {
      ok: false,
      status: 0,
      data: null,
      networkError: true,
      error: buildMissingNativeServerMessage(),
    };
  }

  const url = getAuthApiUrl(path);
  const headers = new Headers(init?.headers);
  const token = getStoredSessionToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  try {
    const res = await fetch(url, {
      ...init,
      headers,
      credentials: 'include',
      signal: init?.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const contentType = res.headers.get('content-type') || '';
    const text = await res.text();

    if (!contentType.includes('application/json')) {
      const target = resolveAuthApiBaseUrl() || (typeof window !== 'undefined' ? window.location.origin : 'server');
      const isRedirectedGate = res.url && res.url.includes('__cookie_check');
      return {
        ok: false,
        status: res.status,
        data: null,
        networkError: true,
        error: isRedirectedGate
          ? `Auth server at ${target} redirected to a browser cookie check. Use a publicly published HTTPS server URL for external devices/APKs.`
          : `Auth server at ${target} returned HTML/text instead of JSON (HTTP ${res.status}). Confirm the Express backend is running on this URL.`,
      };
    }

    let parsed: T | null = null;
    try {
      parsed = text ? (JSON.parse(text) as T) : null;
    } catch {
      return {
        ok: false,
        status: res.status,
        data: null,
        networkError: true,
        error: `Invalid JSON received from authentication server (HTTP ${res.status}).`,
      };
    }

    return { ok: res.ok, status: res.status, data: parsed };
  } catch (err) {
    const target = resolveAuthApiBaseUrl() || (typeof window !== 'undefined' ? window.location.origin : 'server');
    const isTimeout = err instanceof Error && err.name === 'TimeoutError';
    return {
      ok: false,
      status: 0,
      data: null,
      networkError: true,
      error: isTimeout
        ? `Authentication server at ${target} timed out. Check your connection and tap Retry Connection.`
        : `Could not reach authentication server at ${target}. Check your connection or Server URL and retry.`,
    };
  }
}

export async function checkAuthServerHealth(): Promise<{
  ok: boolean;
  error?: string;
  apiBaseUrl: string;
}> {
  const apiBaseUrl = resolveAuthApiBaseUrl() || (typeof window !== 'undefined' ? window.location.origin : '');
  const res = await authFetchJson<{ status?: string }>('/api/health');
  if (!res.ok || res.data?.status !== 'ok') {
    return {
      ok: false,
      apiBaseUrl,
      error: res.error || 'Authentication server health check failed.',
    };
  }
  return { ok: true, apiBaseUrl };
}

export async function fetchAuthProviders(): Promise<ProviderAvailability> {
  const apiBaseUrl = resolveAuthApiBaseUrl() || (typeof window !== 'undefined' ? window.location.origin : '');
  const fallback: ProviderAvailability = {
    reachable: false,
    apiBaseUrl,
    google: {
      configured: false,
      envVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
      callbackPath: '/auth/google/callback',
    },
    facebook: {
      configured: false,
      envVars: ['FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET'],
      callbackPath: '/auth/facebook/callback',
    },
  };

  const res = await authFetchJson<{
    google?: ProviderInfo;
    facebook?: ProviderInfo;
    serverOrigin?: string;
  }>('/api/auth/providers');

  if (!res.ok || !res.data?.google || !res.data?.facebook) {
    return {
      ...fallback,
      reachable: false,
      error: res.error || `Could not reach authentication server (${apiBaseUrl}).`,
    };
  }

  return {
    reachable: true,
    serverOrigin: res.data.serverOrigin,
    apiBaseUrl: res.data.serverOrigin || apiBaseUrl,
    google: res.data.google,
    facebook: res.data.facebook,
  };
}

export async function fetchAuthStatus(): Promise<AuthSessionStatus> {
  const res = await authFetchJson<AuthSessionStatus>('/api/auth/status');
  if (!res.ok || !res.data) {
    return { authenticated: false };
  }
  return res.data;
}

export async function exchangeNativeAuthCode(code: string): Promise<{
  ok: boolean;
  status?: AuthSessionStatus;
  error?: string;
}> {
  const res = await authFetchJson<
    AuthSessionStatus & { ok?: boolean; sessionToken?: string; error?: string }
  >('/api/auth/exchange', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  if (!res.ok || !res.data?.ok || !res.data.sessionToken) {
    return { ok: false, error: res.data?.error || res.error || 'Could not finish sign-in. Please retry.' };
  }
  saveStoredSessionToken(res.data.sessionToken);
  return { ok: true, status: res.data };
}

export async function syncStatsWithServer(stats: PlayerStats): Promise<{
  ok: boolean;
  mergedStats?: Partial<PlayerStats>;
  linkedProviders?: LinkedProviders;
  error?: string;
}> {
  const res = await authFetchJson<{
    ok?: boolean;
    mergedStats?: Partial<PlayerStats>;
    linkedProviders?: LinkedProviders;
    error?: string;
  }>('/api/auth/sync-account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stats }),
  });
  if (!res.ok || !res.data?.ok) {
    return { ok: false, error: res.data?.error || res.error || 'Offline — saved safely on device.' };
  }
  return { ok: true, mergedStats: res.data.mergedStats, linkedProviders: res.data.linkedProviders };
}

export async function recoverAccountByUid(uid: string): Promise<{
  found: boolean;
  stats?: Partial<PlayerStats>;
  linkedProviders?: LinkedProviders;
  error?: string;
}> {
  const res = await authFetchJson<{
    found?: boolean;
    stats?: Partial<PlayerStats>;
    linkedProviders?: LinkedProviders;
    error?: string;
  }>('/api/auth/recover', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uid: uid.trim() }),
  });
  if (!res.ok || !res.data) {
    return { found: false, error: res.data?.error || res.error || 'Recovery lookup failed.' };
  }
  return { found: Boolean(res.data.found), stats: res.data.stats, linkedProviders: res.data.linkedProviders };
}

export async function requestOAuthUrl(
  provider: AuthProviderId,
  linkUid?: string,
  opts?: { switchAccount?: boolean }
): Promise<{
  url?: string;
  redirectUri?: string;
  clientMode?: 'web' | 'native';
  error?: string;
  setupRequired?: boolean;
  networkError?: boolean;
  envVars?: string[];
}> {
  const native = isNativeAppRuntime();
  const params = new URLSearchParams();
  if (linkUid && !opts?.switchAccount) params.set('linkUid', linkUid);
  if (opts?.switchAccount) params.set('switchAccount', '1');
  if (native) params.set('client', 'native');
  const qs = params.toString() ? `?${params.toString()}` : '';

  const res = await authFetchJson<{
    url?: string;
    redirectUri?: string;
    clientMode?: 'web' | 'native';
    error?: string;
    setupRequired?: boolean;
    envVars?: string[];
  }>(`/api/auth/${provider}/url${qs}`);

  if (res.networkError) {
    return { error: res.error, networkError: true };
  }

  if (!res.ok || !res.data?.url) {
    return {
      error:
        res.data?.error ||
        res.error ||
        `${provider === 'facebook' ? 'Facebook' : 'Google'} login is not configured yet.`,
      setupRequired: Boolean(res.data?.setupRequired),
      envVars: res.data?.envVars,
      redirectUri: res.data?.redirectUri,
    };
  }
  return {
    url: res.data.url,
    redirectUri: res.data.redirectUri,
    clientMode: res.data.clientMode ?? (native ? 'native' : 'web'),
  };
}

export async function unlinkOAuthProvider(provider: AuthProviderId): Promise<{
  ok: boolean;
  linkedProviders?: LinkedProviders;
  error?: string;
}> {
  const res = await authFetchJson<{
    ok?: boolean;
    linkedProviders?: LinkedProviders;
    error?: string;
  }>('/api/auth/unlink', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider }),
  });
  if (!res.ok || !res.data?.ok) {
    return { ok: false, error: res.data?.error || res.error || 'Could not disconnect provider.' };
  }
  return { ok: true, linkedProviders: res.data.linkedProviders };
}

export async function logoutAuthSession(): Promise<boolean> {
  const res = await authFetchJson<{ ok?: boolean }>('/api/auth/logout', {
    method: 'POST',
  });
  saveStoredSessionToken(null);
  return res.ok;
}
