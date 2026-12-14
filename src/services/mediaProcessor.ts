import { BUILTIN_MUSIC_TRACKS } from '../data/presets';
import { StoreMusicItem, StoreSfxItem } from '../data/storeCatalog';
import { CustomLut, MediaAsset } from '../types/editor';
import { mediaPool } from './storage';

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function encodeWavFromAudioBuffer(buffer: AudioBuffer, targetSampleRate?: number): Blob {
  const numChannels = Math.min(buffer.numberOfChannels, 2);
  const srcRate = buffer.sampleRate;
  const outRate = targetSampleRate ?? srcRate;
  const ratio = srcRate / outRate;
  const length = Math.floor(buffer.length / ratio);

  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  view.setUint32(8, 0x45564157, false); // WAVE
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, outRate, true);
  view.setUint32(28, outRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    const srcIdx = Math.min(buffer.length - 1, Math.floor(i * ratio));
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][srcIdx]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export async function computeWaveformFromBlob(
  blob: Blob,
  bars = 90
): Promise<{ waveform: number[]; duration?: number; beats?: number[] }> {
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    try {
      const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
      const channel = decoded.getChannelData(0);
      const step = Math.max(1, Math.floor(channel.length / bars));
      const waveform: number[] = [];
      for (let i = 0; i < bars; i++) {
        let peak = 0;
        const start = i * step;
        const end = Math.min(channel.length, start + step);
        for (let j = start; j < end; j += Math.max(1, Math.floor(step / 24))) {
          const val = Math.abs(channel[j]);
          if (val > peak) peak = val;
        }
        waveform.push(Number(Math.min(1, Math.max(0.08, peak)).toFixed(2)));
      }

      // Compute beat onset timestamps via sliding 50ms RMS energy spikes
      const beats: number[] = [];
      const win = Math.floor(decoded.sampleRate * 0.05);
      const energies: number[] = [];
      for (let i = 0; i < channel.length; i += win) {
        let sum = 0;
        const end = Math.min(channel.length, i + win);
        for (let j = i; j < end; j += 4) {
          sum += channel[j] * channel[j];
        }
        energies.push(Math.sqrt(sum / Math.max(1, (end - i) / 4)));
      }
      const mean = energies.reduce((a, b) => a + b, 0) / Math.max(1, energies.length);
      let lastBeat = -0.35;
      for (let i = 1; i < energies.length - 1; i++) {
        const t = i * 0.05;
        if (
          energies[i] > mean * 1.48 &&
          energies[i] > energies[i - 1] &&
          energies[i] >= energies[i + 1] &&
          t - lastBeat >= 0.32
        ) {
          beats.push(Number(t.toFixed(2)));
          lastBeat = t;
        }
      }

      return { waveform, duration: decoded.duration, beats };
    } finally {
      await ctx.close();
    }
  } catch {
    return {
      waveform: Array.from({ length: bars }, (_, i) =>
        Number((0.2 + 0.35 * Math.abs(Math.sin(i * 0.4))).toFixed(2))
      ),
      beats: [],
    };
  }
}

export async function extractSpeechWavBase64(
  blob: Blob
): Promise<{
  base64: string;
  mimeType: string;
  duration: number;
  speechWindows: Array<{ start: number; end: number }>;
}> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    const duration = decoded.duration;
    const targetRate = 16000;
    const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(duration * targetRate)), targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const mono = await offline.startRendering();

    const samples = mono.getChannelData(0);
    const frameLen = Math.floor(targetRate * 0.1);
    const energies: number[] = [];
    for (let i = 0; i < samples.length; i += frameLen) {
      let sum = 0;
      const end = Math.min(samples.length, i + frameLen);
      for (let j = i; j < end; j++) sum += Math.abs(samples[j]);
      energies.push(sum / Math.max(1, end - i));
    }
    const avg = energies.reduce((a, b) => a + b, 0) / Math.max(1, energies.length);
    const threshold = Math.max(0.008, avg * 0.45);
    const speechWindows: Array<{ start: number; end: number }> = [];
    let winStart: number | null = null;
    for (let i = 0; i < energies.length; i++) {
      const t = i * 0.1;
      if (energies[i] >= threshold) {
        if (winStart === null) winStart = t;
      } else if (winStart !== null) {
        if (t - winStart >= 0.35) speechWindows.push({ start: winStart, end: t });
        winStart = null;
      }
    }
    if (winStart !== null && duration - winStart >= 0.35) {
      speechWindows.push({ start: winStart, end: duration });
    }

    const wavBlob = encodeWavFromAudioBuffer(mono, targetRate);
    const wavBytes = new Uint8Array(await wavBlob.arrayBuffer());
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < wavBytes.length; i += chunkSize) {
      binary += String.fromCharCode(...wavBytes.subarray(i, i + chunkSize));
    }
    return {
      base64: btoa(binary),
      mimeType: 'audio/wav',
      duration,
      speechWindows,
    };
  } finally {
    await ctx.close();
  }
}

