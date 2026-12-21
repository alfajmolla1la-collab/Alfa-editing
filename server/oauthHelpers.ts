import crypto from 'node:crypto';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const MAX_SESSIONS = 5000;

export type OAuthProviderName = 'google' | 'facebook';
export type OAuthClientMode = 'web' | 'native';

interface PendingStateEntry {
  provider: OAuthProviderName;
  nonceHash: string;
  linkUid?: string;
  clientMode: OAuthClientMode;
  returnOrigin?: string;
  expiresAt: number;
}

interface ExchangeCodeEntry {
  sessionId: string;
  provider: OAuthProviderName;
  expiresAt: number;
}

export interface SessionEntry {
  provider: OAuthProviderName;
  providerUserId: string;
  email?: string;
  name?: string;
  avatarUrl?: string;
  playerUid: string;
  expiresAt: number;
}

export function sanitizeHttpsUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

const globalStore = globalThis as typeof globalThis & {
  __8bkOAuthPendingStates?: Map<string, PendingStateEntry>;
  __8bkOAuthSessions?: Map<string, SessionEntry>;
  __8bkOAuthExchangeCodes?: Map<string, ExchangeCodeEntry>;
};

const pendingStates = (globalStore.__8bkOAuthPendingStates ??= new Map());
const sessions = (globalStore.__8bkOAuthSessions ??= new Map());
const exchangeCodes = (globalStore.__8bkOAuthExchangeCodes ??= new Map());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';
export const NATIVE_CALLBACK_SCHEME = 'com.alfa.editorpro://auth-callback';
const EXCHANGE_CODE_TTL_MS = 2 * 60 * 1000; // 2 minutes

function normalizeOrigin(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed || trimmed === 'MY_APP_URL') return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function getAppUrl(fallbackOrigin?: string): string {
  const configured = normalizeOrigin(process.env['APP_URL']);
  if (configured) return configured;
  const fallback = normalizeOrigin(fallbackOrigin);
  if (fallback) return fallback;
  return 'http://localhost:3000';
}

export function getExpectedOrigin(fallbackOrigin?: string): string {
  return getAppUrl(fallbackOrigin);
}

export function getTrustedOrigins(requestOriginHint?: string): Set<string> {
  const allowed = new Set<string>();
  const appOrigin = normalizeOrigin(process.env['APP_URL']);
  if (appOrigin) allowed.add(appOrigin);

  const hintOrigin = normalizeOrigin(requestOriginHint);
  if (hintOrigin) allowed.add(hintOrigin);

  const extra = process.env['ALLOWED_ORIGINS'] || '';
  for (const part of extra.split(',')) {
    const norm = normalizeOrigin(part);
    if (norm) allowed.add(norm);
  }

  // Standard Capacitor Android / iOS WebView local origins
  allowed.add('https://localhost');
  allowed.add('http://localhost');
  allowed.add('capacitor://localhost');
  allowed.add('http://localhost:3000');
  return allowed;
}

export function isAllowedRequestOrigin(
  originHeader: string | undefined,
  requestOriginHint?: string
): boolean {
  if (!originHeader) return false;
  const trimmed = originHeader.trim();
  if (trimmed === 'capacitor://localhost') return true;
  const norm = normalizeOrigin(trimmed);
  if (!norm) return false;
  return getTrustedOrigins(requestOriginHint).has(norm);
}

export function getRedirectUri(callbackPath: string, fallbackOrigin?: string): string {
  return `${getAppUrl(fallbackOrigin)}${callbackPath}`;
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(
  provider: OAuthProviderName,
  linkUid?: string,
  options?: { clientMode?: OAuthClientMode; returnOrigin?: string }
): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    provider,
    nonceHash: sha256Hex(nonce),
    linkUid: linkUid && linkUid.trim().length > 3 ? linkUid.trim() : undefined,
    clientMode: options?.clientMode === 'native' ? 'native' : 'web',
    returnOrigin: options?.returnOrigin,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  expectedProvider: OAuthProviderName,
  incomingState: string | undefined,
  cookieNonce: string | undefined,
  allowMissingCookieForNative = false
): { ok: boolean; linkUid?: string; clientMode?: OAuthClientMode; returnOrigin?: string } {
  if (!incomingState) return { ok: false };
  const entry = pendingStates.get(incomingState);
  if (!entry) return { ok: false };
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return { ok: false };
  if (entry.provider !== expectedProvider) return { ok: false };

  // Native external-browser flows start the OAuth URL via fetch and open the system browser,
  // which does not share WebView cookies. Require nonce match for all web flows.
  if (entry.clientMode === 'native' && allowMissingCookieForNative && !cookieNonce) {
    return {
      ok: true,
      linkUid: entry.linkUid,
      clientMode: entry.clientMode,
      returnOrigin: entry.returnOrigin,
    };
  }

  if (!cookieNonce) return { ok: false };
  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return { ok: false };
  }
  return {
    ok: true,
    linkUid: entry.linkUid,
    clientMode: entry.clientMode,
    returnOrigin: entry.returnOrigin,
  };
}

