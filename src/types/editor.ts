export type AspectRatio = '9:16' | '16:9' | '1:1' | '4:5' | 'custom';

export type MediaType = 'video' | 'image' | 'audio' | 'text' | 'sticker' | 'effect' | 'animation';

export type TrackKind =
  | 'video'
  | 'overlay'
  | 'effect'
  | 'filter'
  | 'text'
  | 'sticker'
  | 'audio'
  | 'music'
  | 'animation';

export type EasingType = 'linear' | 'easeInOut' | 'spring';

export interface Keyframe {
  id: string;
  time: number; // seconds relative to clip start
  x: number; // normalized -1 to 1 offset from center (0 = center)
  y: number; // normalized -1 to 1 offset from center (0 = center)
  scale: number; // 1 = 100%
  rotation: number; // degrees
  opacity: number; // 0 to 1
  easing: EasingType;
}

export interface ColorGrade {
  exposure: number; // -100 to 100
  brightness: number; // -100 to 100
  contrast: number; // -100 to 100
  saturation: number; // -100 to 100
  temperature: number; // -100 to 100
  tint: number; // -100 to 100
  highlights?: number; // -100 to 100
  shadows?: number; // -100 to 100
  sharpen: number; // 0 to 100
  denoise?: number; // 0 to 100 visual noise reduction
  clarity?: number; // -100 to 100 midtone local contrast
  vibrance?: number; // -100 to 100 saturation-aware color boost
  fade?: number; // 0 to 100 lifted matte blacks
  vignette: number; // 0 to 100
}

export interface ChromaKeyConfig {
  enabled: boolean;
  color: string; // hex e.g. '#00FF00'
  similarity: number; // 0 to 100
  smoothness: number; // 0 to 100
  spill: number; // 0 to 100
}

export interface BackgroundRemoverConfig {
  enabled: boolean;
  cutoutType?: 'ai' | 'person' | 'object' | 'manual';
  threshold: number; // 0 to 100
  feather: number; // 0 to 100
  hairRefine?: number; // 0 to 100
  mode: 'transparent' | 'blur' | 'solid' | 'gradient' | 'image';
  backdropColor: string;
  backdropColorEnd: string;
  backdropImageUrl?: string;
  outlineEnabled?: boolean;
  outlineColor?: string;
  outlineWidth?: number; // 1 to 24px
  neonOutline?: boolean;
  shadowOpacity?: number; // 0 to 100
  shadowBlur?: number; // 0 to 40
  subjectBox?: { x: number; y: number; w: number; h: number };
}

export interface ObjectRemoverConfig {
  enabled: boolean;
  x: number; // 0 to 1 normalized center X
  y: number; // 0 to 1 normalized center Y
  width: number; // 0.04 to 0.6 normalized width
  height: number; // 0.04 to 0.6 normalized height
  feather: number; // 0 to 100
}

export type GlowPresetId =
  | 'neon-glow'
  | 'blue-glow'
  | 'red-glow'
  | 'green-glow'
  | 'purple-glow'
  | 'pink-glow'
  | 'golden-glow'
  | 'white-glow'
  | 'rgb-glow'
  | 'laser-glow'
  | 'soft-glow'
  | 'outer-glow'
  | 'inner-glow'
  | 'text-glow'
  | 'object-glow'
  | 'edge-glow'
  | 'pulse-glow'
  | 'animated-glow'
  | 'neon-outline'
  | 'cinematic-glow'
  | 'soft-light-glow'
  | 'bloom-effect'
  | 'lens-glow'
  | 'flash-glow';

export type GlowAnimationType = 'none' | 'pulse' | 'breathe' | 'strobe' | 'rgbCycle' | 'flicker';

export interface GlowConfig {
  enabled: boolean;
  presetId: GlowPresetId;
  intensity: number; // 0 to 200
  radius: number; // 0 to 80
  blurAmount: number; // 0 to 60
  brightness: number; // -50 to 100
  opacity: number; // 0 to 100
  color: string; // hex color
  animation: GlowAnimationType;
  speed: number; // 0.2 to 5.0
}

export type MaskShapeId =
  | 'none'
  | 'circle'
  | 'rectangle'
  | 'linear'
  | 'mirror'
  | 'split'
  | 'heart'
  | 'star'
  | 'custom'
  | 'radial'
  | 'rounded'
  | 'filmstrip';

export interface MaskKeyframe {
  id: string;
  time: number; // seconds relative to clip start
  centerX: number; // -1 to 1
  centerY: number; // -1 to 1
  size: number; // 10 to 100
  rotation: number; // -180 to 180
  feather: number; // 0 to 100
}