// AI Noise Removal: 90Hz high-pass + 60Hz notch + speech presence clarity + spectral gate
export async function applyNoiseReductionToAudio(blob: Blob, strength = 75): Promise<{ blob: Blob; asset: MediaAsset }> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(arrayBuffer);
  } finally {
    await ctx.close();
  }

  const offline = new OfflineAudioContext(
    Math.min(2, decoded.numberOfChannels),
    decoded.length,
    decoded.sampleRate
  );
  const src = offline.createBufferSource();
  src.buffer = decoded;

  const hp = offline.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 80 + (strength / 100) * 60;

  const notch = offline.createBiquadFilter();
  notch.type = 'notch';
  notch.frequency.value = 60;
  notch.Q.value = 8;

  const clarity = offline.createBiquadFilter();
  clarity.type = 'peaking';
  clarity.frequency.value = 3200;
  clarity.gain.value = (strength / 100) * 3.5;

  src.connect(hp);
  hp.connect(notch);
  notch.connect(clarity);
  clarity.connect(offline.destination);
  src.start(0);

  const rendered = await offline.startRendering();
  // Soft spectral gate on low-amplitude noise floor
  const gateThresh = 0.004 + (strength / 100) * 0.014;
  for (let c = 0; c < rendered.numberOfChannels; c++) {
    const ch = rendered.getChannelData(c);
    for (let i = 0; i < ch.length; i++) {
      if (Math.abs(ch[i]) < gateThresh) ch[i] *= 0.22;
    }
  }

  const cleanWav = encodeWavFromAudioBuffer(rendered);
  const asset = await inspectAndImportFile(cleanWav, 'Denoised Audio.wav');
  return { blob: cleanWav, asset };
}

// AI Scene Detection: computes real pixel-histogram frame differences across a video
export async function detectVideoSceneCuts(videoUrl: string, duration: number): Promise<number[]> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.src = videoUrl;
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 36;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const sampleCount = Math.min(36, Math.max(8, Math.floor(duration * 2.5)));
    const step = duration / sampleCount;
    let idx = 0;
    let prevData: Uint8ClampedArray | null = null;
    const cuts: number[] = [];

    const seekNext = () => {
      if (idx >= sampleCount) {
        video.src = '';
        resolve(cuts);
        return;
      }
      video.currentTime = Math.min(duration - 0.05, idx * step);
    };

    video.onloadeddata = seekNext;
    video.onseeked = () => {
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const cur = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        if (prevData) {
          let diff = 0;
          for (let i = 0; i < cur.length; i += 4) {
            diff +=
              Math.abs(cur[i] - prevData[i]) +
              Math.abs(cur[i + 1] - prevData[i + 1]) +
              Math.abs(cur[i + 2] - prevData[i + 2]);
          }
          const normDiff = diff / (cur.length * 0.75 * 255);
          const t = Number((idx * step).toFixed(2));
          if (normDiff > 0.21 && t > 0.35 && (cuts.length === 0 || t - cuts[cuts.length - 1] > 0.6)) {
            cuts.push(t);
          }
        }
        prevData = new Uint8ClampedArray(cur);
      }
      idx++;
      seekNext();
    };
    video.onerror = () => resolve(cuts);
    setTimeout(() => resolve(cuts), 7000);
  });
}

