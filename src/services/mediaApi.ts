import { Capacitor } from '@capacitor/core';
import { VideoCategory, YouTubeVideoItem } from '../types/media';
import { getCachedYouTubeFeed, setCachedYouTubeFeed } from './storage';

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

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export interface YouTubeBrowseResult {
  items: YouTubeVideoItem[];
  fetchedAt: number | null;
  sourceMode: 'youtube-api' | 'youtube-rss' | 'cache';
  error: string | null;
}

export async function browseYouTubeVideos(
  category: VideoCategory = 'all',
  query = '',
  forceRefresh = false
): Promise<YouTubeBrowseResult> {
  const params = new URLSearchParams({ category });
  if (query.trim()) params.set('q', query.trim());
  if (forceRefresh) params.set('refresh', '1');

  const cacheKey = `${category}_${query.trim().toLowerCase() || 'default'}`;

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 9000);
    const resp = await fetch(`${getApiOrigin()}/api/youtube/browse?${params.toString()}`, {
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    if (!resp.ok) {
      throw new Error(`YouTube browse returned HTTP ${resp.status}`);
    }

    const data = (await resp.json()) as {
      items?: YouTubeVideoItem[];
      fetchedAt?: number;
      sourceMode?: 'youtube-api' | 'youtube-rss';
    };

    const items = Array.isArray(data.items) ? data.items : [];
    const fetchedAt = data.fetchedAt ?? Date.now();
    if (items.length > 0) {
      await setCachedYouTubeFeed(cacheKey, items, fetchedAt).catch(() => {});
    }

    return {
      items,
      fetchedAt,
      sourceMode: data.sourceMode ?? 'youtube-rss',
      error: null,
    };
  } catch (err) {
    const cached = await getCachedYouTubeFeed<YouTubeVideoItem>(cacheKey);
    if (cached && cached.items.length > 0) {
      return {
        items: cached.items,
        fetchedAt: cached.fetchedAt,
        sourceMode: 'cache',
        error: null,
      };
    }
    return {
      items: [],
      fetchedAt: null,
      sourceMode: 'youtube-rss',
      error: err instanceof Error ? err.message : 'Unable to load YouTube feed.',
    };
  }
}

export interface InspectedMediaInfo {
  url: string;
  fileName: string;
  mimeType: string;
  kind: 'video' | 'audio';
  contentLength: number;
  supportsResume: boolean;
}

export async function inspectDownloadUrl(rawUrl: string): Promise<InspectedMediaInfo> {
  const resp = await fetch(
    `${getApiOrigin()}/api/media/inspect?url=${encodeURIComponent(rawUrl.trim())}`
  );
  const body = (await resp.json().catch(() => ({}))) as Partial<InspectedMediaInfo> & {
    message?: string;
  };
  if (!resp.ok || !body.url) {
    throw new Error(body.message || `Cannot inspect URL (HTTP ${resp.status})`);
  }
  return {
    url: body.url,
    fileName: body.fileName || 'ALFA-Media.mp4',
    mimeType: body.mimeType || 'video/mp4',
    kind: body.kind === 'audio' ? 'audio' : 'video',
    contentLength: Number(body.contentLength || 0),
    supportsResume: Boolean(body.supportsResume),
  };
}
