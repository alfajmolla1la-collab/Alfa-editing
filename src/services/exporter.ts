import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { ExportProgress, ExportSettings, Project } from '../types/editor';
import {
  evaluateClipSourceTime,
  getExportDimensions,
  getProjectDuration,
  renderFrameToCanvas,
} from './renderEngine';
import { mediaPool } from './storage';

async function loadMediaElementsForProject(project: Project): Promise<Map<string, HTMLVideoElement | HTMLImageElement>> {
  const map = new Map<string, HTMLVideoElement | HTMLImageElement>();

  const neededAssetIds = new Set<string>();
  for (const clip of project.clips) {
    if (clip.assetId && (clip.type === 'video' || clip.type === 'image')) {
      neededAssetIds.add(clip.assetId);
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
          img.onload = () => resolve();
          img.onerror = () => resolve();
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
          video.onloadeddata = () => resolve();
          video.onerror = () => resolve();
          video.src = url;
        });
        map.set(assetId, video);
      }
    })
  );

  return map;
}

function seekVideoElement(video: HTMLVideoElement, targetTime: number): Promise<void> {
  return new Promise((resolve) => {
    const safeTime = Math.max(0, Math.min(Math.max(0, (video.duration || 10) - 0.02), targetTime));
    if (Math.abs(video.currentTime - safeTime) < 0.008 && video.readyState >= 2) {
      resolve();
      return;
    }
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      video.removeEventListener('seeked', done);
      resolve();
    };
    video.addEventListener('seeked', done);
    video.currentTime = safeTime;
    setTimeout(done, 400);
  });
}

async function mixProjectAudio(project: Project, duration: number): Promise<AudioBuffer | null> {
  const trackMap = new Map(project.tracks.map((t) => [t.id, t]));
  const audioClips = project.clips.filter((c) => {
    const track = trackMap.get(c.trackId);
    if (track?.muted || c.muted || c.volume <= 0) return false;
    return (c.type === 'audio' || c.type === 'video') && Boolean(c.assetId);
  });

  if (audioClips.length === 0) return null;

  const sampleRate = 44100;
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

      // Support Reverse Audio when clip.reversed is enabled
      let playBuffer = decoded;
      if (clip.reversed) {
        const rev = offline.createBuffer(decoded.numberOfChannels, decoded.length, decoded.sampleRate);
        for (let c = 0; c < decoded.numberOfChannels; c++) {
          const src = decoded.getChannelData(c);
          const dst = rev.getChannelData(c);
          for (let i = 0; i < src.length; i++) dst[i] = src[src.length - 1 - i];
        }
        playBuffer = rev;
      }

      const source = offline.createBufferSource();
      source.buffer = playBuffer;

      let rate = Math.max(0.1, Math.min(10, clip.speed || 1));
      if (clip.voiceChanger === 'deep') rate *= 0.78;
      else if (clip.voiceChanger === 'chipmunk') rate *= 1.38;
      source.playbackRate.value = rate;

      const gain = offline.createGain();
      const baseVol = Math.max(0, Math.min(2, clip.volume));
      const start = Math.max(0, clip.startTime);
      const end = start + clip.duration;

      gain.gain.setValueAtTime(clip.fadeIn > 0 ? 0.0001 : baseVol, start);
      if (clip.fadeIn > 0) gain.gain.linearRampToValueAtTime(baseVol, Math.min(end, start + clip.fadeIn));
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
      const offset = Math.max(0, Math.min(playBuffer.duration - 0.05, clip.inPoint));
      source.start(start, offset, clip.duration * rate);
      scheduledCount++;
    } catch {
      // Video clip may have no audio track
    }
  }

  if (scheduledCount === 0) return null;
  return offline.startRendering();
}

