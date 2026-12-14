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

// In-memory project backup snapshots (session-scoped cloud backup mirror; primary persistence is IndexedDB)
const cloudBackupStore = new Map<string, { id: string; name: string; savedAt: number; payload: unknown }>();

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
    console.log(`ALFA EDITOR PRO server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
