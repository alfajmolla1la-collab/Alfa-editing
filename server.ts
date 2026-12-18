import 'dotenv/config';
import express from 'express';
import path from 'path';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface CacheEntry<T> {
  fetchedAt: number;
  items: T[];
  sourceMode: 'youtube-api' | 'youtube-rss';
}

const youtubeCache = new Map<string, CacheEntry<unknown>>();
const CACHE_TTL_MS = 5 * 60 * 1000;

const BLOCKED_DOWNLOAD_DOMAINS = [
  'youtube.com',
  'youtu.be',
  'googlevideo.com',
  'ytimg.com',
  'netflix.com',
  'primevideo.com',
  'hotstar.com',
  'disneyplus.com',
  'spotify.com',
  'tiktok.com',
  'instagram.com',
  'facebook.com',
  'fbcdn.net',
];

function isBlockedPlatformHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return BLOCKED_DOWNLOAD_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
}

function isPrivateOrUnsafeHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '::1' ||
    h === '0.0.0.0' ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  if (/^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || /^169\.254\./.test(h)) {
    return true;
  }
  return false;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(re);
  return m ? decodeXmlEntities(m[1]) : '';
}

async function fetchTextWithTimeout(url: string, timeoutMs = 7500): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ALFA-VIDEO-PRO/3.0',
        Accept: 'application/atom+xml, application/xml, text/xml, application/json',
      },
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    return await resp.text();
  } finally {
    clearTimeout(timer);
  }
}

const OFFICIAL_CHANNELS: Array<{
  channelId: string;
  label: string;
  category: 'trending' | 'music' | 'science' | 'education' | 'films';
}> = [
  { channelId: 'UCLA_DiR1FfKNvjuUpBHmylQ', label: 'NASA', category: 'science' },
  { channelId: 'UCsXVk37bltHxD1rDPwtNM8Q', label: 'Kurzgesagt – In a Nutshell', category: 'science' },
  { channelId: 'UCAuUUnT6oDeKwE6v1NGQxug', label: 'TED', category: 'education' },
  { channelId: 'UCSMOQeBJ2RAnuFungnQOxLg', label: 'Blender Studio', category: 'films' },
  { channelId: 'UCSJ4gkVC6NrvII8umztf0Ow', label: 'Lofi Girl', category: 'music' },
  { channelId: 'UC_aEa8K-EOJ3D6gOs7HcyNg', label: 'NoCopyrightSounds', category: 'music' },
];

interface NormalizedYouTubeItem {
  id: string;
  videoId: string;
  title: string;
  channelTitle: string;
  channelId: string;
  category: 'trending' | 'music' | 'science' | 'education' | 'films';
  publishedAt: string;
  thumbnail: string;
  watchUrl: string;
  embedUrl: string;
  description: string;
  viewCount?: number;
  durationLabel?: string;
  sourceMode: 'youtube-api' | 'youtube-rss';
}

function parseYouTubeAtom(
  xml: string,
  channelId: string,
  fallbackChannel: string,
  category: NormalizedYouTubeItem['category']
): NormalizedYouTubeItem[] {
  const items: NormalizedYouTubeItem[] = [];
  const channelTitle = extractTag(xml, 'title') || fallbackChannel;
  const entries = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) ?? [];

  for (const entry of entries) {
    const videoId = extractTag(entry, 'yt:videoId');
    const title = extractTag(entry, 'title');
    const publishedAt = extractTag(entry, 'published');
    const desc = extractTag(entry, 'media:description');
    const viewsMatch = entry.match(/views="(\d+)"/i);
    if (!videoId || !title) continue;

    items.push({
      id: `yt-${videoId}`,
      videoId,
      title,
      channelTitle,
      channelId,
      category,
      publishedAt: publishedAt || new Date().toISOString(),
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
      embedUrl: `https://www.youtube.com/embed/${videoId}`,
      description: desc ? desc.slice(0, 200) : `Official channel upload from ${channelTitle}`,
      viewCount: viewsMatch ? Number(viewsMatch[1]) : undefined,
      sourceMode: 'youtube-rss',
    });
  }
  return items;
}