// Motion Tracking: tracks a visual patch across frames to generate X/Y/Scale/Rotation keyframe path
export interface TrackedFrameSample {
  id: string;
  time: number;
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export async function trackSubjectFull(
  videoUrl: string,
  duration: number,
  options: {
    mode: 'object' | 'face' | 'subject';
    initNormX?: number;
    initNormY?: number;
    boxSize?: number; // 0.08..0.5
  }
): Promise<{ points: TrackedFrameSample[]; usedFaceApi: boolean }> {
  const { mode, initNormX = 0, initNormY = 0, boxSize = 0.22 } = options;

  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.src = videoUrl;
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';

    const w = 144;
    const h = 84;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const steps = Math.min(24, Math.max(8, Math.floor(duration * 3)));
    const dt = duration / steps;
    let idx = 0;
    let curX = (initNormX * 0.5 + 0.5) * w;
    let curY = (initNormY * 0.5 + 0.5) * h;
    let curScale = 1;
    let curRotation = 0;
    let template: Float32Array | null = null;
    let prevAngle = 0;
    let usedFaceApi = false;
    const patchR = Math.max(5, Math.min(14, Math.round((boxSize * Math.min(w, h)) / 2)));
    const points: TrackedFrameSample[] = [];

    const readPatch = (data: Uint8ClampedArray, cx: number, cy: number, scale = 1) => {
      const size = patchR * 2 + 1;
      const out = new Float32Array(size * size);
      let k = 0;
      for (let dy = -patchR; dy <= patchR; dy++) {
        for (let dx = -patchR; dx <= patchR; dx++) {
          const px = Math.max(0, Math.min(w - 1, Math.round(cx + dx * scale)));
          const py = Math.max(0, Math.min(h - 1, Math.round(cy + dy * scale)));
          const p = (py * w + px) * 4;
          out[k++] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
        }
      }
      return out;
    };

    const estimatePatchOrientation = (patch: Float32Array) => {
      const side = patchR * 2 + 1;
      let gxSum = 0;
      let gySum = 0;
      for (let y = 1; y < side - 1; y++) {
        for (let x = 1; x < side - 1; x++) {
          const gx = patch[y * side + (x + 1)] - patch[y * side + (x - 1)];
          const gy = patch[(y + 1) * side + x] - patch[(y - 1) * side + x];
          gxSum += gx * gx - gy * gy;
          gySum += 2 * gx * gy;
        }
      }
      return 0.5 * Math.atan2(gySum, gxSum);
    };

    const detectInitialSubjectOrFace = async () => {
      if (!ctx) return;
      if (mode === 'face') {
        const FaceDetectorCtor = (
          window as unknown as { FaceDetector?: new (opts?: { fastMode?: boolean }) => { detect: (img: HTMLCanvasElement) => Promise<Array<{ boundingBox: DOMRectReadOnly }>> } }
        ).FaceDetector;
        if (FaceDetectorCtor) {
          try {
            const detector = new FaceDetectorCtor({ fastMode: true });
            const faces = await detector.detect(canvas);
            if (faces.length > 0) {
              const b = faces[0].boundingBox;
              curX = b.x + b.width * 0.5;
              curY = b.y + b.height * 0.5;
              usedFaceApi = true;
              return;
            }
          } catch {
            // Fallback below
          }
        }
        // Heuristic skin/portrait saliency search when FaceDetector API is unavailable
        const frame = ctx.getImageData(0, 0, w, h).data;
        let sumX = 0;
        let sumY = 0;
        let count = 0;
        for (let y = Math.round(h * 0.1); y < Math.round(h * 0.75); y += 2) {
          for (let x = Math.round(w * 0.15); x < Math.round(w * 0.85); x += 2) {
            const p = (y * w + x) * 4;
            const r = frame[p], g = frame[p + 1], b = frame[p + 2];
            if (r > 85 && g > 40 && b > 20 && r > g && r > b && Math.abs(r - g) > 14) {
              sumX += x;
              sumY += y;
              count++;
            }
          }
        }
        if (count > 24) {
          curX = sumX / count;
          curY = sumY / count;
        }
      } else if (mode === 'subject' && initNormX === 0 && initNormY === 0) {
        // Auto-lock onto highest edge-energy subject center
        const frame = ctx.getImageData(0, 0, w, h).data;
        let weightedX = 0;
        let weightedY = 0;
        let totalW = 0;
        for (let y = 4; y < h - 4; y += 2) {
          for (let x = 4; x < w - 4; x += 2) {
            const p1 = (y * w + x) * 4;
            const p2 = (y * w + x + 2) * 4;
            const p3 = ((y + 2) * w + x) * 4;
            const energy =
              Math.abs(frame[p1] - frame[p2]) + Math.abs(frame[p1 + 1] - frame[p3 + 1]);
            if (energy > 28) {
              weightedX += x * energy;
              weightedY += y * energy;
              totalW += energy;
            }
          }
        }
        if (totalW > 200) {
          curX = weightedX / totalW;
          curY = weightedY / totalW;
        }
      }
    };

    const seekNext = () => {
      if (idx >= steps) {
        video.src = '';
        resolve({ points, usedFaceApi });
        return;
      }
      video.currentTime = Math.min(Math.max(0, duration - 0.05), idx * dt);
    };

    video.onloadeddata = seekNext;
    video.onseeked = async () => {
      if (ctx) {
        ctx.drawImage(video, 0, 0, w, h);
        const frame = ctx.getImageData(0, 0, w, h).data;
        if (!template) {
          await detectInitialSubjectOrFace();
          template = readPatch(frame, curX, curY, 1);
          prevAngle = estimatePatchOrientation(template);
        } else {
          let bestScore = Infinity;
          let bestX = curX;
          let bestY = curY;
          let bestScale = 1;
          const searchR = 14;
          for (let oy = -searchR; oy <= searchR; oy += 2) {
            for (let ox = -searchR; ox <= searchR; ox += 2) {
              for (const sc of [0.95, 1, 1.05]) {
                const cand = readPatch(frame, curX + ox, curY + oy, sc);
                let sad = 0;
                for (let i = 0; i < cand.length; i++) sad += Math.abs(cand[i] - template[i]);
                if (sad < bestScore) {
                  bestScore = sad;
                  bestX = curX + ox;
                  bestY = curY + oy;
                  bestScale = sc;
                }
              }
            }
          }
          curX = Math.max(patchR, Math.min(w - patchR, bestX));
          curY = Math.max(patchR, Math.min(h - patchR, bestY));
          curScale = Math.max(0.55, Math.min(2.0, curScale * (0.65 + 0.35 * bestScale)));
          const nextTemplate = readPatch(frame, curX, curY, 1);
          const nextAng = estimatePatchOrientation(nextTemplate);
          let dAng = ((nextAng - prevAngle) * 180) / Math.PI;
          if (dAng > 90) dAng -= 180;
          if (dAng < -90) dAng += 180;
          curRotation = Math.max(-45, Math.min(45, curRotation + dAng * 0.25));
          prevAngle = nextAng;
          // Blend template gently to prevent drift
          for (let i = 0; i < template.length; i++) {
            template[i] = template[i] * 0.55 + nextTemplate[i] * 0.45;
          }
        }
        points.push({
          id: uid('trk'),
          time: Number((idx * dt).toFixed(2)),
          x: Number(((curX / w - 0.5) * 2).toFixed(3)),
          y: Number(((curY / h - 0.5) * 2).toFixed(3)),
          scale: Number(curScale.toFixed(3)),
          rotation: Number(curRotation.toFixed(1)),
        });
      }
      idx++;
      seekNext();
    };
    video.onerror = () => resolve({ points, usedFaceApi });
    setTimeout(() => resolve({ points, usedFaceApi }), 8500);
  });
}

