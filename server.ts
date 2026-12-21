import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import crypto from 'node:crypto';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeExchangeCode,
  consumeOAuthState,
  createExchangeCode,
  createOAuthState,
  deleteOAuthSession,
  getAppUrl,
  getOAuthSession,
  getRedirectUri,
  isAllowedRequestOrigin,
  parseCookieHeader,
  renderOAuthCallbackHtml,
  sanitizeHttpsUrl,
  saveOAuthSession,
  type OAuthClientMode,
  type SessionEntry,
} from './server/oauthHelpers.ts';
import {
  getAccountByUid,
  resolveOrLinkOAuthAccount,
  syncAccountStats,
  unlinkProviderFromAccount,
} from './server/accountStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ClientMeta {
  ws: WebSocket;
  playerId: string;
  playerName: string;
  avatarId: string;
  level: number;
  isAlive: boolean;
  queueKey: string | null;
  roomId: string | null;
}

interface QueueTicket {
  playerId: string;
  playerName: string;
  avatarId: string;
  level: number;
  tableId: string;
  entryFee: number;
  theme: string;
  speedMode: string;
  requestId: string;
  joinedAt: number;
}

interface RoomPlayer {
  seat: 0 | 1;
  playerId: string;
  playerName: string;
  avatarId: string;
  level: number;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number | null;
}

interface MatchRoom {
  roomId: string;
  tableId: string;
  entryFee: number;
  prize: number;
  theme: string;
  speedMode: string;
  seed: number;
  status: 'syncing' | 'playing' | 'ended';
  createdAt: number;
  players: [RoomPlayer, RoomPlayer];
  processedShotIds: Set<string>;
  shotLog: Array<{
    shotId: string;
    playerSeat: 0 | 1;
    aimAngle: number;
    power01: number;
    spin: { x: number; y: number };
    timestamp: number;
  }>;
  readyTimer: NodeJS.Timeout | null;
  disconnectTimers: Record<number, NodeJS.Timeout | null>;
}

const READY_TIMEOUT_MS = 12_000;
const DISCONNECT_GRACE_MS = 20_000;

function safeSend(ws: WebSocket | undefined | null, payload: Record<string, unknown>) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // ignore send failures; heartbeat will clean up stale sockets
  }
}

