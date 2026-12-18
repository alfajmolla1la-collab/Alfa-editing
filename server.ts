import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/aac',
]);

const ALLOWED_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);

// In-memory project backup snapshots & gamer profile sync store (paired with IndexedDB)
const cloudBackupStore = new Map<string, { id: string; name: string; savedAt: number; payload: unknown }>();
const gamerProfileStore = new Map<string, { uid: string; updatedAt: number; profile: unknown }>();

interface FeedCacheEntry<T> {
  fetchedAt: number;
  items: T[];
}

const feedCache = new Map<string, FeedCacheEntry<unknown>>();
const FEED_TTL_MS = 5 * 60 * 1000;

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

async function fetchTextWithTimeout(url: string, timeoutMs = 8000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ALFA-GAMING-HUB/1.0 (+https://github.com/alfajmolla1la-collab/Alfa-editing)',
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml',
      },
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} from ${url}`);
    }
    return await resp.text();
  } finally {
    clearTimeout(timer);
  }
}

function parseRssItems(
  xml: string,
  defaultSource: string,
  category: 'freefire' | 'mobile' | 'esports'
) {
  const items: Array<{
    id: string;
    title: string;
    link: string;
    source: string;
    category: 'freefire' | 'mobile' | 'esports';
    publishedAt: string;
    snippet: string;
  }> = [];

  const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];
  for (const blk of blocks) {
    const title = extractTag(blk, 'title');
    const link = extractTag(blk, 'link');
    const pubDate = extractTag(blk, 'pubDate');
    const desc = extractTag(blk, 'description');
    const sourceTag = extractTag(blk, 'source') || defaultSource;
    if (!title || !link) continue;

    items.push({
      id: `${category}-${Buffer.from(link).toString('base64').slice(0, 18)}`,
      title,
      link,
      source: sourceTag,
      category,
      publishedAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
      snippet: desc && desc !== title ? desc.slice(0, 180) : `Coverage from ${sourceTag}`,
    });
  }
  return items;
}

function parseYouTubeFeed(
  xml: string,
  channelKey: 'freefire' | 'esports' | 'pubg' | 'codm',
  fallbackChannel: string
) {
  const videos: Array<{
    id: string;
    videoId: string;
    title: string;
    channel: string;
    channelKey: 'freefire' | 'esports' | 'pubg' | 'codm';
    publishedAt: string;
    thumbnail: string;
    watchUrl: string;
    embedUrl: string;
    isShort: boolean;
    views?: number;
  }> = [];

  const channelTitle = extractTag(xml, 'title') || fallbackChannel;
  const entries = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) ?? [];
  for (const entry of entries) {
    const videoId = extractTag(entry, 'yt:videoId');
    const title = extractTag(entry, 'title');
    const publishedAt = extractTag(entry, 'published');
    const linkMatch = entry.match(/<link[^>]*href="([^"]+)"/i);
    const rawUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const viewsMatch = entry.match(/views="(\d+)"/i);
    if (!videoId || !title) continue;

    const isShort =
      (linkMatch?.[1] || '').includes('/shorts/') ||
      /#shorts|\bshorts\b|1-tap|onetap|headshot clip/i.test(title);

    videos.push({
      id: `yt-${videoId}`,
      videoId,
      title,
      channel: channelTitle,
      channelKey,
      publishedAt: publishedAt || new Date().toISOString(),
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      watchUrl: isShort ? `https://www.youtube.com/shorts/${videoId}` : rawUrl,
      embedUrl: `https://www.youtube.com/embed/${videoId}`,
      isShort,
      views: viewsMatch ? Number(viewsMatch[1]) : undefined,
    });
  }
  return videos;
}

function createGenAIClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '32mb' }));
  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    const hasKey = Boolean(process.env.GEMINI_API_KEY);
    res.json({
      status: 'ok',
      apiConfigured: hasKey,
      capabilities: {
        autoCaptions: hasKey,
        aiVoiceTts: hasKey,
        aiTranslate: hasKey,
        aiStoryboard: hasKey,
        omniCloudVideo: hasKey,
      },
    });
  });

  // 1. AI Auto Captions (gemini-3.5-transcribe)
  app.post('/api/transcribe', async (req, res) => {
    try {
      const ai = createGenAIClient();
      if (!ai) {
        res.status(503).json({
          error: 'API_KEY_MISSING',
          message: 'AI transcription requires GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const { audioBase64, mimeType, language } = req.body ?? {};
      if (typeof audioBase64 !== 'string' || audioBase64.length < 16) {
        res.status(400).json({ error: 'INVALID_AUDIO', message: 'Valid base64 audio data is required.' });
        return;
      }

      const normalizedMime = typeof mimeType === 'string' ? mimeType.split(';')[0].trim().toLowerCase() : 'audio/wav';
      if (!ALLOWED_AUDIO_MIMES.has(normalizedMime)) {
        res.status(400).json({ error: 'UNSUPPORTED_MIME', message: 'Unsupported audio MIME type.' });
        return;
      }

      const targetLang =
        typeof language === 'string' && language.trim().length > 0 && language.trim().length <= 40
          ? language.trim()
          : 'auto-detect';

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: normalizedMime,
                data: audioBase64,
              },
            },
            {
              text:
                targetLang === 'auto-detect'
                  ? 'Transcribe the spoken words accurately. Return plain text broken into short natural subtitle phrases separated by newlines. If there is no speech, return an empty string.'
                  : `Transcribe the spoken words in ${targetLang} accurately. Return plain text broken into short natural subtitle phrases separated by newlines. If there is no speech, return an empty string.`,
            },
          ],
        },
      });

      res.json({ transcript: (response.text ?? '').trim() });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Transcription failed.';
      console.error('Transcription error:', message);
      res.status(500).json({
        error: 'TRANSCRIBE_FAILED',
        message: 'Could not transcribe audio track. Check audio clarity or API key quota.',
      });
    }
  });

  // 2. AI Voice Generator (gemini-3.8-flash-lite-tts)
  app.post('/api/ai/tts', async (req, res) => {
    try {
      const ai = createGenAIClient();
      if (!ai) {
        res.status(503).json({
          error: 'API_KEY_MISSING',
          message: 'AI Voice Generator requires GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const { text, voiceName, style } = req.body ?? {};
      if (typeof text !== 'string' || text.trim().length === 0 || text.length > 2000) {
        res.status(400).json({ error: 'INVALID_TEXT', message: 'Text between 1 and 2000 characters is required.' });
        return;
      }

      const chosenVoice = typeof voiceName === 'string' && ALLOWED_VOICES.has(voiceName) ? voiceName : 'Kore';
      const chosenStyle =
        typeof style === 'string' && style.trim().length > 0 ? style.trim().slice(0, 80) : 'Clear studio narrator';

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: text.trim(),
                speechMetadata: {
                  style: chosenStyle,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: chosenVoice },
            },
          },
        },
      });

      const audioBase64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!audioBase64) {
        res.status(502).json({ error: 'TTS_EMPTY', message: 'Voice generator returned empty audio.' });
        return;
      }

      res.json({ audioBase64, mimeType: 'audio/wav' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'TTS generation failed.';
      console.error('TTS error:', message);
      res.status(500).json({
        error: 'TTS_FAILED',
        message: 'Voice synthesis failed. Check GEMINI_API_KEY quota or input text.',
      });
    }
  });

  // 3. AI Video Translation (gemini-4-hydrogen)
  app.post('/api/ai/translate', async (req, res) => {
    try {
      const ai = createGenAIClient();
      if (!ai) {
        res.status(503).json({
          error: 'API_KEY_MISSING',
          message: 'AI Translation requires GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const { lines, targetLanguage } = req.body ?? {};
      if (!Array.isArray(lines) || lines.length === 0 || lines.length > 100) {
        res.status(400).json({ error: 'INVALID_LINES', message: 'Provide 1 to 100 subtitle lines to translate.' });
        return;
      }
      const lang = typeof targetLanguage === 'string' ? targetLanguage.trim().slice(0, 40) : 'Spanish';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Translate the following subtitle lines naturally into ${lang}, keeping each line concise for video captions:\n${JSON.stringify(
          lines.map((l) => String(l).slice(0, 240))
        )}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              translatedLines: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as { translatedLines?: string[] };
      res.json({
        translatedLines: Array.isArray(parsed.translatedLines) ? parsed.translatedLines : lines,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Translation failed.';
      console.error('Translate error:', message);
      res.status(500).json({ error: 'TRANSLATE_FAILED', message: 'Could not translate subtitles.' });
    }
  });

  // 4. AI Video Storyboard Planner (gemini-4-hydrogen free-tier -> drives local GPU Canvas Video Synth)
  app.post('/api/ai/storyboard', async (req, res) => {
    try {
      const ai = createGenAIClient();
      if (!ai) {
        res.status(503).json({
          error: 'API_KEY_MISSING',
          message: 'AI Storyboard requires GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const { prompt, durationSeconds } = req.body ?? {};
      if (typeof prompt !== 'string' || prompt.trim().length < 2) {
        res.status(400).json({ error: 'INVALID_PROMPT', message: 'Enter a video prompt.' });
        return;
      }
      const dur = Math.max(3, Math.min(15, Number(durationSeconds) || 6));

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Create a ${dur}-second 3-scene motion graphics storyboard for this video prompt: "${prompt.trim().slice(
          0,
          400
        )}". Return JSON with scene title overlays, rich hex color gradients, motion style (zoomIn|panLeft|panRight|orbit), and glow color.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              scenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    caption: { type: Type.STRING },
                    bgStart: { type: Type.STRING },
                    bgEnd: { type: Type.STRING },
                    accentColor: { type: Type.STRING },
                    motion: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as { scenes?: unknown[] };
      res.json({ scenes: parsed.scenes ?? [] });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Storyboard failed.';
      console.error('Storyboard error:', message);
      res.status(500).json({ error: 'STORYBOARD_FAILED', message: 'Storyboard planning failed.' });
    }
  });

  // 5. Cloud Omni Video Generation Endpoint (requires billing-enabled key for gemini-omni-1.2-flash)
  app.post('/api/ai/video-generate', async (req, res) => {
    try {
      const ai = createGenAIClient();
      if (!ai) {
        res.status(503).json({
          error: 'API_KEY_MISSING',
          message: 'Configure GEMINI_API_KEY in Settings > Secrets with billing enabled for cloud video generation.',
        });
        return;
      }

      const { prompt, imageBase64, imageMime, aspectRatio, duration } = req.body ?? {};
      if (typeof prompt !== 'string' || prompt.trim().length < 2) {
        res.status(400).json({ error: 'INVALID_PROMPT', message: 'Video prompt is required.' });
        return;
      }

      const inputParts: Array<Record<string, unknown>> = [];
      if (typeof imageBase64 === 'string' && imageBase64.length > 20) {
        inputParts.push({
          type: 'image',
          mime_type: typeof imageMime === 'string' ? imageMime : 'image/jpeg',
          data: imageBase64,
        });
      }
      inputParts.push({ type: 'text', text: prompt.trim().slice(0, 600) });

      const interaction = await ai.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input: inputParts.length === 1 ? prompt.trim().slice(0, 600) : (inputParts as never),
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: aspectRatio === '9:16' ? '9:16' : '16:9',
            duration: `${Math.max(3, Math.min(10, Number(duration) || 5))}s`,
            resolution: '720p',
          },
        } as never,
        { timeout: 180000 }
      );

      const videoPart = interaction.output_video;
      if (!videoPart?.data) {
        res.status(502).json({ error: 'VIDEO_EMPTY', message: 'Cloud video generation returned no video payload.' });
        return;
      }

      res.json({
        videoBase64: videoPart.data,
        mimeType: videoPart.mime_type || 'video/mp4',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Cloud video generation error.';
      const isBilling = /billing|quota|permission|403|429|RESOURCE_EXHAUSTED|paid/i.test(msg);
      res.status(isBilling ? 402 : 500).json({
        error: isBilling ? 'PAID_KEY_REQUIRED' : 'VIDEO_GEN_FAILED',
        message: isBilling
          ? 'Cloud Omni Video (gemini-omni-1.2-flash) requires a billing-enabled Gemini API key in Settings > Secrets. Using local AI Motion Synthesizer instead.'
          : msg,
      });
    }
  });

  // 5b. AI Subject Cutout Detection (optional cloud assist via gemini-4-hydrogen when GEMINI_API_KEY is configured)
  app.post('/api/ai/cutout', async (req, res) => {
    try {
      const ai = createGenAIClient();
      if (!ai) {
        res.status(503).json({
          error: 'API_KEY_MISSING',
          message: 'GEMINI_API_KEY not configured on server; using on-device Cutout matte.',
        });
        return;
      }
      const { frameBase64, cutoutType } = req.body ?? {};
      if (typeof frameBase64 !== 'string' || frameBase64.length < 20) {
        res.status(400).json({ error: 'INVALID_IMAGE', message: 'Valid frame base64 required.' });
        return;
      }
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: { mimeType: 'image/jpeg', data: frameBase64 } },
            {
              text: `Locate the primary ${
                cutoutType === 'person' ? 'person/portrait' : 'foreground object/subject'
              } in this video frame. Return JSON with normalized coordinates (0.0 to 1.0): x (left), y (top), w (width), h (height), plus recommended threshold (20-85).`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              x: { type: Type.NUMBER },
              y: { type: Type.NUMBER },
              w: { type: Type.NUMBER },
              h: { type: Type.NUMBER },
              threshold: { type: Type.NUMBER },
            },
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        x?: number;
        y?: number;
        w?: number;
        h?: number;
        threshold?: number;
      };
      res.json({
        subjectBox: {
          x: Math.max(0.05, Math.min(0.8, Number(parsed.x) || 0.2)),
          y: Math.max(0.05, Math.min(0.8, Number(parsed.y) || 0.12)),
          w: Math.max(0.15, Math.min(0.9, Number(parsed.w) || 0.6)),
          h: Math.max(0.15, Math.min(0.9, Number(parsed.h) || 0.76)),
        },
        threshold: Math.max(15, Math.min(90, Math.round(Number(parsed.threshold) || 46))),
      });
    } catch {
      res.status(500).json({ error: 'CUTOUT_FAILED', message: 'Fallback to local cutout engine.' });
    }
  });

  // 6. Cloud Backup Snapshot Sync
  app.post('/api/backup', (req, res) => {
    const { id, name, project } = req.body ?? {};
    if (typeof id !== 'string' || typeof name !== 'string' || !project || typeof project !== 'object') {
      res.status(400).json({ error: 'INVALID_BACKUP', message: 'Valid project snapshot required.' });
      return;
    }
    const savedAt = Date.now();
    cloudBackupStore.set(id, { id, name: name.slice(0, 120), savedAt, payload: project });
    res.json({ id, savedAt, count: cloudBackupStore.size });
  });

  app.get('/api/backup', (_req, res) => {
    const items = Array.from(cloudBackupStore.values())
      .map(({ id, name, savedAt }) => ({ id, name, savedAt }))
      .sort((a, b) => b.savedAt - a.savedAt);
    res.json({ backups: items });
  });

  app.get('/api/backup/:id', (req, res) => {
    const entry = cloudBackupStore.get(req.params.id);
    if (!entry) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Backup snapshot not found.' });
      return;
    }
    res.json({ project: entry.payload, savedAt: entry.savedAt });
  });

  // 7. Gamer Profile Persistence Sync (ALFA GAMING HUB)
  app.post('/api/profile', (req, res) => {
    const { uid, profile } = req.body ?? {};
    if (typeof uid !== 'string' || !uid.trim() || !profile || typeof profile !== 'object') {
      res.status(400).json({ error: 'INVALID_PROFILE', message: 'Valid gamer UID and profile required.' });
      return;
    }
    const updatedAt = Date.now();
    gamerProfileStore.set(uid, { uid, updatedAt, profile });
    res.json({ uid, updatedAt, saved: true });
  });

  app.get('/api/profile/:uid', (req, res) => {
    const entry = gamerProfileStore.get(req.params.uid);
    if (!entry) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'No cloud profile synced for this UID yet.' });
      return;
    }
    res.json(entry);
  });

  // 8. Real Live Gaming News & Updates Feed (Google News + Pocket Gamer + IGN RSS)
  app.get('/api/gaming/news', async (req, res) => {
    const category = String(req.query.category || 'all').toLowerCase();
    const force = req.query.refresh === '1';
    const cacheKey = `news:${category}`;
    const cached = feedCache.get(cacheKey);

    if (!force && cached && Date.now() - cached.fetchedAt < FEED_TTL_MS) {
      res.json({ items: cached.items, fetchedAt: cached.fetchedAt, cached: true });
      return;
    }

    const sources: Array<{ url: string; source: string; cat: 'freefire' | 'mobile' | 'esports' }> = [
      {
        url: 'https://gamingonphone.com/feed/',
        source: 'GamingOnPhone · Free Fire & Mobile',
        cat: 'freefire',
      },
      {
        url: 'https://www.pocketgamer.com/news/index.rss',
        source: 'Pocket Gamer',
        cat: 'mobile',
      },
      {
        url: 'https://esportsinsider.com/feed',
        source: 'Esports Insider',
        cat: 'esports',
      },
      {
        url: 'https://esports-news.co.uk/feed/',
        source: 'Esports News',
        cat: 'esports',
      },
      {
        url: 'https://feeds.feedburner.com/ign/games-all',
        source: 'IGN Games',
        cat: 'mobile',
      },
    ];

    const selected =
      category === 'all'
        ? sources
        : sources.filter((s) => s.cat === category);

    const results = await Promise.allSettled(
      selected.map(async (s) => {
        const xml = await fetchTextWithTimeout(s.url);
        return parseRssItems(xml, s.source, s.cat).slice(0, 10);
      })
    );

    const merged = results
      .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
      .slice(0, 28);

    if (merged.length === 0) {
      if (cached) {
        res.json({ items: cached.items, fetchedAt: cached.fetchedAt, stale: true });
        return;
      }
      res.status(503).json({
        error: 'FEED_UNAVAILABLE',
        message: 'Could not reach live gaming RSS feeds right now. Check internet connection and retry.',
      });
      return;
    }

    const fetchedAt = Date.now();
    feedCache.set(cacheKey, { fetchedAt, items: merged });
    res.json({ items: merged, fetchedAt, cached: false });
  });

  // 9. Real Official Gaming Videos & Shorts Feed (YouTube Channel Atom RSS)
  app.get('/api/gaming/videos', async (req, res) => {
    const channel = String(req.query.channel || 'all').toLowerCase();
    const force = req.query.refresh === '1';
    const cacheKey = `videos:${channel}`;
    const cached = feedCache.get(cacheKey);

    if (!force && cached && Date.now() - cached.fetchedAt < FEED_TTL_MS) {
      res.json({ items: cached.items, fetchedAt: cached.fetchedAt, cached: true });
      return;
    }

    const channels: Array<{ key: 'freefire' | 'esports' | 'pubg' | 'codm'; id: string; label: string }> = [
      { key: 'freefire', id: 'UC7qTEluetD2pDB7lUBBlKuw', label: 'Garena Free Fire' },
      { key: 'esports', id: 'UCnSBr6gASX1COfSFS_ngkNg', label: 'Free Fire Esports Global' },
      { key: 'pubg', id: 'UCKuBf7CRNf4OYoDyTtAL5fg', label: 'PUBG MOBILE' },
      { key: 'codm', id: 'UCj9bJX9hh3pXjktcsOLJdgw', label: 'Call of Duty: Mobile' },
    ];

    const selected =
      channel === 'all' ? channels : channels.filter((c) => c.key === channel);

    const results = await Promise.allSettled(
      selected.map(async (c) => {
        let xml = '';
        try {
          xml = await fetchTextWithTimeout(`https://www.youtube.com/feeds/videos.xml?channel_id=${c.id}`, 5500);
        } catch {
          xml = await fetchTextWithTimeout(`https://inv.nadeko.net/feed/channel/${c.id}`, 7000);
        }
        return parseYouTubeFeed(xml, c.key, c.label).slice(0, 8);
      })
    );

    const merged = results
      .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

    if (merged.length === 0) {
      if (cached) {
        res.json({ items: cached.items, fetchedAt: cached.fetchedAt, stale: true });
        return;
      }
      res.status(503).json({
        error: 'VIDEO_FEED_UNAVAILABLE',
        message: 'Live YouTube channel feeds are temporarily unreachable.',
      });
      return;
    }

    const fetchedAt = Date.now();
    feedCache.set(cacheKey, { fetchedAt, items: merged });
    res.json({ items: merged, fetchedAt, cached: false });
  });

  // 10. Real Live Esports & Free Fire Tournament Updates
  app.get('/api/gaming/tournaments', async (req, res) => {
    const force = req.query.refresh === '1';
    const cacheKey = 'tournaments:all';
    const cached = feedCache.get(cacheKey);

    if (!force && cached && Date.now() - cached.fetchedAt < FEED_TTL_MS) {
      res.json({ items: cached.items, fetchedAt: cached.fetchedAt, cached: true });
      return;
    }

    const feeds = [
      {
        game: 'Mobile & Battle Royale Esports',
        url: 'https://gamingonphone.com/feed/',
      },
      {
        game: 'Global Esports Circuit',
        url: 'https://esportsinsider.com/feed',
      },
      {
        game: 'Competitive Tournaments',
        url: 'https://esports-news.co.uk/feed/',
      },
    ];

    const results = await Promise.allSettled(
      feeds.map(async (f) => {
        const xml = await fetchTextWithTimeout(f.url);
        return parseRssItems(xml, f.game, 'esports')
          .slice(0, 6)
          .map((item) => ({
            id: `trn-${item.id}`,
            title: item.title,
            game: f.game,
            source: item.source,
            publishedAt: item.publishedAt,
            url: item.link,
            summary: item.snippet,
          }));
      })
    );

    const merged = results
      .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
      .slice(0, 18);

    if (merged.length === 0) {
      if (cached) {
        res.json({ items: cached.items, fetchedAt: cached.fetchedAt, stale: true });
        return;
      }
      res.status(503).json({
        error: 'TOURNAMENT_FEED_UNAVAILABLE',
        message: 'Could not reach live tournament news feeds right now.',
      });
      return;
    }

    const fetchedAt = Date.now();
    feedCache.set(cacheKey, { fetchedAt, items: merged });
    res.json({ items: merged, fetchedAt, cached: false });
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
    console.log(`ALFA GAMING HUB server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