export async function trackMotionRegion(
  videoUrl: string,
  duration: number,
  initNormX = 0,
  initNormY = 0
): Promise<Array<{ time: number; x: number; y: number }>> {
  const { points } = await trackSubjectFull(videoUrl, duration, {
    mode: 'object',
    initNormX,
    initNormY,
  });
  return points.map((p) => ({ time: p.time, x: p.x, y: p.y }));
}

// Capture exact single frame at timestamp as PNG Blob for Freeze Frame
export async function captureFreezeFrameBlob(videoUrl: string, timeSec: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.src = videoUrl;
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.onloadeddata = () => {
      video.currentTime = Math.max(0, Math.min(Math.max(0, video.duration - 0.02), timeSec));
    };
    video.onseeked = () => {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 1080;
      canvas.height = video.videoHeight || 1920;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (b) => {
          video.src = '';
          if (b) resolve(b);
          else reject(new Error('Could not capture frame'));
        },
        'image/png',
        0.95
      );
    };
    video.onerror = () => reject(new Error('Video frame capture failed'));
  });
}

export async function generateVideoThumbnails(videoUrl: string, duration: number, count = 6): Promise<string[]> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.src = videoUrl;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.crossOrigin = 'anonymous';

    const thumbs: string[] = [];
    const canvas = document.createElement('canvas');
    canvas.width = 84;
    canvas.height = 56;
    const ctx = canvas.getContext('2d', { alpha: false });

    let index = 0;
    const safeDuration = Math.max(0.2, duration);
    let settled = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      video.onloadeddata = null;
      video.onseeked = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
      resolve(thumbs);
    };

    const captureNext = () => {
      if (settled) return;
      if (index >= count) {
        finish();
        return;
      }
      const targetTime = Math.min(safeDuration - 0.05, (index / Math.max(1, count - 1)) * (safeDuration * 0.92));
      video.currentTime = Math.max(0, targetTime);
    };

    video.onloadeddata = captureNext;
    video.onseeked = () => {
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        try {
          thumbs.push(canvas.toDataURL('image/jpeg', 0.5));
        } catch {
          // ignore
        }
      }
      index++;
      // Yield to main UI thread between thumbnail captures so timeline stays responsive
      requestAnimationFrame(() => captureNext());
    };
    video.onerror = finish;
    setTimeout(finish, 4500);
  });
}

