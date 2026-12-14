import { DEFAULT_COLOR_GRADE, FILTER_PRESETS } from '../data/presets';
import { findLaserPreset } from '../data/laserPresets';
import {
  AspectRatio,
  ClipAnimationSlotConfig,
  CustomLut,
  ExportResolution,
  LaserBeamConfig,
  MaskConfig,
  Project,
  TimelineClip,
  TrackedGlowOverlay,
  TrackingTrack,
} from '../types/editor';
import { computeAnimatedGlowParams, gpuGlowEngine } from './gpuGlow';
import { evaluateEffectIntensityAtTime, findEffectPreset, gpuEffectsEngine } from './gpuEffects';

export function getExportDimensions(
  aspectRatio: AspectRatio,
  resolution: ExportResolution,
  customW?: number,
  customH?: number,
  projectCustomW?: number,
  projectCustomH?: number
): { width: number; height: number } {
  if (resolution === 'custom' && customW && customH) {
    return {
      width: Math.max(256, Math.min(4096, Math.round(customW) & ~1)),
      height: Math.max(256, Math.min(4096, Math.round(customH) & ~1)),
    };
  }
  if (resolution === 'original' && customW && customH) {
    return {
      width: Math.max(256, Math.min(4096, Math.round(customW) & ~1)),
      height: Math.max(256, Math.min(4096, Math.round(customH) & ~1)),
    };
  }
  const shortSide =
    resolution === '480p'
      ? 480
      : resolution === '720p'
      ? 720
      : resolution === '1080p'
      ? 1080
      : resolution === '2k'
      ? 1440
      : resolution === 'original'
      ? 1080
      : 2160;

  switch (aspectRatio) {
    case '9:16':
      return { width: shortSide, height: Math.round((shortSide * 16) / 9) & ~1 };
    case '16:9':
      return { width: Math.round((shortSide * 16) / 9) & ~1, height: shortSide };
    case '1:1':
      return { width: shortSide, height: shortSide };
    case '4:5':
      return { width: shortSide, height: Math.round((shortSide * 5) / 4) & ~1 };
    case 'custom': {
      const cw = Math.max(64, projectCustomW || customW || 1080);
      const ch = Math.max(64, projectCustomH || customH || 1350);
      const ratio = cw / ch;
      if (cw >= ch) {
        return { width: Math.round(shortSide * ratio) & ~1, height: shortSide };
      }
      return { width: shortSide, height: Math.round(shortSide / ratio) & ~1 };
    }
  }
}

export function getPreviewDimensions(
  aspectRatio: AspectRatio,
  customW?: number,
  customH?: number
): { width: number; height: number } {
  switch (aspectRatio) {
    case '9:16':
      return { width: 540, height: 960 };
    case '16:9':
      return { width: 960, height: 540 };
    case '1:1':
      return { width: 720, height: 720 };
    case '4:5':
      return { width: 640, height: 800 };
    case 'custom': {
      const cw = Math.max(64, customW || 1080);
      const ch = Math.max(64, customH || 1350);
      const maxDim = 960;
      const scale = Math.min(maxDim / Math.max(cw, ch), 960 / Math.max(cw, ch));
      const w = Math.max(240, Math.round(cw * scale) & ~1);
      const h = Math.max(240, Math.round(ch * scale) & ~1);
      return { width: w, height: h };
    }
  }
}

export function getProjectDuration(project: Project): number {
  let maxEnd = 0;
  for (const clip of project.clips) {
    const end = clip.startTime + clip.duration;
    if (end > maxEnd) maxEnd = end;
  }
  return Math.max(0.5, maxEnd);
}

