import {
  DEFAULT_GLOW,
  GLOW_PRESETS,
  TEMPLATE_DEFS,
  TemplateDef,
  createBaseClip,
  createDefaultTracks,
  ensureStudioTracks,
} from '../data/presets';
import {
  STORE_MUSIC_ITEMS,
  STORE_TEMPLATES,
  StoreTemplateItem,
} from '../data/storeCatalog';
import { AspectRatio, MediaAsset, Project, TimelineClip } from '../types/editor';
import { generateBuiltInMusicAsset, generateStoreMusicAsset, inspectAndImportFile, uid } from './mediaProcessor';

export function formatTimecode(seconds: number, fps = 30): string {
  const safe = Math.max(0, seconds);
  const safeFps = Math.max(1, Math.round(fps || 30));
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe % 1) * safeFps) % safeFps;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(frames).padStart(2, '0')}`;
}

export function createEmptyProject(
  name = 'Untitled Project',
  aspectRatio: AspectRatio = '9:16',
  platformPreset: Project['platformPreset'] = 'general'
): Project {
  const now = Date.now();
  return {
    id: uid('proj'),
    name,
    aspectRatio,
    fps: 30,
    canvasBackground: '#050507',
    createdAt: now,
    updatedAt: now,
    isDraft: true,
    platformPreset,
    tracks: createDefaultTracks(),
    clips: [],
    assets: {},
  };
}

export function createClipFromAsset(asset: MediaAsset, trackId: string, startTime: number): TimelineClip {
  const dur = asset.type === 'image' ? 5 : Math.max(0.5, asset.duration);
  return createBaseClip({
    id: uid('clip'),
    trackId,
    assetId: asset.id,
    type: asset.type,
    name: asset.name,
    startTime,
    duration: dur,
    inPoint: 0,
    outPoint: dur,
    sourceDuration: dur,
  });
}

export async function createProjectFromTemplate(templateId: string): Promise<Project> {
  const tpl: TemplateDef = TEMPLATE_DEFS.find((t) => t.id === templateId) ?? TEMPLATE_DEFS[0];
  const now = Date.now();
  const imgAssetId = uid('tpl-img');

  const imgAsset: MediaAsset = {
    id: imgAssetId,
    name: `${tpl.title} Frame`,
    type: 'image',
    mimeType: 'image/jpeg',
    size: 0,
    duration: tpl.duration,
    width: tpl.aspectRatio === '16:9' ? 1920 : 1080,
    height: tpl.aspectRatio === '16:9' ? 1080 : 1920,
    staticUrl: tpl.thumbnail,
    thumbnails: [tpl.thumbnail],
  };

  const musicAsset = await generateBuiltInMusicAsset(tpl.musicId);
  const half = tpl.duration / 2;

  const clip1 = createBaseClip({
    id: uid('clip'),
    trackId: 'track-video',
    assetId: imgAssetId,
    type: 'image',
    name: `${tpl.title} · Part 1`,
    startTime: 0,
    duration: half,
    sourceDuration: tpl.duration,
    filterId: tpl.filterId,
    filterIntensity: 90,
    transitionIn: { type: 'dipBlack', duration: 0.7 },
    keyframes: [
      { id: uid('kf'), time: 0, x: 0, y: 0, scale: 1.0, rotation: 0, opacity: 1, easing: 'easeInOut' },
      { id: uid('kf'), time: half, x: -0.04, y: -0.02, scale: 1.16, rotation: 0, opacity: 1, easing: 'easeInOut' },
    ],
  });

  const clip2 = createBaseClip({
    id: uid('clip'),
    trackId: 'track-video',
    assetId: imgAssetId,
    type: 'image',
    name: `${tpl.title} · Part 2`,
    startTime: half,
    duration: half,
    sourceDuration: tpl.duration,
    filterId: tpl.filterId,
    filterIntensity: 100,
    transitionIn: { type: 'dissolve', duration: 0.6 },
    colorGrade: {
      exposure: 4,
      brightness: 0,
      contrast: 12,
      saturation: 10,
      temperature: 0,
      tint: 0,
      sharpen: 15,
      vignette: 32,
    },
    keyframes: [
      { id: uid('kf'), time: 0, x: 0.04, y: 0.02, scale: 1.18, rotation: 0, opacity: 1, easing: 'easeInOut' },
      { id: uid('kf'), time: half, x: 0, y: 0, scale: 1.02, rotation: 0, opacity: 1, easing: 'easeInOut' },
    ],
  });

  const titleClip = createBaseClip({
    id: uid('clip'),
    trackId: 'track-text',
    type: 'text',
    name: tpl.headline,
    startTime: 0.4,
    duration: Math.max(3, half - 0.5),
    sourceDuration: tpl.duration,
    transform: { aspectCrop: 'free', scale: 1, x: 0, y: -0.1, rotation: 0, flipH: false, flipV: false },
    textStyle: {
      text: tpl.headline,
      fontFamily: 'Outfit',
      fontSize: 72,
      color: '#FFFFFF',
      strokeColor: '#000000',
      strokeWidth: 0,
      backgroundColor: '#000000',
      backgroundOpacity: 0,
      align: 'center',
      bold: true,
      italic: false,
      letterSpacing: 4,
      animation: 'slideUp',
    },
  });

  const subClip = createBaseClip({
    id: uid('clip'),
    trackId: 'track-text',
    type: 'text',
    name: tpl.subheadline,
    startTime: half + 0.3,
    duration: Math.max(2.5, half - 0.6),
    sourceDuration: tpl.duration,
    transform: { aspectCrop: 'free', scale: 1, x: 0, y: 0.28, rotation: 0, flipH: false, flipV: false },
    textStyle: {
      text: tpl.subheadline,
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 42,
      color: '#FFFFFF',
      strokeColor: '#000000',
      strokeWidth: 0,
      backgroundColor: '#09090B',
      backgroundOpacity: 0.72,
      align: 'center',
      bold: true,
      italic: false,
      letterSpacing: 1,
      animation: 'fade',
      isCaption: true,
      captionPreset: 'minimal',
    },
  });

  const audioClip = createBaseClip({
    id: uid('clip'),
    trackId: 'track-music',
    assetId: musicAsset.id,
    type: 'audio',
    name: musicAsset.name,
    startTime: 0,
    duration: tpl.duration,
    inPoint: 0,
    outPoint: tpl.duration,
    sourceDuration: musicAsset.duration,
    volume: 0.85,
    fadeIn: 0.6,
    fadeOut: 1.0,
  });

  return {
    id: uid('proj'),
    name: tpl.title,
    aspectRatio: tpl.aspectRatio,
    fps: 30,
    createdAt: now,
    updatedAt: now,
    isDraft: true,
    platformPreset: tpl.aspectRatio === '9:16' ? 'reels' : 'youtube',
    thumbnail: tpl.thumbnail,
    tracks: createDefaultTracks(),
    clips: [clip1, clip2, titleClip, subClip, audioClip],
    assets: {
      [imgAssetId]: imgAsset,
      [musicAsset.id]: musicAsset,
    },
  };
}

export async function createProjectFromStoreTemplate(
  storeTpl: StoreTemplateItem,
  customMediaBlob?: Blob
): Promise<Project> {
  const now = Date.now();
  let mediaAsset: MediaAsset;

  if (customMediaBlob) {
    mediaAsset = await inspectAndImportFile(customMediaBlob, `${storeTpl.title}.mp4`);
  } else {
    const imgAssetId = uid('store-tpl-img');
    mediaAsset = {
      id: imgAssetId,
      name: `${storeTpl.title} Frame`,
      type: 'image',
      mimeType: 'image/jpeg',
      size: 0,
      duration: storeTpl.duration,
      width: storeTpl.aspectRatio === '16:9' ? 1920 : 1080,
      height: storeTpl.aspectRatio === '16:9' ? 1080 : 1920,
      staticUrl: storeTpl.thumbnail,
      thumbnails: [storeTpl.thumbnail],
    };
  }

  const musicDef = STORE_MUSIC_ITEMS.find((m) => m.id === storeTpl.musicId) ?? STORE_MUSIC_ITEMS[0];
  const musicAsset = await generateStoreMusicAsset(musicDef);
  const glowPresetDef = storeTpl.glowPreset
    ? GLOW_PRESETS.find((g) => g.id === storeTpl.glowPreset)
    : undefined;

  const half = storeTpl.duration / 2;

  const clip1 = createBaseClip({
    id: uid('clip'),
    trackId: 'track-video',
    assetId: mediaAsset.id,
    type: mediaAsset.type,
    name: `${storeTpl.title} · Intro`,
    startTime: 0,
    duration: half,
    sourceDuration: mediaAsset.duration,
    filterId: storeTpl.filterId || 'none',
    filterIntensity: 95,
    effectId: storeTpl.effectId || 'none',
    effectIntensity: 65,
    transitionIn: { type: 'zoomIn', duration: 0.6 },
    glow: glowPresetDef
      ? {
          ...DEFAULT_GLOW,
          enabled: true,
          presetId: glowPresetDef.id,
          color: glowPresetDef.color,
          intensity: glowPresetDef.intensity,
          radius: glowPresetDef.radius,
          blurAmount: glowPresetDef.blurAmount,
          brightness: glowPresetDef.brightness,
          animation: storeTpl.category === 'Beat Sync' ? 'pulse' : 'breathe',
        }
      : { ...DEFAULT_GLOW },
    keyframes: [
      { id: uid('kf'), time: 0, x: 0, y: 0, scale: 1.0, rotation: 0, opacity: 1, easing: 'easeInOut' },
      { id: uid('kf'), time: half, x: 0, y: 0, scale: 1.14, rotation: 0, opacity: 1, easing: 'easeInOut' },
    ],
  });

  const clip2 = createBaseClip({
    id: uid('clip'),
    trackId: 'track-video',
    assetId: mediaAsset.id,
    type: mediaAsset.type,
    name: `${storeTpl.title} · Drop`,
    startTime: half,
    duration: half,
    sourceDuration: mediaAsset.duration,
    filterId: storeTpl.filterId || 'none',
    filterIntensity: 100,
    effectId: storeTpl.effectId || 'none',
    effectIntensity: 75,
    transitionIn: { type: 'flash', duration: 0.45 },
    keyframes: [
      { id: uid('kf'), time: 0, x: 0, y: 0, scale: 1.18, rotation: 0, opacity: 1, easing: 'spring' },
      { id: uid('kf'), time: half, x: 0, y: 0, scale: 1.02, rotation: 0, opacity: 1, easing: 'easeInOut' },
    ],
  });

  const titleClip = createBaseClip({
    id: uid('clip'),
    trackId: 'track-text',
    type: 'text',
    name: storeTpl.headline,
    startTime: 0.3,
    duration: Math.max(2.5, half - 0.3),
    sourceDuration: storeTpl.duration,
    transform: { aspectCrop: 'free', scale: 1, x: 0, y: -0.08, rotation: 0, flipH: false, flipV: false },
    glow: glowPresetDef
      ? {
          ...DEFAULT_GLOW,
          enabled: true,
          presetId: 'text-glow',
          color: glowPresetDef.color,
          intensity: 110,
          radius: 22,
          blurAmount: 14,
          animation: 'pulse',
        }
      : { ...DEFAULT_GLOW },
    textStyle: {
      text: storeTpl.headline,
      fontFamily: 'Bebas Neue',
      fontSize: 84,
      color: '#FFFFFF',
      gradientEnabled: true,
      gradientColorEnd: '#A78BFA',
      strokeColor: '#000000',
      strokeWidth: 3,
      backgroundColor: '#000000',
      backgroundOpacity: 0,
      align: 'center',
      bold: true,
      italic: false,
      letterSpacing: 4,
      depth3d: 8,
      depthColor: '#3B0764',
      animation: 'pop',
    },
  });

  const subClip = createBaseClip({
    id: uid('clip'),
    trackId: 'track-text',
    type: 'text',
    name: storeTpl.subheadline,
    startTime: half + 0.2,
    duration: Math.max(2.2, half - 0.5),
    sourceDuration: storeTpl.duration,
    transform: { aspectCrop: 'free', scale: 1, x: 0, y: 0.28, rotation: 0, flipH: false, flipV: false },
    textStyle: {
      text: storeTpl.subheadline,
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 42,
      color: '#FFFFFF',
      strokeColor: '#000000',
      strokeWidth: 0,
      backgroundColor: '#1E1B4B',
      backgroundOpacity: 0.78,
      align: 'center',
      bold: true,
      italic: false,
      letterSpacing: 1,
      animation: 'slideUp',
      isCaption: true,
      captionPreset: 'boldPop',
    },
  });

  const audioClip = createBaseClip({
    id: uid('clip'),
    trackId: 'track-music',
    assetId: musicAsset.id,
    type: 'audio',
    name: musicAsset.name,
    startTime: 0,
    duration: storeTpl.duration,
    inPoint: 0,
    outPoint: storeTpl.duration,
    sourceDuration: musicAsset.duration,
    volume: 0.85,
    fadeIn: 0.4,
    fadeOut: 0.8,
  });

  const preset: Project['platformPreset'] =
    storeTpl.category === 'YouTube Shorts'
      ? 'shorts'
      : storeTpl.category === 'Instagram Reels'
      ? 'reels'
      : storeTpl.aspectRatio === '16:9'
      ? 'youtube'
      : 'general';

  return {
    id: uid('proj'),
    name: storeTpl.title,
    aspectRatio: storeTpl.aspectRatio,
    fps: 30,
    createdAt: now,
    updatedAt: now,
    isDraft: true,
    platformPreset: preset,
    thumbnail: storeTpl.thumbnail,
    tracks: createDefaultTracks(),
    clips: [clip1, clip2, titleClip, subClip, audioClip],
    assets: {
      [mediaAsset.id]: mediaAsset,
      [musicAsset.id]: musicAsset,
    },
  };
}

export async function applyStoreTemplateToProject(
  existing: Project,
  storeTpl: StoreTemplateItem
): Promise<Project> {
  const musicDef = STORE_MUSIC_ITEMS.find((m) => m.id === storeTpl.musicId) ?? STORE_MUSIC_ITEMS[0];
  const musicAsset = await generateStoreMusicAsset(musicDef);
  const glowPresetDef = storeTpl.glowPreset
    ? GLOW_PRESETS.find((g) => g.id === storeTpl.glowPreset)
    : undefined;

  const trackMap = new Map(existing.tracks.map((t) => [t.id, t]));
  const updatedClips = existing.clips.map((c) => {
    const t = trackMap.get(c.trackId);
    if (t?.kind === 'video' || t?.kind === 'overlay') {
      return {
        ...c,
        filterId: storeTpl.filterId || c.filterId,
        effectId: storeTpl.effectId || c.effectId,
        transitionIn: { type: 'zoomIn' as const, duration: 0.5 },
        glow: glowPresetDef
          ? {
              ...DEFAULT_GLOW,
              enabled: true,
              presetId: glowPresetDef.id,
              color: glowPresetDef.color,
              intensity: glowPresetDef.intensity,
              radius: glowPresetDef.radius,
              blurAmount: glowPresetDef.blurAmount,
              brightness: glowPresetDef.brightness,
            }
          : c.glow,
      };
    }
    return c;
  });

  const titleClip = createBaseClip({
    id: uid('clip'),
    trackId: existing.tracks.find((t) => t.kind === 'text')?.id || 'track-text',
    type: 'text',
    name: storeTpl.headline,
    startTime: 0.2,
    duration: Math.min(4, storeTpl.duration / 2),
    sourceDuration: 4,
    textStyle: {
      text: storeTpl.headline,
      fontFamily: 'Bebas Neue',
      fontSize: 78,
      color: '#FFFFFF',
      strokeColor: '#000000',
      strokeWidth: 4,
      backgroundColor: '#000000',
      backgroundOpacity: 0,
      align: 'center',
      bold: true,
      italic: false,
      letterSpacing: 4,
      depth3d: 8,
      depthColor: '#6D28D9',
      animation: 'pop',
    },
  });

  const audioTrackId =
    existing.tracks.find((t) => t.kind === 'music')?.id ||
    existing.tracks.find((t) => t.kind === 'audio')?.id ||
    'track-music';
  const audioClip = createBaseClip({
    id: uid('clip'),
    trackId: audioTrackId,
    assetId: musicAsset.id,
    type: 'audio',
    name: musicAsset.name,
    startTime: 0,
    duration: storeTpl.duration,
    inPoint: 0,
    outPoint: storeTpl.duration,
    sourceDuration: musicAsset.duration,
    volume: 0.8,
    fadeIn: 0.4,
    fadeOut: 0.8,
  });

  return {
    ...existing,
    tracks: ensureStudioTracks(existing.tracks),
    aspectRatio: storeTpl.aspectRatio,
    updatedAt: Date.now(),
    assets: {
      ...existing.assets,
      [musicAsset.id]: musicAsset,
    },
    clips: [...updatedClips, titleClip, audioClip],
  };
}

export { STORE_TEMPLATES };
