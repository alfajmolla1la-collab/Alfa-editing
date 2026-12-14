import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { ExportProgress, ExportSettings, Project } from '../types/editor';
import { setExportKeepScreenOn } from './nativeGallery';
import {
  evaluateClipSourceTime,
  getExportDimensions,
  getPreviewDimensions,
  getProjectDuration,
  renderFrameToCanvas,
} from './renderEngine';
import { mediaPool } from './storage';

function yieldToEventLoop(): Promise<void> {
  if (typeof document !== 'undefined' && document.hidden) {
    return new Promise((r) => setTimeout(r, 4));
  }
  if (typeof MessageChannel !== 'undefined') {
    return new Promise((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => resolve();
      channel.port2.postMessage(null);
    });
  }
  return new Promise((r) => setTimeout(r, 0));
}

async function loadMediaElementsForProject(
  project: Project
): Promise<Map<string, HTMLVideoElement | HTMLImageElement>> {
  const map = new Map<string, HTMLVideoElement | HTMLImageElement>();

  const neededAssetIds = new Set<string>();
  for (const clip of project.clips) {
    if (clip.assetId && (clip.type === 'video' || clip.type === 'image')) {
      neededAssetIds.add(clip.assetId);
    }
    if (clip.effectLayer?.effectPhotoAssetId) {
      neededAssetIds.add(clip.effectLayer.effectPhotoAssetId);
    }
  }

  await Promise.all(
    Array.from(neededAssetIds).map(async (assetId) => {
      const asset = project.assets[assetId];
      if (!asset) return;
      const url = await mediaPool.resolveAssetUrl(assetId, asset.staticUrl);
      if (!url) return;

      if (asset.type === 'image') {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 4000);
          img.onload = () => {
            clearTimeout(timer);
            resolve();
          };
          img.onerror = () => {
            clearTimeout(timer);
            resolve();
          };
          img.src = url;
        });
        map.set(assetId, img);
      } else if (asset.type === 'video') {
        const video = document.createElement('video');
        video.crossOrigin = 'anonymous';
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        await new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve();
          };
          const timer = setTimeout(finish, 5000);
          video.oncanplay = finish;
          video.onloadeddata = () => {
            if (video.readyState >= 2) finish();
          };
          video.onerror = finish;
          video.src = url;
          video.load();
        });
        map.set(assetId, video);
      }
    })
  );

  return map;
}

function disposeMediaElements(map: Map<string, HTMLVideoElement | HTMLImageElement>): void {
  for (const el of map.values()) {
    if (el instanceof HTMLVideoElement) {
      try {
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch {
        // ignore cleanup
      }
    }
  }
  map.clear();
}

async function seekVideoElement(video: HTMLVideoElement, targetTime: number): Promise<void> {
  const maxDur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;
  const safeTime = Math.max(0, Math.min(Math.max(0, maxDur - 0.02), targetTime));

  if (Math.abs(video.currentTime - safeTime) < 0.008 && video.readyState >= 2 && video.videoWidth > 0) {
    return;
  }

  await new Promise<void>((resolve) => {
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timeoutId);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('canplay', onSeeked);
      resolve();
    };
    const onSeeked = () => {
      const rvfc = (video as unknown as {
        requestVideoFrameCallback?: (cb: () => void) => number;
      }).requestVideoFrameCallback;
      if (typeof rvfc === 'function' && video.readyState < 2) {
        try {
          rvfc.call(video, done);
          return;
        } catch {
          // fall through
        }
      }
      done();
    };
    const timeoutId = setTimeout(done, 1500);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('canplay', onSeeked);
    try {
      video.currentTime = safeTime;
    } catch {
      done();
    }
  });
}

/**
 * Renders a representative frame of the project's timeline (for CapCut Export preview & complete card).
 */