export function formatTimecode(seconds: number, fps = 30): string {
  const safe = Math.max(0, seconds);
  const safeFps = Math.max(1, Math.round(fps || 30));
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe % 1) * safeFps) % safeFps;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(frames).padStart(2, '0')}`;
}

export function evaluateClipSourceTime(clip: TimelineClip, timelineTime: number): number {
  const localT = Math.max(0, Math.min(clip.duration, timelineTime - clip.startTime));
  const u = clip.duration > 0 ? localT / clip.duration : 0;

  let progress = u;
  switch (clip.speedCurve) {
    case 'slowmo':
      progress = u - 0.14 * Math.sin(Math.PI * 2 * u);
      break;
    case 'bullet':
      progress = u < 0.35 ? u * 1.6 : u < 0.7 ? 0.56 + (u - 0.35) * 0.25 : 0.6475 + (u - 0.7) * 1.175;
      break;
    case 'hyperlapse':
      progress = Math.pow(u, 1.35);
      break;
    case 'flash':
      progress = 1 - Math.pow(1 - u, 2.2);
      break;
    default:
      progress = u;
  }

  const maxSource = Math.max(0.05, clip.sourceDuration || clip.outPoint || 5);
  const span = Math.max(0.05, (clip.outPoint - clip.inPoint) || clip.duration * clip.speed);
  const mapped = clip.reversed
    ? clip.outPoint - progress * span
    : clip.inPoint + progress * clip.duration * clip.speed;
  return Math.max(0, Math.min(maxSource - 0.01, Math.abs(mapped) % maxSource));
}

function applyEasing(t: number, easing: 'linear' | 'easeInOut' | 'spring'): number {
  const clamped = Math.max(0, Math.min(1, t));
  if (easing === 'easeInOut') {
    return clamped < 0.5 ? 2 * clamped * clamped : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
  }
  if (easing === 'spring') {
    const c4 = (2 * Math.PI) / 3;
    if (clamped === 0 || clamped === 1) return clamped;
    return Math.pow(2, -8 * clamped) * Math.sin((clamped * 10 - 0.75) * c4) + 1;
  }
  return clamped;
}

export function evaluateKeyframes(clip: TimelineClip, localTime: number) {
  const base = {
    x: clip.transform.x,
    y: clip.transform.y,
    scale: clip.transform.scale,
    rotation: clip.transform.rotation,
    opacity: clip.opacity,
  };

  if (!clip.keyframes || clip.keyframes.length === 0) return base;

  const sorted = [...clip.keyframes].sort((a, b) => a.time - b.time);
  if (localTime <= sorted[0].time) {
    return {
      x: sorted[0].x,
      y: sorted[0].y,
      scale: sorted[0].scale,
      rotation: sorted[0].rotation,
      opacity: sorted[0].opacity,
    };
  }
  const last = sorted[sorted.length - 1];
  if (localTime >= last.time) {
    return {
      x: last.x,
      y: last.y,
      scale: last.scale,
      rotation: last.rotation,
      opacity: last.opacity,
    };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const k1 = sorted[i];
    const k2 = sorted[i + 1];
    if (localTime >= k1.time && localTime <= k2.time) {
      const span = Math.max(0.0001, k2.time - k1.time);
      const t = applyEasing((localTime - k1.time) / span, k2.easing);
      return {
        x: k1.x + (k2.x - k1.x) * t,
        y: k1.y + (k2.y - k1.y) * t,
        scale: k1.scale + (k2.scale - k1.scale) * t,
        rotation: k1.rotation + (k2.rotation - k1.rotation) * t,
        opacity: k1.opacity + (k2.opacity - k1.opacity) * t,
      };
    }
  }

  return base;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full || '00ff00', 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;
let cutoutScratchCanvas: HTMLCanvasElement | null = null;
let cutoutScratchCtx: CanvasRenderingContext2D | null = null;
let glowLayerCanvas: HTMLCanvasElement | null = null;
let glowLayerCtx: CanvasRenderingContext2D | null = null;
let fxLayerCanvas: HTMLCanvasElement | null = null;
let fxLayerCtx: CanvasRenderingContext2D | null = null;
let beforeAfterCanvas: HTMLCanvasElement | null = null;
let beforeAfterCtx: CanvasRenderingContext2D | null = null;
let maskContentCanvas: HTMLCanvasElement | null = null;
let maskContentCtx: CanvasRenderingContext2D | null = null;
let maskAlphaCanvas: HTMLCanvasElement | null = null;
let maskAlphaCtx: CanvasRenderingContext2D | null = null;
const backdropImageCache = new Map<string, HTMLImageElement>();

function resolveBackdropImage(url?: string): HTMLImageElement | null {
  if (!url) return null;
  let img = backdropImageCache.get(url);
  if (!img) {
    img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;
    backdropImageCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function getCutoutScratch(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  if (!cutoutScratchCanvas) {
    cutoutScratchCanvas = document.createElement('canvas');
    cutoutScratchCtx = cutoutScratchCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (cutoutScratchCanvas.width !== w || cutoutScratchCanvas.height !== h) {
    cutoutScratchCanvas.width = w;
    cutoutScratchCanvas.height = h;
  }
  return { canvas: cutoutScratchCanvas, ctx: cutoutScratchCtx! };
}

interface ClipAnimationEval {
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  opacity: number;
  blurPx: number;
  glitchAmt: number;
}

function applySlotAnimation(
  slot: ClipAnimationSlotConfig | undefined,
  phase: 'in' | 'out' | 'loop',
  localTime: number,
  clipDur: number,
  w: number,
  h: number,
  acc: ClipAnimationEval
) {
  if (!slot || slot.presetId === 'none') return;
  const spd = Math.max(0.2, slot.speed || 1);
  const dur = Math.max(0.15, (slot.duration || 0.6) / spd);
  const amp = Math.max(0, Math.min(1.5, (slot.intensity ?? 75) / 100));

  let p = 1; // 0->1 for 'in'/'out'
  if (phase === 'in') {
    if (localTime > dur) return;
    p = Math.max(0, Math.min(1, localTime / dur));
  } else if (phase === 'out') {
    const startOut = Math.max(0, clipDur - dur);
    if (localTime < startOut) return;
    p = Math.max(0, Math.min(1, (localTime - startOut) / dur));
  } else {
    p = Math.max(0, Math.min(1, (localTime * spd) / Math.max(0.4, clipDur)));
  }

  const easeOut = 1 - Math.pow(1 - p, 3);
  const easeIn = p * p * p;
  const dir = slot.direction || 'auto';
  const dirVec =
    dir === 'left'
      ? { x: -1, y: 0 }
      : dir === 'right'
      ? { x: 1, y: 0 }
      : dir === 'up'
      ? { x: 0, y: -1 }
      : dir === 'down'
      ? { x: 0, y: 1 }
      : null;

  const tProg = phase === 'out' ? 1 - easeIn : easeOut;

  switch (slot.presetId) {
    case 'fade-in':
      acc.opacity *= phase === 'out' ? 1 - p : p;
      break;
    case 'fade-out':
      acc.opacity *= phase === 'in' ? 1 - p : 1 - easeIn;
      break;
    case 'zoom-in': {
      const s = phase === 'out' ? 1 + easeIn * 0.45 * amp : 1 - (1 - easeOut) * 0.45 * amp;
      acc.scaleX *= s;
      acc.scaleY *= s;
      if (phase === 'in') acc.opacity *= Math.min(1, p * 1.4);
      break;
    }
    case 'zoom-out': {
      const s = phase === 'out' ? Math.max(0.25, 1 - easeIn * 0.65 * amp) : 1 + (1 - easeOut) * 0.55 * amp;
      acc.scaleX *= s;
      acc.scaleY *= s;
      if (phase === 'out') acc.opacity *= 1 - easeIn;
      break;
    }
    case 'slide-left': {
      const amt = (phase === 'out' ? -easeIn : 1 - easeOut) * w * amp;
      acc.offsetX += dirVec ? dirVec.x * Math.abs(amt) : amt;
      acc.offsetY += dirVec ? dirVec.y * Math.abs(amt) : 0;
      break;
    }
    case 'slide-right': {
      const amt = (phase === 'out' ? easeIn : -(1 - easeOut)) * w * amp;
      acc.offsetX += dirVec ? dirVec.x * Math.abs(amt) : amt;
      acc.offsetY += dirVec ? dirVec.y * Math.abs(amt) : 0;
      break;
    }
    case 'slide-up': {
      const amt = (phase === 'out' ? -easeIn : 1 - easeOut) * h * amp;
      acc.offsetY += dirVec ? dirVec.y * Math.abs(amt) : amt;
      acc.offsetX += dirVec ? dirVec.x * Math.abs(amt) : 0;
      break;
    }
    case 'slide-down': {
      const amt = (phase === 'out' ? easeIn : -(1 - easeOut)) * h * amp;
      acc.offsetY += dirVec ? dirVec.y * Math.abs(amt) : amt;
      acc.offsetX += dirVec ? dirVec.x * Math.abs(amt) : 0;
      break;
    }
    case 'rotate':
      acc.rotation += (phase === 'loop' ? Math.sin(localTime * 3 * spd) * 14 : (1 - tProg) * 35) * amp;
      break;
    case 'spin':
      acc.rotation += (phase === 'loop' ? localTime * 180 * spd : (1 - tProg) * 360) * amp;
      acc.scaleX *= phase === 'loop' ? 1 : 0.72 + 0.28 * tProg;
      acc.scaleY *= phase === 'loop' ? 1 : 0.72 + 0.28 * tProg;
      break;
    case 'bounce': {
      const b =
        phase === 'loop'
          ? Math.abs(Math.sin(localTime * 4.5 * spd)) * 0.16
          : Math.sin(p * Math.PI * 3) * (1 - p) * 0.28;
      acc.offsetY -= b * h * 0.35 * amp;
      acc.scaleX *= 1 + b * 0.4 * amp;
      acc.scaleY *= 1 + b * 0.4 * amp;
      break;
    }
    case 'shake': {
      const env = phase === 'loop' ? 1 : 1 - p;
      acc.offsetX += Math.sin(localTime * 42 * spd) * w * 0.028 * amp * env;
      acc.offsetY += Math.cos(localTime * 35 * spd) * h * 0.022 * amp * env;
      acc.rotation += Math.sin(localTime * 28 * spd) * 4 * amp * env;
      break;
    }
    case 'swing':
      acc.rotation += Math.sin(localTime * 3.6 * spd) * 12 * amp * (phase === 'loop' ? 1 : 1 - p);
      break;
    case 'pop-up': {
      const env =
        p < 0.65
          ? (p / 0.65) * (1 + 0.16 * amp)
          : 1 + 0.16 * amp - ((p - 0.65) / 0.35) * (0.16 * amp);
      const s = phase === 'out' ? Math.max(0.2, 1 - easeIn * 0.8) : Math.max(0.2, env);
      acc.scaleX *= s;
      acc.scaleY *= s;
      acc.opacity *= phase === 'out' ? 1 - p : Math.min(1, p * 2.5);
      break;
    }
    case 'flip-3d': {
      const ang = phase === 'loop' ? localTime * 2.8 * spd : (1 - tProg) * Math.PI * 0.52;
      const cs = Math.cos(ang);
      const safeCos = Math.abs(cs) < 0.08 ? (cs >= 0 ? 0.08 : -0.08) : cs;
      if (dir === 'up' || dir === 'down') acc.scaleY *= safeCos;
      else acc.scaleX *= safeCos;
      break;
    }
    case 'elastic': {
      const c4 = (2 * Math.PI) / 3;
      const el =
        p === 0 || p === 1
          ? p
          : Math.pow(2, -9 * p) * Math.sin((p * 10 - 0.75) * c4) + 1;
      const s = phase === 'out' ? 1 - easeIn * 0.45 : 0.55 + el * 0.45;
      acc.scaleX *= s;
      acc.scaleY *= s;
      break;
    }
    case 'smooth-zoom': {
      const curve = phase === 'loop' ? 0.5 + 0.5 * Math.sin(localTime * 1.8 * spd) : tProg;
      const s = 1 + curve * 0.18 * amp;
      acc.scaleX *= s;
      acc.scaleY *= s;
      break;
    }
    case 'camera-movement': {
      const k = localTime * 2.1 * spd;
      acc.offsetX += Math.sin(k) * w * 0.028 * amp;
      acc.offsetY += Math.cos(k * 0.8) * h * 0.022 * amp;
      acc.scaleX *= 1 + 0.08 * amp;
      acc.scaleY *= 1 + 0.08 * amp;
      break;
    }
    case 'motion-blur': {
      const env = phase === 'loop' ? 0.5 + 0.5 * Math.abs(Math.sin(localTime * 3 * spd)) : 1 - tProg;
      acc.blurPx += 12 * env * amp;
      acc.offsetX += (dirVec?.x ?? 1) * env * w * 0.06 * amp;
      break;
    }
    case 'glitch-anim': {
      const env = phase === 'loop' ? (Math.sin(localTime * 9 * spd) > 0.2 ? 1 : 0.2) : 1 - tProg;
      acc.glitchAmt = Math.max(acc.glitchAmt, env * amp);
      acc.offsetX += (Math.sin(localTime * 61 * spd) > 0 ? 1 : -1) * w * 0.018 * env * amp;
      break;
    }
  }
}

export function evaluateClipAnimation(
  clip: TimelineClip,
  localTime: number,
  w: number,
  h: number
): ClipAnimationEval {
  const acc: ClipAnimationEval = {
    offsetX: 0,
    offsetY: 0,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    blurPx: 0,
    glitchAmt: 0,
  };
  if (!clip.clipAnimation) return acc;
  applySlotAnimation(clip.clipAnimation.in, 'in', localTime, clip.duration, w, h, acc);
  applySlotAnimation(clip.clipAnimation.out, 'out', localTime, clip.duration, w, h, acc);
  applySlotAnimation(clip.clipAnimation.combo, 'loop', localTime, clip.duration, w, h, acc);
  applySlotAnimation(clip.clipAnimation.custom, 'loop', localTime, clip.duration, w, h, acc);
  return acc;
}

function getFxLayer(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  if (!fxLayerCanvas) {
    fxLayerCanvas = document.createElement('canvas');
    fxLayerCtx = fxLayerCanvas.getContext('2d');
  }
  if (fxLayerCanvas.width !== w || fxLayerCanvas.height !== h) {
    fxLayerCanvas.width = w;
    fxLayerCanvas.height = h;
  }
  fxLayerCtx!.clearRect(0, 0, w, h);
  return { canvas: fxLayerCanvas, ctx: fxLayerCtx! };
}

function getScratch(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
    scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (scratchCanvas.width !== w || scratchCanvas.height !== h) {
    scratchCanvas.width = w;
    scratchCanvas.height = h;
  }
  return { canvas: scratchCanvas, ctx: scratchCtx! };
}

function getGlowLayer(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  if (!glowLayerCanvas) {
    glowLayerCanvas = document.createElement('canvas');
    glowLayerCtx = glowLayerCanvas.getContext('2d');
  }
  if (glowLayerCanvas.width !== w || glowLayerCanvas.height !== h) {
    glowLayerCanvas.width = w;
    glowLayerCanvas.height = h;
  }
  glowLayerCtx!.clearRect(0, 0, w, h);
  return { canvas: glowLayerCanvas, ctx: glowLayerCtx! };
}

function getMaskBuffers(w: number, h: number): {
  contentCanvas: HTMLCanvasElement;
  contentCtx: CanvasRenderingContext2D;
  alphaCanvas: HTMLCanvasElement;
  alphaCtx: CanvasRenderingContext2D;
} {
  if (!maskContentCanvas) {
    maskContentCanvas = document.createElement('canvas');
    maskContentCtx = maskContentCanvas.getContext('2d');
  }
  if (maskContentCanvas.width !== w || maskContentCanvas.height !== h) {
    maskContentCanvas.width = w;
    maskContentCanvas.height = h;
  }
  maskContentCtx!.clearRect(0, 0, w, h);

  if (!maskAlphaCanvas) {
    maskAlphaCanvas = document.createElement('canvas');
    maskAlphaCtx = maskAlphaCanvas.getContext('2d');
  }
  if (maskAlphaCanvas.width !== w || maskAlphaCanvas.height !== h) {
    maskAlphaCanvas.width = w;
    maskAlphaCanvas.height = h;
  }
  maskAlphaCtx!.clearRect(0, 0, w, h);

  return {
    contentCanvas: maskContentCanvas,
    contentCtx: maskContentCtx!,
    alphaCanvas: maskAlphaCanvas,
    alphaCtx: maskAlphaCtx!,
  };
}

function evaluateMaskAtTime(mask: MaskConfig, localTime: number) {
  const base = {
    size: mask.size ?? 70,
    feather: mask.feather ?? 20,
    rotation: mask.rotation ?? 0,
    centerX: mask.centerX ?? 0,
    centerY: mask.centerY ?? 0,
  };
  const kfs = mask.keyframes;
  if (!kfs || kfs.length === 0) return base;
  const sorted = [...kfs].sort((a, b) => a.time - b.time);
  if (localTime <= sorted[0].time) return sorted[0];
  const last = sorted[sorted.length - 1];
  if (localTime >= last.time) return last;
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (localTime >= a.time && localTime <= b.time) {
      const t = (localTime - a.time) / Math.max(0.0001, b.time - a.time);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      return {
        size: a.size + (b.size - a.size) * ease,
        feather: a.feather + (b.feather - a.feather) * ease,
        rotation: a.rotation + (b.rotation - a.rotation) * ease,
        centerX: a.centerX + (b.centerX - a.centerX) * ease,
        centerY: a.centerY + (b.centerY - a.centerY) * ease,
      };
    }
  }
  return base;
}

function traceMaskShapePath(
  ctx: CanvasRenderingContext2D,
  mask: MaskConfig,
  cropW: number,
  cropH: number,
  sizeRatio: number,
  refW: number
) {
  const shape = mask.shape;
  ctx.beginPath();
  if (shape === 'circle' || shape === 'radial') {
    ctx.arc(0, 0, Math.min(cropW, cropH) * 0.5 * sizeRatio, 0, Math.PI * 2);
  } else if (shape === 'rectangle' || shape === 'rounded') {
    const rw = cropW * sizeRatio;
    const rh = cropH * sizeRatio;
    const r = shape === 'rounded' ? 44 * (refW / 1080) : 10 * (refW / 1080);
    ctx.roundRect(-rw / 2, -rh / 2, rw, rh, r);
  } else if (shape === 'linear') {
    const bandH = cropH * sizeRatio;
    ctx.rect(-cropW, -bandH / 2, cropW * 2, bandH);
  } else if (shape === 'mirror') {
    // Symmetric split mirror bars revealing outer wings or dual center strip
    const halfBand = Math.max(12, cropW * 0.48 * sizeRatio);
    ctx.rect(-halfBand, -cropH, halfBand * 0.88, cropH * 2);
    ctx.rect(halfBand * 0.12, -cropH, halfBand * 0.88, cropH * 2);
  } else if (shape === 'split') {
    const span = Math.max(cropW, cropH) * 1.4;
    const offset = (sizeRatio - 0.5) * cropW;
    ctx.rect(-span, -span, span + offset, span * 2);
  } else if (shape === 'heart') {
    const s = Math.min(cropW, cropH) * 0.45 * sizeRatio;
    ctx.moveTo(0, s * 0.82);
    ctx.bezierCurveTo(-s * 1.4, s * 0.08, -s * 0.98, -s * 1.05, 0, -s * 0.34);
    ctx.bezierCurveTo(s * 0.98, -s * 1.05, s * 1.4, s * 0.08, 0, s * 0.82);
    ctx.closePath();
  } else if (shape === 'star') {
    const outerR = Math.min(cropW, cropH) * 0.5 * sizeRatio;
    const innerR = outerR * 0.44;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
  } else if (shape === 'custom') {
    const sides = Math.max(3, Math.min(12, Math.round(mask.customSides ?? 6)));
    const outerR = Math.min(cropW, cropH) * 0.5 * sizeRatio;
    const innerR = outerR * 0.5;
    const totalPts = mask.customStar ? sides * 2 : sides;
    for (let i = 0; i < totalPts; i++) {
      const r = mask.customStar && i % 2 === 1 ? innerR : outerR;
      const a = -Math.PI / 2 + (i * Math.PI * 2) / totalPts;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
  } else if (shape === 'filmstrip') {
    ctx.rect(-cropW / 2, (-cropH * sizeRatio) / 2, cropW, cropH * sizeRatio);
  }
}

function evaluateTrackedGlowAtTime(tg: TrackedGlowOverlay, localTime: number) {
  const pts = [...tg.points].sort((a, b) => a.time - b.time);
  if (pts.length === 0) return null;
  if (localTime <= pts[0].time) return pts[0];
  const last = pts[pts.length - 1];
  if (localTime >= last.time) return last;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (localTime >= a.time && localTime <= b.time) {
      const t = (localTime - a.time) / Math.max(0.0001, b.time - a.time);
      return {
        ...a,
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        scale: a.scale + (b.scale - a.scale) * t,
        rotation: a.rotation + (b.rotation - a.rotation) * t,
      };
    }
  }
  return pts[0];
}

function applyPixelProcessors(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  clip: TimelineClip,
  outW: number,
  outH: number,
  customLut?: CustomLut
): CanvasImageSource {
  const preset = FILTER_PRESETS.find((f) => f.id === clip.filterId);
  const fInt = (clip.filterIntensity ?? 100) / 100;
  const highlightsVal = (clip.colorGrade.highlights ?? 0) + (preset?.gradeOffset.highlights ?? 0) * fInt;
  const shadowsVal = (clip.colorGrade.shadows ?? 0) + (preset?.gradeOffset.shadows ?? 0) * fInt;
  const sharpenVal = (clip.colorGrade.sharpen ?? 0) + (preset?.gradeOffset.sharpen ?? 0) * fInt + (clip.aiEnhance ?? 0) * 0.42;
  const denoiseVal = clip.colorGrade.denoise ?? 0;
  const clarityVal = (clip.colorGrade.clarity ?? 0) + (preset?.gradeOffset.clarity ?? 0) * fInt;
  const vibranceVal = (clip.colorGrade.vibrance ?? 0) + (preset?.gradeOffset.vibrance ?? 0) * fInt;
  const fadeVal = Math.max(0, Math.min(100, (clip.colorGrade.fade ?? 0) + (preset?.gradeOffset.fade ?? 0) * fInt));

  const needsChroma = clip.chromaKey?.enabled;
  const needsBgRemove = clip.bgRemover?.enabled;
  const needsObjRemove = clip.objectRemover?.enabled;
  const needsTempTint =
    Math.abs(clip.colorGrade.temperature + (preset?.gradeOffset.temperature ?? 0) * fInt) > 2 ||
    Math.abs(clip.colorGrade.tint + (preset?.gradeOffset.tint ?? 0) * fInt) > 2;
  const needsTone = Math.abs(highlightsVal) > 2 || Math.abs(shadowsVal) > 2;
  const needsSharpen = sharpenVal > 3;
  const needsDenoise = denoiseVal > 4;
  const needsClarity = Math.abs(clarityVal) > 2;
  const needsVibrance = Math.abs(vibranceVal) > 2;
  const needsFade = fadeVal > 2;
  const needsLut = Boolean(clip.lutId && clip.lutId !== 'none');

  if (
    !needsChroma &&
    !needsBgRemove &&
    !needsObjRemove &&
    !needsTempTint &&
    !needsTone &&
    !needsSharpen &&
    !needsDenoise &&
    !needsClarity &&
    !needsVibrance &&
    !needsFade &&
    !needsLut
  ) {
    return source;
  }

  const maxDim = Math.max(outW, outH) > 1280 ? 960 : 640;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(2, Math.round(srcW * scale));
  const h = Math.max(2, Math.round(srcH * scale));
  const { canvas, ctx } = getScratch(w, h);

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);

  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;

  // AI Object Remover: smooth neighbor-pixel bilateral inpainting inside selected rectangle
  if (needsObjRemove && clip.objectRemover) {
    const rx = Math.round(clip.objectRemover.x * w);
    const ry = Math.round(clip.objectRemover.y * h);
    const hw = Math.max(4, Math.round((clip.objectRemover.width * w) / 2));
    const hh = Math.max(4, Math.round((clip.objectRemover.height * h) / 2));
    const x0 = Math.max(1, rx - hw);
    const x1 = Math.min(w - 2, rx + hw);
    const y0 = Math.max(1, ry - hh);
    const y1 = Math.min(h - 2, ry + hh);
    const fRatio = Math.max(0.05, (clip.objectRemover.feather || 30) / 100);

    for (let y = y0; y <= y1; y++) {
      const ty = (y - y0) / Math.max(1, y1 - y0);
      for (let x = x0; x <= x1; x++) {
        const tx = (x - x0) / Math.max(1, x1 - x0);
        const topIdx = ((y0 - 1) * w + x) * 4;
        const botIdx = ((y1 + 1) * w + x) * 4;
        const leftIdx = (y * w + (x0 - 1)) * 4;
        const rightIdx = (y * w + (x1 + 1)) * 4;

        const rV = data[topIdx] * (1 - ty) + data[botIdx] * ty;
        const gV = data[topIdx + 1] * (1 - ty) + data[botIdx + 1] * ty;
        const bV = data[topIdx + 2] * (1 - ty) + data[botIdx + 2] * ty;

        const rH = data[leftIdx] * (1 - tx) + data[rightIdx] * tx;
        const gH = data[leftIdx + 1] * (1 - tx) + data[rightIdx + 1] * tx;
        const bH = data[leftIdx + 2] * (1 - tx) + data[rightIdx + 2] * tx;

        const idx = (y * w + x) * 4;
        const edgeDist = Math.min(tx, 1 - tx, ty, 1 - ty);
        const blend = Math.min(1, edgeDist / Math.max(0.05, fRatio * 0.4));

        data[idx] = Math.round(data[idx] * (1 - blend) + ((rV + rH) * 0.5) * blend);
        data[idx + 1] = Math.round(data[idx + 1] * (1 - blend) + ((gV + gH) * 0.5) * blend);
        data[idx + 2] = Math.round(data[idx + 2] * (1 - blend) + ((bV + bH) * 0.5) * blend);
      }
    }
  }

  const [keyR, keyG, keyB] = hexToRgb(clip.chromaKey.color);
  const maxDist = 20 + (clip.chromaKey.similarity / 100) * 195;
  const smoothBand = 8 + (clip.chromaKey.smoothness / 100) * 70;
  const spillAmt = clip.chromaKey.spill / 100;

  let bgR = 20, bgG = 20, bgB = 24;
  if (needsBgRemove) {
    const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4];
    let sr = 0, sg = 0, sb = 0;
    for (const idx of corners) {
      sr += data[idx];
      sg += data[idx + 1];
      sb += data[idx + 2];
    }
    bgR = sr / 4;
    bgG = sg / 4;
    bgB = sb / 4;
  }

  const bgThreshold = 25 + (clip.bgRemover.threshold / 100) * 150;
  const bgFeather = 10 + (clip.bgRemover.feather / 100) * 60;
  const tempShift = (clip.colorGrade.temperature + (preset?.gradeOffset.temperature ?? 0) * fInt) * 0.45;
  const tintShift = (clip.colorGrade.tint + (preset?.gradeOffset.tint ?? 0) * fInt) * 0.35;
  const hlAmt = highlightsVal * 0.65;
  const shAmt = shadowsVal * 0.65;
  const origCopy = needsSharpen || needsDenoise || needsClarity ? new Uint8ClampedArray(data) : null;
  const sharpAmt = Math.min(1.6, (sharpenVal / 100) * 1.2);
  const denoiseAmt = Math.min(0.85, (denoiseVal / 100) * 0.85);
  const clarityAmt = (clarityVal / 100) * 0.95;
  const vibranceAmt = vibranceVal / 100;
  const fadeLift = (fadeVal / 100) * 38;
  const fadeComp = 1 - (fadeVal / 100) * 0.16;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];
    let a = data[i + 3];

    if (origCopy && (sharpAmt > 0 || denoiseAmt > 0 || needsClarity)) {
      const pxIdx = i / 4;
      const px = pxIdx % w;
      const py = Math.floor(pxIdx / w);
      if (px > 0 && px < w - 1 && py > 0 && py < h - 1) {
        const up = ((py - 1) * w + px) * 4;
        const dn = ((py + 1) * w + px) * 4;
        const lf = (py * w + (px - 1)) * 4;
        const rt = (py * w + (px + 1)) * 4;
        const avgR = (origCopy[up] + origCopy[dn] + origCopy[lf] + origCopy[rt]) * 0.25;
        const avgG = (origCopy[up + 1] + origCopy[dn + 1] + origCopy[lf + 1] + origCopy[rt + 1]) * 0.25;
        const avgB = (origCopy[up + 2] + origCopy[dn + 2] + origCopy[lf + 2] + origCopy[rt + 2]) * 0.25;

        if (denoiseAmt > 0) {
          const edgeDiff = (Math.abs(r - avgR) + Math.abs(g - avgG) + Math.abs(b - avgB)) / 3;
          const smoothW = edgeDiff < 24 ? denoiseAmt * (1 - edgeDiff / 24) : 0;
          r = r * (1 - smoothW) + avgR * smoothW;
          g = g * (1 - smoothW) + avgG * smoothW;
          b = b * (1 - smoothW) + avgB * smoothW;
        }
        if (sharpAmt > 0) {
          r = Math.max(0, Math.min(255, r + (r - avgR) * sharpAmt));
          g = Math.max(0, Math.min(255, g + (g - avgG) * sharpAmt));
          b = Math.max(0, Math.min(255, b + (b - avgB) * sharpAmt));
        }
        if (needsClarity) {
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const midWeight = Math.max(0, 1 - Math.abs(lum - 0.5) * 1.8);
          const cMul = clarityAmt * midWeight;
          r = Math.max(0, Math.min(255, r + (r - avgR) * cMul));
          g = Math.max(0, Math.min(255, g + (g - avgG) * cMul));
          b = Math.max(0, Math.min(255, b + (b - avgB) * cMul));
        }
      }
    }

    if (needsTone) {
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const shW = Math.max(0, 1 - lum * 2.1);
      const hlW = Math.max(0, (lum - 0.52) * 2.1);
      const delta = shAmt * shW + hlAmt * hlW;
      r = Math.max(0, Math.min(255, r + delta));
      g = Math.max(0, Math.min(255, g + delta));
      b = Math.max(0, Math.min(255, b + delta));
    }

    if (needsVibrance) {
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const avgC = (r + g + b) / 3;
      const sat = (maxC - minC) / 255;
      const boost = vibranceAmt * (1 - sat) * 1.25;
      r = Math.max(0, Math.min(255, r + (r - avgC) * boost));
      g = Math.max(0, Math.min(255, g + (g - avgC) * boost));
      b = Math.max(0, Math.min(255, b + (b - avgC) * boost));
    }

    if (needsFade) {
      r = Math.max(0, Math.min(255, r * fadeComp + fadeLift));
      g = Math.max(0, Math.min(255, g * fadeComp + fadeLift));
      b = Math.max(0, Math.min(255, b * fadeComp + fadeLift));
    }

    if (needsTempTint) {
      r = Math.max(0, Math.min(255, r + tempShift));
      b = Math.max(0, Math.min(255, b - tempShift));
      g = Math.max(0, Math.min(255, g + tintShift));
    }

    if (needsLut) {
      if (customLut && customLut.table.length >= 3) {
        const s = customLut.size;
        const ri = Math.min(s - 1, Math.round((r / 255) * (s - 1)));
        const gi = Math.min(s - 1, Math.round((g / 255) * (s - 1)));
        const bi = Math.min(s - 1, Math.round((b / 255) * (s - 1)));
        const lIdx = (bi * s * s + gi * s + ri) * 3;
        if (lIdx + 2 < customLut.table.length) {
          r = Math.round(customLut.table[lIdx] * 255);
          g = Math.round(customLut.table[lIdx + 1] * 255);
          b = Math.round(customLut.table[lIdx + 2] * 255);
        }
      } else if (clip.lutId === 'lut-bleach-bypass') {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = Math.max(0, Math.min(255, r * 0.55 + lum * 0.45 * 1.15 - 12));
        g = Math.max(0, Math.min(255, g * 0.55 + lum * 0.45 * 1.15 - 12));
        b = Math.max(0, Math.min(255, b * 0.55 + lum * 0.45 * 1.15 - 12));
      } else if (clip.lutId === 'lut-cyber-teal') {
        r = Math.max(0, Math.min(255, r * 0.85));
        g = Math.max(0, Math.min(255, g * 1.06 + 6));
        b = Math.max(0, Math.min(255, b * 1.14 + 14));
      } else if (clip.lutId === 'lut-kodak-2383') {
        r = Math.max(0, Math.min(255, r * 1.08 + 6));
        g = Math.max(0, Math.min(255, g * 0.99));
        b = Math.max(0, Math.min(255, b * 0.88));
      } else if (clip.lutId === 'lut-rec709-punch') {
        r = Math.max(0, Math.min(255, (r - 128) * 1.16 + 128));
        g = Math.max(0, Math.min(255, (g - 128) * 1.16 + 128));
        b = Math.max(0, Math.min(255, (b - 128) * 1.16 + 128));
      }
    }

    if (needsChroma) {
      const dr = r - keyR, dg = g - keyG, db = b - keyB;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist < maxDist) a = 0;
      else if (dist < maxDist + smoothBand) a = Math.round(a * ((dist - maxDist) / smoothBand));
      if (spillAmt > 0 && a > 0) {
        if (keyG >= keyR && keyG >= keyB && g > (r + b) * 0.55) g = Math.round(g - (g - (r + b) * 0.5) * spillAmt);
        else if (keyB >= keyR && keyB >= keyG && b > (r + g) * 0.55) b = Math.round(b - (b - (r + g) * 0.5) * spillAmt);
      }
    }

    if (needsBgRemove && a > 0) {
      const pxIdx = i / 4;
      const px = pxIdx % w;
      const py = Math.floor(pxIdx / w);
      const cType = clip.bgRemover.cutoutType || 'ai';
      const box = clip.bgRemover.subjectBox;
      const cxN = box ? box.x + box.w * 0.5 : 0.5;
      const cyN = box ? box.y + box.h * (cType === 'person' ? 0.48 : 0.5) : cType === 'person' ? 0.54 : 0.5;
      const rxN = box ? Math.max(0.18, box.w * 0.55) : cType === 'person' ? 0.34 : 0.38;
      const ryN = box ? Math.max(0.22, box.h * 0.55) : cType === 'person' ? 0.45 : 0.4;

      const nx = (px / w - cxN) / rxN;
      const ny = (py / h - cyN) / ryN;
      const distNorm = Math.sqrt(nx * nx + ny * ny);
      const centerBias = Math.max(0, 1.15 - distNorm) * (cType === 'manual' ? 0.45 : 1.0);
      const dr = r - bgR, dg = g - bgG, db = b - bgB;
      const hairSoft = (clip.bgRemover.hairRefine ?? 50) / 100;
      const effectiveDist = Math.sqrt(dr * dr + dg * dg + db * db) + centerBias * 64;

      if (effectiveDist < bgThreshold) {
        a = 0;
      } else if (effectiveDist < bgThreshold + bgFeather + hairSoft * 24) {
        const band = Math.max(1, bgFeather + hairSoft * 24);
        a = Math.round(a * ((effectiveDist - bgThreshold) / band));
        if (hairSoft > 0.25) {
          // Subtle background-color fringe suppression on semi-transparent hair edges
          r = Math.max(0, Math.min(255, r + (r - bgR) * hairSoft * 0.2));
          g = Math.max(0, Math.min(255, g + (g - bgG) * hairSoft * 0.2));
          b = Math.max(0, Math.min(255, b + (b - bgB) * hairSoft * 0.2));
        }
      }
    }

    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = a;
  }

  ctx.putImageData(img, 0, 0);

  // Cutout Outline / Neon Outline + Drop Shadow composite when Cutout Studio is active
  if (
    needsBgRemove &&
    (clip.bgRemover.outlineEnabled || (clip.bgRemover.shadowOpacity ?? 0) > 2)
  ) {
    const outLayer = getCutoutScratch(w, h);
    const octx = outLayer.ctx;
    octx.clearRect(0, 0, w, h);

    if ((clip.bgRemover.shadowOpacity ?? 0) > 2) {
      octx.save();
      octx.shadowColor = `rgba(0,0,0,${Math.min(1, (clip.bgRemover.shadowOpacity ?? 0) / 100).toFixed(2)})`;
      octx.shadowBlur = Math.max(2, (clip.bgRemover.shadowBlur ?? 18) * (w / 640));
      octx.shadowOffsetX = Math.round(w * 0.012);
      octx.shadowOffsetY = Math.round(h * 0.016);
      octx.drawImage(canvas, 0, 0);
      octx.restore();
    }

    if (clip.bgRemover.outlineEnabled) {
      const ow = Math.max(2, Math.round((clip.bgRemover.outlineWidth || 6) * (w / 540)));
      const solidTint = getFxLayer(w, h);
      solidTint.ctx.drawImage(canvas, 0, 0);
      solidTint.ctx.globalCompositeOperation = 'source-in';
      solidTint.ctx.fillStyle = clip.bgRemover.outlineColor || '#8B5CF6';
      solidTint.ctx.fillRect(0, 0, w, h);
      solidTint.ctx.globalCompositeOperation = 'source-over';

      octx.save();
      if (clip.bgRemover.neonOutline) {
        octx.shadowColor = clip.bgRemover.outlineColor || '#8B5CF6';
        octx.shadowBlur = Math.max(10, ow * 3);
      }
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        octx.drawImage(solidTint.canvas, Math.cos(ang) * ow, Math.sin(ang) * ow);
      }
      octx.restore();
    }

    octx.drawImage(canvas, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(outLayer.canvas, 0, 0);
  }

  return canvas;
}

function buildCombinedCssFilter(clip: TimelineClip): string {
  const preset = FILTER_PRESETS.find((f) => f.id === clip.filterId);
  const intensity = (clip.filterIntensity ?? 100) / 100;
  const g = clip.colorGrade;
  const hdr = (clip.hdrBoost ?? 0) / 100;
  const aiEnh = (clip.aiEnhance ?? 0) / 100;

  const extraContrast = (preset?.gradeOffset.contrast ?? 0) * intensity + hdr * 24 + aiEnh * 16;
  const extraSat = (preset?.gradeOffset.saturation ?? 0) * intensity + hdr * 22 + aiEnh * 18;
  const extraBright = (preset?.gradeOffset.brightness ?? 0) * intensity + aiEnh * 6;
  const extraExp = (preset?.gradeOffset.exposure ?? 0) * intensity;

  const brightness = Math.max(0.1, 1 + (g.brightness + g.exposure * 0.65 + extraBright + extraExp * 0.65) / 100);
  const contrast = Math.max(0.1, 1 + (g.contrast + extraContrast) / 100);
  const saturate = Math.max(0, 1 + (g.saturation + extraSat) / 100);

  const parts: string[] = [
    `brightness(${brightness.toFixed(3)})`,
    `contrast(${contrast.toFixed(3)})`,
    `saturate(${saturate.toFixed(3)})`,
  ];

  const rawCss = preset?.cssFilter && preset.cssFilter !== 'none' ? preset.cssFilter : '';
  if (rawCss) {
    const sepiaMatch = rawCss.match(/sepia\(([\d.]+)\)/);
    if (sepiaMatch) {
      parts.push(`sepia(${(Number(sepiaMatch[1]) * intensity).toFixed(2)})`);
    }
    const hueMatch = rawCss.match(/hue-rotate\(([-\d.]+)deg\)/);
    if (hueMatch) {
      parts.push(`hue-rotate(${(Number(hueMatch[1]) * intensity).toFixed(1)}deg)`);
    }
    const grayMatch = rawCss.match(/grayscale\(([\d.]+)\)/);
    if (grayMatch) {
      parts.push(`grayscale(${(Number(grayMatch[1]) * intensity).toFixed(2)})`);
    }
  }

  return parts.join(' ');
}

function drawLaserBeamOverlay(
  ctx: CanvasRenderingContext2D,
  laser: LaserBeamConfig,
  localTime: number,
  w: number,
  h: number,
  trackingTracks?: TrackingTrack[]
) {
  if (!laser.enabled) return;

  // Interpolate keyframes or fall back to static config
  let lx = laser.x;
  let ly = laser.y;
  let angleDeg = laser.angle;
  let lenPct = laser.length;
  let thick = laser.thickness;
  let brightPct = laser.brightness;

  if (laser.keyframes && laser.keyframes.length > 0) {
    const kfs = [...laser.keyframes].sort((a, b) => a.time - b.time);
    if (localTime <= kfs[0].time) {
      lx = kfs[0].x;
      ly = kfs[0].y;
      angleDeg = kfs[0].angle;
      lenPct = kfs[0].length;
      thick = kfs[0].thickness;
      brightPct = kfs[0].intensity;
    } else if (localTime >= kfs[kfs.length - 1].time) {
      const last = kfs[kfs.length - 1];
      lx = last.x;
      ly = last.y;
      angleDeg = last.angle;
      lenPct = last.length;
      thick = last.thickness;
      brightPct = last.intensity;
    } else {
      for (let i = 0; i < kfs.length - 1; i++) {
        const a = kfs[i];
        const b = kfs[i + 1];
        if (localTime >= a.time && localTime <= b.time) {
          const t = (localTime - a.time) / Math.max(0.0001, b.time - a.time);
          lx = a.x + (b.x - a.x) * t;
          ly = a.y + (b.y - a.y) * t;
          angleDeg = a.angle + (b.angle - a.angle) * t;
          lenPct = a.length + (b.length - a.length) * t;
          thick = a.thickness + (b.thickness - a.thickness) * t;
          brightPct = a.intensity + (b.intensity - a.intensity) * t;
          break;
        }
      }
    }
  }

  // Optional snap to motion track point
  if (laser.attachTrackId && trackingTracks) {
    const tr = trackingTracks.find((t) => t.id === laser.attachTrackId);
    if (tr && tr.points.length > 0) {
      const pt = tr.points.reduce((best, cur) =>
        Math.abs(cur.time - localTime) < Math.abs(best.time - localTime) ? cur : best
      );
      lx = pt.x;
      ly = pt.y;
    }
  }

  const presetDef = findLaserPreset(laser.presetId);
  const spd = Math.max(0.2, laser.speed || presetDef.defaultSpeed);
  const animT = localTime * spd;

  const ox = w * (0.5 + lx * 0.5);
  const oy = h * (0.5 + ly * 0.5);
  const span = (Math.hypot(w, h) * lenPct) / 100;
  const lineW = Math.max(2, (thick / 14) * (w / 100));
  const glowRatio = Math.max(0.15, (laser.glowIntensity ?? 100) / 100);
  const alpha = Math.max(0.15, Math.min(1, (brightPct ?? 110) / 115));

  let primaryColor = laser.color || presetDef.defaultColor;
  const secondaryColor = laser.secondaryColor || presetDef.secondaryColor || '#FFFFFF';
  if (laser.presetId === 'rgb-laser') {
    const hue = Math.round((animT * 140) % 360);
    primaryColor = `hsl(${hue}, 95%, 60%)`;
  }

  let effectiveAngle = (angleDeg * Math.PI) / 180;
  if (laser.presetId === 'moving-laser') {
    effectiveAngle += Math.sin(animT * 2.2) * 0.65;
  } else if (laser.presetId === 'rotating-laser') {
    effectiveAngle += animT * 1.9;
  } else if (laser.presetId === 'cinematic-laser-transition') {
    effectiveAngle = 0;
  }

  const drawSingleRay = (sx: number, sy: number, ang: number, rayLen: number, c1: string, c2: string, wMul = 1) => {
    const ex = sx + Math.cos(ang) * rayLen;
    const ey = sy + Math.sin(ang) * rayLen;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.lineCap = 'round';
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = c1;
    ctx.shadowColor = c1;
    ctx.shadowBlur = Math.max(8, lineW * 2.4 * glowRatio);
    ctx.lineWidth = lineW * 1.65 * wMul;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Hot white-tinted inner core
    ctx.shadowColor = c2;
    ctx.shadowBlur = Math.max(4, lineW * glowRatio);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.5, lineW * 0.55 * wMul);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Origin emitter flare
    const flareR = Math.max(8, lineW * 2.2 * wMul);
    const flare = ctx.createRadialGradient(sx, sy, 1, sx, sy, flareR);
    flare.addColorStop(0, '#FFFFFF');
    flare.addColorStop(0.35, c1);
    flare.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = flare;
    ctx.beginPath();
    ctx.arc(sx, sy, flareR, 0, Math.PI * 2);
    ctx.fill();

    // Cut Mode molten slice sparks along edge
    if (laser.cutMode || laser.presetId === 'laser-cutting') {
      const cutProg = (animT * 0.65) % 1;
      const cxPt = sx + (ex - sx) * cutProg;
      const cyPt = sy + (ey - sy) * cutProg;
      ctx.fillStyle = '#FEF08A';
      ctx.shadowColor = '#F97316';
      ctx.shadowBlur = 16;
      for (let s = 0; s < 6; s++) {
        const spA = ang + Math.PI * 0.5 + (s - 2.5) * 0.45 + Math.sin(animT * 18 + s) * 0.3;
        const spDist = (6 + ((s * 7 + animT * 45) % 26)) * (w / 540);
        ctx.beginPath();
        ctx.arc(cxPt + Math.cos(spA) * spDist, cyPt + Math.sin(spA) * spDist, Math.max(1.5, w * 0.004), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  if (laser.presetId === 'laser-scanning') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const scanY = ((animT * 0.45) % 1) * h;
    const g = ctx.createLinearGradient(0, scanY - 24, 0, scanY + 24);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, primaryColor);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.72 * alpha;
    ctx.fillStyle = g;
    ctx.fillRect(0, scanY - 24, w, 48);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(2, lineW * 0.45);
    ctx.beginPath();
    ctx.moveTo(0, scanY);
    ctx.lineTo(w, scanY);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (laser.presetId === 'laser-explosion') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const rays = 14;
    for (let i = 0; i < rays; i++) {
      const a = effectiveAngle + (i / rays) * Math.PI * 2 + animT * 0.35;
      drawSingleRay(ox, oy, a, span * 0.65, i % 2 === 0 ? primaryColor : secondaryColor, '#FFFFFF', 0.72);
    }
    ctx.restore();
    return;
  }

  if (laser.presetId === 'electric-laser') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.strokeStyle = primaryColor;
    ctx.shadowColor = primaryColor;
    ctx.shadowBlur = 18 * glowRatio;
    ctx.lineWidth = Math.max(2, lineW * 0.9);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    const segs = 14;
    const ux = Math.cos(effectiveAngle);
    const uy = Math.sin(effectiveAngle);
    const px = -uy;
    const py = ux;
    for (let i = 1; i <= segs; i++) {
      const f = i / segs;
      const jit = Math.sin(i * 9.7 + Math.floor(animT * 18) * 3.1) * (lineW * 1.4);
      ctx.lineTo(ox + ux * span * f + px * jit, oy + uy * span * f + py * jit);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (laser.presetId === 'double-laser' || laser.presetId === 'laser-eye' || laser.presetId === 'rotating-laser') {
    const spread = laser.presetId === 'laser-eye' ? w * 0.045 : w * 0.025;
    const nx = -Math.sin(effectiveAngle) * spread;
    const ny = Math.cos(effectiveAngle) * spread;
    drawSingleRay(ox - nx, oy - ny, effectiveAngle, span, primaryColor, secondaryColor, 0.88);
    drawSingleRay(ox + nx, oy + ny, effectiveAngle + (laser.presetId === 'rotating-laser' ? Math.PI : 0.03), span, secondaryColor, '#FFFFFF', 0.88);
    return;
  }

  if (laser.presetId === 'cinematic-laser-transition') {
    const sweepY = ((animT * 0.55) % 1) * h;
    drawSingleRay(0, sweepY, 0, w, primaryColor, secondaryColor, 1.25);
    return;
  }

  drawSingleRay(ox, oy, effectiveAngle, span, primaryColor, secondaryColor, 1);
}

function drawStickerOnCanvas(ctx: CanvasRenderingContext2D, clip: TimelineClip, size: number) {
  ctx.save();
  if (clip.stickerEmoji) {
    ctx.font = `${Math.round(size * 0.85)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(clip.stickerEmoji, 0, 0);
    ctx.restore();
    return;
  }

  const stickerId = clip.stickerId || 'starburst';
  const half = size / 2;

  switch (stickerId) {
    case 'rec-frame': {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(3, size * 0.03);
      const b = size * 0.2;
      ctx.beginPath();
      ctx.moveTo(-half, -half + b); ctx.lineTo(-half, -half); ctx.lineTo(-half + b, -half);
      ctx.moveTo(half - b, -half); ctx.lineTo(half, -half); ctx.lineTo(half, -half + b);
      ctx.moveTo(half, half - b); ctx.lineTo(half, half); ctx.lineTo(half - b, half);
      ctx.moveTo(-half + b, half); ctx.lineTo(-half, half); ctx.lineTo(-half, half - b);
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(-half + size * 0.18, -half + size * 0.18, size * 0.055, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.round(size * 0.14)}px 'JetBrains Mono', monospace`;
      ctx.textBaseline = 'middle';
      ctx.fillText('REC', -half + size * 0.28, -half + size * 0.18);
      break;
    }
    case 'arrow-right': {
      ctx.fillStyle = '#00E5CC';
      ctx.beginPath();
      ctx.moveTo(-half * 0.8, -size * 0.14);
      ctx.lineTo(half * 0.15, -size * 0.14);
      ctx.lineTo(half * 0.15, -size * 0.34);
      ctx.lineTo(half * 0.85, 0);
      ctx.lineTo(half * 0.15, size * 0.34);
      ctx.lineTo(half * 0.15, size * 0.14);
      ctx.lineTo(-half * 0.8, size * 0.14);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'starburst': {
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      const spikes = 12;
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? half * 0.92 : half * 0.48;
        const a = (i * Math.PI) / spikes;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'subscribe': {
      const rw = size * 1.1;
      const rh = size * 0.42;
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.roundRect(-rw / 2, -rh / 2, rw, rh, rh * 0.24);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.round(size * 0.17)}px 'Outfit', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SUBSCRIBE', 0, 1);
      break;
    }
    case 'location-pin': {
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, -size * 0.12, size * 0.28, Math.PI, 0, false);
      ctx.lineTo(0, half * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#09090B';
      ctx.beginPath();
      ctx.arc(0, -size * 0.12, size * 0.11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'heart-pop': {
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      const s = size * 0.42;
      ctx.moveTo(0, s * 0.85);
      ctx.bezierCurveTo(-s * 1.4, s * 0.05, -s * 0.95, -s * 1.05, 0, -s * 0.35);
      ctx.bezierCurveTo(s * 0.95, -s * 1.05, s * 1.4, s * 0.05, 0, s * 0.85);
      ctx.fill();
      break;
    }
    case 'fire-badge': {
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(0, -half * 0.88);
      ctx.bezierCurveTo(half * 0.7, -half * 0.2, half * 0.65, half * 0.75, 0, half * 0.85);
      ctx.bezierCurveTo(-half * 0.65, half * 0.75, -half * 0.7, -half * 0.2, 0, -half * 0.88);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(0, -half * 0.25);
      ctx.bezierCurveTo(half * 0.32, half * 0.1, half * 0.3, half * 0.65, 0, half * 0.72);
      ctx.bezierCurveTo(-half * 0.3, half * 0.65, -half * 0.32, half * 0.1, 0, -half * 0.25);
      ctx.fill();
      break;
    }
    case 'check-seal': {
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(0, 0, half * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(4, size * 0.08);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-half * 0.32, 0);
      ctx.lineTo(-half * 0.08, half * 0.24);
      ctx.lineTo(half * 0.34, -half * 0.22);
      ctx.stroke();
      break;
    }
    case 'sound-wave': {
      ctx.fillStyle = '#00E5CC';
      const bars = 7;
      const bw = size * 0.08;
      const gap = size * 0.06;
      const total = bars * bw + (bars - 1) * gap;
      const heights = [0.28, 0.55, 0.88, 0.68, 0.94, 0.52, 0.3];
      for (let i = 0; i < bars; i++) {
        const bh = size * heights[i] * 0.8;
        const bx = -total / 2 + i * (bw + gap);
        ctx.beginPath();
        ctx.roundRect(bx, -bh / 2, bw, bh, bw / 2);
        ctx.fill();
      }
      break;
    }
    default: {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(3, size * 0.035);
      const r = half * 0.72;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.moveTo(-r, 0); ctx.lineTo(-r * 0.65, 0);
      ctx.moveTo(r, 0); ctx.lineTo(r * 0.65, 0);
      ctx.moveTo(0, -r); ctx.lineTo(0, -r * 0.65);
      ctx.moveTo(0, r); ctx.lineTo(0, r * 0.65);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function drawTextClipOnCanvas(
  ctx: CanvasRenderingContext2D,
  clip: TimelineClip,
  localTime: number,
  w: number,
  h: number,
  allowEffects: boolean
) {
  const style = clip.textStyle;
  if (!style) return;

  const kf = evaluateKeyframes(clip, localTime);
  const scaleFactor = w / 1080;

  let animOpacity = 1;
  let animScale = 1;
  let animOffsetY = 0;
  let animOffsetX = 0;
  let visibleText = style.uppercase ? style.text.toUpperCase() : style.text;

  // In Animation
  if (style.animation === 'fade') {
    animOpacity = Math.min(1, localTime / 0.35);
  } else if (style.animation === 'pop') {
    const p = Math.min(1, localTime / 0.28);
    animScale = p < 0.7 ? 0.55 + (p / 0.7) * 0.57 : 1.12 - ((p - 0.7) / 0.3) * 0.12;
  } else if (style.animation === 'slideUp') {
    const p = Math.min(1, localTime / 0.34);
    const ease = 1 - Math.pow(1 - p, 3);
    animOffsetY = (1 - ease) * 54 * scaleFactor;
    animOpacity = p;
  } else if (style.animation === 'bounce') {
    const p = Math.min(1, localTime / 0.55);
    animScale = 1 + Math.sin(p * Math.PI * 3) * (1 - p) * 0.35;
  } else if (style.animation === 'flicker') {
    animOpacity = localTime < 0.4 ? (Math.sin(localTime * 60) > 0 ? 1 : 0.25) : 1;
  } else if (style.animation === 'typewriter') {
    const ratio = Math.min(1, localTime / Math.max(0.4, clip.duration * 0.65));
    const count = Math.max(1, Math.floor(visibleText.length * ratio));
    visibleText = visibleText.slice(0, count);
  }

  // Out Animation
  const rem = Math.max(0, clip.duration - localTime);
  if (style.animationOut === 'fadeOut' && rem < 0.35) {
    animOpacity *= Math.max(0, rem / 0.35);
  } else if (style.animationOut === 'slideDown' && rem < 0.35) {
    const p = 1 - rem / 0.35;
    animOffsetY += p * 48 * scaleFactor;
    animOpacity *= Math.max(0, 1 - p);
  } else if (style.animationOut === 'zoomOut' && rem < 0.35) {
    const p = rem / 0.35;
    animScale *= Math.max(0.3, p);
    animOpacity *= p;
  }

  // Loop Animation
  if (style.animationLoop === 'pulse') {
    animScale *= 1 + Math.sin(localTime * 5) * 0.06;
  } else if (style.animationLoop === 'float') {
    animOffsetY += Math.sin(localTime * 3.2) * 14 * scaleFactor;
  } else if (style.animationLoop === 'flicker') {
    animOpacity *= Math.sin(localTime * 34) > -0.6 ? 1 : 0.45;
  } else if (style.animationLoop === 'shake') {
    animOffsetX += Math.sin(localTime * 38) * 6 * scaleFactor;
  }

  ctx.save();
  ctx.globalCompositeOperation = clip.blendMode || 'source-over';
  ctx.globalAlpha = Math.max(0, Math.min(1, kf.opacity * animOpacity));

  const cx = w / 2 + kf.x * (w / 2) + animOffsetX;
  const cy = h / 2 + kf.y * (h / 2) + animOffsetY;

  const tScaleX = (clip.transform.scaleX ?? 1) * (clip.transform.flipH ? -1 : 1);
  const tScaleY = (clip.transform.scaleY ?? 1) * (clip.transform.flipV ? -1 : 1);

  ctx.translate(cx, cy);
  ctx.rotate((kf.rotation * Math.PI) / 180);
  ctx.scale(kf.scale * animScale * tScaleX, kf.scale * animScale * tScaleY);

  if (style.textBlur && style.textBlur > 0 && allowEffects) {
    ctx.filter = `blur(${(style.textBlur * scaleFactor).toFixed(1)}px)`;
  }

  const fontSize = Math.max(12, Math.round(style.fontSize * scaleFactor));
  const weight = style.bold ? '700' : '500';
  const slant = style.italic ? 'italic ' : '';
  ctx.font = `${slant}${weight} ${fontSize}px ${style.fontFamily}, sans-serif`;
  ctx.textAlign = style.align;
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${style.letterSpacing * scaleFactor}px`;
  }

  const maxWidth = w * 0.84;
  const rawLines = visibleText.split('\n');
  const lines: string[] = [];
  for (const raw of rawLines) {
    const words = raw.split(' ');
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    lines.push(current);
  }

  const lineHeight = fontSize * (style.lineSpacing ?? 1.25);
  const totalHeight = lines.length * lineHeight;
  let widest = 0;
  for (const l of lines) widest = Math.max(widest, ctx.measureText(l).width);

  if (style.backgroundOpacity > 0) {
    const padX = fontSize * 0.52;
    const padY = fontSize * 0.32;
    const boxW = widest + padX * 2;
    const boxH = totalHeight + padY * 2;
    const boxX = style.align === 'left' ? -padX : style.align === 'right' ? -boxW + padX : -boxW / 2;
    const boxY = -totalHeight / 2 - padY;

    ctx.save();
    ctx.globalAlpha *= style.backgroundOpacity;
    ctx.fillStyle = style.backgroundColor;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, fontSize * 0.26);
    ctx.fill();
    ctx.restore();
  }

  const glowParams = allowEffects && clip.glow?.enabled ? computeAnimatedGlowParams(clip.glow, localTime) : null;

  lines.forEach((line, idx) => {
    const y = -totalHeight / 2 + lineHeight * (idx + 0.5);

    // 3D Extruded Depth layers
    const depth = Math.round((style.depth3d ?? 0) * scaleFactor);
    if (depth > 0) {
      ctx.fillStyle = style.depthColor || '#4C1D95';
      for (let d = depth; d >= 1; d--) {
        ctx.fillText(line, d * 0.6, y + d * 0.85);
      }
    }

    if (style.strokeWidth > 0) {
      ctx.strokeStyle = style.strokeColor;
      ctx.lineWidth = style.strokeWidth * scaleFactor * 2;
      ctx.lineJoin = 'round';
      ctx.strokeText(line, 0, y);
    }

    if (glowParams) {
      const [gr, gg, gb] = glowParams.colorRgb.map((v) => Math.round(v * 255));
      ctx.shadowColor = `rgba(${gr},${gg},${gb},${Math.min(1, glowParams.opacity)})`;
      ctx.shadowBlur = Math.max(4, (glowParams.radius + glowParams.blurAmount) * scaleFactor * glowParams.intensity);
      ctx.shadowOffsetY = 0;
    } else {
      ctx.shadowColor = style.shadowColor || 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = (style.shadowBlur ?? 10) * scaleFactor;
      ctx.shadowOffsetY = 3 * scaleFactor;
    }

    if (style.gradientEnabled) {
      const grad = ctx.createLinearGradient(-widest / 2, y - fontSize / 2, widest / 2, y + fontSize / 2);
      grad.addColorStop(0, style.color);
      grad.addColorStop(1, style.gradientColorEnd || '#8B5CF6');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = style.color;
    }
    ctx.fillText(line, 0, y);

    if (glowParams) {
      // Crisp second pass over glow
      ctx.shadowBlur = Math.max(2, glowParams.radius * 0.35 * scaleFactor);
      ctx.fillText(line, 0, y);
    }
  });

  ctx.restore();
}

