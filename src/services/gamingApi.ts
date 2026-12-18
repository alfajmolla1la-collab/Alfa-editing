import { Capacitor } from '@capacitor/core';
import {
  GamerProfile,
  LiveNewsItem,
  LiveVideoItem,
  SensitivityPreset,
  TournamentItem,
} from '../types/gaming';
import { getCachedFeed, setCachedFeed } from './storage';

const FALLBACK_REMOTE_ORIGIN =
  'https://ais-pre-wdfsx3mrokuiwad6xlb6ep-334559125389.asia-northeast1.run.app';

export function getApiOrigin(): string {
  try {
    if (Capacitor.isNativePlatform()) {
      const envOrigin = (import.meta as unknown as { env?: Record<string, string> }).env
        ?.VITE_API_BASE;
      return envOrigin || FALLBACK_REMOTE_ORIGIN;
    }
  } catch {
    // web fallback
  }
  return '';
}

export interface LiveFeedResult<T> {
  items: T[];
  fetchedAt: number | null;
  fromCache: boolean;
  error: string | null;
}

async function fetchLiveEndpoint<T>(
  cacheKey: string,
  pathWithQuery: string
): Promise<LiveFeedResult<T>> {
  const origin = getApiOrigin();
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 9000);
    const resp = await fetch(`${origin}${pathWithQuery}`, {
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    if (!resp.ok) {
      throw new Error(`Feed returned HTTP ${resp.status}`);
    }

    const data = (await resp.json()) as {
      items?: T[];
      fetchedAt?: number;
      stale?: boolean;
    };

    const items = Array.isArray(data.items) ? data.items : [];
    const fetchedAt = data.fetchedAt ?? Date.now();
    if (items.length > 0) {
      await setCachedFeed(cacheKey, items, fetchedAt).catch(() => {});
    }

    return {
      items,
      fetchedAt,
      fromCache: Boolean(data.stale),
      error: null,
    };
  } catch (err) {
    const cached = await getCachedFeed<T>(cacheKey);
    if (cached && cached.items.length > 0) {
      return {
        items: cached.items,
        fetchedAt: cached.fetchedAt,
        fromCache: true,
        error: null,
      };
    }
    return {
      items: [],
      fetchedAt: null,
      fromCache: false,
      error:
        err instanceof Error
          ? err.message
          : 'Live feed unreachable. Connect to the internet and tap Refresh.',
    };
  }
}

export function fetchLiveGamingNews(
  category: 'all' | 'freefire' | 'mobile' | 'esports' = 'all',
  forceRefresh = false
): Promise<LiveFeedResult<LiveNewsItem>> {
  const q = new URLSearchParams({ category });
  if (forceRefresh) q.set('refresh', '1');
  return fetchLiveEndpoint<LiveNewsItem>(
    `news_${category}`,
    `/api/gaming/news?${q.toString()}`
  );
}

export function fetchLiveGamingVideos(
  channel: 'all' | 'freefire' | 'esports' | 'pubg' | 'codm' = 'all',
  forceRefresh = false
): Promise<LiveFeedResult<LiveVideoItem>> {
  const q = new URLSearchParams({ channel });
  if (forceRefresh) q.set('refresh', '1');
  return fetchLiveEndpoint<LiveVideoItem>(
    `videos_${channel}`,
    `/api/gaming/videos?${q.toString()}`
  );
}

export function fetchLiveTournaments(
  forceRefresh = false
): Promise<LiveFeedResult<TournamentItem>> {
  const q = forceRefresh ? '?refresh=1' : '';
  return fetchLiveEndpoint<TournamentItem>(
    'tournaments_all',
    `/api/gaming/tournaments${q}`
  );
}