export interface MaskConfig {
  shape: MaskShapeId;
  size: number; // 10 to 100
  feather: number; // 0 to 100
  invert: boolean;
  blurAmount: number; // 0 to 40
  rotation?: number; // -180 to 180
  centerX?: number; // -1 to 1
  centerY?: number; // -1 to 1
  customSides?: number; // 3 to 12
  customStar?: boolean;
  keyframes?: MaskKeyframe[];
}

export type BlendModeId =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'soft-light'
  | 'hard-light'
  | 'darken'
  | 'lighten'
  | 'difference'
  | 'lighter'
  | 'color-dodge'
  | 'color-burn';

export interface TrackingKeyframe {
  id: string;
  time: number;
  x: number; // -1 to 1
  y: number; // -1 to 1
  scale: number; // 0.3 to 3
  rotation: number; // degrees
}

export type TrackingAccuracy = 'fast' | 'balanced' | 'high';
export type TrackingDirection = 'forward' | 'backward' | 'both';

export interface TrackingTrack {
  id: string;
  name: string;
  color: string;
  accuracy: TrackingAccuracy;
  direction: TrackingDirection;
  boxSize: number;
  anchorX: number;
  anchorY: number;
  points: TrackingKeyframe[];
}

export interface TrackedGlowOverlay {
  enabled: boolean;
  color: string;
  intensity: number; // 0 to 200
  radius: number; // 10 to 150
  points: TrackingKeyframe[];
}

export type LaserPresetId =
  | 'red-laser'
  | 'blue-laser'
  | 'green-laser'
  | 'purple-laser'
  | 'pink-laser'
  | 'rgb-laser'
  | 'neon-laser'
  | 'double-laser'
  | 'moving-laser'
  | 'rotating-laser'
  | 'laser-sword'
  | 'laser-cutting'
  | 'laser-scanning'
  | 'laser-eye'
  | 'electric-laser'
  | 'energy-beam'
  | 'plasma-beam'
  | 'laser-trail'
  | 'laser-explosion'
  | 'cinematic-laser-transition';

export interface LaserKeyframe {
  id: string;
  time: number; // seconds relative to clip start
  x: number; // -1 to 1 normalized origin X
  y: number; // -1 to 1 normalized origin Y
  angle: number; // degrees 0-360
  length: number; // 20 to 150 (% span)
  thickness: number; // 2 to 60
  intensity: number; // 0 to 150
}

export interface LaserBeamConfig {
  enabled: boolean;
  presetId: LaserPresetId;
  color: string;
  secondaryColor?: string;
  thickness: number; // 2 to 60
  glowIntensity: number; // 0 to 150
  brightness: number; // 20 to 150
  length: number; // 20 to 150 (% span)
  speed: number; // 0.2 to 4.0
  angle: number; // 0 to 360 degrees
  x: number; // -1 to 1 normalized emitter origin X
  y: number; // -1 to 1 normalized emitter origin Y
  duration: number; // animation duration sec
  cutMode?: boolean;
  attachTrackId?: string;
  keyframes: LaserKeyframe[];
}

export interface CropTransformConfig {
  aspectCrop: 'free' | '16:9' | '9:16' | '1:1' | '4:5';
  fitMode?: 'fit' | 'fill' | 'original';
  scale: number; // 0.2 to 4
  scaleX?: number; // 0.2 to 3 independent width multiplier
  scaleY?: number; // 0.2 to 3 independent height multiplier
  x: number; // -1 to 1
  y: number; // -1 to 1
  rotation: number; // -360 to 360 degrees
  flipH: boolean;
  flipV: boolean;
  locked?: boolean;
}

export type TransitionTypeId =
  | 'none'
  | 'dissolve'
  | 'fade'
  | 'smoothZoom'
  | 'cameraSwipe'
  | 'spin'
  | 'flash'
  | 'glitch'
  | 'blur'
  | 'rgb'
  | 'flip3d'
  | 'shake'
  | 'lightLeak'
  | 'maskReveal'
  | 'pullIn'
  | 'pullOut'
  | 'whipPan'
  | 'slideLeft'
  | 'slideRight'
  | 'push'
  | 'wipeUp'
  | 'zoomIn'
  | 'dipBlack';

export interface TransitionConfig {
  type: TransitionTypeId;
  duration: number; // 0.2 to 2.0 seconds
  direction?: 'left' | 'right' | 'up' | 'down';
}

export type ClipAnimationPresetId =
  | 'none'
  | 'fade-in'
  | 'fade-out'
  | 'zoom-in'
  | 'zoom-out'
  | 'slide-left'
  | 'slide-right'
  | 'slide-up'
  | 'slide-down'
  | 'rotate'
  | 'bounce'
  | 'shake'
  | 'swing'
  | 'pop-up'
  | 'spin'
  | 'flip-3d'
  | 'elastic'
  | 'smooth-zoom'
  | 'camera-movement'
  | 'motion-blur'
  | 'glitch-anim';