async function safeFetchJson<T>(
  url: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data: T | null; rawError?: string }> {
  try {
    const resp = await fetch(url, {
      ...init,
      signal: init?.signal ?? AbortSignal.timeout(10000),
    });
    const text = await resp.text();
    let parsed: T | null = null;
    try {
      parsed = text ? (JSON.parse(text) as T) : null;
    } catch {
      return {
        ok: false,
        status: resp.status,
        data: null,
        rawError: `Unexpected non-JSON response (HTTP ${resp.status}).`,
      };
    }
    return { ok: resp.ok, status: resp.status, data: parsed };
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'TimeoutError'
        ? 'Authentication server timed out. Please retry.'
        : err instanceof Error
        ? err.message
        : 'Network error during authentication.';
    return { ok: false, status: 0, data: null, rawError: message };
  }
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  // CRITICAL: Nginx terminates TLS and forwards X-Forwarded-Proto: https.
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  const BASE_COOKIE_OPTIONS = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    path: '/',
  };

  const getRequestOriginHint = (req: express.Request): string | undefined => {
    const rawProto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
    const proto = rawProto || req.protocol || 'http';
    const rawHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
    const host = rawHost || req.get('host');
    if (!host) return undefined;
    return `${proto}://${host}`;
  };

  const extractSessionToken = (req: express.Request): { token?: string; viaBearer: boolean } => {
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token) return { token, viaBearer: true };
    }
    const cookies = parseCookieHeader(req.headers.cookie);
    return { token: cookies[SESSION_COOKIE_NAME], viaBearer: false };
  };

  const getAuthenticatedSession = (
    req: express.Request
  ): { session: SessionEntry | null; token?: string; viaBearer: boolean } => {
    const { token, viaBearer } = extractSessionToken(req);
    return { session: getOAuthSession(token), token, viaBearer };
  };

  // Strict allowlisted CORS for /api/* (supports Android Capacitor WebView + hosted Web origins)
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    const hint = getRequestOriginHint(req);
    if (origin && isAllowedRequestOrigin(origin, hint)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (req.method === 'OPTIONS') {
      res.status(origin && isAllowedRequestOrigin(origin, hint) ? 204 : 403).end();
      return;
    }
    next();
  });

  // Report configured OAuth providers (never exposes secrets)
  app.get('/api/auth/providers', (req, res) => {
    const googleConfigured = Boolean(process.env['GOOGLE_CLIENT_ID'] && process.env['GOOGLE_CLIENT_SECRET']);
    const facebookConfigured = Boolean(process.env['FACEBOOK_APP_ID'] && process.env['FACEBOOK_APP_SECRET']);
    const hint = getRequestOriginHint(req);
    res.json({
      google: {
        configured: googleConfigured,
        envVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
        callbackPath: '/auth/google/callback',
        redirectUri: getRedirectUri('/auth/google/callback', hint),
      },
      facebook: {
        configured: facebookConfigured,
        envVars: ['FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET'],
        callbackPath: '/auth/facebook/callback',
        redirectUri: getRedirectUri('/auth/facebook/callback', hint),
      },
      serverOrigin: getAppUrl(hint),
    });
  });

  // 1a. Google OAuth 2.0 Authorization URL
  app.get('/api/auth/google/url', (req, res) => {
    const clientId = process.env['GOOGLE_CLIENT_ID'];
    const clientSecret = process.env['GOOGLE_CLIENT_SECRET'];
    const hint = getRequestOriginHint(req);
    const redirectUri = getRedirectUri('/auth/google/callback', hint);
    if (!clientId || !clientSecret) {
      res.status(400).json({
        setupRequired: true,
        envVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
        redirectUri,
        error: 'Google Sign-In is not configured yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Settings > Secrets.',
      });
      return;
    }
    const switchAccount = req.query['switchAccount'] === '1';
    const clientMode: OAuthClientMode = req.query['client'] === 'native' ? 'native' : 'web';
    const linkUid =
      !switchAccount && typeof req.query['linkUid'] === 'string' ? req.query['linkUid'] : undefined;
    const { state, nonce } = createOAuthState('google', linkUid, {
      clientMode,
      returnOrigin: req.headers.origin,
    });
    if (clientMode === 'web') {
      res.cookie(STATE_COOKIE_NAME, nonce, {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: '/auth/google/callback',
        maxAge: 10 * 60 * 1000,
      });
    }
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });
    res.json({
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      redirectUri,
      clientMode,
    });
  });

  // 1b. Google OAuth Callback (both with and without trailing slash)
  app.get(['/auth/google/callback', '/auth/google/callback/'], async (req, res) => {
    const cookies = parseCookieHeader(req.headers.cookie);
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const errorDesc =
      typeof req.query['error_description'] === 'string' ? req.query['error_description'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    res.clearCookie(STATE_COOKIE_NAME, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/auth/google/callback',
    });

    const hint = getRequestOriginHint(req);
    const verified = consumeOAuthState('google', state, cookies[STATE_COOKIE_NAME], true);
    if (error || !code || !verified.ok) {
      const msg =
        error === 'access_denied'
          ? 'Google sign-in was cancelled.'
          : errorDesc || error || 'Security check expired — please retry Google Sign-In.';
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'google', msg, { clientMode: verified.clientMode }));
      return;
    }

    try {
      const tokenRes = await safeFetchJson<{
        access_token?: string;
        error?: string;
        error_description?: string;
      }>('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          client_id: process.env['GOOGLE_CLIENT_ID'] || '',
          client_secret: process.env['GOOGLE_CLIENT_SECRET'] || '',
          redirect_uri: getRedirectUri('/auth/google/callback', hint),
        }),
      });
      if (!tokenRes.ok || !tokenRes.data?.access_token) {
        throw new Error(
          tokenRes.data?.error_description ||
            tokenRes.data?.error ||
            tokenRes.rawError ||
            'Google token exchange failed.'
        );
      }

      const infoRes = await safeFetchJson<{
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        picture?: string;
        error_description?: string;
      }>('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokenRes.data.access_token}` },
      });
      const profile = infoRes.data;
      if (!infoRes.ok || !profile?.sub) {
        throw new Error(profile?.error_description || infoRes.rawError || 'Could not read Google profile.');
      }
      const avatarUrl = sanitizeHttpsUrl(profile.picture);

      const record = resolveOrLinkOAuthAccount({
        provider: 'google',
        providerUserId: profile.sub,
        email: profile.email,
        emailVerified: profile.email_verified === true,
        name: profile.name,
        avatarUrl,
        linkUid: verified.linkUid,
      });

      const sessionId = crypto.randomBytes(32).toString('hex');
      saveOAuthSession(sessionId, {
        provider: 'google',
        providerUserId: profile.sub,
        email: profile.email,
        name: profile.name,
        avatarUrl,
        playerUid: record.uid,
      });
      if (verified.clientMode === 'native') {
        const exchangeCode = createExchangeCode(sessionId, 'google');
        res
          .type('html')
          .send(
            renderOAuthCallbackHtml(true, 'google', undefined, {
              clientMode: 'native',
              exchangeCode,
            })
          );
        return;
      }
      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 14 * 24 * 60 * 60 * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true, 'google'));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google authentication failed. Please retry.';
      console.error('Google OAuth callback error:', err);
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'google', msg, { clientMode: verified.clientMode }));
    }
  });

  // 2a. Facebook OAuth 2.0 Authorization URL
  app.get('/api/auth/facebook/url', (req, res) => {
    const appId = process.env['FACEBOOK_APP_ID'];
    const appSecret = process.env['FACEBOOK_APP_SECRET'];
    const hint = getRequestOriginHint(req);
    const redirectUri = getRedirectUri('/auth/facebook/callback', hint);
    if (!appId || !appSecret) {
      res.status(400).json({
        setupRequired: true,
        envVars: ['FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET'],
        redirectUri,
        error: 'Facebook Login is not configured yet. Set FACEBOOK_APP_ID and FACEBOOK_APP_SECRET in Settings > Secrets.',
      });
      return;
    }
    const switchAccount = req.query['switchAccount'] === '1';
    const clientMode: OAuthClientMode = req.query['client'] === 'native' ? 'native' : 'web';
    const linkUid =
      !switchAccount && typeof req.query['linkUid'] === 'string' ? req.query['linkUid'] : undefined;
    const { state, nonce } = createOAuthState('facebook', linkUid, {
      clientMode,
      returnOrigin: req.headers.origin,
    });
    if (clientMode === 'web') {
      res.cookie(STATE_COOKIE_NAME, nonce, {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: '/auth/facebook/callback',
        maxAge: 10 * 60 * 1000,
      });
    }
    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'public_profile,email',
      state,
    });
    if (switchAccount) {
      params.set('auth_type', 'rerequest');
    }
    res.json({
      url: `https://www.facebook.com/v20.0/dialog/oauth?${params.toString()}`,
      redirectUri,
      clientMode,
    });
  });

  // 2b. Facebook OAuth Callback (both with and without trailing slash)
  app.get(['/auth/facebook/callback', '/auth/facebook/callback/'], async (req, res) => {
    const cookies = parseCookieHeader(req.headers.cookie);
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const errorDesc =
      typeof req.query['error_description'] === 'string' ? req.query['error_description'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    res.clearCookie(STATE_COOKIE_NAME, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/auth/facebook/callback',
    });

    const hint = getRequestOriginHint(req);
    const verified = consumeOAuthState('facebook', state, cookies[STATE_COOKIE_NAME], true);
    if (error || !code || !verified.ok) {
      const msg =
        error === 'access_denied'
          ? 'Facebook login was cancelled.'
          : errorDesc || error || 'Security check expired — please try Facebook login again.';
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'facebook', msg, { clientMode: verified.clientMode }));
      return;
    }

    try {
      const appId = process.env['FACEBOOK_APP_ID'] || '';
      const appSecret = process.env['FACEBOOK_APP_SECRET'] || '';
      const tokenParams = new URLSearchParams({
        client_id: appId,
        client_secret: appSecret,
        redirect_uri: getRedirectUri('/auth/facebook/callback', hint),
        code,
      });
      const tokenRes = await safeFetchJson<{
        access_token?: string;
        error?: { message?: string };
      }>(`https://graph.facebook.com/v20.0/oauth/access_token?${tokenParams.toString()}`);
      if (!tokenRes.ok || !tokenRes.data?.access_token) {
        throw new Error(
          tokenRes.data?.error?.message || tokenRes.rawError || 'Facebook token exchange failed.'
        );
      }

      const accessToken = tokenRes.data.access_token;

      // Verify the Facebook access token securely on the server with debug_token
      const debugParams = new URLSearchParams({
        input_token: accessToken,
        access_token: `${appId}|${appSecret}`,
      });
      const debugRes = await safeFetchJson<{
        data?: { is_valid?: boolean; app_id?: string; user_id?: string; error?: { message?: string } };
        error?: { message?: string };
      }>(`https://graph.facebook.com/v20.0/debug_token?${debugParams.toString()}`);
      const debugData = debugRes.data?.data;
      if (
        !debugRes.ok ||
        !debugData?.is_valid ||
        String(debugData.app_id) !== String(appId)
      ) {
        throw new Error(
          debugData?.error?.message ||
            debugRes.data?.error?.message ||
            debugRes.rawError ||
            'Facebook access token verification failed.'
        );
      }

      const infoRes = await safeFetchJson<{
        id?: string;
        name?: string;
        email?: string;
        picture?: { data?: { url?: string } };
        error?: { message?: string };
      }>('https://graph.facebook.com/v20.0/me?fields=id,name,email,picture.type(large)', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const profile = infoRes.data;
      if (!infoRes.ok || !profile?.id) {
        throw new Error(profile?.error?.message || infoRes.rawError || 'Could not read Facebook profile.');
      }
      if (debugData.user_id && String(debugData.user_id) !== String(profile.id)) {
        throw new Error('Facebook token identity mismatch.');
      }
      const avatarUrl = sanitizeHttpsUrl(profile.picture?.data?.url);

      const record = resolveOrLinkOAuthAccount({
        provider: 'facebook',
        providerUserId: profile.id,
        email: profile.email,
        // Only auto-link by email from Facebook when verified via server-verified Graph response
        emailVerified: Boolean(profile.email),
        name: profile.name,
        avatarUrl,
        linkUid: verified.linkUid,
      });

      const sessionId = crypto.randomBytes(32).toString('hex');
      saveOAuthSession(sessionId, {
        provider: 'facebook',
        providerUserId: profile.id,
        email: profile.email,
        name: profile.name,
        avatarUrl,
        playerUid: record.uid,
      });
      if (verified.clientMode === 'native') {
        const exchangeCode = createExchangeCode(sessionId, 'facebook');
        res
          .type('html')
          .send(
            renderOAuthCallbackHtml(true, 'facebook', undefined, {
              clientMode: 'native',
              exchangeCode,
            })
          );
        return;
      }
      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 14 * 24 * 60 * 60 * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true, 'facebook'));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Facebook authentication failed.';
      console.error('Facebook OAuth callback error:', err);
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'facebook', msg, { clientMode: verified.clientMode }));
    }
  });

  // One-time exchange endpoint for Android APK / native external-browser OAuth
  app.post('/api/auth/exchange', (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code : undefined;
    const exchanged = consumeExchangeCode(code);
    if (!exchanged) {
      res.status(400).json({ error: 'Invalid or expired sign-in code. Please retry login.' });
      return;
    }
    const session = getOAuthSession(exchanged.sessionId);
    if (!session) {
      res.status(401).json({ error: 'Authentication session expired. Please retry login.' });
      return;
    }
    const record = getAccountByUid(session.playerUid);
    res.json({
      ok: true,
      sessionToken: exchanged.sessionId,
      authenticated: true,
      provider: session.provider,
      email: session.email,
      name: session.name,
      avatarUrl: session.avatarUrl,
      uid: session.playerUid,
      linkedProviders: record?.linkedProviders ?? {},
      restoredStats: record?.stats ?? null,
    });
  });

  app.get('/api/auth/status', (req, res) => {
    const { session } = getAuthenticatedSession(req);
    if (!session) {
      res.json({ authenticated: false });
      return;
    }
    const record = getAccountByUid(session.playerUid);
    res.json({
      authenticated: true,
      provider: session.provider,
      email: session.email,
      name: session.name,
      avatarUrl: session.avatarUrl,
      uid: session.playerUid,
      linkedProviders: record?.linkedProviders ?? {},
      restoredStats: record?.stats ?? null,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const hint = getRequestOriginHint(req);
    const { token, viaBearer } = extractSessionToken(req);
    if (!viaBearer && !isAllowedRequestOrigin(req.headers.origin, hint)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    deleteOAuthSession(token);
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ ok: true });
  });

  app.post('/api/auth/sync-account', (req, res) => {
    const stats = req.body?.stats as Record<string, unknown> | undefined;
    if (!stats || typeof stats !== 'object') {
      res.status(400).json({ error: 'Missing player stats payload.' });
      return;
    }
    const hint = getRequestOriginHint(req);
    const { session, viaBearer } = getAuthenticatedSession(req);
    // Strict CSRF guard for SameSite=None session cookie
    if (session && !viaBearer && !isAllowedRequestOrigin(req.headers.origin, hint)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const rawUid = session?.playerUid || String(stats['uid'] || '').trim();
    if (!rawUid || rawUid === '8BK-00000000' || !rawUid.startsWith('8BK-')) {
      res.status(400).json({ error: 'Valid permanent player ID required.' });
      return;
    }
    const record = syncAccountStats(rawUid, stats);
    res.json({
      ok: true,
      uid: record.uid,
      linkedProviders: record.linkedProviders,
      mergedStats: record.stats,
    });
  });

  app.post('/api/auth/recover', (req, res) => {
    const uid = String(req.body?.uid || '').trim();
    if (!uid.startsWith('8BK-')) {
      res.status(400).json({ error: 'Enter a valid 8BK- Player ID.' });
      return;
    }
    const record = getAccountByUid(uid);
    if (!record) {
      res.json({ found: false });
      return;
    }
    res.json({
      found: true,
      uid: record.uid,
      linkedProviders: record.linkedProviders,
      stats: record.stats,
    });
  });

  app.post('/api/auth/unlink', (req, res) => {
    const hint = getRequestOriginHint(req);
    const { session, viaBearer } = getAuthenticatedSession(req);
    if (!viaBearer && !isAllowedRequestOrigin(req.headers.origin, hint)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const provider = req.body?.provider === 'facebook' ? 'facebook' : req.body?.provider === 'google' ? 'google' : null;
    if (!session || !provider) {
      res.status(400).json({ error: 'Not authenticated or invalid provider.' });
      return;
    }
    const record = unlinkProviderFromAccount(session.playerUid, provider);
    res.json({ ok: true, linkedProviders: record?.linkedProviders ?? {} });
  });

  const clientsByPlayer = new Map<string, ClientMeta>();
  const queues = new Map<string, QueueTicket[]>();
  const rooms = new Map<string, MatchRoom>();

  function removeFromQueues(playerId: string) {
    for (const [key, list] of queues.entries()) {
      const next = list.filter((t) => t.playerId !== playerId);
      if (next.length === 0) queues.delete(key);
      else queues.set(key, next);
    }
    const client = clientsByPlayer.get(playerId);
    if (client) client.queueKey = null;
  }

  function cleanupRoom(roomId: string) {
    const room = rooms.get(roomId);
    if (!room) return;
    if (room.readyTimer) clearTimeout(room.readyTimer);
    Object.values(room.disconnectTimers).forEach((t) => t && clearTimeout(t));
    for (const p of room.players) {
      const c = clientsByPlayer.get(p.playerId);
      if (c && c.roomId === roomId) c.roomId = null;
    }
    rooms.delete(roomId);
  }

  function tryMatchQueue(queueKey: string) {
    const list = queues.get(queueKey);
    if (!list || list.length < 2) return;

    // Remove offline/stale tickets before pairing
    const live = list.filter((t) => {
      const c = clientsByPlayer.get(t.playerId);
      return c && c.ws.readyState === WebSocket.OPEN && !c.roomId;
    });
    if (live.length < 2) {
      if (live.length === 0) queues.delete(queueKey);
      else queues.set(queueKey, live);
      return;
    }

    const p1Ticket = live.shift()!;
    const p2Idx = live.findIndex((t) => t.playerId !== p1Ticket.playerId);
    if (p2Idx === -1) {
      queues.set(queueKey, [p1Ticket]);
      return;
    }
    const p2Ticket = live.splice(p2Idx, 1)[0];
    if (live.length === 0) queues.delete(queueKey);
    else queues.set(queueKey, live);

    const c1 = clientsByPlayer.get(p1Ticket.playerId);
    const c2 = clientsByPlayer.get(p2Ticket.playerId);
    if (!c1 || !c2) return;

    const roomId = `room-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const seed = Math.floor(Math.random() * 1_000_000_000);
    const room: MatchRoom = {
      roomId,
      tableId: p1Ticket.tableId,
      entryFee: p1Ticket.entryFee,
      prize: p1Ticket.entryFee * 2,
      theme: p1Ticket.theme,
      speedMode: p1Ticket.speedMode,
      seed,
      status: 'syncing',
      createdAt: Date.now(),
      players: [
        {
          seat: 0,
          playerId: p1Ticket.playerId,
          playerName: p1Ticket.playerName,
          avatarId: p1Ticket.avatarId,
          level: p1Ticket.level,
          ready: false,
          connected: true,
          disconnectedAt: null,
        },
        {
          seat: 1,
          playerId: p2Ticket.playerId,
          playerName: p2Ticket.playerName,
          avatarId: p2Ticket.avatarId,
          level: p2Ticket.level,
          ready: false,
          connected: true,
          disconnectedAt: null,
        },
      ],
      processedShotIds: new Set(),
      shotLog: [],
      readyTimer: null,
      disconnectTimers: { 0: null, 1: null },
    };

    rooms.set(roomId, room);
    c1.queueKey = null;
    c2.queueKey = null;
    c1.roomId = roomId;
    c2.roomId = roomId;

    // Abort cleanly (zero entry fee charged) if both players do not confirm ready in time
    room.readyTimer = setTimeout(() => {
      if (room.status !== 'syncing') return;
      for (const p of room.players) {
        const target = clientsByPlayer.get(p.playerId);
        safeSend(target?.ws, {
          type: 'match:cancelled',
          roomId,
          reason: 'Opponent failed to confirm ready in time. No coins were charged.',
        });
      }
      cleanupRoom(roomId);
    }, READY_TIMEOUT_MS);

    for (const p of room.players) {
      const target = clientsByPlayer.get(p.playerId);
      const opponent = room.players[p.seat === 0 ? 1 : 0];
      safeSend(target?.ws, {
        type: 'match:found',
        roomId,
        seat: p.seat,
        tableId: room.tableId,
        entryFee: room.entryFee,
        prize: room.prize,
        theme: room.theme,
        speedMode: room.speedMode,
        seed: room.seed,
        opponent: {
          playerId: opponent.playerId,
          playerName: opponent.playerName,
          avatarId: opponent.avatarId,
          level: opponent.level,
        },
      });
    }
  }

  const wss = new WebSocketServer({ server, path: '/ws/pool' });

  wss.on('connection', (ws) => {
    let boundPlayerId: string | null = null;

    ws.on('pong', () => {
      if (boundPlayerId) {
        const c = clientsByPlayer.get(boundPlayerId);
        if (c) c.isAlive = true;
      }
    });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        safeSend(ws, { type: 'error', code: 'BAD_JSON', message: 'Invalid message format.' });
        return;
      }

      const type = typeof msg.type === 'string' ? msg.type : '';

      if (type === 'queue:join') {
        const playerId = String(msg.playerId || '').trim();
        const tableId = String(msg.tableId || '').trim();
        const entryFee = Number(msg.entryFee);
        const requestId = String(msg.requestId || `req-${Date.now()}`);
        if (!playerId || !tableId || !Number.isFinite(entryFee) || entryFee < 0) {
          safeSend(ws, {
            type: 'error',
            code: 'INVALID_TABLE',
            message: 'Invalid table or entry fee parameters.',
          });
          return;
        }

        // Prevent duplicate active sockets for the same playerId
        const existing = clientsByPlayer.get(playerId);
        if (existing && existing.ws !== ws && existing.ws.readyState === WebSocket.OPEN) {
          safeSend(existing.ws, {
            type: 'error',
            code: 'DUPLICATE_SESSION',
            message: 'Replaced by a newer matchmaking request.',
          });
          existing.ws.close();
        }

        boundPlayerId = playerId;
        const client: ClientMeta = {
          ws,
          playerId,
          playerName: String(msg.playerName || 'Player').slice(0, 18),
          avatarId: String(msg.avatarId || 'king-hustler'),
          level: Math.max(1, Number(msg.level) || 1),
          isAlive: true,
          queueKey: null,
          roomId: null,
        };
        clientsByPlayer.set(playerId, client);

        // Idempotent queue handling: clear any previous ticket from this player
        removeFromQueues(playerId);
        const queueKey = `${tableId}:${Math.round(entryFee)}`;
        const ticket: QueueTicket = {
          playerId,
          playerName: client.playerName,
          avatarId: client.avatarId,
          level: client.level,
          tableId,
          entryFee: Math.round(entryFee),
          theme: String(msg.theme || 'royal_purple'),
          speedMode: String(msg.speedMode || 'normal'),
          requestId,
          joinedAt: Date.now(),
        };
        client.queueKey = queueKey;
        const list = queues.get(queueKey) ?? [];
        list.push(ticket);
        queues.set(queueKey, list);

        safeSend(ws, {
          type: 'queue:joined',
          requestId,
          tableId,
          entryFee: ticket.entryFee,
          waitingCount: list.length,
        });

        tryMatchQueue(queueKey);
        return;
      }

      if (type === 'queue:leave') {
        if (boundPlayerId) {
          removeFromQueues(boundPlayerId);
          safeSend(ws, { type: 'queue:left' });
        }
        return;
      }

      if (type === 'match:ready') {
        const roomId = String(msg.roomId || '');
        const playerId = String(msg.playerId || boundPlayerId || '');
        const room = rooms.get(roomId);
        if (!room) {
          safeSend(ws, {
            type: 'match:cancelled',
            roomId,
            reason: 'Match room expired. No coins were charged.',
          });
          return;
        }
        const player = room.players.find((p) => p.playerId === playerId);
        if (!player) return;
        player.ready = true;
        player.connected = true;

        if (room.players[0].ready && room.players[1].ready && room.status === 'syncing') {
          room.status = 'playing';
          if (room.readyTimer) {
            clearTimeout(room.readyTimer);
            room.readyTimer = null;
          }
          for (const p of room.players) {
            const target = clientsByPlayer.get(p.playerId);
            safeSend(target?.ws, {
              type: 'match:start',
              roomId: room.roomId,
              seat: p.seat,
              tableId: room.tableId,
              entryFee: room.entryFee,
              prize: room.prize,
              theme: room.theme,
              speedMode: room.speedMode,
              seed: room.seed,
              players: room.players.map((pl) => ({
                seat: pl.seat,
                playerId: pl.playerId,
                playerName: pl.playerName,
                avatarId: pl.avatarId,
                level: pl.level,
              })),
            });
          }
        }
        return;
      }

      if (type === 'reconnect') {
        const roomId = String(msg.roomId || '');
        const playerId = String(msg.playerId || '');
        const room = rooms.get(roomId);
        if (!room || room.status === 'ended') {
          safeSend(ws, { type: 'error', code: 'ROOM_NOT_FOUND', message: 'Match room no longer exists.' });
          return;
        }
        const player = room.players.find((p) => p.playerId === playerId);
        if (!player) {
          safeSend(ws, { type: 'error', code: 'UNAUTHORIZED', message: 'Player is not part of this match.' });
          return;
        }
        boundPlayerId = playerId;
        clientsByPlayer.set(playerId, {
          ws,
          playerId,
          playerName: player.playerName,
          avatarId: player.avatarId,
          level: player.level,
          isAlive: true,
          queueKey: null,
          roomId,
        });
        player.connected = true;
        player.disconnectedAt = null;
        if (room.disconnectTimers[player.seat]) {
          clearTimeout(room.disconnectTimers[player.seat]!);
          room.disconnectTimers[player.seat] = null;
        }

        safeSend(ws, {
          type: 'room:state',
          roomId,
          seat: player.seat,
          status: room.status,
          seed: room.seed,
          tableId: room.tableId,
          entryFee: room.entryFee,
          prize: room.prize,
          shotLog: room.shotLog,
        });

        const opp = room.players[player.seat === 0 ? 1 : 0];
        safeSend(clientsByPlayer.get(opp.playerId)?.ws, {
          type: 'opponent:reconnected',
          roomId,
        });
        return;
      }

      if (type === 'shot:fire') {
        const roomId = String(msg.roomId || '');
        const playerId = String(msg.playerId || boundPlayerId || '');
        const shotId = String(msg.shotId || '');
        const room = rooms.get(roomId);
        if (!room || room.status !== 'playing' || !shotId) return;
        const player = room.players.find((p) => p.playerId === playerId);
        if (!player) return;
        // Idempotent shot relay
        if (room.processedShotIds.has(shotId)) return;
        room.processedShotIds.add(shotId);

        const spinRaw = (msg.spin ?? { x: 0, y: 0 }) as { x?: number; y?: number };
        const payload = {
          shotId,
          playerSeat: player.seat,
          aimAngle: Number(msg.aimAngle) || 0,
          power01: Math.max(0, Math.min(1, Number(msg.power01) || 0)),
          spin: {
            x: Math.max(-1, Math.min(1, Number(spinRaw.x) || 0)),
            y: Math.max(-1, Math.min(1, Number(spinRaw.y) || 0)),
          },
          timestamp: Date.now(),
        };
        room.shotLog.push(payload);
        const opp = room.players[player.seat === 0 ? 1 : 0];
        safeSend(clientsByPlayer.get(opp.playerId)?.ws, {
          type: 'shot:remote',
          roomId,
          ...payload,
        });
        return;
      }

      if (type === 'match:leave') {
        const roomId = String(msg.roomId || '');
        const room = rooms.get(roomId);
        if (room && boundPlayerId) {
          const leaver = room.players.find((p) => p.playerId === boundPlayerId);
          if (leaver) {
            const opp = room.players[leaver.seat === 0 ? 1 : 0];
            safeSend(clientsByPlayer.get(opp.playerId)?.ws, {
              type: room.status === 'syncing' ? 'match:cancelled' : 'opponent:left',
              roomId,
              reason:
                room.status === 'syncing'
                  ? 'Opponent cancelled before match start. No coins were charged.'
                  : 'Opponent left the match.',
            });
          }
          room.status = 'ended';
          cleanupRoom(roomId);
        }
        return;
      }

      if (type === 'ping') {
        safeSend(ws, { type: 'pong', ts: Date.now() });
      }
    });

    ws.on('close', () => {
      if (!boundPlayerId) return;
      const client = clientsByPlayer.get(boundPlayerId);
      if (client && client.ws === ws) {
        removeFromQueues(boundPlayerId);
        const roomId = client.roomId;
        if (roomId) {
          const room = rooms.get(roomId);
          if (room && room.status !== 'ended') {
            const p = room.players.find((pl) => pl.playerId === boundPlayerId);
            if (p) {
              p.connected = false;
              p.disconnectedAt = Date.now();
              const opp = room.players[p.seat === 0 ? 1 : 0];
              safeSend(clientsByPlayer.get(opp.playerId)?.ws, {
                type: 'opponent:disconnected',
                roomId,
                graceMs: DISCONNECT_GRACE_MS,
              });
              if (room.disconnectTimers[p.seat]) clearTimeout(room.disconnectTimers[p.seat]!);
              room.disconnectTimers[p.seat] = setTimeout(() => {
                if (room.status === 'ended' || p.connected) return;
                safeSend(clientsByPlayer.get(opp.playerId)?.ws, {
                  type: room.status === 'syncing' ? 'match:cancelled' : 'opponent:left',
                  roomId,
                  reason:
                    room.status === 'syncing'
                      ? 'Opponent disconnected before match start. No coins were charged.'
                      : 'Opponent disconnected and did not reconnect in time.',
                });
                room.status = 'ended';
                cleanupRoom(roomId);
              }, DISCONNECT_GRACE_MS);
            }
          }
        }
        clientsByPlayer.delete(boundPlayerId);
      }
    });
  });

  // Heartbeat keeps slow/mobile connections accurately tracked
  const heartbeat = setInterval(() => {
    for (const [playerId, client] of clientsByPlayer.entries()) {
      if (!client.isAlive) {
        client.ws.terminate();
        removeFromQueues(playerId);
        clientsByPlayer.delete(playerId);
        continue;
      }
      client.isAlive = false;
      try {
        client.ws.ping();
      } catch {
        client.ws.terminate();
      }
    }
  }, 10_000);

  wss.on('close', () => clearInterval(heartbeat));

  app.get('/api/health', (_req, res) => {
    let queuedPlayers = 0;
    for (const q of queues.values()) queuedPlayers += q.length;
    res.json({
      status: 'ok',
      app: '8 Ball King',
      wsPath: '/ws/pool',
      queuedPlayers,
      activeRooms: rooms.size,
      graphicsProfile: 'Canvas 2D / 3D Quaternion Shading (OpenGL ES safe, Low-Fallback included)',
    });
  });

  // Always return JSON (never SPA HTML) for unknown /api/* routes
  app.all('/api/*', (req, res) => {
    res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`8 Ball King server (HTTP + WS /ws/pool) running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