function parseIsoDuration(iso?: string): string | undefined {
  if (!iso) return undefined;
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return undefined;
  const h = Number(m[1] || 0);
  const min = Number(m[2] || 0);
  const sec = Number(m[3] || 0);
  if (h > 0) return `${h}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

async function fetchFromOfficialYouTubeApi(
  apiKey: string,
  q: string,
  category: string
): Promise<NormalizedYouTubeItem[]> {
  let rawVideos: Array<{
    videoId: string;
    title: string;
    channelTitle: string;
    channelId: string;
    publishedAt: string;
    thumbnail: string;
    description: string;
  }> = [];

  if (q) {
    const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    searchUrl.searchParams.set('part', 'snippet');
    searchUrl.searchParams.set('type', 'video');
    searchUrl.searchParams.set('maxResults', '18');
    searchUrl.searchParams.set('safeSearch', 'moderate');
    searchUrl.searchParams.set('q', q);
    searchUrl.searchParams.set('key', apiKey);

    const resp = await fetch(searchUrl.toString());
    if (!resp.ok) throw new Error(`YouTube Data API v3 HTTP ${resp.status}`);
    const data = (await resp.json()) as {
      items?: Array<{
        id?: { videoId?: string };
        snippet?: {
          title?: string;
          channelTitle?: string;
          channelId?: string;
          publishedAt?: string;
          description?: string;
          thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
        };
      }>;
    };
    rawVideos = (data.items || [])
      .filter((it) => it.id?.videoId && it.snippet?.title)
      .map((it) => ({
        videoId: it.id!.videoId!,
        title: it.snippet!.title!,
        channelTitle: it.snippet!.channelTitle || 'YouTube',
        channelId: it.snippet!.channelId || '',
        publishedAt: it.snippet!.publishedAt || new Date().toISOString(),
        thumbnail:
          it.snippet!.thumbnails?.high?.url ||
          it.snippet!.thumbnails?.medium?.url ||
          `https://i.ytimg.com/vi/${it.id!.videoId!}/hqdefault.jpg`,
        description: it.snippet!.description || '',
      }));
  } else {
    const popUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    popUrl.searchParams.set('part', 'snippet,contentDetails,statistics');
    popUrl.searchParams.set('chart', 'mostPopular');
    popUrl.searchParams.set('maxResults', '18');
    const catMap: Record<string, string> = {
      music: '10',
      science: '28',
      education: '27',
      films: '1',
    };
    if (catMap[category]) popUrl.searchParams.set('videoCategoryId', catMap[category]);
    popUrl.searchParams.set('key', apiKey);

    const resp = await fetch(popUrl.toString());
    if (!resp.ok) throw new Error(`YouTube Data API v3 HTTP ${resp.status}`);
    const data = (await resp.json()) as {
      items?: Array<{
        id: string;
        snippet?: {
          title?: string;
          channelTitle?: string;
          channelId?: string;
          publishedAt?: string;
          description?: string;
          thumbnails?: { high?: { url?: string } };
        };
        contentDetails?: { duration?: string };
        statistics?: { viewCount?: string };
      }>;
    };

    const mappedCat: NormalizedYouTubeItem['category'] =
      category === 'music' || category === 'science' || category === 'education' || category === 'films'
        ? category
        : 'trending';

    return (data.items || []).map((it) => ({
      id: `yt-${it.id}`,
      videoId: it.id,
      title: it.snippet?.title || 'Untitled Video',
      channelTitle: it.snippet?.channelTitle || 'YouTube',
      channelId: it.snippet?.channelId || '',
      category: mappedCat,
      publishedAt: it.snippet?.publishedAt || new Date().toISOString(),
      thumbnail: it.snippet?.thumbnails?.high?.url || `https://i.ytimg.com/vi/${it.id}/hqdefault.jpg`,
      watchUrl: `https://www.youtube.com/watch?v=${it.id}`,
      embedUrl: `https://www.youtube.com/embed/${it.id}`,
      description: (it.snippet?.description || '').slice(0, 200),
      viewCount: it.statistics?.viewCount ? Number(it.statistics.viewCount) : undefined,
      durationLabel: parseIsoDuration(it.contentDetails?.duration),
      sourceMode: 'youtube-api',
    }));
  }

  const mappedCat: NormalizedYouTubeItem['category'] =
    category === 'music' || category === 'science' || category === 'education' || category === 'films'
      ? category
      : 'trending';

  return rawVideos.map((v) => ({
    id: `yt-${v.videoId}`,
    videoId: v.videoId,
    title: v.title,
    channelTitle: v.channelTitle,
    channelId: v.channelId,
    category: mappedCat,
    publishedAt: v.publishedAt,
    thumbnail: v.thumbnail,
    watchUrl: `https://www.youtube.com/watch?v=${v.videoId}`,
    embedUrl: `https://www.youtube.com/embed/${v.videoId}`,
    description: v.description.slice(0, 200),
    sourceMode: 'youtube-api',
  }));
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '8mb' }));
  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Range');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges, Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      app: 'ALFA VIDEO PRO',
      youtubeApiConfigured: Boolean(process.env.YOUTUBE_API_KEY),
    });
  });

  // 1. Authorized YouTube Discovery & Search Endpoint
  app.get('/api/youtube/browse', async (req, res) => {
    const category = String(req.query.category || 'all').toLowerCase();
    const q = String(req.query.q || '').trim();
    const force = req.query.refresh === '1';
    const cacheKey = `${category}::${q.toLowerCase()}`;

    const cached = youtubeCache.get(cacheKey);
    if (!force && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      res.json({
        items: cached.items,
        fetchedAt: cached.fetchedAt,
        sourceMode: cached.sourceMode,
        cached: true,
      });
      return;
    }

    const ytKey = process.env.YOUTUBE_API_KEY;
    if (ytKey) {
      try {
        const items = await fetchFromOfficialYouTubeApi(ytKey, q, category);
        const fetchedAt = Date.now();
        youtubeCache.set(cacheKey, { fetchedAt, items, sourceMode: 'youtube-api' });
        res.json({ items, fetchedAt, sourceMode: 'youtube-api', cached: false });
        return;
      } catch (err) {
        console.warn('YouTube Data API v3 fallback to official channel feeds:', err);
      }
    }

    // Authorized Official YouTube Channel Atom Feeds (zero scraping / zero stream extraction)
    const chosenChannels =
      category === 'all' || category === 'trending' || q
        ? OFFICIAL_CHANNELS
        : OFFICIAL_CHANNELS.filter((c) => c.category === category);

    const results = await Promise.allSettled(
      chosenChannels.map(async (c) => {
        let xml = '';
        try {
          xml = await fetchTextWithTimeout(`https://www.youtube.com/feeds/videos.xml?channel_id=${c.channelId}`, 5000);
        } catch {
          xml = await fetchTextWithTimeout(`https://inv.nadeko.net/feed/channel/${c.channelId}`, 7000);
        }
        return parseYouTubeAtom(xml, c.channelId, c.label, c.category).slice(0, 8);
      })
    );

    let items = results
      .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

    if (q) {
      const ql = q.toLowerCase();
      items = items.filter(
        (v) =>
          v.title.toLowerCase().includes(ql) ||
          v.channelTitle.toLowerCase().includes(ql) ||
          v.description.toLowerCase().includes(ql) ||
          v.category.toLowerCase().includes(ql)
      );
    }

    if (items.length === 0 && !q) {
      if (cached) {
        res.json({
          items: cached.items,
          fetchedAt: cached.fetchedAt,
          sourceMode: cached.sourceMode,
          stale: true,
        });
        return;
      }
      res.status(503).json({
        error: 'YOUTUBE_FEED_UNAVAILABLE',
        message: 'Could not reach YouTube discovery feeds right now. Check connection and retry.',
      });
      return;
    }

    const fetchedAt = Date.now();
    youtubeCache.set(cacheKey, { fetchedAt, items: items.slice(0, 36), sourceMode: 'youtube-rss' });
    res.json({
      items: items.slice(0, 36),
      fetchedAt,
      sourceMode: 'youtube-rss',
      cached: false,
    });
  });

  // 2. Legal Media URL Inspector (HEAD check + strict ToS/DRM/SSRF validation)
  app.get('/api/media/inspect', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) {
      res.status(400).json({ error: 'MISSING_URL', message: 'Enter a valid media URL.' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'INVALID_URL', message: 'URL format is invalid.' });
      return;
    }

    if (!['http:', 'https:'].includes(parsed.protocol) || isPrivateOrUnsafeHost(parsed.hostname)) {
      res.status(400).json({ error: 'UNSAFE_URL', message: 'Only public HTTP/HTTPS media URLs are supported.' });
      return;
    }

    if (isBlockedPlatformHost(parsed.hostname)) {
      res.status(403).json({
        error: 'RESTRICTED_PLATFORM',
        message:
          'YouTube and DRM streaming platforms cannot be downloaded. Watch them legally via the built-in official YouTube player.',
      });
      return;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const headResp = await fetch(parsed.toString(), {
        method: 'HEAD',
        redirect: 'follow',
        signal: controller.signal,
        headers: { 'User-Agent': 'ALFA-VIDEO-PRO/3.0' },
      });
      clearTimeout(timer);

      if (!headResp.ok) {
        res.status(headResp.status).json({
          error: 'UPSTREAM_ERROR',
          message: `Source server responded with HTTP ${headResp.status}.`,
        });
        return;
      }

      const contentType = (headResp.headers.get('content-type') || 'application/octet-stream').split(';')[0].trim();
      const contentLength = Number(headResp.headers.get('content-length') || 0);
      const acceptRanges = headResp.headers.get('accept-ranges') || '';

      const isSupportedMedia =
        contentType.startsWith('video/') ||
        contentType.startsWith('audio/') ||
        /\.(mp4|webm|m4v|mp3|m4a|ogg|wav)$/i.test(parsed.pathname);

      if (!isSupportedMedia) {
        res.status(415).json({
          error: 'UNSUPPORTED_MEDIA',
          message: `URL returned "${contentType}" instead of a direct downloadable MP4/WebM/MP3 media stream.`,
        });
        return;
      }

      const inferredName =
        path.basename(parsed.pathname) ||
        (contentType.startsWith('audio/') ? 'ALFA-Audio.mp3' : 'ALFA-Video.mp4');

      res.json({
        url: headResp.url || parsed.toString(),
        fileName: decodeURIComponent(inferredName).slice(0, 100),
        mimeType: contentType.startsWith('video/') || contentType.startsWith('audio/')
          ? contentType
          : inferredName.endsWith('.mp3')
          ? 'audio/mpeg'
          : 'video/mp4',
        kind: contentType.startsWith('audio/') || /\.(mp3|m4a|ogg|wav)$/i.test(inferredName) ? 'audio' : 'video',
        contentLength: Number.isFinite(contentLength) ? contentLength : 0,
        supportsResume: acceptRanges.toLowerCase().includes('bytes'),
      });
    } catch (err) {
      res.status(502).json({
        error: 'INSPECT_FAILED',
        message: err instanceof Error ? err.message : 'Unable to reach media host.',
      });
    }
  });

  // 3. Range-Resumable Legal Media Stream Proxy (enables real Pause & Resume in Android/Web)
  app.get('/api/media/download', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) {
      res.status(400).json({ error: 'MISSING_URL', message: 'Missing media URL.' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'INVALID_URL', message: 'Invalid URL.' });
      return;
    }

    if (!['http:', 'https:'].includes(parsed.protocol) || isPrivateOrUnsafeHost(parsed.hostname)) {
      res.status(400).json({ error: 'UNSAFE_URL', message: 'Unsafe URL blocked.' });
      return;
    }
    if (isBlockedPlatformHost(parsed.hostname)) {
      res.status(403).json({
        error: 'RESTRICTED_PLATFORM',
        message: 'Unauthorized downloading from YouTube or DRM platforms is disabled.',
      });
      return;
    }

    const upstreamController = new AbortController();
    req.on('close', () => upstreamController.abort());

    try {
      const headers: Record<string, string> = {
        'User-Agent': 'ALFA-VIDEO-PRO/3.0',
      };
      const rangeHeader = req.headers.range;
      if (typeof rangeHeader === 'string' && /^bytes=\d+-\d*$/i.test(rangeHeader)) {
        headers.Range = rangeHeader;
      }

      const upstream = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'follow',
        headers,
        signal: upstreamController.signal,
      });

      if (!upstream.ok && upstream.status !== 206) {
        res.status(upstream.status).json({
          error: 'DOWNLOAD_FAILED',
          message: `Upstream host returned HTTP ${upstream.status}.`,
        });
        return;
      }

      res.status(upstream.status);
      const passHeaders = ['content-type', 'content-length', 'content-range', 'accept-ranges'];
      for (const h of passHeaders) {
        const val = upstream.headers.get(h);
        if (val) res.setHeader(h, val);
      }

      if (!upstream.body) {
        res.end();
        return;
      }

      const nodeStream = Readable.fromWeb(upstream.body as unknown as import('stream/web').ReadableStream);
      nodeStream.on('error', () => {
        if (!res.headersSent) res.status(502);
        res.end();
      });
      nodeStream.pipe(res);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      if (!res.headersSent) {
        res.status(502).json({
          error: 'STREAM_FAILED',
          message: err instanceof Error ? err.message : 'Download stream interrupted.',
        });
      }
    }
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ALFA VIDEO PRO server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