export async function inspectAndImportFile(file: File | Blob, customName?: string): Promise<MediaAsset> {
  const name = customName || (file instanceof File ? file.name : 'Imported Media');
  const mime = file.type || 'application/octet-stream';
  const id = uid('asset');

  const url = await mediaPool.registerBlob(id, file, true);

  if (mime.startsWith('video/') || /\.(mp4|mov|webm|m4v|mkv)$/i.test(name)) {
    const meta = await new Promise<{ duration: number; width: number; height: number }>((resolve, reject) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;
      video.src = url;
      video.onloadedmetadata = () => {
        const d = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 5;
        resolve({ duration: d, width: video.videoWidth || 1080, height: video.videoHeight || 1920 });
      };
      video.onerror = () => reject(new Error(`Unable to decode video "${name}".`));
    });

    const [thumbnails, audioInfo] = await Promise.all([
      generateVideoThumbnails(url, meta.duration, 7),
      file.size < 45 * 1024 * 1024
        ? computeWaveformFromBlob(file, 80)
        : Promise.resolve({
            waveform: Array.from({ length: 80 }, (_, i) =>
              Number((0.25 + 0.3 * Math.abs(Math.sin(i * 0.5))).toFixed(2))
            ),
            beats: [],
          }),
    ]);

    return {
      id,
      name,
      type: 'video',
      mimeType: mime,
      size: file.size,
      duration: meta.duration,
      width: meta.width,
      height: meta.height,
      thumbnails,
      waveform: audioInfo.waveform,
      beats: audioInfo.beats,
    };
  }

  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif)$/i.test(name)) {
    const dims = await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth || 1080, height: img.naturalHeight || 1920 });
      img.onerror = () => reject(new Error(`Unable to load image "${name}".`));
      img.src = url;
    });

    return {
      id,
      name,
      type: 'image',
      mimeType: mime,
      size: file.size,
      duration: 5,
      width: dims.width,
      height: dims.height,
      thumbnails: [url],
    };
  }

  const audioInfo = await computeWaveformFromBlob(file, 90);
  let duration = audioInfo.duration ?? 0;
  if (!duration) {
    duration = await new Promise<number>((resolve) => {
      const audio = document.createElement('audio');
      audio.src = url;
      audio.onloadedmetadata = () => resolve(Number.isFinite(audio.duration) ? audio.duration : 10);
      audio.onerror = () => resolve(10);
    });
  }

  return {
    id,
    name,
    type: 'audio',
    mimeType: mime || 'audio/wav',
    size: file.size,
    duration: Math.max(0.5, duration),
    width: 0,
    height: 0,
    waveform: audioInfo.waveform,
    beats: audioInfo.beats,
  };
}