export async function syncProfileToCloud(profile: GamerProfile): Promise<boolean> {
  try {
    const resp = await fetch(`${getApiOrigin()}/api/profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: profile.uid, profile }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export interface DetectedDeviceHardware {
  cores: number;
  ramGb: number | null;
  screenWidth: number;
  screenHeight: number;
  dpr: number;
  gpuRenderer: string;
  platform: string;
}

export function detectDeviceHardware(): DetectedDeviceHardware {
  let gpuRenderer = 'Standard Mobile GPU';
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (gl && gl instanceof WebGLRenderingContext) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) {
        const raw = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
        if (typeof raw === 'string' && raw.trim()) {
          gpuRenderer = raw.trim();
        }
      }
    }
  } catch {
    // ignore WebGL blocked contexts
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    cores: navigator.hardwareConcurrency || 4,
    ramGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    screenWidth: window.screen?.width || 390,
    screenHeight: window.screen?.height || 844,
    dpr: Number((window.devicePixelRatio || 2).toFixed(2)),
    gpuRenderer,
    platform: Capacitor.isNativePlatform() ? 'Android App' : 'Mobile / Web',
  };
}

/**
 * Deterministic sensitivity & DPI calibration model tuned for Free Fire / MAX (0-100 or 0-200)
 * and BGMI/PUBG gyroscope/ADS scaling based on hardware latency, refresh rate, DPI & playstyle.
 */
export function calculateProSensitivity(params: {
  game: SensitivityPreset['game'];
  playstyle: SensitivityPreset['playstyle'];
  scaleMode: 100 | 200;
  ramGb: number;
  screenInches: number;
  refreshRateHz: 60 | 90 | 120 | 144;
  dpi: number;
}): Omit<SensitivityPreset, 'id' | 'name' | 'createdAt'> {
  const maxVal = params.scaleMode;
  const scaleFactor = maxVal / 100;

  // Higher DPI reduces raw camera sensitivity needed; smaller RAM benefits from snappier drag response
  const dpiAdjust = Math.max(-16, Math.min(14, (440 - params.dpi) / 22));
  const ramAdjust = params.ramGb <= 4 ? 7 : params.ramGb <= 6 ? 3 : 0;
  const hzAdjust = params.refreshRateHz >= 120 ? -3 : params.refreshRateHz === 90 ? -1 : 3;
  const screenAdjust = params.screenInches >= 6.6 ? 2 : -2;

  let baseGeneral = 91;
  let baseRedDot = 84;
  let base2x = 77;
  let base4x = 70;
  let baseSniper = 48;
  let baseFreeLook = 72;
  let fireSize = 46;

  if (params.playstyle === 'one-tap') {
    baseGeneral = 95;
    baseRedDot = 89;
    base2x = 79;
    base4x = 72;
    baseSniper = 44;
    fireSize = 42;
  } else if (params.playstyle === 'rush') {
    baseGeneral = 96;
    baseRedDot = 92;
    base2x = 84;
    base4x = 75;
    baseSniper = 52;
    fireSize = 48;
  } else if (params.playstyle === 'sniper') {
    baseGeneral = 84;
    baseRedDot = 78;
    base2x = 72;
    base4x = 64;
    baseSniper = 38;
    fireSize = 45;
  }

  const clampScaled = (base: number, min = 20) =>
    Math.round(
      Math.max(
        min * scaleFactor,
        Math.min(maxVal, (base + dpiAdjust + ramAdjust + hzAdjust + screenAdjust) * scaleFactor)
      )
    );

  return {
    game: params.game,
    playstyle: params.playstyle,
    scaleMode: params.scaleMode,
    ramGb: params.ramGb,
    screenInches: params.screenInches,
    refreshRateHz: params.refreshRateHz,
    dpi: params.dpi,
    general: clampScaled(baseGeneral, 45),
    redDot: clampScaled(baseRedDot, 40),
    scope2x: clampScaled(base2x, 35),
    scope4x: clampScaled(base4x, 30),
    sniperScope: clampScaled(baseSniper, 20),
    freeLook: clampScaled(baseFreeLook, 30),
    fireButtonSize: Math.max(34, Math.min(62, Math.round(fireSize - (params.screenInches - 6.4) * 4))),
  };
}