export type ClipAnimationDirection = 'auto' | 'left' | 'right' | 'up' | 'down';

export interface ClipAnimationSlotConfig {
  presetId: ClipAnimationPresetId;
  duration: number; // 0.2 to 5.0 seconds
  speed: number; // 0.2 to 3.0x
  direction: ClipAnimationDirection;
  intensity: number; // 0 to 100
}

export interface ClipAnimationConfig {
  in: ClipAnimationSlotConfig;
  out: ClipAnimationSlotConfig;
  combo: ClipAnimationSlotConfig;
  custom: ClipAnimationSlotConfig;
}

export interface TextStyleConfig {
  text: string;
  fontFamily: string;
  fontSize: number; // px on 1080 reference width
  color: string;
  gradientEnabled?: boolean;
  gradientColorEnd?: string;
  gradientAngle?: number;
  strokeColor: string;
  strokeWidth: number;
  shadowColor?: string;
  shadowBlur?: number;
  backgroundColor: string;
  backgroundOpacity: number;
  align: 'left' | 'center' | 'right';
  bold: boolean;
  italic: boolean;
  uppercase?: boolean;
  letterSpacing: number;
  lineSpacing?: number; // 0.9 to 2.2 multiplier
  textBlur?: number; // 0 to 16px
  animation: 'none' | 'fade' | 'pop' | 'slideUp' | 'typewriter' | 'bounce' | 'flicker';
  animationOut?: 'none' | 'fadeOut' | 'slideDown' | 'zoomOut';
  animationLoop?: 'none' | 'pulse' | 'float' | 'flicker' | 'shake';
  depth3d?: number; // 0 to 24px 3D extrusion
  depthColor?: string;
  isCaption?: boolean;
  captionPreset?: 'classic' | 'boldPop' | 'minimal' | 'cinema';
}

export type SpeedCurveMode = 'uniform' | 'slowmo' | 'bullet' | 'hyperlapse' | 'flash';

export type VoiceChangerMode = 'none' | 'deep' | 'chipmunk' | 'robot' | 'radio' | 'echo';

export type LightLeakId = 'none' | 'warm-amber' | 'prism-rgb' | 'anamorphic-blue' | 'golden-dust';

export interface EffectKeyframe {
  id: string;
  time: number; // relative seconds from clip/layer start
  intensity: number; // 0 to 100
}

export interface StackedEffectItem {
  id: string;
  presetId: string;
  intensity: number; // 0 to 100
  speed: number; // 0.2 to 3.0
  blurRadius: number; // 0 to 40
  glowIntensity: number; // 0 to 150
}

export interface EffectLayerConfig {
  presetId: string;
  intensity: number; // 0 to 100
  speed: number; // 0.2 to 3.0
  blurRadius: number; // 0 to 40
  glowIntensity: number; // 0 to 150
  opacity?: number; // 0 to 100
  size?: number; // 20 to 200
  filterId?: string;
  filterIntensity?: number; // 0 to 100
  colorGrade?: ColorGrade;
  effectPhotoAssetId?: string;
  effectPhotoOpacity?: number; // 0 to 100
  effectPhotoScale?: number; // 0.2 to 2.5
  effectPhotoBlend?: BlendModeId;
  effectPhotoMaskShape?: 'full' | 'circle' | 'vignette' | 'split';
  intensityKeyframes: EffectKeyframe[];
}

export interface TimelineClip {
  id: string;
  trackId: string;
  assetId?: string;
  type: MediaType;
  name: string;
  startTime: number; // timeline start in seconds
  duration: number; // timeline duration in seconds
  inPoint: number; // source media start offset in seconds
  outPoint: number; // source media end offset in seconds
  sourceDuration: number; // natural media duration in seconds

  // Transform & Blending
  transform: CropTransformConfig;
  opacity: number; // 0 to 1
  blendMode: BlendModeId;
  borderRadius: number; // px for PiP
  pipBorderWidth: number;
  pipBorderColor: string;

  // Audio & DSP
  volume: number; // 0 to 2 (1 = 100%)
  muted: boolean;
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  noiseReduction?: number; // 0 to 100
  voiceChanger?: VoiceChangerMode;

  // Speed & Playback Direction
  speed: number; // 0.1 to 10
  speedCurve: SpeedCurveMode;
  reversed?: boolean;
  smoothSlowMo?: boolean;