export async function synthesizeMusicBlob(
  presetId: string,
  bpm = 104,
  duration = 16,
  basePitch = 220
): Promise<{ wavBlob: Blob; waveform: number[]; beats: number[] }> {
  const sampleRate = 44100;
  const offline = new OfflineAudioContext(2, Math.floor(sampleRate * duration), sampleRate);
  const beatSec = 60 / bpm;
  const master = offline.createGain();
  master.gain.setValueAtTime(0.65, 0);
  master.connect(offline.destination);

  const ratios =
    presetId === 'synth-pulse'
      ? [
          [1, 1.189, 1.498, 1.782],
          [0.794, 1, 1.189, 1.498],
          [0.891, 1.122, 1.335, 1.782],
          [0.749, 0.891, 1.122, 1.498],
        ]
      : [
          [1, 1.26, 1.498, 1.888],
          [0.891, 1.059, 1.335, 1.587],
          [0.749, 0.944, 1.122, 1.498],
          [0.841, 1.059, 1.26, 1.682],
        ];

  const totalBeats = Math.floor(duration / beatSec);
  const beats: number[] = [];

  for (let b = 0; b < totalBeats; b++) {
    const t = b * beatSec;
    beats.push(Number(t.toFixed(2)));
    const chord = ratios[Math.floor(b / 4) % ratios.length].map((r) => basePitch * r);

    if (b % 4 === 0) {
      chord.forEach((freq, idx) => {
        const osc = offline.createOscillator();
        const gain = offline.createGain();
        const filter = offline.createBiquadFilter();
        osc.type = presetId === 'cinematic-pad' ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(presetId === 'synth-pulse' ? 1600 : 950, t);

        const padDur = beatSec * 4;
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.085 / (idx * 0.3 + 1), t + 0.18);
        gain.gain.exponentialRampToValueAtTime(0.002, t + padDur);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        osc.start(t);
        osc.stop(t + padDur + 0.05);
      });
    }

    if (presetId !== 'cinematic-pad' && (b % 2 === 0 || presetId === 'synth-pulse')) {
      const kick = offline.createOscillator();
      const kGain = offline.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(125, t);
      kick.frequency.exponentialRampToValueAtTime(38, t + 0.14);
      kGain.gain.setValueAtTime(0.45, t);
      kGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      kick.connect(kGain);
      kGain.connect(master);
      kick.start(t);
      kick.stop(t + 0.24);
    }

    if (presetId === 'acoustic-pulse' || presetId === 'synth-pulse' || b % 2 === 1) {
      const noteFreq = chord[b % chord.length] * 2;
      const pluck = offline.createOscillator();
      const pGain = offline.createGain();
      pluck.type = presetId === 'acoustic-pulse' ? 'triangle' : 'sine';
      pluck.frequency.setValueAtTime(noteFreq, t);
      pGain.gain.setValueAtTime(0.11, t);
      pGain.gain.exponentialRampToValueAtTime(0.001, t + beatSec * 0.85);
      pluck.connect(pGain);
      pGain.connect(master);
      pluck.start(t);
      pluck.stop(t + beatSec);
    }
  }

  const rendered = await offline.startRendering();
  const wavBlob = encodeWavFromAudioBuffer(rendered);
  const waveform: number[] = [];
  const ch = rendered.getChannelData(0);
  const step = Math.floor(ch.length / 80);
  for (let i = 0; i < 80; i++) {
    let peak = 0;
    for (let j = i * step; j < Math.min(ch.length, (i + 1) * step); j += 64) {
      const v = Math.abs(ch[j]);
      if (v > peak) peak = v;
    }
    waveform.push(Number(Math.min(1, Math.max(0.12, peak)).toFixed(2)));
  }

  return { wavBlob, waveform, beats };
}

export async function generateBuiltInMusicAsset(musicId: string): Promise<MediaAsset> {
  const def = BUILTIN_MUSIC_TRACKS.find((m) => m.id === musicId) ?? BUILTIN_MUSIC_TRACKS[0];
  const { wavBlob, waveform, beats } = await synthesizeMusicBlob(def.id, def.bpm, def.duration, 220);
  const assetId = uid('music');
  await mediaPool.registerBlob(assetId, wavBlob, true);

  return {
    id: assetId,
    name: `${def.title}.wav`,
    type: 'audio',
    mimeType: 'audio/wav',
    size: wavBlob.size,
    duration: def.duration,
    width: 0,
    height: 0,
    waveform,
    beats,
    builtInMusicId: def.id,
  };
}

