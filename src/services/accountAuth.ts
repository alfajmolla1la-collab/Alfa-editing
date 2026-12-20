import { LinkedProviders, PlayerStats } from '../types/pool';

export type AuthProviderId = 'google' | 'facebook';

export interface ProviderAvailability {
  google: { configured: boolean; envVars: string[]; callbackPath: string };
  facebook: { configured: boolean; envVars: string[]; callbackPath: string };
}

export interface AuthSessionStatus {
  authenticated: boolean;
  provider?: AuthProviderId;
  email?: string;
  name?: string;
  uid?: string;
  linkedProviders?: LinkedProviders;
  restoredStats?: Partial<PlayerStats> | null;
}

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export async function fetchAuthProviders(): Promise<ProviderAvailability> {
  try {
    const res = await fetch('/api/auth/providers', { credentials: 'include' });
    if (!res.ok) throw new Error('Unavailable');
    return (await res.json()) as ProviderAvailability;
  } catch {
    return {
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
  }
}

export async function fetchAuthStatus(): Promise<AuthSessionStatus> {
  try {
    const res = await fetch('/api/auth/status', { credentials: 'include' });
    if (!res.ok) return { authenticated: false };
    return (await res.json()) as AuthSessionStatus;
  } catch {
    return { authenticated: false };
  }
}

export async function syncStatsWithServer(stats: PlayerStats): Promise<{
  ok: boolean;
  mergedStats?: Partial<PlayerStats>;
  linkedProviders?: LinkedProviders;
  error?: string;
}> {
  try {
    const res = await fetch('/api/auth/sync-account', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stats }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      mergedStats?: Partial<PlayerStats>;
      linkedProviders?: LinkedProviders;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || 'Sync unavailable' };
    }
    return { ok: true, mergedStats: data.mergedStats, linkedProviders: data.linkedProviders };
  } catch {
    return { ok: false, error: 'Offline — saved safely on device.' };
  }
}

export async function recoverAccountByUid(uid: string): Promise<{
  found: boolean;
  stats?: Partial<PlayerStats>;
  linkedProviders?: LinkedProviders;
  error?: string;
}> {
  try {
    const res = await fetch('/api/auth/recover', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: uid.trim() }),
    });
    const data = (await res.json()) as {
      found?: boolean;
      stats?: Partial<PlayerStats>;
      linkedProviders?: LinkedProviders;
      error?: string;
    };
    if (!res.ok) return { found: false, error: data.error || 'Recovery lookup failed.' };
    return { found: Boolean(data.found), stats: data.stats, linkedProviders: data.linkedProviders };
  } catch {
    return { found: false, error: 'Could not reach server for recovery.' };
  }
}

export async function requestOAuthUrl(
  provider: AuthProviderId,
  linkUid?: string
): Promise<{ url?: string; error?: string; setupRequired?: boolean; envVars?: string[] }> {
  const qs = linkUid ? `?linkUid=${encodeURIComponent(linkUid)}` : '';
  const res = await fetch(`/api/auth/${provider}/url${qs}`, { credentials: 'include' });
  const data = (await res.json()) as {
    url?: string;
    error?: string;
    setupRequired?: boolean;
    envVars?: string[];
  };
  if (!res.ok || !data.url) {
    return {
      error: data.error || `${provider} OAuth is not configured yet.`,
      setupRequired: Boolean(data.setupRequired),
      envVars: data.envVars,
    };
  }
  return { url: data.url };
}

export async function logoutAuthSession(): Promise<boolean> {
  try {
    const res = await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
    return res.ok;
  } catch {
    return false;
  }
}