export async function renderExportPreviewThumbnail(
  project: Project,
  previewTime = 0,
  smartHdr = false
): Promise<string | null> {
  if (typeof document === 'undefined' || project.clips.length === 0) return null;
  const mediaElements = await loadMediaElementsForProject(project);
  try {
    const dims = getPreviewDimensions(project.aspectRatio, project.customWidth, project.customHeight);
    const maxPreview = 480;
    const scale = Math.min(1, maxPreview / Math.max(dims.width, dims.height));
    const w = Math.max(120, Math.round(dims.width * scale) & ~1);
    const h = Math.max(120, Math.round(dims.height * scale) & ~1);

    const activeVideos = project.clips.filter(
      (c) =>
        c.type === 'video' &&
        c.assetId &&
        previewTime >= c.startTime &&
        previewTime <= c.startTime + c.duration
    );
    for (const clip of activeVideos) {
      const el = clip.assetId ? mediaElements.get(clip.assetId) : undefined;
      if (el instanceof HTMLVideoElement) {
        await seekVideoElement(el, evaluateClipSourceTime(clip, previewTime));
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    renderFrameToCanvas(ctx, project, previewTime, mediaElements, w, h, null, smartHdr);
    return canvas.toDataURL('image/jpeg', 0.85);
  } catch {
    return project.thumbnail || null;
  } finally {
    disposeMediaElements(mediaElements);
  }
}

async function mixProjectAudio(
  project: Project,
  duration: number,
  sampleRate: number
): Promise<AudioBuffer | null> {
  const trackMap = new Map(project.tracks.map((t) => [t.id, t]));
  const anySolo = project.tracks.some((t) => t.solo);
  const audioClips = project.clips.filter((c) => {
    const track = trackMap.get(c.trackId);
    const mutedBySolo = anySolo && !track?.solo;
    if (track?.muted || mutedBySolo || c.muted || c.volume <= 0) return false;
    return (c.type === 'audio' || c.type === 'video') && Boolean(c.assetId);
  });

  if (audioClips.length === 0) return null;

  const totalSamples = Math.max(sampleRate, Math.ceil(duration * sampleRate));
  const offline = new OfflineAudioContext(2, totalSamples, sampleRate);
  let scheduledCount = 0;

  for (const clip of audioClips) {
    if (!clip.assetId) continue;
    const asset = project.assets[clip.assetId];
    if (!asset) continue;
    try {
      const blob = await mediaPool.resolveBlob(clip.assetId, asset.staticUrl);
      if (!blob) continue;
      const arr = await blob.arrayBuffer();
      const decoded = await offline.decodeAudioData(arr.slice(0));

      let playBuffer = decoded;
      if (clip.reversed) {
        const rev = offline.createBuffer(
          decoded.numberOfChannels,
          decoded.length,
          decoded.sampleRate
        );
        for (let c = 0; c < decoded.numberOfChannels; c++) {
          const src = decoded.getChannelData(c);
          const dst = rev.getChannelData(c);
          for (let i = 0; i < src.length; i++) dst[i] = src[src.length - 1 - i];
        }
        playBuffer = rev;
      }

      const source = offline.createBufferSource();
      source.buffer = playBuffer;

      let rate = Math.max(0.25, Math.min(4, clip.speed || 1));
      if (clip.voiceChanger === 'deep') rate = Math.max(0.5, rate * 0.78);
      else if (clip.voiceChanger === 'chipmunk') rate = Math.min(3.5, rate * 1.38);
      source.playbackRate.value = rate;

      const gain = offline.createGain();
      const baseVol = Math.max(0, Math.min(2, clip.volume));
      const start = Math.max(0, clip.startTime);
      const end = start + clip.duration;

      gain.gain.setValueAtTime(clip.fadeIn > 0 ? 0.0001 : baseVol, start);
      if (clip.fadeIn > 0) {
        gain.gain.linearRampToValueAtTime(baseVol, Math.min(end, start + clip.fadeIn));
      }
      if (clip.fadeOut > 0 && end - clip.fadeOut > start) {
        gain.gain.setValueAtTime(baseVol, end - clip.fadeOut);
        gain.gain.linearRampToValueAtTime(0.0001, end);
      }

      let tail: AudioNode = source;
      if ((clip.noiseReduction ?? 0) > 0) {
        const hp = offline.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 95;
        tail.connect(hp);
        tail = hp;
      }
      if (clip.voiceChanger === 'radio') {
        const bp = offline.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1400;
        bp.Q.value = 1.6;
        tail.connect(bp);
        tail = bp;
      } else if (clip.voiceChanger === 'robot') {
        const lp = offline.createBiquadFilter();
        lp.type = 'peaking';
        lp.frequency.value = 900;
        lp.Q.value = 6;
        lp.gain.value = 10;
        tail.connect(lp);
        tail = lp;
      }

      tail.connect(gain);
      gain.connect(offline.destination);

      const maxOffset = Math.max(0, playBuffer.duration - 0.02);
      const offset = clip.reversed
        ? Math.max(0, Math.min(maxOffset, playBuffer.duration - clip.outPoint))
        : Math.max(0, Math.min(maxOffset, clip.inPoint));
      const bufferSpan = Math.max(0.02, Math.min(playBuffer.duration - offset, clip.duration * rate));
      source.start(start, offset, bufferSpan);
      scheduledCount++;
    } catch {
      // Video clip may contain no audio track
    }
  }

  if (scheduledCount === 0) return null;
  return offline.startRendering();
}

async function pickSupportedVideoConfig(
  width: number,
  height: number,
  fps: number,
  bitrate: number,
  preferredCodec: 'h264' | 'h265' = 'h264'
): Promise<{ config: VideoEncoderConfig; muxCodec: 'avc' | 'hevc' } | null> {
  if (typeof VideoEncoder === 'undefined') return null;

  const h265Candidates = ['hev1.1.6.L120.90', 'hvc1.1.6.L120.90', 'hev1.1.6.L150.90', 'hev1.2.4.L120.90'];
  const h264Candidates = ['avc1.640034', 'avc1.640033', 'avc1.4d002a', 'avc1.42002a', 'avc1.42001f'];

  const order: Array<{ list: string[]; muxCodec: 'avc' | 'hevc' }> =
    preferredCodec === 'h265'
      ? [
          { list: h265Candidates, muxCodec: 'hevc' },
          { list: h264Candidates, muxCodec: 'avc' },
        ]
      : [{ list: h264Candidates, muxCodec: 'avc' }];

  for (const group of order) {
    for (const hw of ['prefer-hardware', 'no-preference'] as const) {
      for (const codec of group.list) {
        const cfg: VideoEncoderConfig = {
          codec,
          width,
          height,
          bitrate,
          framerate: fps,
          hardwareAcceleration: hw,
        };
        try {
          const res = await VideoEncoder.isConfigSupported(cfg);
          if (res.supported) return { config: cfg, muxCodec: group.muxCodec };
        } catch {
          // try next codec profile
        }
      }
    }
  }
  return null;
}

export async function exportProjectToMp4(
  project: Project,
  settings: ExportSettings,
  onProgress: (p: ExportProgress) => void,
  signal?: AbortSignal
): Promise<Blob> {
  const primaryVideoClip = project.clips.find((c) => c.type === 'video' && c.assetId);
  const primaryAsset = primaryVideoClip?.assetId ? project.assets[primaryVideoClip.assetId] : undefined;
  const origW = settings.resolution === 'original' ? primaryAsset?.width || project.customWidth : settings.customWidth;
  const origH = settings.resolution === 'original' ? primaryAsset?.height || project.customHeight : settings.customHeight;

  const { width: rawW, height: rawH } = getExportDimensions(
    project.aspectRatio,
    settings.resolution,
    origW,
    origH,
    project.customWidth,
    project.customHeight
  );
  const width = Math.max(256, rawW & ~1);
  const height = Math.max(256, rawH & ~1);
  const fps = settings.fps;
  const duration = getProjectDuration(project);
  const totalFrames = Math.max(1, Math.ceil(duration * fps));
  const bitrate = settings.bitrateMbps * 1_000_000;
  const smartHdr = Boolean(settings.smartHdr);

  let wakeLockSentinel: { release?: () => Promise<void> } | null = null;
  try {
    const wl = (navigator as unknown as {
      wakeLock?: { request: (type: 'screen') => Promise<{ release?: () => Promise<void> }> };
    }).wakeLock;
    if (wl?.request) {
      wakeLockSentinel = await wl.request('screen').catch(() => null);
    }
  } catch {
    // ignore wake lock denial
  }
  await setExportKeepScreenOn(true);

  const mediaElements = await loadMediaElementsForProject(project);

  try {
    onProgress({
      phase: 'preparing',
      currentFrame: 0,
      totalFrames,
      percent: 3,
      etaSeconds: Math.max(1, Math.round(totalFrames / Math.max(12, fps))),
      message: `Preparing ${width}×${height} @ ${fps}fps...`,
    });

    if (signal?.aborted) throw new Error('Export cancelled');

    onProgress({
      phase: 'audio',
      currentFrame: 0,
      totalFrames,
      percent: 8,
      etaSeconds: Math.max(1, Math.round(totalFrames / Math.max(12, fps))),
      message: 'Mixing AAC multi-track audio...',
    });

    const audioSampleRate = 48000;
    const mixedAudio = await mixProjectAudio(project, duration, audioSampleRate);
    if (signal?.aborted) throw new Error('Export cancelled');

    const picked = await pickSupportedVideoConfig(
      width,
      height,
      fps,
      bitrate,
      settings.codec ?? 'h264'
    );

    if (picked) {
      let audioConfig: AudioEncoderConfig | null = null;
      if (mixedAudio && typeof AudioEncoder !== 'undefined') {
        for (const sr of [48000, 44100]) {
          if (audioSampleRate !== sr && sr === 44100) continue;
          const candidate: AudioEncoderConfig = {
            codec: 'mp4a.40.2',
            numberOfChannels: 2,
            sampleRate: sr,
            bitrate: 192_000,
          };
          try {
            const support = await AudioEncoder.isConfigSupported(candidate);
            if (support.supported) {
              audioConfig = candidate;
              break;
            }
          } catch {
            // try fallback
          }
        }
      }

      const target = new ArrayBufferTarget();
      const muxer = new Muxer({
        target,
        video: { codec: picked.muxCodec, width, height },
        ...(audioConfig
          ? { audio: { codec: 'aac', numberOfChannels: 2, sampleRate: audioConfig.sampleRate } }
          : {}),
        fastStart: 'in-memory',
        firstTimestampBehavior: 'offset',
      });

      let encoderError: Error | null = null;
      const videoEncoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: (err) => {
          encoderError = err instanceof Error ? err : new Error(String(err));
        },
      });
      videoEncoder.configure(picked.config);

      if (audioConfig && mixedAudio) {
        try {
          const audioEncoder = new AudioEncoder({
            output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
            error: (err) => console.warn('AudioEncoder warning:', err),
          });
          audioEncoder.configure(audioConfig);

          const ch0 = mixedAudio.getChannelData(0);
          const ch1 = mixedAudio.numberOfChannels > 1 ? mixedAudio.getChannelData(1) : ch0;
          const chunkSamples = 1024;
          for (let offset = 0; offset < mixedAudio.length; offset += chunkSamples) {
            if (signal?.aborted) {
              audioEncoder.close();
              videoEncoder.close();
              throw new Error('Export cancelled');
            }
            const len = Math.min(chunkSamples, mixedAudio.length - offset);
            const planar = new Float32Array(len * 2);
            planar.set(ch0.subarray(offset, offset + len), 0);
            planar.set(ch1.subarray(offset, offset + len), len);

            const audioData = new AudioData({
              format: 'f32-planar',
              sampleRate: audioConfig.sampleRate,
              numberOfFrames: len,
              numberOfChannels: 2,
              timestamp: Math.round((offset / audioConfig.sampleRate) * 1_000_000),
              data: planar,
            });
            try {
              audioEncoder.encode(audioData);
            } finally {
              audioData.close();
            }
          }
          await audioEncoder.flush();
          audioEncoder.close();
        } catch (audioErr) {
          if (audioErr instanceof Error && audioErr.message === 'Export cancelled') {
            throw audioErr;
          }
          console.warn('Skipping AAC audio encoding fallback:', audioErr);
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) throw new Error('Canvas 2D context unavailable');

      const startTimeMs = performance.now();

      for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
        if (signal?.aborted) {
          videoEncoder.close();
          throw new Error('Export cancelled');
        }
        if (encoderError) throw encoderError;

        const timelineTime = Math.min(duration, frameIdx / fps);
        const activeVideoClips = project.clips.filter(
          (c) =>
            c.type === 'video' &&
            c.assetId &&
            timelineTime >= c.startTime &&
            timelineTime <= c.startTime + c.duration
        );
        for (const clip of activeVideoClips) {
          const el = clip.assetId ? mediaElements.get(clip.assetId) : undefined;
          if (el instanceof HTMLVideoElement) {
            await seekVideoElement(el, evaluateClipSourceTime(clip, timelineTime));
          }
        }

        renderFrameToCanvas(ctx, project, timelineTime, mediaElements, width, height, null, smartHdr);

        while (videoEncoder.encodeQueueSize > 4) {
          if (signal?.aborted) {
            videoEncoder.close();
            throw new Error('Export cancelled');
          }
          await yieldToEventLoop();
        }

        const frame = new VideoFrame(canvas, {
          timestamp: Math.round((frameIdx / fps) * 1_000_000),
          duration: Math.round((1 / fps) * 1_000_000),
        });
        try {
          videoEncoder.encode(frame, { keyFrame: frameIdx % (fps * 2) === 0 });
        } finally {
          frame.close();
        }

        if (frameIdx % 3 === 0 || frameIdx === totalFrames - 1) {
          const elapsedSec = (performance.now() - startTimeMs) / 1000;
          const rate = (frameIdx + 1) / Math.max(0.1, elapsedSec);
          const eta = Math.max(0, Math.round((totalFrames - frameIdx - 1) / rate));
          const pct = 12 + Math.round(((frameIdx + 1) / totalFrames) * 80);
          onProgress({
            phase: 'video',
            currentFrame: frameIdx + 1,
            totalFrames,
            percent: Math.min(92, pct),
            etaSeconds: eta,
            message: `Exporting video (${picked.muxCodec === 'hevc' ? 'H.265' : 'H.264'})...`,
          });
          await yieldToEventLoop();
        }
      }

      onProgress({
        phase: 'muxing',
        currentFrame: totalFrames,
        totalFrames,
        percent: 94,
        etaSeconds: 1,
        message: 'Packaging MP4 container...',
      });

      await videoEncoder.flush();
      videoEncoder.close();
      muxer.finalize();

      return new Blob([target.buffer], { type: 'video/mp4' });
    }

    // Fallback for WebViews/browsers without WebCodecs VideoEncoder
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false })!;
    const stream = canvas.captureStream(fps);

    let audioCtx: AudioContext | null = null;
    if (mixedAudio) {
      audioCtx = new AudioContext({ sampleRate: 48000 });
      const dest = audioCtx.createMediaStreamDestination();
      const src = audioCtx.createBufferSource();
      src.buffer = mixedAudio;
      src.connect(dest);
      src.start(0);
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    }

    const mime = MediaRecorder.isTypeSupported('video/mp4') ? 'video/mp4' : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bitrate });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    const stopped = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/mp4' }));
    });

    recorder.start(250);
    const start = performance.now();
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) {
        recorder.stop();
        if (audioCtx) await audioCtx.close();
        throw new Error('Export cancelled');
      }
      const t = Math.min(duration, i / fps);
      const activeVideos = project.clips.filter(
        (c) => c.type === 'video' && c.assetId && t >= c.startTime && t <= c.startTime + c.duration
      );
      for (const clip of activeVideos) {
        const el = clip.assetId ? mediaElements.get(clip.assetId) : undefined;
        if (el instanceof HTMLVideoElement) await seekVideoElement(el, evaluateClipSourceTime(clip, t));
      }
      renderFrameToCanvas(ctx, project, t, mediaElements, width, height, null, smartHdr);
      onProgress({
        phase: 'video',
        currentFrame: i + 1,
        totalFrames,
        percent: 12 + Math.round(((i + 1) / totalFrames) * 80),
        etaSeconds: Math.max(0, Math.round(duration - t)),
        message: `Encoding frame ${i + 1} / ${totalFrames}`,
      });
      const wait = Math.max(0, start + ((i + 1) * 1000) / fps - performance.now());
      await new Promise((r) => setTimeout(r, wait));
    }
    recorder.stop();
    if (audioCtx) await audioCtx.close();
    return await stopped;
  } finally {
    disposeMediaElements(mediaElements);
    await setExportKeepScreenOn(false);
    try {
      await wakeLockSentinel?.release?.();
    } catch {
      // ignore
    }
  }
}