export async function generateStoreMusicAsset(item: StoreMusicItem): Promise<MediaAsset> {
  const { wavBlob, waveform, beats } = await synthesizeMusicBlob(
    item.synthPreset,
    item.bpm,
    item.duration,
    item.basePitchHz
  );
  const assetId = uid('store-mus');
  await mediaPool.registerBlob(assetId, wavBlob, true);

  return {
    id: assetId,
    name: `${item.title}.wav`,
    type: 'audio',
    mimeType: 'audio/wav',
    size: wavBlob.size,
    duration: item.duration,
    width: 0,
    height: 0,
    waveform,
    beats,
  };
}

export async function generateStoreSfxAsset(item: StoreSfxItem): Promise<MediaAsset> {
  const sampleRate = 44100;
  const dur = Math.max(0.35, item.duration);
  const offline = new OfflineAudioContext(2, Math.floor(sampleRate * dur), sampleRate);

  const noiseBuffer = offline.createBuffer(1, offline.length, sampleRate);
  const nd = noiseBuffer.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  if (item.synthType === 'whoosh' || item.synthType === 'transition' || item.synthType === 'ambient') {
    const src = offline.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = offline.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = item.synthType === 'ambient' ? 1.2 : 3.5;
    filter.frequency.setValueAtTime(item.synthType === 'ambient' ? 420 : 180, 0);
    filter.frequency.exponentialRampToValueAtTime(item.synthType === 'transition' ? 3200 : 1600, dur * 0.5);
    filter.frequency.exponentialRampToValueAtTime(220, dur);

    const g = offline.createGain();
    g.gain.setValueAtTime(0.01, 0);
    g.gain.linearRampToValueAtTime(item.synthType === 'ambient' ? 0.3 : 0.75, dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(offline.destination);
    src.start(0);
  } else if (item.synthType === 'bass' || item.synthType === 'hit' || item.synthType === 'explosion') {
    const osc = offline.createOscillator();
    const g = offline.createGain();
    osc.type = item.synthType === 'hit' ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(item.synthType === 'hit' ? 140 : 110, 0);
    osc.frequency.exponentialRampToValueAtTime(32, dur * 0.9);
    g.gain.setValueAtTime(0.85, 0);
    g.gain.exponentialRampToValueAtTime(0.001, dur);
    osc.connect(g);
    g.connect(offline.destination);
    osc.start(0);

    if (item.synthType === 'explosion' || item.synthType === 'hit') {
      const n = offline.createBufferSource();
      n.buffer = noiseBuffer;
      const lp = offline.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, 0);
      lp.frequency.exponentialRampToValueAtTime(140, dur);
      const ng = offline.createGain();
      ng.gain.setValueAtTime(0.65, 0);
      ng.gain.exponentialRampToValueAtTime(0.001, dur);
      n.connect(lp);
      lp.connect(ng);
      ng.connect(offline.destination);
      n.start(0);
    }
  } else if (item.synthType === 'glitch') {
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * dur;
      const osc = offline.createOscillator();
      const g = offline.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(280 + ((i * 530) % 1900), t);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur / 7);
      osc.connect(g);
      g.connect(offline.destination);
      osc.start(t);
      osc.stop(t + dur / 6);
    }
  } else if (item.synthType === 'shutter') {
    for (const clickT of [0, 0.08]) {
      const n = offline.createBufferSource();
      n.buffer = noiseBuffer;
      const hp = offline.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1800;
      const g = offline.createGain();
      g.gain.setValueAtTime(0.7, clickT);
      g.gain.exponentialRampToValueAtTime(0.001, clickT + 0.045);
      n.connect(hp);
      hp.connect(g);
      g.connect(offline.destination);
      n.start(clickT);
    }
  } else {
    // funny pop boing
    const osc = offline.createOscillator();
    const g = offline.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, 0);
    osc.frequency.exponentialRampToValueAtTime(760, dur * 0.4);
    osc.frequency.exponentialRampToValueAtTime(340, dur);
    g.gain.setValueAtTime(0.6, 0);
    g.gain.exponentialRampToValueAtTime(0.001, dur);
    osc.connect(g);
    g.connect(offline.destination);
    osc.start(0);
  }

  const rendered = await offline.startRendering();
  const wavBlob = encodeWavFromAudioBuffer(rendered);
  return inspectAndImportFile(wavBlob, `${item.title}.wav`);
}