async function pickSupportedVideoConfig(width: number, height: number, fps: number, bitrate: number): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  const candidates = ['avc1.640034', 'avc1.640033', 'avc1.4d002a', 'avc1.42002a', 'avc1.42001f'];

  for (const hw of ['prefer-hardware', 'no-preference'] as const) {
    for (const codec of candidates) {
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
        if (res.supported) return cfg;
      } catch {
        // try next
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
  const { width: rawW, height: rawH } = getExportDimensions(
    project.aspectRatio,
    settings.resolution,
    settings.customWidth,
    settings.customHeight
  );
  const width = rawW & ~1;
  const height = rawH & ~1;
  const fps = settings.fps;
  const duration = getProjectDuration(project);
  const totalFrames = Math.max(1, Math.ceil(duration * fps));
  const bitrate = settings.bitrateMbps * 1_000_000;

  onProgress({
    phase: 'preparing',
    currentFrame: 0,
    totalFrames,
    percent: 2,
    etaSeconds: 0,
    message: `Preparing ${width}×${height} @ ${fps}fps assets...`,
  });

  const mediaElements = await loadMediaElementsForProject(project);
  if (signal?.aborted) throw new Error('Export cancelled');

  onProgress({
    phase: 'audio',
    currentFrame: 0,
    totalFrames,
    percent: 8,
    etaSeconds: 0,
    message: 'Mixing multi-track audio & DSP...',
  });

  const mixedAudio = await mixProjectAudio(project, duration);
  if (signal?.aborted) throw new Error('Export cancelled');

  const videoConfig = await pickSupportedVideoConfig(width, height, fps, bitrate);

  if (videoConfig) {
    let audioConfig: AudioEncoderConfig | null = null;
    if (mixedAudio && typeof AudioEncoder !== 'undefined') {
      const candidate: AudioEncoderConfig = {
        codec: 'mp4a.40.2',
        numberOfChannels: 2,
        sampleRate: 44100,
        bitrate: 160_000,
      };
      try {
        const support = await AudioEncoder.isConfigSupported(candidate);
        if (support.supported) audioConfig = candidate;
      } catch {
        audioConfig = null;
      }
    }

    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: { codec: 'avc', width, height },
      ...(audioConfig
        ? { audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 44100 } }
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
    videoEncoder.configure(videoConfig);

    if (audioConfig && mixedAudio) {
      const audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: (err) => console.warn('AudioEncoder warning:', err),
      });
      audioEncoder.configure(audioConfig);

      const ch0 = mixedAudio.getChannelData(0);
      const ch1 = mixedAudio.numberOfChannels > 1 ? mixedAudio.getChannelData(1) : ch0;
      const chunkSamples = 1024;
      for (let offset = 0; offset < mixedAudio.length; offset += chunkSamples) {
        const len = Math.min(chunkSamples, mixedAudio.length - offset);
        const planar = new Float32Array(len * 2);
        planar.set(ch0.subarray(offset, offset + len), 0);
        planar.set(ch1.subarray(offset, offset + len), len);

        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate: 44100,
          numberOfFrames: len,
          numberOfChannels: 2,
          timestamp: Math.round((offset / 44100) * 1_000_000),
          data: planar,
        });
        audioEncoder.encode(audioData);
        audioData.close();
      }
      await audioEncoder.flush();
      audioEncoder.close();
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

      const timelineTime = frameIdx / fps;
      const activeVideoClips = project.clips.filter(
        (c) => c.type === 'video' && c.assetId && timelineTime >= c.startTime && timelineTime <= c.startTime + c.duration
      );
      for (const clip of activeVideoClips) {
        const el = clip.assetId ? mediaElements.get(clip.assetId) : undefined;
        if (el instanceof HTMLVideoElement) {
          await seekVideoElement(el, evaluateClipSourceTime(clip, timelineTime));
        }
      }

      renderFrameToCanvas(ctx, project, timelineTime, mediaElements, width, height, null);

      const frame = new VideoFrame(canvas, {
        timestamp: Math.round((frameIdx / fps) * 1_000_000),
        duration: Math.round((1 / fps) * 1_000_000),
      });

      while (videoEncoder.encodeQueueSize > 8) {
        await new Promise((r) => setTimeout(r, 12));
      }

      videoEncoder.encode(frame, { keyFrame: frameIdx % (fps * 2) === 0 });
      frame.close();

      if (frameIdx % 4 === 0 || frameIdx === totalFrames - 1) {
        const elapsedSec = (performance.now() - startTimeMs) / 1000;
        const rate = (frameIdx + 1) / Math.max(0.1, elapsedSec);
        const eta = Math.max(0, Math.round((totalFrames - frameIdx - 1) / rate));
        const pct = 12 + Math.round(((frameIdx + 1) / totalFrames) * 82);
        onProgress({
          phase: 'video',
          currentFrame: frameIdx + 1,
          totalFrames,
          percent: Math.min(94, pct),
          etaSeconds: eta,
          message: `Rendering frame ${frameIdx + 1} / ${totalFrames}`,
        });
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    onProgress({
      phase: 'muxing',
      currentFrame: totalFrames,
      totalFrames,
      percent: 96,
      etaSeconds: 0,
      message: 'Finalizing MP4 container...',
    });

    await videoEncoder.flush();
    videoEncoder.close();
    muxer.finalize();

    onProgress({
      phase: 'done',
      currentFrame: totalFrames,
      totalFrames,
      percent: 100,
      etaSeconds: 0,
      message: 'MP4 export complete!',
    });

    return new Blob([target.buffer], { type: 'video/mp4' });
  }

  // Fallback for browsers without WebCodecs VideoEncoder
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const stream = canvas.captureStream(fps);

  let audioCtx: AudioContext | null = null;
  if (mixedAudio) {
    audioCtx = new AudioContext();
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
    recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
  });

  recorder.start(250);
  const start = performance.now();
  for (let i = 0; i < totalFrames; i++) {
    if (signal?.aborted) {
      recorder.stop();
      if (audioCtx) await audioCtx.close();
      throw new Error('Export cancelled');
    }
    const t = i / fps;
    const activeVideos = project.clips.filter(
      (c) => c.type === 'video' && c.assetId && t >= c.startTime && t <= c.startTime + c.duration
    );
    for (const clip of activeVideos) {
      const el = clip.assetId ? mediaElements.get(clip.assetId) : undefined;
      if (el instanceof HTMLVideoElement) await seekVideoElement(el, evaluateClipSourceTime(clip, t));
    }
    renderFrameToCanvas(ctx, project, t, mediaElements, width, height, null);
    onProgress({
      phase: 'video',
      currentFrame: i + 1,
      totalFrames,
      percent: 12 + Math.round(((i + 1) / totalFrames) * 84),
      etaSeconds: Math.max(0, Math.round(duration - t)),
      message: `Encoding frame ${i + 1} / ${totalFrames}`,
    });
    const wait = Math.max(0, start + ((i + 1) * 1000) / fps - performance.now());
    await new Promise((r) => setTimeout(r, wait));
  }
  recorder.stop();
  if (audioCtx) await audioCtx.close();
  const rawBlob = await stopped;
  onProgress({ phase: 'done', currentFrame: totalFrames, totalFrames, percent: 100, etaSeconds: 0, message: 'Export complete!' });
  return rawBlob;
}