function drawVisualClip(
  ctx: CanvasRenderingContext2D,
  clip: TimelineClip,
  sourceEl: HTMLVideoElement | HTMLImageElement,
  localTime: number,
  w: number,
  h: number,
  isOverlayTrack: boolean,
  allowEffects: boolean,
  customLut?: CustomLut
) {
  const srcW = sourceEl instanceof HTMLVideoElement ? sourceEl.videoWidth : sourceEl.naturalWidth;
  const srcH = sourceEl instanceof HTMLVideoElement ? sourceEl.videoHeight : sourceEl.naturalHeight;
  if (!srcW || !srcH) return;

  const kf = evaluateKeyframes(clip, localTime);

  let transProgress = 1;
  if (clip.transitionIn && clip.transitionIn.type !== 'none' && clip.transitionIn.duration > 0) {
    transProgress = Math.max(0, Math.min(1, localTime / clip.transitionIn.duration));
  }

  if (allowEffects && clip.bgRemover.enabled && clip.bgRemover.mode !== 'transparent') {
    ctx.save();
    if (clip.bgRemover.mode === 'solid') {
      ctx.fillStyle = clip.bgRemover.backdropColor;
      ctx.fillRect(0, 0, w, h);
    } else if (clip.bgRemover.mode === 'gradient') {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, clip.bgRemover.backdropColor);
      grad.addColorStop(1, clip.bgRemover.backdropColorEnd);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    } else if (clip.bgRemover.mode === 'image') {
      const bgImg = resolveBackdropImage(clip.bgRemover.backdropImageUrl);
      if (bgImg) {
        const bgScale = Math.max(w / bgImg.naturalWidth, h / bgImg.naturalHeight);
        ctx.drawImage(
          bgImg,
          (w - bgImg.naturalWidth * bgScale) / 2,
          (h - bgImg.naturalHeight * bgScale) / 2,
          bgImg.naturalWidth * bgScale,
          bgImg.naturalHeight * bgScale
        );
      } else {
        ctx.fillStyle = clip.bgRemover.backdropColor || '#09090B';
        ctx.fillRect(0, 0, w, h);
      }
    } else if (clip.bgRemover.mode === 'blur') {
      ctx.filter = 'blur(22px) brightness(0.75)';
      const bgScale = Math.max(w / srcW, h / srcH) * 1.1;
      ctx.drawImage(sourceEl, (w - srcW * bgScale) / 2, (h - srcH * bgScale) / 2, srcW * bgScale, srcH * bgScale);
      ctx.filter = 'none';
    }
    ctx.restore();
  }

  const processedSource = allowEffects
    ? applyPixelProcessors(sourceEl, srcW, srcH, clip, w, h, customLut)
    : sourceEl;

  const fitMode = clip.transform.fitMode ?? 'fit';
  const fitScale = getVisualFitScale(srcW, srcH, w, h, isOverlayTrack, fitMode);

  const stabBoost = allowEffects ? 1 + (clip.stabilization / 100) * 0.14 : 1;
  const stabDampX = allowEffects && clip.stabilization > 0 ? Math.sin(localTime * 3.1) * (clip.stabilization / 100) * 3 : 0;
  const stabDampY = allowEffects && clip.stabilization > 0 ? Math.cos(localTime * 2.4) * (clip.stabilization / 100) * 3 : 0;

  let fxScale = 1, fxOffsetX = 0, fxOffsetY = 0;
  const clipIntensity = evaluateEffectIntensityAtTime(
    clip.effectIntensity ?? 65,
    clip.effectIntensityKeyframes,
    localTime
  );
  const fxAmp = clipIntensity / 100;

  if (allowEffects && clip.effectId === 'pulse') {
    fxScale = 1 + Math.abs(Math.sin(localTime * 5.2)) * 0.12 * fxAmp;
  }

  const animEval = allowEffects
    ? evaluateClipAnimation(clip, localTime, w, h)
    : { offsetX: 0, offsetY: 0, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, blurPx: 0, glitchAmt: 0 };

  let trOffsetX = 0, trOffsetY = 0, trScaleX = 1, trScaleY = 1, trRot = 0, trAlpha = 1, trBlur = 0;
  let trMaskRatio: number | null = null;
  if (transProgress < 1) {
    const ease = 1 - Math.pow(1 - transProgress, 3);
    const inv = 1 - ease;
    const tDir = clip.transitionIn.direction || 'left';
    const dirSign = tDir === 'right' || tDir === 'down' ? -1 : 1;
    switch (clip.transitionIn.type) {
      case 'dissolve':
      case 'fade':
        trAlpha = ease;
        break;
      case 'slideLeft':
      case 'push':
        trOffsetX = inv * w * dirSign;
        break;
      case 'slideRight':
        trOffsetX = -inv * w;
        break;
      case 'cameraSwipe':
      case 'whipPan':
        if (tDir === 'up' || tDir === 'down') trOffsetY = inv * h * dirSign;
        else trOffsetX = inv * w * dirSign;
        trBlur = inv * (clip.transitionIn.type === 'whipPan' ? 18 : 10);
        break;
      case 'wipeUp':
        trOffsetY = inv * h;
        break;
      case 'zoomIn':
      case 'smoothZoom':
        trScaleX = 0.65 + ease * 0.35;
        trScaleY = trScaleX;
        trAlpha = Math.min(1, ease * 1.25);
        trBlur = inv * 5;
        break;
      case 'pullIn':
        trScaleX = 0.35 + ease * 0.65;
        trScaleY = trScaleX;
        trAlpha = ease;
        break;
      case 'pullOut':
        trScaleX = 1 + inv * 0.85;
        trScaleY = trScaleX;
        trAlpha = ease;
        break;
      case 'spin':
        trRot = inv * 360 * dirSign;
        trScaleX = 0.45 + ease * 0.55;
        trScaleY = trScaleX;
        trAlpha = ease;
        break;
      case 'flip3d': {
        const ang = inv * Math.PI * 0.5;
        const c = Math.max(0.08, Math.cos(ang));
        if (tDir === 'up' || tDir === 'down') trScaleY = c;
        else trScaleX = c;
        trAlpha = Math.min(1, ease * 1.4);
        break;
      }
      case 'shake':
        trOffsetX = Math.sin(transProgress * Math.PI * 8) * w * 0.045 * inv;
        trOffsetY = Math.cos(transProgress * Math.PI * 7) * h * 0.04 * inv;
        trRot = Math.sin(transProgress * Math.PI * 6) * 6 * inv;
        trScaleX = 1 + inv * 0.14;
        trScaleY = trScaleX;
        break;
      case 'blur':
        trBlur = inv * 24;
        trAlpha = Math.min(1, ease * 1.3);
        break;
      case 'maskReveal':
        trMaskRatio = Math.max(0.05, ease);
        break;
      case 'glitch':
      case 'rgb':
        trOffsetX = Math.sin(transProgress * 45) * w * 0.025 * inv;
        trAlpha = Math.min(1, ease * 1.35);
        break;
      case 'dipBlack':
        trAlpha = ease;
        break;
      default:
        break;
    }
  }

  const drawW = srcW * fitScale;
  const drawH = srcH * fitScale;

  // Render onto intermediate buffer when GPU Glow, standalone Effect preset, Stacked FX, or clip blurRadius is active
  const primaryPreset = allowEffects ? findEffectPreset(clip.effectId) : undefined;
  const hasStacked = allowEffects && (clip.stackedEffects?.length ?? 0) > 0;
  const hasClipBlur = allowEffects && (clip.effectBlurRadius ?? 0) > 0.5;
  const hasTransShader =
    allowEffects && transProgress < 1 && (clip.transitionIn.type === 'glitch' || clip.transitionIn.type === 'rgb' || animEval.glitchAmt > 0.05);
  const useFxBuffer = Boolean(primaryPreset || hasStacked || hasClipBlur || hasTransShader || animEval.glitchAmt > 0.05);
  const useGlowLayer = allowEffects && Boolean(clip.glow?.enabled);
  const targetSurface = useGlowLayer ? getGlowLayer(w, h) : useFxBuffer ? getFxLayer(w, h) : null;
  const drawCtx = targetSurface ? targetSurface.ctx : ctx;

  const cx = w / 2 + kf.x * (w / 2) + trOffsetX + fxOffsetX + stabDampX + animEval.offsetX;
  const cy = h / 2 + kf.y * (h / 2) + trOffsetY + fxOffsetY + stabDampY + animEval.offsetY;

  const tScaleX = clip.transform.scaleX ?? 1;
  const tScaleY = clip.transform.scaleY ?? 1;
  const clipRotRad = ((kf.rotation + trRot + animEval.rotation) * Math.PI) / 180;
  const clipScaleX = kf.scale * tScaleX * stabBoost * fxScale * trScaleX * animEval.scaleX * (clip.transform.flipH ? -1 : 1);
  const clipScaleY = kf.scale * tScaleY * stabBoost * fxScale * trScaleY * animEval.scaleY * (clip.transform.flipV ? -1 : 1);

  let cropW = drawW, cropH = drawH;
  if (clip.transform.aspectCrop !== 'free') {
    const ratioMap = { '16:9': 16 / 9, '9:16': 9 / 16, '1:1': 1, '4:5': 4 / 5 };
    const targetR = ratioMap[clip.transform.aspectCrop];
    if (drawW / drawH > targetR) cropW = drawH * targetR;
    else cropH = drawW / targetR;
  }

  const rad = (clip.borderRadius || 0) * (w / 1080);
  const hasMask = allowEffects && clip.mask && clip.mask.shape !== 'none';
  const maskState = hasMask ? evaluateMaskAtTime(clip.mask, localTime) : null;
  const needsSoftOrInvertedMask = Boolean(
    hasMask && maskState && (maskState.feather > 1 || clip.mask.invert)
  );

  const filterStr = allowEffects ? buildCombinedCssFilter(clip) : 'none';
  const totalBlur =
    (allowEffects && clip.mask?.blurAmount > 0 ? clip.mask.blurAmount : 0) +
    (hasClipBlur ? clip.effectBlurRadius ?? 0 : 0) +
    trBlur +
    animEval.blurPx;
  const blurStr = totalBlur > 0 ? ` blur(${totalBlur.toFixed(1)}px)` : '';
  const preset = allowEffects ? FILTER_PRESETS.find((f) => f.id === clip.filterId) : undefined;

  const drawVisualPayload = (c2d: CanvasRenderingContext2D, applyHardMaskClip: boolean) => {
    c2d.save();
    c2d.translate(cx, cy);
    c2d.rotate(clipRotRad);
    c2d.scale(clipScaleX, clipScaleY);

    if (rad > 0 || clip.transform.aspectCrop !== 'free') {
      c2d.beginPath();
      c2d.roundRect(-cropW / 2, -cropH / 2, cropW, cropH, rad);
      c2d.clip();
    }

    if (trMaskRatio !== null) {
      c2d.beginPath();
      c2d.arc(0, 0, Math.hypot(cropW, cropH) * 0.55 * trMaskRatio, 0, Math.PI * 2);
      c2d.clip();
    }

    if (applyHardMaskClip && hasMask && maskState) {
      const mOffX = (maskState.centerX ?? 0) * (cropW * 0.5);
      const mOffY = (maskState.centerY ?? 0) * (cropH * 0.5);
      const mRotRad = ((maskState.rotation ?? 0) * Math.PI) / 180;
      c2d.translate(mOffX, mOffY);
      c2d.rotate(mRotRad);
      traceMaskShapePath(c2d, clip.mask, cropW, cropH, maskState.size / 100, w);
      c2d.rotate(-mRotRad);
      c2d.translate(-mOffX, -mOffY);
      c2d.clip();
    }

    c2d.filter = `${filterStr}${blurStr}`.trim();
    c2d.drawImage(processedSource, -drawW / 2, -drawH / 2, drawW, drawH);

    // Motion Blur multi-tap directional trail
    if (allowEffects && (clip.motionBlur ?? 0) > 0) {
      const mb = (clip.motionBlur ?? 0) / 100;
      c2d.save();
      c2d.globalAlpha *= 0.28 * mb;
      c2d.drawImage(processedSource, -drawW / 2 - 12 * mb, -drawH / 2, drawW, drawH);
      c2d.drawImage(processedSource, -drawW / 2 + 12 * mb, -drawH / 2, drawW, drawH);
      c2d.restore();
    }

    c2d.filter = 'none';

    if (preset?.tintOverlay) {
      c2d.save();
      c2d.globalCompositeOperation = preset.tintOverlay.blend;
      c2d.globalAlpha *= preset.tintOverlay.alpha * ((clip.filterIntensity ?? 100) / 100);
      c2d.fillStyle = preset.tintOverlay.color;
      c2d.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
      c2d.restore();
    }

    if (isOverlayTrack && clip.pipBorderWidth > 0) {
      c2d.strokeStyle = clip.pipBorderColor || '#FFFFFF';
      c2d.lineWidth = clip.pipBorderWidth * (w / 1080) * 2;
      c2d.beginPath();
      c2d.roundRect(-cropW / 2, -cropH / 2, cropW, cropH, rad);
      c2d.stroke();
    }

    c2d.restore();
  };

  drawCtx.save();
  drawCtx.globalAlpha = Math.max(0, Math.min(1, kf.opacity * trAlpha * animEval.opacity));
  if (!targetSurface) {
    drawCtx.globalCompositeOperation = clip.blendMode || 'source-over';
  }

  if (needsSoftOrInvertedMask && maskState) {
    const { contentCanvas, contentCtx, alphaCanvas, alphaCtx } = getMaskBuffers(w, h);
    drawVisualPayload(contentCtx, false);

    // Render soft feathered alpha mask on alphaCtx
    alphaCtx.save();
    alphaCtx.translate(cx, cy);
    alphaCtx.rotate(clipRotRad);
    alphaCtx.scale(clipScaleX, clipScaleY);
    alphaCtx.translate((maskState.centerX ?? 0) * (cropW * 0.5), (maskState.centerY ?? 0) * (cropH * 0.5));
    alphaCtx.rotate(((maskState.rotation ?? 0) * Math.PI) / 180);
    const featherPx = Math.max(0, (maskState.feather / 100) * 42 * (w / 720));
    if (featherPx > 0.5) alphaCtx.filter = `blur(${featherPx.toFixed(1)}px)`;
    traceMaskShapePath(alphaCtx, clip.mask, cropW, cropH, maskState.size / 100, w);
    alphaCtx.fillStyle = '#FFFFFF';
    alphaCtx.fill();
    alphaCtx.restore();

    contentCtx.save();
    contentCtx.globalCompositeOperation = clip.mask.invert ? 'destination-out' : 'destination-in';
    contentCtx.drawImage(alphaCanvas, 0, 0);
    contentCtx.restore();

    drawCtx.drawImage(contentCanvas, 0, 0);
  } else {
    drawVisualPayload(drawCtx, true);
  }

  drawCtx.restore();

  // Execute Effects Studio GPU + Procedural FX passes (primary + stacked) on targetSurface before glow
  if (allowEffects && targetSurface) {
    const clipFxOpacity = clip.effectOpacity ?? 100;
    const clipFxSize = (clip.effectSize ?? 100) / 100;
    if (primaryPreset) {
      gpuEffectsEngine.applyEffectToCanvas(
        targetSurface.ctx,
        w,
        h,
        primaryPreset,
        clipIntensity,
        clip.effectSpeed ?? primaryPreset.speedDefault,
        0,
        0,
        localTime,
        clipFxOpacity,
        clipFxSize
      );
    }
    if (clip.stackedEffects?.length) {
      for (const st of clip.stackedEffects) {
        const stPreset = findEffectPreset(st.presetId);
        if (stPreset) {
          gpuEffectsEngine.applyEffectToCanvas(
            targetSurface.ctx,
            w,
            h,
            stPreset,
            st.intensity,
            st.speed || stPreset.speedDefault,
            st.blurRadius || 0,
            st.glowIntensity || 0,
            localTime,
            clipFxOpacity,
            clipFxSize
          );
        }
      }
    }
    if (animEval.glitchAmt > 0.05) {
      const glitchPreset = findEffectPreset('fx-glitch');
      if (glitchPreset) {
        gpuEffectsEngine.applyEffectToCanvas(targetSurface.ctx, w, h, glitchPreset, animEval.glitchAmt * 90, 1.5, 0, 0, localTime);
      }
    }
    if (transProgress < 1 && (clip.transitionIn.type === 'glitch' || clip.transitionIn.type === 'rgb')) {
      const trPreset = findEffectPreset(clip.transitionIn.type === 'rgb' ? 'fx-rgb-split' : 'fx-glitch');
      if (trPreset) {
        gpuEffectsEngine.applyEffectToCanvas(targetSurface.ctx, w, h, trPreset, (1 - transProgress) * 100, 1.6, 0, 0, localTime);
      }
    }
  }

  // Execute GPU Shader Glow pass & composite onto main canvas
  if (useGlowLayer && targetSurface && clip.glow) {
    const glowed = gpuGlowEngine.applyGlow(targetSurface.canvas, clip.glow, localTime);
    ctx.save();
    ctx.globalCompositeOperation = clip.blendMode || 'source-over';
    ctx.drawImage(glowed, 0, 0, w, h);
    ctx.restore();
  } else if (targetSurface) {
    ctx.save();
    ctx.globalCompositeOperation = clip.blendMode || 'source-over';
    ctx.drawImage(targetSurface.canvas, 0, 0, w, h);
    ctx.restore();
  }

  if (!allowEffects) return;

  // Motion-Tracked Glow Spotlight Aura locked onto tracked subject coordinates
  if (clip.trackedGlow?.enabled && clip.trackedGlow.points.length > 0) {
    const pt = evaluateTrackedGlowAtTime(clip.trackedGlow, localTime);
    if (pt) {
      const gx = w / 2 + pt.x * (w / 2);
      const gy = h / 2 + pt.y * (h / 2);
      const gr = Math.max(18, clip.trackedGlow.radius * (w / 540) * Math.max(0.6, pt.scale));
      const intAlpha = Math.min(0.95, Math.max(0.15, (clip.trackedGlow.intensity / 100) * 0.72));
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const grad = ctx.createRadialGradient(gx, gy, gr * 0.08, gx, gy, gr * 1.6);
      grad.addColorStop(0, `${clip.trackedGlow.color}`);
      grad.addColorStop(0.42, `${clip.trackedGlow.color}AA`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = intAlpha;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, gr * 1.6, 0, Math.PI * 2);
      ctx.fill();

      // Luminous inner tracking ring halo
      ctx.globalAlpha = Math.min(1, intAlpha * 0.75);
      ctx.strokeStyle = clip.trackedGlow.color;
      ctx.lineWidth = Math.max(2, gr * 0.08);
      ctx.shadowColor = clip.trackedGlow.color;
      ctx.shadowBlur = gr * 0.55;
      ctx.beginPath();
      ctx.arc(gx, gy, gr * 0.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Light Leaks overlay
  if (clip.lightLeakId && clip.lightLeakId !== 'none') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const shift = Math.sin(localTime * 1.4) * w * 0.15;
    const grad = ctx.createRadialGradient(w * 0.18 + shift, h * 0.22, 10, w * 0.35 + shift, h * 0.3, w * 0.7);
    if (clip.lightLeakId === 'warm-amber') {
      grad.addColorStop(0, 'rgba(251, 146, 60, 0.52)');
      grad.addColorStop(0.5, 'rgba(239, 68, 68, 0.22)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else if (clip.lightLeakId === 'prism-rgb') {
      grad.addColorStop(0, 'rgba(168, 85, 247, 0.48)');
      grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.28)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (transProgress < 1 && (clip.transitionIn.type === 'flash' || clip.transitionIn.type === 'lightLeak')) {
    ctx.save();
    if (clip.transitionIn.type === 'lightLeak') {
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(w * 0.25, h * 0.3, 8, w * 0.5, h * 0.4, w * 0.85);
      g.addColorStop(0, `rgba(251,146,60,${((1 - transProgress) * 0.9).toFixed(2)})`);
      g.addColorStop(0.5, `rgba(168,85,247,${((1 - transProgress) * 0.65).toFixed(2)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = `rgba(255,255,255,${(1 - transProgress) * 0.85})`;
    }
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (clip.laser?.enabled) {
    drawLaserBeamOverlay(ctx, clip.laser, localTime, w, h, clip.trackingTracks);
  }

  if (clip.colorGrade.vignette > 0 || clip.filterId === 'noir-bw' || clip.filterId === 'vintage-78') {
    const vigAmt = Math.min(1, (clip.colorGrade.vignette || 35) / 100);
    const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${(vigAmt * 0.78).toFixed(2)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
}

function renderEffectLayerClip(
  ctx: CanvasRenderingContext2D,
  project: Project,
  fxClip: TimelineClip,
  time: number,
  width: number,
  height: number,
  mediaElements?: Map<string, HTMLVideoElement | HTMLImageElement>
) {
  const localTime = time - fxClip.startTime;
  const cfg = fxClip.effectLayer;
  const opacity = cfg?.opacity ?? fxClip.effectOpacity ?? 100;
  const sizeScale = (cfg?.size ?? fxClip.effectSize ?? 100) / 100;
  const kf = evaluateKeyframes(fxClip, localTime);
  const tx = kf.x;
  const ty = kf.y;
  const ts = Math.max(0.15, kf.scale);
  const tsx = Math.max(0.15, fxClip.transform.scaleX ?? 1);
  const tsy = Math.max(0.15, fxClip.transform.scaleY ?? 1);
  const rotDeg = kf.rotation;
  const hasRegionTransform =
    Math.abs(tx) > 0.002 ||
    Math.abs(ty) > 0.002 ||
    Math.abs(ts - 1) > 0.005 ||
    Math.abs(tsx - 1) > 0.005 ||
    Math.abs(tsy - 1) > 0.005 ||
    Math.abs(rotDeg) > 0.2;

  // Render optional Photo inside Effect (supported in both preview and MP4 export)
  if (cfg?.effectPhotoAssetId && mediaElements) {
    const photoEl = mediaElements.get(cfg.effectPhotoAssetId);
    if (photoEl) {
      const pSrcW =
        photoEl instanceof HTMLVideoElement ? photoEl.videoWidth : photoEl.naturalWidth;
      const pSrcH =
        photoEl instanceof HTMLVideoElement ? photoEl.videoHeight : photoEl.naturalHeight;
      if (pSrcW > 0 && pSrcH > 0) {
        const pScaleBase = Math.max(width / pSrcW, height / pSrcH);
        const pUserScale = Math.max(0.15, Math.min(2.5, cfg.effectPhotoScale ?? 0.65));
        const dw = pSrcW * pScaleBase * pUserScale * ts * tsx;
        const dh = pSrcH * pScaleBase * pUserScale * ts * tsy;
        const pcx = width / 2 + tx * (width / 2);
        const pcy = height / 2 + ty * (height / 2);
        const shape = cfg.effectPhotoMaskShape || 'circle';

        ctx.save();
        ctx.globalCompositeOperation = cfg.effectPhotoBlend || 'screen';
        ctx.globalAlpha = Math.max(0, Math.min(1, ((cfg.effectPhotoOpacity ?? 75) / 100) * (opacity / 100)));
        ctx.translate(pcx, pcy);
        ctx.rotate((rotDeg * Math.PI) / 180);

        if (shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, Math.min(dw, dh) * 0.48, 0, Math.PI * 2);
          ctx.clip();
        } else if (shape === 'vignette') {
          ctx.beginPath();
          ctx.roundRect(-dw * 0.44, -dh * 0.44, dw * 0.88, dh * 0.88, Math.min(dw, dh) * 0.16);
          ctx.clip();
        } else if (shape === 'split') {
          ctx.beginPath();
          ctx.rect(-dw / 2, -dh / 2, dw * 0.5, dh);
          ctx.clip();
        }
        ctx.drawImage(photoEl, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      }
    }
  }

  if (fxClip.laser?.enabled) {
    const activeVideoClip = project.clips.find(
      (c) => c.type === 'video' && time >= c.startTime && time <= c.startTime + c.duration
    );
    const transformedLaser: LaserBeamConfig = hasRegionTransform
      ? {
          ...fxClip.laser,
          x: Math.max(-1.4, Math.min(1.4, fxClip.laser.x + tx)),
          y: Math.max(-1.4, Math.min(1.4, fxClip.laser.y + ty)),
          angle: fxClip.laser.angle + rotDeg,
          length: fxClip.laser.length * ts * ((tsx + tsy) * 0.5),
          thickness: fxClip.laser.thickness * ts,
        }
      : fxClip.laser;
    drawLaserBeamOverlay(ctx, transformedLaser, localTime, width, height, activeVideoClip?.trackingTracks);
  }

  const preset = findEffectPreset(cfg?.presetId || fxClip.effectId);
  const hasFilterLayer = Boolean(cfg?.filterId && cfg.filterId !== 'none');
  const hasGlowLayer = Boolean(fxClip.glow?.enabled);
  if (!preset && !hasFilterLayer && !hasGlowLayer) return;

  const targetCtx = hasRegionTransform ? getFxLayer(width, height).ctx : ctx;
  if (hasRegionTransform) {
    targetCtx.drawImage(ctx.canvas, 0, 0, width, height);
  }

  // Timeline Filter / Adjustment Layer pass
  if (hasFilterLayer && cfg?.filterId) {
    const synthClip: TimelineClip = {
      ...fxClip,
      filterId: cfg.filterId,
      filterIntensity: cfg.filterIntensity ?? 100,
      colorGrade: { ...DEFAULT_COLOR_GRADE, ...(cfg.colorGrade ?? {}) },
    };
    const processed = applyPixelProcessors(targetCtx.canvas, width, height, synthClip, width, height);
    const fFilter = buildCombinedCssFilter(synthClip);
    const fPreset = FILTER_PRESETS.find((f) => f.id === cfg.filterId);

    targetCtx.save();
    targetCtx.globalAlpha = Math.max(0, Math.min(1, opacity / 100));
    targetCtx.filter = fFilter;
    targetCtx.drawImage(processed, 0, 0, width, height);
    targetCtx.filter = 'none';
    if (fPreset?.tintOverlay) {
      targetCtx.globalCompositeOperation = fPreset.tintOverlay.blend;
      targetCtx.globalAlpha *= fPreset.tintOverlay.alpha * ((synthClip.filterIntensity ?? 100) / 100);
      targetCtx.fillStyle = fPreset.tintOverlay.color;
      targetCtx.fillRect(0, 0, width, height);
    }
    targetCtx.restore();
  }

  if (preset) {
    const intensity = evaluateEffectIntensityAtTime(
      cfg?.intensity ?? fxClip.effectIntensity ?? 75,
      cfg?.intensityKeyframes ?? fxClip.effectIntensityKeyframes,
      localTime
    );
    gpuEffectsEngine.applyEffectToCanvas(
      targetCtx,
      width,
      height,
      preset,
      intensity,
      cfg?.speed ?? fxClip.effectSpeed ?? preset.speedDefault,
      cfg?.blurRadius ?? fxClip.effectBlurRadius ?? 0,
      cfg?.glowIntensity ?? 0,
      localTime,
      opacity,
      sizeScale
    );
  }

  if (hasGlowLayer && fxClip.glow) {
    const glowed = gpuGlowEngine.applyGlow(targetCtx.canvas, fxClip.glow, localTime);
    targetCtx.save();
    targetCtx.globalAlpha = Math.max(0, Math.min(1, opacity / 100));
    targetCtx.drawImage(glowed, 0, 0, width, height);
    targetCtx.restore();
  }

  if (hasRegionTransform) {
    const cx = width / 2 + tx * (width / 2);
    const cy = height / 2 + ty * (height / 2);
    const rw = width * ts * tsx;
    const rh = height * ts * tsy;
    ctx.save();
    ctx.beginPath();
    ctx.translate(cx, cy);
    ctx.rotate((rotDeg * Math.PI) / 180);
    ctx.rect(-rw / 2, -rh / 2, rw, rh);
    ctx.rotate((-rotDeg * Math.PI) / 180);
    ctx.translate(-cx, -cy);
    ctx.clip();
    ctx.globalAlpha = Math.max(0, Math.min(1, kf.opacity));
    ctx.drawImage(targetCtx.canvas, 0, 0, width, height);
    ctx.restore();
  }
}

function renderPass(
  ctx: CanvasRenderingContext2D,
  project: Project,
  time: number,
  mediaElements: Map<string, HTMLVideoElement | HTMLImageElement>,
  width: number,
  height: number,
  allowEffects: boolean
) {
  ctx.save();
  ctx.fillStyle = project.canvasBackground || '#050507';
  ctx.fillRect(0, 0, width, height);

  const trackMap = new Map(project.tracks.map((t) => [t.id, t]));
  const activeClips = project.clips.filter(
    (c) => time >= c.startTime && time <= c.startTime + c.duration && !trackMap.get(c.trackId)?.hidden
  );
  const renderedIds = new Set<string>();

  const drawSingleTrackClip = (clip: TimelineClip, trackKind: string) => {
    renderedIds.add(clip.id);
    if (clip.type === 'animation' || trackKind === 'animation') {
      if (allowEffects && clip.animationLayerPreset && clip.animationLayerPreset !== 'none') {
        const localTime = time - clip.startTime;
        const acc: ClipAnimationEval = {
          offsetX: 0,
          offsetY: 0,
          scaleX: 1,
          scaleY: 1,
          rotation: 0,
          opacity: 1,
          blurPx: 0,
          glitchAmt: 0,
        };
        applySlotAnimation(
          {
            presetId: clip.animationLayerPreset,
            duration: clip.duration,
            speed: clip.animationLayerSpeed ?? 1,
            intensity: clip.animationLayerIntensity ?? 80,
            direction: clip.animationLayerDirection ?? 'auto',
          },
          'loop',
          localTime,
          clip.duration,
          width,
          height,
          acc
        );
        const fxBuf = getFxLayer(width, height);
        fxBuf.ctx.drawImage(ctx.canvas, 0, 0, width, height);
        ctx.save();
        ctx.fillStyle = project.canvasBackground || '#050507';
        ctx.fillRect(0, 0, width, height);
        ctx.globalAlpha = Math.max(0, Math.min(1, acc.opacity));
        if (acc.blurPx > 0.5) ctx.filter = `blur(${acc.blurPx.toFixed(1)}px)`;
        ctx.translate(width / 2 + acc.offsetX, height / 2 + acc.offsetY);
        ctx.rotate((acc.rotation * Math.PI) / 180);
        ctx.scale(acc.scaleX, acc.scaleY);
        ctx.drawImage(fxBuf.canvas, -width / 2, -height / 2, width, height);
        ctx.filter = 'none';
        ctx.restore();
      }
      return;
    }
    if (clip.type === 'effect') {
      if (allowEffects) {
        renderEffectLayerClip(ctx, project, clip, time, width, height, mediaElements);
      }
      return;
    }
    if (clip.type === 'sticker') {
      if (!clip.stickerId && !clip.stickerEmoji) return;
      const localTime = time - clip.startTime;
      const kf = evaluateKeyframes(clip, localTime);
      const useGlow = allowEffects && Boolean(clip.glow?.enabled);
      const layer = useGlow ? getGlowLayer(width, height) : null;
      const sCtx = layer ? layer.ctx : ctx;
      const tScaleX = (clip.transform.scaleX ?? 1) * (clip.transform.flipH ? -1 : 1);
      const tScaleY = (clip.transform.scaleY ?? 1) * (clip.transform.flipV ? -1 : 1);

      sCtx.save();
      if (!layer) sCtx.globalCompositeOperation = clip.blendMode || 'source-over';
      sCtx.globalAlpha = kf.opacity;
      const cx = width / 2 + kf.x * (width / 2);
      const cy = height / 2 + kf.y * (height / 2);
      sCtx.translate(cx, cy);
      sCtx.rotate((kf.rotation * Math.PI) / 180);
      sCtx.scale(kf.scale * tScaleX, kf.scale * tScaleY);
      drawStickerOnCanvas(sCtx, clip, Math.round(width * 0.22));
      sCtx.restore();

      if (useGlow && layer && clip.glow) {
        const glowed = gpuGlowEngine.applyGlow(layer.canvas, clip.glow, localTime);
        ctx.save();
        ctx.globalCompositeOperation = clip.blendMode || 'source-over';
        ctx.drawImage(glowed, 0, 0, width, height);
        ctx.restore();
      }
      return;
    }
    if (clip.type === 'text') {
      drawTextClipOnCanvas(ctx, clip, time - clip.startTime, width, height, allowEffects);
      return;
    }
    if (clip.assetId && (clip.type === 'video' || clip.type === 'image')) {
      const el = mediaElements.get(clip.assetId);
      const lut = clip.lutId && project.customLuts ? project.customLuts[clip.lutId] : undefined;
      if (el) {
        drawVisualClip(
          ctx,
          clip,
          el,
          time - clip.startTime,
          width,
          height,
          trackKind === 'overlay',
          allowEffects,
          lut
        );
      }
    }
  };

  // Bottom-most track in timeline draws first; top-most track draws last (supports Effect layers above OR below Video)
  const zOrderedTracks = [...project.tracks].reverse();
  for (const track of zOrderedTracks) {
    if (track.hidden || track.kind === 'audio' || track.kind === 'music') continue;
    const trackClips = activeClips.filter((c) => c.trackId === track.id);
    for (const clip of trackClips) {
      drawSingleTrackClip(clip, track.kind);
    }
  }

  // Fallback for any active clip referencing a removed/unknown trackId
  for (const clip of activeClips) {
    if (!renderedIds.has(clip.id) && clip.type !== 'audio') {
      drawSingleTrackClip(clip, 'overlay');
    }
  }

  ctx.restore();
}

export function getVisualFitScale(
  srcW: number,
  srcH: number,
  canvasW: number,
  canvasH: number,
  isOverlayTrack: boolean,
  fitMode: 'fit' | 'fill' | 'original' = 'fit'
): number {
  const safeSrcW = Math.max(1, srcW);
  const safeSrcH = Math.max(1, srcH);
  if (isOverlayTrack) {
    return fitMode === 'fill'
      ? Math.max(canvasW / safeSrcW, canvasH / safeSrcH)
      : Math.min((canvasW * 0.45) / safeSrcW, (canvasH * 0.45) / safeSrcH);
  }
  return fitMode === 'fill'
    ? Math.max(canvasW / safeSrcW, canvasH / safeSrcH)
    : Math.min(canvasW / safeSrcW, canvasH / safeSrcH);
}

export interface ClipCanvasBounds {
  cx: number;
  cy: number;
  boxW: number;
  boxH: number;
  rotationDeg: number;
}

let measureTextCtx: CanvasRenderingContext2D | null = null;

export function getClipCanvasBounds(
  clip: TimelineClip,
  project: Project,
  mediaElements: Map<string, HTMLVideoElement | HTMLImageElement> | null,
  canvasW: number,
  canvasH: number,
  localTime: number
): ClipCanvasBounds {
  const kf = evaluateKeyframes(clip, localTime);
  const tScaleX = Math.max(0.15, clip.transform.scaleX ?? 1);
  const tScaleY = Math.max(0.15, clip.transform.scaleY ?? 1);
  const cx = canvasW / 2 + kf.x * (canvasW / 2);
  const cy = canvasH / 2 + kf.y * (canvasH / 2);
  const rotationDeg = kf.rotation;

  if (clip.type === 'sticker') {
    const base = Math.round(canvasW * 0.24);
    return {
      cx,
      cy,
      boxW: Math.max(24, base * kf.scale * tScaleX),
      boxH: Math.max(24, base * kf.scale * tScaleY),
      rotationDeg,
    };
  }

  if (clip.type === 'text' && clip.textStyle) {
    const style = clip.textStyle;
    const scaleFactor = canvasW / 1080;
    const fontSize = Math.max(12, Math.round(style.fontSize * scaleFactor));
    if (!measureTextCtx && typeof document !== 'undefined') {
      measureTextCtx = document.createElement('canvas').getContext('2d');
    }
    let widest = fontSize * 4;
    let lineCount = 1;
    if (measureTextCtx) {
      const weight = style.bold ? '700' : '500';
      const slant = style.italic ? 'italic ' : '';
      measureTextCtx.font = `${slant}${weight} ${fontSize}px ${style.fontFamily}, sans-serif`;
      const visibleText = (style.uppercase ? style.text.toUpperCase() : style.text) || 'Text';
      const rawLines = visibleText.split('\n');
      const maxWidth = canvasW * 0.84;
      const lines: string[] = [];
      for (const raw of rawLines) {
        const words = raw.split(' ');
        let current = '';
        for (const word of words) {
          const test = current ? `${current} ${word}` : word;
          if (measureTextCtx.measureText(test).width > maxWidth && current) {
            lines.push(current);
            current = word;
          } else {
            current = test;
          }
        }
        lines.push(current);
      }
      lineCount = Math.max(1, lines.length);
      widest = 0;
      for (const l of lines) widest = Math.max(widest, measureTextCtx.measureText(l).width);
    }
    const lineHeight = fontSize * (style.lineSpacing ?? 1.25);
    const baseW = Math.max(48, widest + fontSize * 1.1);
    const baseH = Math.max(36, lineCount * lineHeight + fontSize * 0.64);
    return {
      cx,
      cy,
      boxW: baseW * kf.scale * tScaleX,
      boxH: baseH * kf.scale * tScaleY,
      rotationDeg,
    };
  }

  if (clip.type === 'effect') {
    return {
      cx,
      cy,
      boxW: Math.max(36, canvasW * kf.scale * tScaleX),
      boxH: Math.max(36, canvasH * kf.scale * tScaleY),
      rotationDeg,
    };
  }

  const trackKind = project.tracks.find((t) => t.id === clip.trackId)?.kind;
  const isOverlay = trackKind === 'overlay';
  const el = clip.assetId && mediaElements ? mediaElements.get(clip.assetId) : undefined;
  const asset = clip.assetId ? project.assets[clip.assetId] : undefined;
  const srcW =
    el instanceof HTMLVideoElement
      ? el.videoWidth || asset?.width || canvasW
      : el instanceof HTMLImageElement
      ? el.naturalWidth || asset?.width || canvasW
      : asset?.width || canvasW;
  const srcH =
    el instanceof HTMLVideoElement
      ? el.videoHeight || asset?.height || canvasH
      : el instanceof HTMLImageElement
      ? el.naturalHeight || asset?.height || canvasH
      : asset?.height || canvasH;

  const fitScale = getVisualFitScale(srcW, srcH, canvasW, canvasH, isOverlay, clip.transform.fitMode ?? 'fit');
  let cropW = srcW * fitScale;
  let cropH = srcH * fitScale;
  if (clip.transform.aspectCrop !== 'free') {
    const ratioMap = { '16:9': 16 / 9, '9:16': 9 / 16, '1:1': 1, '4:5': 4 / 5 };
    const targetR = ratioMap[clip.transform.aspectCrop];
    if (cropW / cropH > targetR) cropW = cropH * targetR;
    else cropH = cropW / targetR;
  }

  return {
    cx,
    cy,
    boxW: Math.max(24, cropW * kf.scale * tScaleX),
    boxH: Math.max(24, cropH * kf.scale * tScaleY),
    rotationDeg,
  };
}

export function renderFrameToCanvas(
  ctx: CanvasRenderingContext2D,
  project: Project,
  time: number,
  mediaElements: Map<string, HTMLVideoElement | HTMLImageElement>,
  width: number,
  height: number,
  beforeAfterSplit?: number | null,
  smartHdr = false
) {
  if (typeof beforeAfterSplit === 'number' && beforeAfterSplit > 0 && beforeAfterSplit < 1) {
    if (!beforeAfterCanvas) {
      beforeAfterCanvas = document.createElement('canvas');
      beforeAfterCtx = beforeAfterCanvas.getContext('2d');
    }
    if (beforeAfterCanvas.width !== width || beforeAfterCanvas.height !== height) {
      beforeAfterCanvas.width = width;
      beforeAfterCanvas.height = height;
    }

    // Left = Before (unprocessed), Right = After (full GPU Glow, Filters, Effects, 3D Text)
    renderPass(beforeAfterCtx!, project, time, mediaElements, width, height, false);
    renderPass(ctx, project, time, mediaElements, width, height, true);

    const splitX = Math.round(width * beforeAfterSplit);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, splitX, height);
    ctx.clip();
    ctx.drawImage(beforeAfterCanvas, 0, 0);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(2, Math.round(width * 0.004));
    ctx.beginPath();
    ctx.moveTo(splitX, 0);
    ctx.lineTo(splitX, height);
    ctx.stroke();

    ctx.fillStyle = 'rgba(9,9,11,0.78)';
    ctx.fillRect(14, 14, 72, 26);
    ctx.fillRect(width - 86, 14, 72, 26);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${Math.round(width * 0.024)}px 'Plus Jakarta Sans', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BEFORE', 50, 27);
    ctx.fillText('AFTER', width - 50, 27);
    ctx.restore();
    return;
  }

  renderPass(ctx, project, time, mediaElements, width, height, true);

  if (smartHdr) {
    const fxBuf = getFxLayer(width, height);
    fxBuf.ctx.clearRect(0, 0, width, height);
    fxBuf.ctx.drawImage(ctx.canvas, 0, 0, width, height);

    ctx.save();
    ctx.filter = 'contrast(1.07) saturate(1.13) brightness(1.03)';
    ctx.drawImage(fxBuf.canvas, 0, 0, width, height);
    ctx.filter = 'none';

    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.12;
    ctx.drawImage(fxBuf.canvas, 0, 0, width, height);
    ctx.restore();
  }
}