// Parse .cube 3D/1D LUT file
export function parseCubeLut(cubeText: string, name: string): CustomLut {
  const lines = cubeText.split(/\r?\n/);
  let size = 17;
  const table: number[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('LUT_3D_SIZE')) {
      size = Math.max(2, parseInt(line.split(/\s+/)[1] || '17', 10));
      continue;
    }
    if (/^[A-Z_]+/.test(line)) continue;
    const parts = line.split(/\s+/).map(Number);
    if (parts.length >= 3 && parts.slice(0, 3).every((n) => !Number.isNaN(n))) {
      table.push(parts[0], parts[1], parts[2]);
    }
  }

  return {
    id: uid('lut'),
    name: name.replace(/\.cube$/i, ''),
    size,
    table,
  };
}

// Local Motion Video Synthesizer (for AI Image-to-Video & Storyboard Video Generator)
export async function synthesizeMotionVideoClip(options: {
  width: number;
  height: number;
  duration: number;
  imageUrl?: string;
  motionStyle?: 'zoomIn' | 'panLeft' | 'panRight' | 'orbit';
  scenes?: Array<{ caption: string; bgStart: string; bgEnd: string; accentColor: string; motion: string }>;
  promptText?: string;
}): Promise<Blob> {
  const w = options.width;
  const h = options.height;
  const fps = 30;
  const totalFrames = Math.max(30, Math.round(options.duration * fps));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  let img: HTMLImageElement | null = null;
  if (options.imageUrl) {
    img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve) => {
      img!.onload = () => resolve();
      img!.onerror = () => resolve();
      img!.src = options.imageUrl!;
    });
  }

  const stream = canvas.captureStream(fps);
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  const stopped = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
  });

  recorder.start(200);
  const startMs = performance.now();
  const scenes = options.scenes?.length
    ? options.scenes
    : [
        {
          caption: options.promptText?.slice(0, 48) || 'AI Motion Scene',
          bgStart: '#1e1b4b',
          bgEnd: '#09090b',
          accentColor: '#8b5cf6',
          motion: options.motionStyle || 'zoomIn',
        },
      ];

  for (let f = 0; f < totalFrames; f++) {
    const progress = f / Math.max(1, totalFrames - 1);
    const sceneIdx = Math.min(scenes.length - 1, Math.floor(progress * scenes.length));
    const scene = scenes[sceneIdx];
    const localP = (progress * scenes.length) % 1;

    ctx.clearRect(0, 0, w, h);
    if (img && img.naturalWidth > 0) {
      const baseScale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const motion = options.motionStyle || 'zoomIn';
      const zoom =
        motion === 'zoomIn'
          ? 1 + progress * 0.22
          : motion === 'orbit'
          ? 1.12 + Math.sin(progress * Math.PI) * 0.08
          : 1.16;
      const panX =
        motion === 'panLeft'
          ? (0.5 - progress) * w * 0.14
          : motion === 'panRight'
          ? (progress - 0.5) * w * 0.14
          : motion === 'orbit'
          ? Math.sin(progress * Math.PI * 2) * w * 0.05
          : 0;
      const dw = img.naturalWidth * baseScale * zoom;
      const dh = img.naturalHeight * baseScale * zoom;
      ctx.drawImage(img, (w - dw) / 2 + panX, (h - dh) / 2, dw, dh);
    } else {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, scene.bgStart || '#1e1b4b');
      grad.addColorStop(1, scene.bgEnd || '#09090b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Kinetic atmospheric particles
      for (let i = 0; i < 24; i++) {
        const px = ((Math.sin(i * 19.3 + progress * 4) * 0.5 + 0.5) * w);
        const py = (((i / 24) + progress * 0.6) % 1) * h;
        ctx.fillStyle = scene.accentColor || '#8b5cf6';
        ctx.globalAlpha = 0.25 + 0.4 * Math.sin(i + progress * 6);
        ctx.beginPath();
        ctx.arc(px, py, 3 + (i % 4) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (scene.caption) {
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 ${Math.round(w * 0.065)}px 'Outfit', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.globalAlpha = Math.min(1, localP * 3);
        ctx.fillText(scene.caption, w / 2, h / 2, w * 0.84);
        ctx.restore();
      }
    }

    const nextT = startMs + ((f + 1) * 1000) / fps;
    const wait = Math.max(0, nextT - performance.now());
    await new Promise((r) => setTimeout(r, wait));
  }

  recorder.stop();
  return stopped;
}