  // Visuals & Pro Effects
  filterId: string;
  filterIntensity: number; // 0 to 100
  effectId: string;
  effectIntensity: number; // 0 to 100
  effectSpeed?: number; // 0.2 to 3.0
  effectBlurRadius?: number; // 0 to 40
  effectOpacity?: number; // 0 to 100
  effectSize?: number; // 20 to 200
  effectIntensityKeyframes?: EffectKeyframe[];
  stackedEffects?: StackedEffectItem[];
  effectLayer?: EffectLayerConfig;
  hdrBoost?: number; // 0 to 100
  aiEnhance?: number; // 0 to 100
  motionBlur?: number; // 0 to 100
  lightLeakId?: LightLeakId;
  lutId?: string;
  colorGrade: ColorGrade;
  chromaKey: ChromaKeyConfig;
  bgRemover: BackgroundRemoverConfig;
  objectRemover?: ObjectRemoverConfig;
  glow?: GlowConfig;
  mask: MaskConfig;
  stabilization: number; // 0 to 100
  transitionIn: TransitionConfig;
  clipAnimation?: ClipAnimationConfig;

  // Animation & Motion Tracking
  keyframes: Keyframe[];
  trackingPoints?: TrackingKeyframe[];
  trackingTracks?: TrackingTrack[];
  activeTrackId?: string;
  trackSubjectBox?: { x: number; y: number; w: number; h: number };
  trackedGlow?: TrackedGlowOverlay;
  laser?: LaserBeamConfig;

  // Standalone Animation Track Layer
  animationLayerPreset?: ClipAnimationPresetId;
  animationLayerSpeed?: number;
  animationLayerIntensity?: number;
  animationLayerDirection?: ClipAnimationDirection;

  // Text & Stickers
  textStyle?: TextStyleConfig;
  stickerId?: string;
  stickerEmoji?: string;
}

export interface Track {
  id: string;
  kind: TrackKind;
  label: string;
  muted: boolean;
  locked: boolean;
  hidden: boolean;
  solo?: boolean;
}

export interface CustomLut {
  id: string;
  name: string;
  size: number;
  table: number[]; // flattened RGB triplets 0..1
}

export interface MediaAsset {
  id: string;
  name: string;
  type: 'video' | 'image' | 'audio';
  mimeType: string;
  size: number;
  duration: number; // seconds (images default to 5s natural)
  width: number;
  height: number;
  thumbnails?: string[]; // filmstrip thumbnails for timeline
  waveform?: number[]; // 0..1 amplitude peaks for audio
  beats?: number[]; // detected beat timestamps in seconds
  builtInMusicId?: string;
  staticUrl?: string; // for bundled template images
}

export interface Project {
  id: string;
  name: string;
  aspectRatio: AspectRatio;
  customWidth?: number;
  customHeight?: number;
  canvasBackground?: string;
  fps: 24 | 30 | 60 | 120;
  updatedAt: number;
  createdAt: number;
  isDraft: boolean;
  thumbnail?: string;
  platformPreset?: 'general' | 'reels' | 'shorts' | 'ig-feed' | 'youtube';
  tracks: Track[];
  clips: TimelineClip[];
  assets: Record<string, MediaAsset>;
  customLuts?: Record<string, CustomLut>;
}

export type ToolId =
  | 'media'
  | 'canvas'
  | 'adjust'
  | 'volume'
  | 'animation'
  | 'laser'
  | 'glow'
  | 'ai'
  | 'cutout'
  | 'audio'
  | 'sfx'
  | 'text'
  | 'captions'
  | 'transitions'
  | 'filters'
  | 'effects'
  | 'stickers'
  | 'keyframes'
  | 'speed'
  | 'motion'
  | 'chromakey'
  | 'bgremove'
  | 'stabilize'
  | 'color'
  | 'crop'
  | 'mask'
  | 'blend'
  | 'enhance'
  | 'tracking'
  | 'voice'
  | 'extract'
  | 'pip'
  | 'assets';

export type ExportResolution = 'original' | '480p' | '720p' | '1080p' | '2k' | '4k' | 'custom';

export type ExportCodec = 'h264' | 'h265';

export type ExportQualityPreset = 'recommended' | 'high' | 'ultra';

export interface ExportSettings {
  resolution: ExportResolution;
  customWidth?: number;
  customHeight?: number;
  fps: 24 | 30 | 60 | 120;
  bitrateMbps: number;
  format: 'mp4';
  codec?: ExportCodec;
  qualityPreset?: ExportQualityPreset;
  smartHdr?: boolean;
}

export interface ExportProgress {
  phase: 'preparing' | 'audio' | 'video' | 'muxing' | 'saving' | 'done' | 'error';
  currentFrame: number;
  totalFrames: number;
  percent: number;
  etaSeconds: number;
  message: string;
}