export function createExchangeCode(sessionId: string, provider: OAuthProviderName): string {
  const now = Date.now();
  for (const [k, v] of exchangeCodes.entries()) {
    if (v.expiresAt <= now) exchangeCodes.delete(k);
  }
  const code = crypto.randomBytes(32).toString('hex');
  exchangeCodes.set(code, {
    sessionId,
    provider,
    expiresAt: now + EXCHANGE_CODE_TTL_MS,
  });
  return code;
}

export function consumeExchangeCode(code: string | undefined): {
  sessionId: string;
  provider: OAuthProviderName;
} | null {
  if (!code || typeof code !== 'string') return null;
  const entry = exchangeCodes.get(code.trim());
  if (!entry) return null;
  exchangeCodes.delete(code.trim()); // Single-use
  if (entry.expiresAt <= Date.now()) return null;
  return { sessionId: entry.sessionId, provider: entry.provider };
}

export function saveOAuthSession(sessionId: string, entry: Omit<SessionEntry, 'expiresAt'>): void {
  const now = Date.now();
  for (const [key, existing] of sessions.entries()) {
    if (existing.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  sessions.set(sessionId, { ...entry, expiresAt: now + SESSION_TTL_MS });
}

export function getOAuthSession(sessionId: string | undefined): SessionEntry | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function deleteOAuthSession(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

export function renderOAuthCallbackHtml(
  success: boolean,
  provider: OAuthProviderName,
  errorMessage?: string,
  options?: { clientMode?: OAuthClientMode; exchangeCode?: string }
): string {
  const providerLabel = provider === 'google' ? 'Google' : 'Facebook';
  if (options?.clientMode === 'native') {
    const params = new URLSearchParams({
      provider,
      status: success ? 'ok' : 'error',
    });
    if (success && options.exchangeCode) {
      params.set('code', options.exchangeCode);
    } else if (!success) {
      params.set('error', errorMessage || 'Authentication failed');
    }
    const deepLink = `${NATIVE_CALLBACK_SCHEME}?${params.toString()}`;
    const safeDeepLinkJson = JSON.stringify(deepLink).replace(/</g, '\\u003c');
    const escapedDeepLink = deepLink
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const escapedMsg = (
      success
        ? `${providerLabel} sign-in successful! Returning to 8 Ball King…`
        : `${providerLabel} sign-in failed: ${errorMessage || 'Please try again.'}`
    )
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>8 Ball King Authentication</title></head>
  <body style="font-family:sans-serif;background:#0a1222;color:#f8fafc;display:flex;flex-direction:column;gap:16px;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center;">
    <p style="font-size:16px;font-weight:700;margin:0;">${escapedMsg}</p>
    <a href="${escapedDeepLink}" style="display:inline-block;padding:12px 22px;border-radius:12px;background:#f59e0b;color:#1e1202;font-weight:900;text-decoration:none;">Return to 8 Ball King</a>
    <script>
      (function () {
        var url = ${safeDeepLinkJson};
        try { window.location.replace(url); } catch (e) {}
      })();
    </script>
  </body>
</html>`;
  }

  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', provider }
    : {
        type: 'OAUTH_AUTH_ERROR',
        provider,
        error: errorMessage || 'Authentication failed',
      };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? `${providerLabel} sign-in successful. This window will close automatically.`
    : `${providerLabel} sign-in failed. You can close this window and try again.`;

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>8 Ball King Authentication</title></head>
  <body style="font-family:sans-serif;background:#0a1222;color:#f8fafc;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
