import {
  AspectRatio,
  BackgroundRemoverConfig,
  BlendModeId,
  ChromaKeyConfig,
  ClipAnimationConfig,
  ClipAnimationPresetId,
  ColorGrade,
  CropTransformConfig,
  GlowConfig,
  GlowPresetId,
  MaskConfig,
  ObjectRemoverConfig,
  TextStyleConfig,
  TimelineClip,
  Track,
  TransitionConfig,
  TransitionTypeId,
} from '../types/editor';

export interface FilterPreset {
  id: string;
  name: string;
  category:
    | 'Cinema'
    | 'Film'
    | 'Mood'
    | 'Vivid'
    | 'HDR'
    | 'HDR 2'
    | 'Warm'
    | 'Cool'
    | 'Vintage'
    | 'Retro'
    | 'Portrait'
    | 'Night'
    | 'Neon'
    | 'Gaming'
    | 'Color Grading'
    | 'Black & White'
    | 'Teal & Orange'
    | 'Golden Hour'
    | 'Dark Aesthetic';
  previewGradient: string;
  cssFilter: string;
  gradeOffset: Partial<ColorGrade>;
  tintOverlay?: { color: string; alpha: number; blend: GlobalCompositeOperation };
}

export interface EffectPreset {
  id: string;
  name: string;
  description: string;
  accent: string;
}

export interface GlowPresetDef {
  id: GlowPresetId;
  name: string;
  color: string;
  intensity: number;
  radius: number;
  blurAmount: number;
  brightness: number;
  category: 'Color' | 'Edge' | 'Cinema' | 'Dynamic';
}

export interface StickerDef {
  id: string;
  label: string;
  category: 'Callout' | 'Badge' | 'Shape' | 'Reaction';
  color: string;
}

export interface MusicTrackDef {
  id: string;
  title: string;
  genre: string;
  bpm: number;
  duration: number;
  mood: string;
}

export interface SfxDef {
  id: string;
  title: string;
  category: 'Transition' | 'Impact' | 'UI' | 'Retro';
  duration: number;
}

export interface TextTemplateDef {
  id: string;
  name: string;
  preview: string;
  style: Partial<TextStyleConfig>;
}

export interface TemplateDef {
  id: string;
  title: string;
  subtitle: string;
  aspectRatio: AspectRatio;
  duration: number;
  clipCount: number;
  thumbnail: string;
  musicId: string;
  filterId: string;
  headline: string;
  subheadline: string;
}

export const DEFAULT_COLOR_GRADE: ColorGrade = {
  exposure: 0,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  sharpen: 0,
  denoise: 0,
  clarity: 0,
  vibrance: 0,
  fade: 0,
  vignette: 0,
};

export const DEFAULT_CHROMA_KEY: ChromaKeyConfig = {
  enabled: false,
  color: '#00FF00',
  similarity: 38,
  smoothness: 18,
  spill: 25,
};

export const DEFAULT_BG_REMOVER: BackgroundRemoverConfig = {
  enabled: false,
  cutoutType: 'ai',
  threshold: 45,
  feather: 22,
  hairRefine: 35,
  mode: 'blur',
  backdropColor: '#0F172A',
  backdropColorEnd: '#1E293B',
  outlineEnabled: false,
  outlineColor: '#8B5CF6',
  outlineWidth: 6,
  neonOutline: true,
  shadowOpacity: 0,
  shadowBlur: 16,
};

export const DEFAULT_OBJECT_REMOVER: ObjectRemoverConfig = {
  enabled: false,
  x: 0.5,
  y: 0.5,
  width: 0.22,
  height: 0.14,
  feather: 35,
};

export const DEFAULT_GLOW: GlowConfig = {
  enabled: false,
  presetId: 'neon-glow',
  intensity: 85,
  radius: 24,
  blurAmount: 18,
  brightness: 12,
  opacity: 90,
  color: '#00E5CC',
  animation: 'none',
  speed: 1.0,
};

export const DEFAULT_MASK: MaskConfig = {
  shape: 'none',
  size: 70,
  feather: 20,
  invert: false,
  blurAmount: 0,
  rotation: 0,
  centerX: 0,
  centerY: 0,
  customSides: 6,
  customStar: false,
  keyframes: [],
};

export interface BlendModeOption {
  id: BlendModeId;
  label: string;
  desc: string;
  previewCss: string;
}

export const BLEND_MODE_OPTIONS: BlendModeOption[] = [
  { id: 'source-over', label: 'Normal', desc: 'Standard alpha composite', previewCss: 'normal' },
  { id: 'multiply', label: 'Multiply', desc: 'Rich dark shadows blend', previewCss: 'multiply' },
  { id: 'screen', label: 'Screen', desc: 'Luminous light-only blend', previewCss: 'screen' },
  { id: 'overlay', label: 'Overlay', desc: 'High-contrast punch mix', previewCss: 'overlay' },
  { id: 'soft-light', label: 'Soft Light', desc: 'Gentle cinema glaze', previewCss: 'soft-light' },
  { id: 'hard-light', label: 'Hard Light', desc: 'Bold spotlight contrast', previewCss: 'hard-light' },
  { id: 'darken', label: 'Darken', desc: 'Keeps darkest pixels', previewCss: 'darken' },
  { id: 'lighten', label: 'Lighten', desc: 'Keeps brightest pixels', previewCss: 'lighten' },
  { id: 'difference', label: 'Difference', desc: 'Inverted color subtract', previewCss: 'difference' },
  { id: 'lighter', label: 'Add', desc: 'Additive linear glow', previewCss: 'plus-lighter' },
  { id: 'color-dodge', label: 'Color Dodge', desc: 'Radiant highlight boost', previewCss: 'color-dodge' },
  { id: 'color-burn', label: 'Color Burn', desc: 'Deep saturated burn', previewCss: 'color-burn' },
];

export const DEFAULT_TRANSFORM: CropTransformConfig = {
  aspectCrop: 'free',
  fitMode: 'fit',
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  x: 0,
  y: 0,
  rotation: 0,
  flipH: false,
  flipV: false,
  locked: false,
};

export const DEFAULT_TRANSITION: TransitionConfig = {
  type: 'none',
  duration: 0.6,
};

export const DEFAULT_CLIP_ANIMATION: ClipAnimationConfig = {
  in: { presetId: 'none', duration: 0.7, speed: 1, direction: 'auto', intensity: 75 },
  out: { presetId: 'none', duration: 0.7, speed: 1, direction: 'auto', intensity: 75 },
  combo: { presetId: 'none', duration: 1.5, speed: 1, direction: 'auto', intensity: 75 },
  custom: { presetId: 'none', duration: 1.0, speed: 1, direction: 'auto', intensity: 80 },
};

export interface ClipAnimationPresetDef {
  id: ClipAnimationPresetId;
  name: string;
  slotHint: 'In' | 'Out' | 'Combo' | 'Custom';
  description: string;
}

export const CLIP_ANIMATION_PRESETS: ClipAnimationPresetDef[] = [
  { id: 'none', name: 'None', slotHint: 'In', description: 'No motion animation' },
  { id: 'fade-in', name: 'Fade In', slotHint: 'In', description: 'Smooth opacity entrance' },
  { id: 'fade-out', name: 'Fade Out', slotHint: 'Out', description: 'Smooth opacity exit' },
  { id: 'zoom-in', name: 'Zoom In', slotHint: 'In', description: 'Crisp scale push entrance' },
  { id: 'zoom-out', name: 'Zoom Out', slotHint: 'Out', description: 'Pull back zoom exit' },
  { id: 'slide-left', name: 'Slide Left', slotHint: 'In', description: 'Slide horizontally from right' },
  { id: 'slide-right', name: 'Slide Right', slotHint: 'In', description: 'Slide horizontally from left' },
  { id: 'slide-up', name: 'Slide Up', slotHint: 'In', description: 'Rise upward into frame' },
  { id: 'slide-down', name: 'Slide Down', slotHint: 'Out', description: 'Drop downward cleanly' },
  { id: 'rotate', name: 'Rotate', slotHint: 'Combo', description: 'Tilted sweeping rotation' },
  { id: 'bounce', name: 'Bounce', slotHint: 'In', description: 'Kinetic overshoot bounce' },
  { id: 'shake', name: 'Shake', slotHint: 'Combo', description: 'Punchy beat vibration' },
  { id: 'swing', name: 'Swing', slotHint: 'Combo', description: 'Pendulum 3D pivot sway' },
  { id: 'pop-up', name: 'Pop Up', slotHint: 'In', description: 'Snap spring overshoot' },
  { id: 'spin', name: 'Spin', slotHint: 'Combo', description: 'Full 360 degree whip spin' },
  { id: 'flip-3d', name: '3D Flip', slotHint: 'Combo', description: '3D perspective horizon flip' },
  { id: 'elastic', name: 'Elastic', slotHint: 'In', description: 'Springy rubber snap entrance' },
  { id: 'smooth-zoom', name: 'Smooth Zoom', slotHint: 'Combo', description: 'Silky continuous dolly zoom' },
  { id: 'camera-movement', name: 'Camera Movement', slotHint: 'Custom', description: 'Floating handheld camera drift' },
  { id: 'motion-blur', name: 'Motion Blur', slotHint: 'Custom', description: 'High-speed directional trail' },
  { id: 'glitch-anim', name: 'Glitch Animation', slotHint: 'Custom', description: 'Digital slice shutter jump' },
];

export const GLOW_PRESETS: GlowPresetDef[] = [
  { id: 'neon-glow', name: 'Neon Glow', color: '#8B5CF6', intensity: 115, radius: 28, blurAmount: 20, brightness: 16, category: 'Dynamic' },
  { id: 'blue-glow', name: 'Blue Glow', color: '#3B82F6', intensity: 100, radius: 26, blurAmount: 18, brightness: 12, category: 'Color' },
  { id: 'red-glow', name: 'Red Glow', color: '#EF4444', intensity: 100, radius: 26, blurAmount: 18, brightness: 12, category: 'Color' },
  { id: 'purple-glow', name: 'Purple Glow', color: '#A855F7', intensity: 105, radius: 28, blurAmount: 20, brightness: 14, category: 'Color' },
  { id: 'pink-glow', name: 'Pink Glow', color: '#EC4899', intensity: 105, radius: 28, blurAmount: 20, brightness: 14, category: 'Color' },
  { id: 'green-glow', name: 'Green Glow', color: '#22C55E', intensity: 100, radius: 26, blurAmount: 18, brightness: 12, category: 'Color' },
  { id: 'golden-glow', name: 'Golden Glow', color: '#F59E0B', intensity: 100, radius: 26, blurAmount: 22, brightness: 15, category: 'Color' },
  { id: 'white-glow', name: 'White Glow', color: '#FFFFFF', intensity: 95, radius: 24, blurAmount: 20, brightness: 18, category: 'Color' },
  { id: 'rgb-glow', name: 'RGB Glow', color: '#8B5CF6', intensity: 120, radius: 30, blurAmount: 22, brightness: 14, category: 'Dynamic' },
  { id: 'soft-glow', name: 'Soft Glow', color: '#E0E7FF', intensity: 78, radius: 40, blurAmount: 34, brightness: 10, category: 'Cinema' },
  { id: 'outer-glow', name: 'Outer Glow', color: '#38BDF8', intensity: 110, radius: 34, blurAmount: 24, brightness: 8, category: 'Edge' },
  { id: 'inner-glow', name: 'Inner Glow', color: '#FDE047', intensity: 95, radius: 22, blurAmount: 16, brightness: 15, category: 'Edge' },
  { id: 'cinematic-glow', name: 'Cinematic Glow', color: '#FB923C', intensity: 88, radius: 42, blurAmount: 34, brightness: 10, category: 'Cinema' },
  { id: 'edge-glow', name: 'Edge Glow', color: '#3B82F6', intensity: 130, radius: 20, blurAmount: 10, brightness: 18, category: 'Edge' },
  { id: 'pulse-glow', name: 'Glow Pulse', color: '#A855F7', intensity: 120, radius: 30, blurAmount: 22, brightness: 16, category: 'Dynamic' },
  { id: 'animated-glow', name: 'Animated Glow', color: '#06B6D4', intensity: 115, radius: 32, blurAmount: 20, brightness: 14, category: 'Dynamic' },
  { id: 'text-glow', name: 'Text Glow', color: '#8B5CF6', intensity: 125, radius: 22, blurAmount: 16, brightness: 16, category: 'Edge' },
  { id: 'object-glow', name: 'Object Glow', color: '#F59E0B', intensity: 115, radius: 30, blurAmount: 20, brightness: 14, category: 'Edge' },
  { id: 'laser-glow', name: 'Laser Glow', color: '#06B6D4', intensity: 130, radius: 36, blurAmount: 12, brightness: 22, category: 'Dynamic' },
  { id: 'neon-outline', name: 'Neon Outline', color: '#22D3EE', intensity: 125, radius: 18, blurAmount: 10, brightness: 18, category: 'Edge' },
  { id: 'soft-light-glow', name: 'Soft Light Glow', color: '#FDE68A', intensity: 75, radius: 46, blurAmount: 38, brightness: 14, category: 'Cinema' },
  { id: 'bloom-effect', name: 'Light Bloom', color: '#FFFFFF', intensity: 105, radius: 46, blurAmount: 36, brightness: 18, category: 'Cinema' },
  { id: 'lens-glow', name: 'Lens Glow', color: '#7DD3FC', intensity: 105, radius: 52, blurAmount: 28, brightness: 18, category: 'Cinema' },
  { id: 'flash-glow', name: 'Flash Glow', color: '#FFFFFF', intensity: 135, radius: 40, blurAmount: 24, brightness: 30, category: 'Dynamic' },
];

export const FILTER_PRESETS: FilterPreset[] = [
  {
    id: 'none',
    name: 'Original',
    category: 'Cinema',
    previewGradient: 'linear-gradient(135deg, #27272a, #18181b)',
    cssFilter: 'none',
    gradeOffset: {},
  },
  {
    id: 'teal-orange',
    name: 'Teal & Orange',
    category: 'Cinema',
    previewGradient: 'linear-gradient(135deg, #0d9488, #ea580c)',
    cssFilter: 'contrast(1.12) saturate(1.18)',
    gradeOffset: { contrast: 14, saturation: 18, temperature: 12 },
    tintOverlay: { color: '#0f766e', alpha: 0.14, blend: 'soft-light' },
  },
  {
    id: 'kodak-portra',
    name: 'Kodak Portra',
    category: 'Film',
    previewGradient: 'linear-gradient(135deg, #f59e0b, #78350f)',
    cssFilter: 'contrast(0.96) saturate(1.08) sepia(0.14)',
    gradeOffset: { brightness: 6, temperature: 18, saturation: 6 },
    tintOverlay: { color: '#fef3c7', alpha: 0.1, blend: 'multiply' },
  },
  {
    id: 'noir-bw',
    name: 'Noir B&W',
    category: 'Mood',
    previewGradient: 'linear-gradient(135deg, #f4f4f5, #18181b)',
    cssFilter: 'grayscale(1) contrast(1.28) brightness(0.95)',
    gradeOffset: { saturation: -100, contrast: 28, vignette: 35 },
  },
  {
    id: 'tokyo-neon',
    name: 'Tokyo Night',
    category: 'Mood',
    previewGradient: 'linear-gradient(135deg, #0284c7, #1e1b4b)',
    cssFilter: 'contrast(1.16) saturate(1.25) hue-rotate(-8deg)',
    gradeOffset: { contrast: 16, saturation: 22, temperature: -22 },
    tintOverlay: { color: '#0369a1', alpha: 0.16, blend: 'screen' },
  },
  {
    id: 'warm-golden',
    name: 'Golden Hour',
    category: 'Vivid',
    previewGradient: 'linear-gradient(135deg, #fbbf24, #b45309)',
    cssFilter: 'sepia(0.22) saturate(1.22) brightness(1.04)',
    gradeOffset: { exposure: 8, temperature: 28, saturation: 16 },
  },
  {
    id: 'matte-film',
    name: 'Matte Film',
    category: 'Film',
    previewGradient: 'linear-gradient(135deg, #64748b, #334155)',
    cssFilter: 'contrast(0.86) brightness(1.05) saturate(0.88)',
    gradeOffset: { contrast: -14, brightness: 6, saturation: -12 },
    tintOverlay: { color: '#334155', alpha: 0.14, blend: 'lighten' },
  },
  {
    id: 'arctic-crisp',
    name: 'Arctic Crisp',
    category: 'Cool',
    previewGradient: 'linear-gradient(135deg, #38bdf8, #0f172a)',
    cssFilter: 'contrast(1.12) saturate(0.92) brightness(1.04)',
    gradeOffset: { temperature: -28, contrast: 12, exposure: 5 },
  },
  {
    id: 'vintage-78',
    name: 'Vintage 1978',
    category: 'Vintage',
    previewGradient: 'linear-gradient(135deg, #d97706, #451a03)',
    cssFilter: 'sepia(0.38) contrast(1.08) saturate(0.9)',
    gradeOffset: { temperature: 22, vignette: 40, contrast: 8 },
  },
  {
    id: 'vivid-pop',
    name: 'Vivid Pop',
    category: 'Vivid',
    previewGradient: 'linear-gradient(135deg, #10b981, #06b6d4)',
    cssFilter: 'contrast(1.15) saturate(1.38) brightness(1.03)',
    gradeOffset: { saturation: 35, contrast: 14, sharpen: 25 },
  },
  {
    id: 'moody-slate',
    name: 'Moody Slate',
    category: 'Mood',
    previewGradient: 'linear-gradient(135deg, #334155, #09090b)',
    cssFilter: 'contrast(1.22) saturate(0.72) brightness(0.9)',
    gradeOffset: { contrast: 20, saturation: -28, shadows: -18, vignette: 32 },
    tintOverlay: { color: '#1e293b', alpha: 0.2, blend: 'multiply' },
  },
  {
    id: 'hdr-pro',
    name: 'HDR Dynamic',
    category: 'HDR',
    previewGradient: 'linear-gradient(135deg, #8b5cf6, #3b82f6)',
    cssFilter: 'contrast(1.25) saturate(1.28) brightness(1.04)',
    gradeOffset: { contrast: 24, saturation: 26, highlights: -22, shadows: 24, sharpen: 30 },
  },
  {
    id: 'hdr-neon',
    name: 'HDR Neon Night',
    category: 'HDR',
    previewGradient: 'linear-gradient(135deg, #7c3aed, #06b6d4)',
    cssFilter: 'contrast(1.3) saturate(1.42)',
    gradeOffset: { contrast: 28, saturation: 38, shadows: 18, sharpen: 28 },
    tintOverlay: { color: '#4c1d95', alpha: 0.14, blend: 'screen' },
  },
  {
    id: 'dark-aesthetic',
    name: 'Dark Obsidian',
    category: 'Dark Aesthetic',
    previewGradient: 'linear-gradient(135deg, #18181b, #020617)',
    cssFilter: 'contrast(1.26) brightness(0.84) saturate(0.8)',
    gradeOffset: { exposure: -16, contrast: 24, shadows: -25, vignette: 45 },
    tintOverlay: { color: '#09090b', alpha: 0.22, blend: 'multiply' },
  },
  {
    id: 'midnight-violet',
    name: 'Dark Violet Aesthetic',
    category: 'Dark Aesthetic',
    previewGradient: 'linear-gradient(135deg, #3b0764, #09090b)',
    cssFilter: 'contrast(1.2) brightness(0.88) saturate(0.95)',
    gradeOffset: { contrast: 18, exposure: -10, tint: 16, vignette: 36 },
    tintOverlay: { color: '#3b0764', alpha: 0.18, blend: 'soft-light' },
  },
  {
    id: 'portrait-glow',
    name: 'Portrait Silk',
    category: 'Portrait',
    previewGradient: 'linear-gradient(135deg, #fda4af, #fbbf24)',
    cssFilter: 'brightness(1.06) contrast(0.95) saturate(1.06)',
    gradeOffset: { brightness: 6, shadows: 16, highlights: -10, temperature: 10 },
    tintOverlay: { color: '#ffe4e6', alpha: 0.08, blend: 'soft-light' },
  },
  {
    id: 'teal-orange-pro',
    name: 'Blockbuster T&O',
    category: 'Teal & Orange',
    previewGradient: 'linear-gradient(135deg, #06b6d4, #f97316)',
    cssFilter: 'contrast(1.18) saturate(1.24)',
    gradeOffset: { contrast: 18, saturation: 22, temperature: 16, tint: -8 },
    tintOverlay: { color: '#0e7490', alpha: 0.16, blend: 'soft-light' },
  },
  {
    id: 'sunset-amber',
    name: 'Golden Sunset',
    category: 'Golden Hour',
    previewGradient: 'linear-gradient(135deg, #f59e0b, #dc2626)',
    cssFilter: 'sepia(0.28) saturate(1.3) brightness(1.03)',
    gradeOffset: { temperature: 34, saturation: 22, highlights: -12, shadows: 10 },
    tintOverlay: { color: '#f59e0b', alpha: 0.12, blend: 'soft-light' },
  },
  {
    id: 'silver-leica',
    name: 'Leica Monochrome',
    category: 'Black & White',
    previewGradient: 'linear-gradient(135deg, #e4e4e7, #09090b)',
    cssFilter: 'grayscale(1) contrast(1.36)',
    gradeOffset: { saturation: -100, contrast: 32, highlights: 8, shadows: -12, vignette: 24 },
  },
  ...(() => {
    const specs: Array<{
      id: string;
      name: string;
      category: FilterPreset['category'];
      grad: [string, string];
      grade: Partial<ColorGrade>;
      tint?: { color: string; alpha: number; blend: GlobalCompositeOperation };
      css?: string;
    }> = [
      // Cinematic (8)
      { id: 'cin-imax-blockbuster', name: 'IMAX Blockbuster', category: 'Cinema', grad: ['#1e3a8a', '#f97316'], grade: { contrast: 22, saturation: 14, shadows: -10, vignette: 26 }, tint: { color: '#0ea5e9', alpha: 0.1, blend: 'soft-light' } },
      { id: 'cin-dune-sand', name: 'Dune Desert Scope', category: 'Cinema', grad: ['#d97706', '#292524'], grade: { contrast: 18, temperature: 24, saturation: -14, highlights: -16 }, tint: { color: '#b45309', alpha: 0.14, blend: 'soft-light' } },
      { id: 'cin-blade-2049', name: 'Blade 2049 Amber', category: 'Cinema', grad: ['#f59e0b', '#0f172a'], grade: { contrast: 24, temperature: 30, shadows: -18, vignette: 35 }, tint: { color: '#ea580c', alpha: 0.16, blend: 'overlay' } },
      { id: 'cin-anamorphic', name: 'Anamorphic Blue', category: 'Cinema', grad: ['#0284c7', '#1e1b4b'], grade: { contrast: 16, temperature: -18, saturation: 8 }, tint: { color: '#38bdf8', alpha: 0.12, blend: 'screen' } },
      { id: 'cin-hollywood-gold', name: 'Hollywood Velvet', category: 'Cinema', grad: ['#eab308', '#3f3f46'], grade: { contrast: 15, brightness: 4, temperature: 12, highlights: -10 } },
      { id: 'cin-thriller-green', name: 'Matrix Cipher', category: 'Cinema', grad: ['#15803d', '#09090b'], grade: { contrast: 26, tint: 24, saturation: -12, vignette: 32 }, tint: { color: '#16a34a', alpha: 0.14, blend: 'soft-light' } },
      { id: 'cin-crimson-drama', name: 'Crimson Drama', category: 'Cinema', grad: ['#b91c1c', '#18181b'], grade: { contrast: 22, saturation: 10, temperature: 10, vignette: 28 }, tint: { color: '#dc2626', alpha: 0.1, blend: 'soft-light' } },
      { id: 'cin-nolan-slate', name: 'Oppenheimer Slate', category: 'Cinema', grad: ['#64748b', '#0f172a'], grade: { contrast: 28, saturation: -24, temperature: -10, vignette: 34 } },

      // HDR (7)
      { id: 'hdr-ultra-4k', name: 'HDR Ultra 4K', category: 'HDR', grad: ['#3b82f6', '#22d3ee'], grade: { contrast: 26, saturation: 28, highlights: -24, shadows: 26, sharpen: 38 } },
      { id: 'hdr-nature-pop', name: 'HDR Landscape', category: 'HDR', grad: ['#10b981', '#0284c7'], grade: { contrast: 20, saturation: 32, highlights: -18, shadows: 22, sharpen: 30 } },
      { id: 'hdr-crimson-punch', name: 'HDR Crimson Punch', category: 'HDR', grad: ['#ef4444', '#8b5cf6'], grade: { contrast: 26, saturation: 34, highlights: -16, shadows: 20, sharpen: 26 } },
      { id: 'hdr-silver-chrome', name: 'HDR Chrome Metallic', category: 'HDR', grad: ['#cbd5e1', '#1e293b'], grade: { contrast: 32, saturation: -18, highlights: 14, shadows: 18, sharpen: 40 } },
      { id: 'hdr-sunset-max', name: 'HDR Sunset Vivid', category: 'HDR', grad: ['#f97316', '#ec4899'], grade: { contrast: 22, saturation: 36, temperature: 16, highlights: -22, shadows: 24 } },
      { id: 'hdr-sport-action', name: 'HDR Action Cam', category: 'HDR', grad: ['#06b6d4', '#1d4ed8'], grade: { contrast: 24, saturation: 24, sharpen: 42, exposure: 6 } },
      { id: 'hdr-velvet-luxe', name: 'HDR Velvet Luxe', category: 'HDR', grad: ['#7c3aed', '#f59e0b'], grade: { contrast: 20, saturation: 26, highlights: -18, shadows: 20, sharpen: 24 } },

      // Vintage (8)
      { id: 'vin-sepia-1920', name: 'Archive 1920', category: 'Vintage', grad: ['#92400e', '#1c1917'], grade: { saturation: -65, temperature: 32, contrast: 14, vignette: 48 }, css: 'sepia(0.65) contrast(1.14)' },
      { id: 'vin-polaroid-84', name: 'Polaroid 1984', category: 'Vintage', grad: ['#fde68a', '#78350f'], grade: { brightness: 8, contrast: -8, temperature: 16, saturation: -14 }, tint: { color: '#fef08a', alpha: 0.14, blend: 'soft-light' }, css: 'sepia(0.24)' },
      { id: 'vin-kodachrome', name: 'Kodachrome 64', category: 'Vintage', grad: ['#dc2626', '#ca8a04'], grade: { contrast: 16, saturation: 12, temperature: 18, vignette: 24 }, css: 'sepia(0.18)' },
      { id: 'vin-agfa-faded', name: 'Agfa Vista Fade', category: 'Vintage', grad: ['#fb923c', '#475569'], grade: { contrast: -12, brightness: 10, temperature: 10, tint: 8 }, tint: { color: '#fed7aa', alpha: 0.12, blend: 'lighten' } },
      { id: 'vin-analog-brown', name: 'Analog Espresso', category: 'Vintage', grad: ['#78350f', '#09090b'], grade: { exposure: -8, contrast: 12, temperature: 22, saturation: -22, vignette: 38 }, css: 'sepia(0.32)' },
      { id: 'vin-dusty-rose', name: 'Dusty Vintage Rose', category: 'Vintage', grad: ['#f43f5e', '#4c1d95'], grade: { contrast: -6, tint: 18, temperature: 8, saturation: -15 }, tint: { color: '#fda4af', alpha: 0.14, blend: 'soft-light' } },
      { id: 'vin-70s-summer', name: '70s Summer Strip', category: 'Vintage', grad: ['#f59e0b', '#0d9488'], grade: { temperature: 26, contrast: 6, brightness: 6, vignette: 22 }, css: 'sepia(0.28)' },
      { id: 'vin-antique-cream', name: 'Antique Parchment', category: 'Vintage', grad: ['#fef3c7', '#713f12'], grade: { saturation: -35, brightness: 10, temperature: 28, contrast: -6 }, css: 'sepia(0.45)' },

      // Retro (8)
      { id: 'ret-vhs-90s', name: 'Retro VHS 1995', category: 'Retro', grad: ['#ec4899', '#3b82f6'], grade: { contrast: 14, saturation: 18, tint: 16, vignette: 28 }, tint: { color: '#7c3aed', alpha: 0.12, blend: 'screen' } },
      { id: 'ret-synth-80s', name: '80s Synthwave', category: 'Retro', grad: ['#d946ef', '#1d4ed8'], grade: { contrast: 22, saturation: 32, tint: 24, temperature: -16 }, tint: { color: '#a855f7', alpha: 0.18, blend: 'overlay' } },
      { id: 'ret-arcade-crt', name: 'Arcade CRT', category: 'Retro', grad: ['#06b6d4', '#9333ea'], grade: { contrast: 24, saturation: 28, sharpen: 18, temperature: -12 } },
      { id: 'ret-camcorder-hi8', name: 'Hi8 Camcorder', category: 'Retro', grad: ['#f59e0b', '#1e293b'], grade: { contrast: -6, saturation: -8, temperature: 16, brightness: 6 }, css: 'sepia(0.18)' },
      { id: 'ret-miami-vice', name: 'Miami Retro', category: 'Retro', grad: ['#22d3ee', '#f472b6'], grade: { brightness: 6, saturation: 34, tint: 18, contrast: 10 }, tint: { color: '#f472b6', alpha: 0.14, blend: 'screen' } },
      { id: 'ret-cassette-fade', name: 'Cassette Fade', category: 'Retro', grad: ['#6366f1', '#334155'], grade: { contrast: -14, brightness: 8, saturation: -18, tint: 10 } },
      { id: 'ret-disco-gold', name: 'Disco Amber 79', category: 'Retro', grad: ['#eab308', '#be185d'], grade: { temperature: 24, contrast: 14, saturation: 24 }, tint: { color: '#facc15', alpha: 0.12, blend: 'soft-light' } },
      { id: 'ret-lofi-vapor', name: 'Vaporwave Lilac', category: 'Retro', grad: ['#c084fc', '#38bdf8'], grade: { saturation: 20, brightness: 6, tint: 22, temperature: -14 } },

      // Moody (8)
      { id: 'moo-dark-forest', name: 'Moody Pines', category: 'Mood', grad: ['#065f46', '#09090b'], grade: { contrast: 22, saturation: -22, temperature: -10, shadows: -20, vignette: 36 } },
      { id: 'moo-storm-cloud', name: 'Storm Overcast', category: 'Mood', grad: ['#475569', '#0f172a'], grade: { contrast: 24, saturation: -38, exposure: -8, temperature: -16, vignette: 32 } },
      { id: 'moo-burnt-autumn', name: 'Moody Rust', category: 'Mood', grad: ['#9a3412', '#18181b'], grade: { contrast: 20, saturation: -18, temperature: 22, shadows: -18, vignette: 30 } },
      { id: 'moo-nordic-ash', name: 'Nordic Ash', category: 'Mood', grad: ['#94a3b8', '#1e293b'], grade: { contrast: 16, saturation: -42, temperature: -18, shadows: -14 } },
      { id: 'moo-velvet-shadow', name: 'Velvet Shadow', category: 'Mood', grad: ['#4c1d95', '#09090b'], grade: { exposure: -12, contrast: 22, saturation: -16, shadows: -24, vignette: 40 } },
      { id: 'moo-rain-street', name: 'Rainy Pavement', category: 'Mood', grad: ['#0e7490', '#09090b'], grade: { contrast: 24, saturation: -26, temperature: -24, highlights: -14, vignette: 28 } },
      { id: 'moo-melancholy', name: 'Melancholy Indigo', category: 'Mood', grad: ['#312e81', '#09090b'], grade: { contrast: 18, saturation: -30, temperature: -22, vignette: 34 }, tint: { color: '#312e81', alpha: 0.16, blend: 'multiply' } },
      { id: 'moo-charcoal-matte', name: 'Charcoal Matte', category: 'Mood', grad: ['#3f3f46', '#09090b'], grade: { contrast: 8, saturation: -48, shadows: 14, vignette: 38 } },

      // Warm (7)
      { id: 'wrm-honey-glow', name: 'Honey Warmth', category: 'Warm', grad: ['#fbbf24', '#92400e'], grade: { temperature: 28, brightness: 6, saturation: 16 } },
      { id: 'wrm-terracotta', name: 'Terracotta Heat', category: 'Warm', grad: ['#ea580c', '#7c2d12'], grade: { temperature: 32, contrast: 12, saturation: 18, tint: 8 } },
      { id: 'wrm-coffee-crema', name: 'Espresso Cream', category: 'Warm', grad: ['#b45309', '#451a03'], grade: { temperature: 24, contrast: 10, saturation: -8, brightness: 4 } },
      { id: 'wrm-peach-fuzz', name: 'Warm Peach', category: 'Warm', grad: ['#fda4af', '#fb923c'], grade: { temperature: 22, brightness: 8, tint: 12, saturation: 12 } },
      { id: 'wrm-summer-breeze', name: 'Tropical Breeze', category: 'Warm', grad: ['#f59e0b', '#10b981'], grade: { temperature: 20, saturation: 24, brightness: 5, contrast: 8 } },
      { id: 'wrm-candlelight', name: 'Candlelit Amber', category: 'Warm', grad: ['#d97706', '#292524'], grade: { temperature: 36, exposure: -4, contrast: 16, vignette: 26 } },
      { id: 'wrm-sahara-bronze', name: 'Sahara Bronze', category: 'Warm', grad: ['#ca8a04', '#422006'], grade: { temperature: 26, contrast: 14, saturation: 8 } },

      // Cool (7)
      { id: 'col-glacier-ice', name: 'Glacier Ice', category: 'Cool', grad: ['#7dd3fc', '#0c4a6e'], grade: { temperature: -34, brightness: 8, contrast: 10, saturation: -6 } },
      { id: 'col-cobalt-mist', name: 'Cobalt Mist', category: 'Cool', grad: ['#2563eb', '#0f172a'], grade: { temperature: -28, contrast: 16, saturation: 8, vignette: 20 } },
      { id: 'col-alpine-blue', name: 'Alpine Frost', category: 'Cool', grad: ['#93c5fd', '#1e3a8a'], grade: { temperature: -26, exposure: 4, contrast: 14, sharpen: 16 } },
      { id: 'col-silver-lake', name: 'Silver Lake', category: 'Cool', grad: ['#cbd5e1', '#334155'], grade: { temperature: -20, saturation: -24, contrast: 12 } },
      { id: 'col-mint-steel', name: 'Mint Steel', category: 'Cool', grad: ['#2dd4bf', '#0f172a'], grade: { temperature: -22, tint: -16, contrast: 14 } },
      { id: 'col-polar-twilight', name: 'Polar Twilight', category: 'Cool', grad: ['#6366f1', '#0f172a'], grade: { temperature: -32, tint: 12, contrast: 18 } },
      { id: 'col-deep-ocean', name: 'Deep Ocean', category: 'Cool', grad: ['#0284c7', '#082f49'], grade: { temperature: -30, saturation: 14, contrast: 18, shadows: -12 } },

      // Film (8)
      { id: 'flm-fuji-velvia', name: 'Fuji Velvia 50', category: 'Film', grad: ['#16a34a', '#db2777'], grade: { contrast: 18, saturation: 28, sharpen: 12 } },
      { id: 'flm-fuji-pro400', name: 'Fuji Pro 400H', category: 'Film', grad: ['#34d399', '#fcd34d'], grade: { brightness: 6, contrast: -6, tint: -8, saturation: 6 } },
      { id: 'flm-cinestill-800', name: 'CineStill 800T', category: 'Film', grad: ['#06b6d4', '#ef4444'], grade: { contrast: 18, temperature: -16, highlights: 10, saturation: 14 }, tint: { color: '#0891b2', alpha: 0.12, blend: 'soft-light' } },
      { id: 'flm-ilford-hp5', name: 'Ilford 400 Grain', category: 'Film', grad: ['#d4d4d8', '#27272a'], grade: { saturation: -100, contrast: 20, brightness: 4, vignette: 18 } },
      { id: 'flm-kodak-gold', name: 'Kodak Gold 200', category: 'Film', grad: ['#facc15', '#b45309'], grade: { temperature: 22, saturation: 16, contrast: 8 }, css: 'sepia(0.16)' },
      { id: 'flm-kodak-ektar', name: 'Kodak Ektar 100', category: 'Film', grad: ['#ef4444', '#2563eb'], grade: { contrast: 18, saturation: 24, temperature: 6 } },
      { id: 'flm-super16', name: 'Super 16 Cinema', category: 'Film', grad: ['#94a3b8', '#451a03'], grade: { contrast: 10, temperature: 10, saturation: -10, vignette: 24 } },
      { id: 'flm-pastel-stock', name: 'Pastel Film Stock', category: 'Film', grad: ['#fbcfe8', '#bae6fd'], grade: { brightness: 10, contrast: -12, saturation: 8 } },

      // Portrait (8)
      { id: 'prt-skin-soft', name: 'Soft Beauty Skin', category: 'Portrait', grad: ['#fecdd3', '#fef3c7'], grade: { brightness: 8, contrast: -6, highlights: -14, shadows: 18, temperature: 8 } },
      { id: 'prt-studio-pro', name: 'Studio Editorial', category: 'Portrait', grad: ['#f4f4f5', '#52525b'], grade: { contrast: 12, shadows: 14, sharpen: 18, temperature: 4 } },
      { id: 'prt-peach-cream', name: 'Peach Cream', category: 'Portrait', grad: ['#fed7aa', '#fda4af'], grade: { brightness: 7, temperature: 16, tint: 8, contrast: -4 } },
      { id: 'prt-porcelain', name: 'Porcelain Bright', category: 'Portrait', grad: ['#f8fafc', '#cbd5e1'], grade: { exposure: 10, brightness: 6, saturation: -8, highlights: -10 } },
      { id: 'prt-sun-kissed', name: 'Sun-Kissed Bronzer', category: 'Portrait', grad: ['#fb923c', '#78350f'], grade: { temperature: 24, contrast: 10, shadows: 12, saturation: 12 } },
      { id: 'prt-mocha-skin', name: 'Rich Mocha', category: 'Portrait', grad: ['#92400e', '#292524'], grade: { temperature: 18, contrast: 14, shadows: 10 } },
      { id: 'prt-clean-vlog', name: 'Clean Creator', category: 'Portrait', grad: ['#e0f2fe', '#a78bfa'], grade: { brightness: 5, contrast: 10, saturation: 12, sharpen: 14 } },
      { id: 'prt-ivory-fashion', name: 'Ivory Fashion', category: 'Portrait', grad: ['#fef9c3', '#71717a'], grade: { contrast: 14, saturation: -14, temperature: 6, highlights: -8 } },

      // Night (7)
      { id: 'ngt-after-hours', name: 'After Hours', category: 'Night', grad: ['#1e1b4b', '#09090b'], grade: { contrast: 22, temperature: -18, shadows: 16, highlights: -14, vignette: 26 } },
      { id: 'ngt-cyber-street', name: 'Cyber Street 2 AM', category: 'Night', grad: ['#0284c7', '#7c3aed'], grade: { contrast: 24, saturation: 24, temperature: -24 }, tint: { color: '#1d4ed8', alpha: 0.14, blend: 'screen' } },
      { id: 'ngt-starlight', name: 'Starlight Blue', category: 'Night', grad: ['#3b82f6', '#020617'], grade: { exposure: -6, contrast: 18, temperature: -28, shadows: 18 } },
      { id: 'ngt-sodium-city', name: 'City Sodium Glow', category: 'Night', grad: ['#f59e0b', '#0f172a'], grade: { contrast: 20, temperature: 20, shadows: 14, vignette: 30 } },
      { id: 'ngt-club-violet', name: 'Club Violet Haze', category: 'Night', grad: ['#9333ea', '#09090b'], grade: { contrast: 22, saturation: 20, tint: 24 }, tint: { color: '#7e22ce', alpha: 0.16, blend: 'soft-light' } },
      { id: 'ngt-emerald-noir', name: 'Emerald Nightfall', category: 'Night', grad: ['#059669', '#020617'], grade: { contrast: 20, tint: -16, temperature: -16, vignette: 32 } },
      { id: 'ngt-moonlit', name: 'Moonlit Silver', category: 'Night', grad: ['#94a3b8', '#020617'], grade: { saturation: -45, temperature: -24, contrast: 18, vignette: 28 } },

      // Neon (8)
      { id: 'neo-cyber-purple', name: 'Cyber Purple Neon', category: 'Neon', grad: ['#a855f7', '#3b82f6'], grade: { contrast: 26, saturation: 42, tint: 26 }, tint: { color: '#8b5cf6', alpha: 0.2, blend: 'screen' } },
      { id: 'neo-electric-blue', name: 'Electric Blue Neon', category: 'Neon', grad: ['#06b6d4', '#2563eb'], grade: { contrast: 24, saturation: 38, temperature: -28 }, tint: { color: '#06b6d4', alpha: 0.18, blend: 'screen' } },
      { id: 'neo-laser-pink', name: 'Laser Pink Neon', category: 'Neon', grad: ['#ec4899', '#7c3aed'], grade: { contrast: 24, saturation: 44, tint: 30 }, tint: { color: '#ec4899', alpha: 0.18, blend: 'screen' } },
      { id: 'neo-acid-lime', name: 'Acid Toxic Neon', category: 'Neon', grad: ['#84cc16', '#06b6d4'], grade: { contrast: 28, saturation: 48, tint: -24 }, tint: { color: '#22c55e', alpha: 0.14, blend: 'screen' } },
      { id: 'neo-gaming-rgb', name: 'Gaming RGB Arena', category: 'Neon', grad: ['#ef4444', '#3b82f6'], grade: { contrast: 28, saturation: 46, sharpen: 24 }, tint: { color: '#6366f1', alpha: 0.16, blend: 'screen' } },
      { id: 'neo-crimson-club', name: 'Crimson Neon Club', category: 'Neon', grad: ['#ef4444', '#9333ea'], grade: { contrast: 26, saturation: 40, temperature: 14 }, tint: { color: '#ef4444', alpha: 0.16, blend: 'screen' } },
      { id: 'neo-ultraviolet', name: 'Ultraviolet Glow', category: 'Neon', grad: ['#6d28d9', '#22d3ee'], grade: { contrast: 24, saturation: 36, tint: 22, temperature: -16 }, tint: { color: '#6d28d9', alpha: 0.18, blend: 'screen' } },
      { id: 'neo-gold-cyber', name: 'Cyber Gold Neon', category: 'Neon', grad: ['#facc15', '#ec4899'], grade: { contrast: 26, saturation: 42, temperature: 22 }, tint: { color: '#f59e0b', alpha: 0.14, blend: 'screen' } },

      // Black & White (6)
      { id: 'bw-tri-x-400', name: 'Kodak Tri-X 400', category: 'Black & White', grad: ['#d4d4d8', '#18181b'], grade: { saturation: -100, contrast: 26, vignette: 24 } },
      { id: 'bw-high-key', name: 'High Key White', category: 'Black & White', grad: ['#ffffff', '#94a3b8'], grade: { saturation: -100, brightness: 16, contrast: 18, shadows: 22 } },
      { id: 'bw-charcoal-deep', name: 'Deep Charcoal B&W', category: 'Black & White', grad: ['#71717a', '#000000'], grade: { saturation: -100, exposure: -10, contrast: 38, vignette: 42 } },
      { id: 'bw-matte-grey', name: 'Silky Matte B&W', category: 'Black & White', grad: ['#e2e8f0', '#475569'], grade: { saturation: -100, contrast: -10, brightness: 8 } },
      { id: 'bw-street-contrast', name: 'Street Documentary', category: 'Black & White', grad: ['#e4e4e7', '#27272a'], grade: { saturation: -100, contrast: 30, sharpen: 22 } },
      { id: 'bw-platinum', name: 'Platinum Print', category: 'Black & White', grad: ['#f1f5f9', '#1e293b'], grade: { saturation: -100, contrast: 22, highlights: 12, shadows: -8 } },

      // Teal & Orange (5)
      { id: 'to-cinema-deep', name: 'Deep Teal & Amber', category: 'Teal & Orange', grad: ['#0f766e', '#ea580c'], grade: { contrast: 22, saturation: 22, temperature: 14, tint: -12, vignette: 24 }, tint: { color: '#0d9488', alpha: 0.18, blend: 'soft-light' } },
      { id: 'to-urban-aqua', name: 'Urban Aqua & Rust', category: 'Teal & Orange', grad: ['#06b6d4', '#c2410c'], grade: { contrast: 18, saturation: 20, temperature: 10, tint: -10 }, tint: { color: '#0891b2', alpha: 0.15, blend: 'soft-light' } },
      { id: 'to-summer-vlog', name: 'Summer Teal Pop', category: 'Teal & Orange', grad: ['#14b8a6', '#f97316'], grade: { contrast: 14, saturation: 28, brightness: 5, temperature: 14 } },
      { id: 'to-dark-cyan', name: 'Dark Cyan & Copper', category: 'Teal & Orange', grad: ['#164e63', '#9a3412'], grade: { exposure: -8, contrast: 26, temperature: 12, vignette: 32 }, tint: { color: '#155e75', alpha: 0.18, blend: 'overlay' } },
      { id: 'to-hdr-travel', name: 'Travel Pro T&O', category: 'Teal & Orange', grad: ['#0284c7', '#fb923c'], grade: { contrast: 20, saturation: 26, highlights: -16, shadows: 18 } },

      // Golden Hour (5)
      { id: 'gld-late-sun', name: 'Late Afternoon Sun', category: 'Golden Hour', grad: ['#fcd34d', '#d97706'], grade: { temperature: 32, brightness: 6, saturation: 20, shadows: 12 } },
      { id: 'gld-crimson-dusk', name: 'Crimson Dusk', category: 'Golden Hour', grad: ['#f97316', '#991b1b'], grade: { temperature: 30, tint: 10, contrast: 14, saturation: 24 } },
      { id: 'gld-meadow-flare', name: 'Meadow Flare', category: 'Golden Hour', grad: ['#fde047', '#ca8a04'], grade: { exposure: 8, temperature: 36, saturation: 18, highlights: -12 } },
      { id: 'gld-bronze-dream', name: 'Bronze Dream', category: 'Golden Hour', grad: ['#d97706', '#451a03'], grade: { temperature: 28, contrast: 12, saturation: 14, vignette: 20 } },
      { id: 'gld-rose-gold', name: 'Rose Gold Magic', category: 'Golden Hour', grad: ['#fda4af', '#f59e0b'], grade: { temperature: 24, tint: 16, brightness: 6, saturation: 18 } },

      // Dark Aesthetic (6)
      { id: 'drk-onyx-drip', name: 'Onyx Drip', category: 'Dark Aesthetic', grad: ['#27272a', '#020617'], grade: { exposure: -14, contrast: 30, saturation: -26, vignette: 48 } },
      { id: 'drk-blood-moon', name: 'Dark Blood Moon', category: 'Dark Aesthetic', grad: ['#7f1d1d', '#09090b'], grade: { exposure: -10, contrast: 26, temperature: 12, vignette: 42 }, tint: { color: '#7f1d1d', alpha: 0.16, blend: 'soft-light' } },
      { id: 'drk-cyber-abyss', name: 'Dark Cyber Abyss', category: 'Dark Aesthetic', grad: ['#1e3a8a', '#020617'], grade: { exposure: -12, contrast: 28, temperature: -22, vignette: 44 }, tint: { color: '#1e3a8a', alpha: 0.18, blend: 'multiply' } },
      { id: 'drk-goth-plum', name: 'Goth Plum Velvet', category: 'Dark Aesthetic', grad: ['#581c87', '#09090b'], grade: { exposure: -12, contrast: 24, tint: 22, saturation: -14, vignette: 40 } },
      { id: 'drk-stealth-olive', name: 'Stealth Tactical', category: 'Dark Aesthetic', grad: ['#365314', '#09090b'], grade: { exposure: -10, contrast: 24, saturation: -30, tint: -10, vignette: 38 } },
      { id: 'drk-midnight-matte', name: 'Midnight Matte Ink', category: 'Dark Aesthetic', grad: ['#334155', '#020617'], grade: { exposure: -14, contrast: 18, saturation: -34, shadows: 10, vignette: 44 } },
    ];

    return specs.map<FilterPreset>((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      previewGradient: `linear-gradient(135deg, ${s.grad[0]}, ${s.grad[1]})`,
      cssFilter: s.css ?? 'none',
      gradeOffset: s.grade,
      tintOverlay: s.tint,
    }));
  })(),
  ...(() => {
    // Programmatically generate 400+ calibrated studio color grades across all CapCut-style categories (520+ total)
    const packs: Array<{
      cat: FilterPreset['category'];
      prefix: string;
      names: string[];
      palettes: Array<[string, string, string]>;
      base: Partial<ColorGrade>;
      css?: string;
    }> = [
      {
        cat: 'Cinema',
        prefix: 'cinx',
        names: ['Anamorphic', 'IMAX', 'Sundance', 'Vesper', 'Obsidian', 'Nocturne', 'A24', 'Velvet', 'Horizon', 'Apex', 'Solstice', 'Prism', 'Mirage', 'Zenith', 'Eclipse'],
        palettes: [
          ['#0F766E', '#F97316', '#0D9488'],
          ['#1E3A8A', '#F59E0B', '#2563EB'],
          ['#312E81', '#EC4899', '#6366F1'],
          ['#064E3B', '#CA8A04', '#10B981'],
          ['#7F1D1D', '#334155', '#EF4444'],
        ],
        base: { contrast: 18, saturation: 6, vignette: 24, highlights: -10, shadows: -6 },
      },
      {
        cat: 'HDR',
        prefix: 'hdrx',
        names: ['Ultra', 'Dolby', 'Crystal', 'Hyper', 'Clarity', 'Quantum', 'Dynamic', 'Titan', 'Vivid', 'Laser', 'Radiance', 'Vortex'],
        palettes: [
          ['#06B6D4', '#3B82F6', '#22D3EE'],
          ['#10B981', '#0284C7', '#34D399'],
          ['#F59E0B', '#EF4444', '#FBBF24'],
          ['#8B5CF6', '#EC4899', '#A855F7'],
        ],
        base: { contrast: 24, saturation: 28, highlights: -20, shadows: 22, sharpen: 30, clarity: 22 },
      },
      {
        cat: 'Warm',
        prefix: 'wrmx',
        names: ['Amber', 'Saffron', 'Honey', 'Cinnamon', 'Terracotta', 'Apricot', 'Copper', 'Sienna', 'Nectar', 'Brioche', 'Sol', 'Dune'],
        palettes: [
          ['#F59E0B', '#78350F', '#FBBF24'],
          ['#EA580C', '#451A03', '#FB923C'],
          ['#E11D48', '#B45309', '#FDA4AF'],
        ],
        base: { temperature: 24, brightness: 5, saturation: 14, tint: 6 },
      },
      {
        cat: 'Cool',
        prefix: 'colx',
        names: ['Glacier', 'Cobalt', 'Arctic', 'Fjord', 'Frost', 'Zephyr', 'Cerulean', 'Tundra', 'Mist', 'Polar', 'Iceberg', 'Marine'],
        palettes: [
          ['#38BDF8', '#0F172A', '#7DD3FC'],
          ['#2563EB', '#1E1B4B', '#60A5FA'],
          ['#14B8A6', '#083344', '#2DD4BF'],
        ],
        base: { temperature: -26, contrast: 14, saturation: 4, tint: -8 },
      },
      {
        cat: 'Film',
        prefix: 'flmx',
        names: ['Kodak', 'Fuji', 'Portra', 'CineStill', 'Agfa', 'Ektar', 'Super8', 'Silver', 'Celluloid', 'Leica', 'Hassel', 'Ilford'],
        palettes: [
          ['#FACC15', '#92400E', '#FDE047'],
          ['#34D399', '#1E293B', '#6EE7B7'],
          ['#FB7185', '#4C1D95', '#FDA4AF'],
        ],
        base: { contrast: 12, saturation: 10, fade: 14, vignette: 18 },
        css: 'sepia(0.12)',
      },
      {
        cat: 'Vintage',
        prefix: 'vinx',
        names: ['Polaroid', '1974', 'Archive', 'Sepia', 'Analog', 'Retrograde', 'Heirloom', 'Gramophone', 'Parlor', 'Cassette', 'Dusty', 'Nostalgia'],
        palettes: [
          ['#D97706', '#292524', '#FDE68A'],
          ['#9A3412', '#1C1917', '#FDBA74'],
          ['#BE123C', '#3F3F46', '#FDA4AF'],
        ],
        base: { saturation: -24, temperature: 18, fade: 22, vignette: 28 },
        css: 'sepia(0.32)',
      },
      {
        cat: 'Neon',
        prefix: 'neox',
        names: ['Cyber', 'Hyperion', 'Laser', 'Arcade', 'Synth', 'Plasma', 'Volt', 'Pulse', 'Phantom', 'Matrix', 'Nitro', 'Rave'],
        palettes: [
          ['#22D3EE', '#8B5CF6', '#06B6D4'],
          ['#EC4899', '#3B82F6', '#F472B6'],
          ['#84CC16', '#0EA5E9', '#22C55E'],
          ['#EF4444', '#A855F7', '#F43F5E'],
        ],
        base: { contrast: 26, saturation: 40, sharpen: 18, vibrance: 26 },
      },
      {
        cat: 'Mood',
        prefix: 'moox',
        names: ['Storm', 'Slate', 'Obsidian', 'Shadow', 'Rain', 'Moss', 'Ash', 'Ink', 'Dusk', 'Gloom', 'Raven', 'Fog'],
        palettes: [
          ['#475569', '#09090B', '#64748B'],
          ['#065F46', '#020617', '#059669'],
          ['#312E81', '#09090B', '#4338CA'],
        ],
        base: { exposure: -8, contrast: 20, saturation: -28, shadows: -16, vignette: 34 },
      },
      {
        cat: 'Portrait',
        prefix: 'prtx',
        names: ['Velvet Skin', 'Porcelain', 'Glow Face', 'Editorial', 'Soft Studio', 'Peach Silk', 'Creator', 'Ivory', 'Natural', 'Beauty'],
        palettes: [
          ['#FECDD3', '#FFFBEB', '#FDA4AF'],
          ['#FED7AA', '#78350F', '#FDBA74'],
          ['#E0F2FE', '#6366F1', '#BAE6FD'],
        ],
        base: { brightness: 6, contrast: 4, highlights: -12, shadows: 14, temperature: 8, sharpen: 10 },
      },
      {
        cat: 'Black & White',
        prefix: 'bwx',
        names: ['Noir', 'Leica Mono', 'Silver Plate', 'Tri-X', 'Carbon', 'Alabaster', 'Monolith', 'Charcoal', 'Graphite', 'Platinum'],
        palettes: [
          ['#E4E4E7', '#09090B', '#A1A1AA'],
          ['#CBD5E1', '#1E293B', '#94A3B8'],
        ],
        base: { saturation: -100, contrast: 28, vignette: 24, clarity: 18 },
      },
      {
        cat: 'Night',
        prefix: 'ngtx',
        names: ['Midnight', 'Neon Ave', '2AM', 'Moonlight', 'Subway', 'Sodium', 'Twilight', 'Tokyo Rain', 'Streetlamp', 'Abyss'],
        palettes: [
          ['#1E1B4B', '#020617', '#6366F1'],
          ['#0284C7', '#09090B', '#38BDF8'],
          ['#9333EA', '#09090B', '#C084FC'],
        ],
        base: { contrast: 22, temperature: -16, shadows: 16, highlights: -14, vignette: 28 },
      },
      {
        cat: 'Dark Aesthetic',
        prefix: 'drkx',
        names: ['Onyx', 'Phantom', 'Shadow Ink', 'Blood Moon', 'Stealth', 'Goth', 'Void', 'Obsidian Pro', 'Nightshade', 'Vanta'],
        palettes: [
          ['#27272A', '#020617', '#52525B'],
          ['#7F1D1D', '#09090B', '#991B1B'],
          ['#1E3A8A', '#020617', '#1D4ED8'],
        ],
        base: { exposure: -12, contrast: 26, saturation: -24, vignette: 40 },
      },
      {
        cat: 'HDR 2',
        prefix: 'hdr2x',
        names: ['HDR 2 Crisp', 'HDR 2 Ultra', 'HDR 2 Gold', 'HDR 2 Highlight', 'HDR 2 Micro', 'HDR 2 Dynamic', 'HDR 2 Punch', 'HDR 2 Skyline', 'HDR 2 Vivid', 'HDR 2 Studio'],
        palettes: [
          ['#38BDF8', '#0F172A', '#22D3EE'],
          ['#F59E0B', '#18181B', '#FBBF24'],
          ['#10B981', '#064E3B', '#34D399'],
        ],
        css: 'contrast(1.22) saturate(1.3) brightness(1.04)',
        base: { contrast: 26, clarity: 42, sharpen: 38, vibrance: 32, highlights: -14, shadows: 18 },
      },
      {
        cat: 'Gaming',
        prefix: 'gamx',
        names: ['Booyah Vivid', 'FF Sharp', 'Clutch Cyan', 'Headshot Red', 'Cyber Arena', 'HUD Clarity', 'Esports Crisp', 'Victory Neon', 'Ultra Montage', 'Rank Boost'],
        palettes: [
          ['#EF4444', '#18181B', '#FACC15'],
          ['#06B6D4', '#0F172A', '#3B82F6'],
          ['#A855F7', '#1E1B4B', '#EC4899'],
        ],
        css: 'contrast(1.2) saturate(1.36)',
        base: { contrast: 24, saturation: 28, vibrance: 30, sharpen: 34, clarity: 32 },
      },
      {
        cat: 'Color Grading',
        prefix: 'grdx',
        names: ['ARRI LogC', 'Rec709 Master', 'RED Dragon', 'Sony SLog3', 'DaVinci Teal', 'Kodak 2383', 'BLEACH 709', 'Cineon Print', 'Commercial LUT', 'Studio Balance'],
        palettes: [
          ['#0D9488', '#F97316', '#38BDF8'],
          ['#F59E0B', '#334155', '#E2E8F0'],
          ['#6366F1', '#1E293B', '#A855F7'],
        ],
        css: 'contrast(1.12) saturate(1.14)',
        base: { contrast: 16, highlights: -10, shadows: 10, clarity: 14, vibrance: 16 },
      },
    ];

    const tones = ['I', 'II', 'III', 'Pro'];
    const out: FilterPreset[] = [];
    for (const pack of packs) {
      let idx = 0;
      for (const name of pack.names) {
        for (const tone of tones) {
          idx++;
          const pal = pack.palettes[idx % pack.palettes.length];
          const delta = ((idx % 5) - 2) * 4;
          const tintAlpha = pack.cat === 'Neon' ? 0.16 : pack.cat === 'Cinema' || pack.cat === 'Night' ? 0.11 : 0.08;
          out.push({
            id: `${pack.prefix}-${idx}`,
            name: `${name} ${tone}`,
            category: pack.cat,
            previewGradient: `linear-gradient(135deg, ${pal[0]}, ${pal[1]})`,
            cssFilter: pack.css ?? 'none',
            gradeOffset: {
              ...pack.base,
              contrast: (pack.base.contrast ?? 0) + delta,
              brightness: (pack.base.brightness ?? 0) + (idx % 3 === 0 ? 4 : -2),
              temperature: (pack.base.temperature ?? 0) + delta * 1.2,
              saturation:
                pack.cat === 'Black & White'
                  ? -100
                  : (pack.base.saturation ?? 0) + ((idx % 4) - 1) * 5,
            },
            tintOverlay:
              pack.cat === 'Black & White'
                ? undefined
                : {
                    color: pal[2],
                    alpha: tintAlpha,
                    blend: pack.cat === 'Neon' ? 'screen' : 'soft-light',
                  },
          });
        }
      }
    }
    return out;
  })(),
];

export const EFFECT_PRESETS: EffectPreset[] = [
  { id: 'none', name: 'None', description: 'Clean native render', accent: '#71717A' },
  { id: 'vhs', name: 'VHS Retro', description: 'Analog scanlines & tape drift', accent: '#F59E0B' },
  { id: 'glitch', name: 'Glitch RGB', description: 'Digital slice & channel shift', accent: '#00E5CC' },
  { id: 'chromatic', name: 'RGB Fringe', description: 'Optical RGB channel separation', accent: '#38BDF8' },
  { id: 'grain', name: '35mm Film', description: 'Organic silver halide grain & gate', accent: '#A1A1AA' },
  { id: 'shake', name: 'Camera Shake', description: 'Handheld kinetic motion', accent: '#F97316' },
  { id: 'pulse', name: 'Pulse Zoom', description: 'Rhythmic beat zoom', accent: '#10B981' },
  { id: 'mirror', name: 'Mirror Split', description: 'Symmetrical horizon split', accent: '#6366F1' },
  { id: 'halftone', name: 'Cinema Bars', description: 'Anamorphic letterbox matte', accent: '#E4E4E7' },
];

export interface TransitionPresetDef {
  id: TransitionTypeId;
  name: string;
  category: 'Basic' | 'Camera' | 'FX' | 'Mask';
  accent: string;
}

export const TRANSITION_PRESETS: TransitionPresetDef[] = [
  { id: 'none', name: 'Cut', category: 'Basic', accent: '#71717A' },
  { id: 'smoothZoom', name: 'Smooth Zoom', category: 'Camera', accent: '#8B5CF6' },
  { id: 'cameraSwipe', name: 'Camera Swipe', category: 'Camera', accent: '#3B82F6' },
  { id: 'spin', name: 'Spin Transition', category: 'Camera', accent: '#A855F7' },
  { id: 'flash', name: 'Flash Transition', category: 'FX', accent: '#FFFFFF' },
  { id: 'glitch', name: 'Glitch Transition', category: 'FX', accent: '#06B6D4' },
  { id: 'blur', name: 'Blur Transition', category: 'FX', accent: '#60A5FA' },
  { id: 'rgb', name: 'RGB Transition', category: 'FX', accent: '#EC4899' },
  { id: 'flip3d', name: '3D Flip Transition', category: 'Camera', accent: '#8B5CF6' },
  { id: 'shake', name: 'Shake Transition', category: 'Camera', accent: '#F97316' },
  { id: 'lightLeak', name: 'Light Leak Transition', category: 'FX', accent: '#FB923C' },
  { id: 'maskReveal', name: 'Mask Transition', category: 'Mask', accent: '#10B981' },
  { id: 'pullIn', name: 'Pull In', category: 'Camera', accent: '#38BDF8' },
  { id: 'pullOut', name: 'Pull Out', category: 'Camera', accent: '#6366F1' },
  { id: 'whipPan', name: 'Whip Pan', category: 'Camera', accent: '#3B82F6' },
  { id: 'dissolve', name: 'Dissolve', category: 'Basic', accent: '#94A3B8' },
  { id: 'fade', name: 'Fade', category: 'Basic', accent: '#A1A1AA' },
  { id: 'slideLeft', name: 'Slide', category: 'Basic', accent: '#3B82F6' },
  { id: 'push', name: 'Push', category: 'Basic', accent: '#8B5CF6' },
  { id: 'wipeUp', name: 'Wipe', category: 'Mask', accent: '#22D3EE' },
  { id: 'dipBlack', name: 'Dip Black', category: 'Basic', accent: '#18181B' },
];

export const TEXT_FONTS = [
  { id: 'Outfit', label: 'Outfit Bold', family: "'Outfit', sans-serif" },
  { id: 'Plus Jakarta Sans', label: 'Jakarta Clean', family: "'Plus Jakarta Sans', sans-serif" },
  { id: 'Oswald', label: 'Oswald Condensed', family: "'Oswald', sans-serif" },
  { id: 'Bebas Neue', label: 'Bebas Display', family: "'Bebas Neue', sans-serif" },
  { id: 'Playfair Display', label: 'Playfair Serif', family: "'Playfair Display', serif" },
  { id: 'Bricolage Grotesque', label: 'Bricolage', family: "'Bricolage Grotesque', sans-serif" },
  { id: 'Lora', label: 'Lora Editorial', family: "'Lora', serif" },
  { id: 'JetBrains Mono', label: 'Mono Timecode', family: "'JetBrains Mono', monospace" },
];

export const TEXT_TEMPLATES: TextTemplateDef[] = [
  {
    id: 'tpl-kinetic-hook',
    name: 'Kinetic Hook',
    preview: 'WATCH THIS',
    style: {
      text: 'WATCH THIS',
      fontFamily: 'Bebas Neue',
      fontSize: 92,
      color: '#FFFFFF',
      strokeColor: '#000000',
      strokeWidth: 6,
      backgroundOpacity: 0,
      animation: 'pop',
      depth3d: 8,
      depthColor: '#00E5CC',
    },
  },
  {
    id: 'tpl-cinema-card',
    name: 'Cinema Title',
    preview: 'CHAPTER ONE',
    style: {
      text: 'CHAPTER ONE',
      fontFamily: 'Playfair Display',
      fontSize: 64,
      color: '#F4F4F5',
      strokeWidth: 0,
      backgroundOpacity: 0,
      letterSpacing: 6,
      animation: 'fade',
      depth3d: 0,
    },
  },
  {
    id: 'tpl-lower-third',
    name: 'Lower Third',
    preview: 'LIVE DISPATCH',
    style: {
      text: 'LIVE DISPATCH',
      fontFamily: 'Outfit',
      fontSize: 44,
      color: '#FFFFFF',
      backgroundColor: '#EF4444',
      backgroundOpacity: 0.92,
      strokeWidth: 0,
      animation: 'slideUp',
      depth3d: 0,
    },
  },
  {
    id: 'tpl-3d-impact',
    name: '3D Blockbuster',
    preview: 'ALFA PRO',
    style: {
      text: 'ALFA PRO',
      fontFamily: 'Oswald',
      fontSize: 88,
      color: '#FACC15',
      strokeColor: '#09090B',
      strokeWidth: 4,
      backgroundOpacity: 0,
      animation: 'bounce',
      depth3d: 14,
      depthColor: '#B45309',
    },
  },
];

export const STICKER_DEFS: StickerDef[] = [
  { id: 'rec-frame', label: 'REC Frame', category: 'Badge', color: '#EF4444' },
  { id: 'arrow-right', label: 'Arrow Callout', category: 'Callout', color: '#00E5CC' },
  { id: 'starburst', label: 'Starburst', category: 'Shape', color: '#F59E0B' },
  { id: 'subscribe', label: 'Subscribe', category: 'Badge', color: '#EF4444' },
  { id: 'location-pin', label: 'Location Pin', category: 'Callout', color: '#38BDF8' },
  { id: 'heart-pop', label: 'Heart', category: 'Reaction', color: '#F43F5E' },
  { id: 'fire-badge', label: 'Flame', category: 'Reaction', color: '#F97316' },
  { id: 'check-seal', label: 'Verified', category: 'Badge', color: '#10B981' },
  { id: 'sound-wave', label: 'Waveform', category: 'Shape', color: '#00E5CC' },
  { id: 'focus-brackets', label: 'Focus Marks', category: 'Callout', color: '#FFFFFF' },
];

export const EMOJI_STICKERS = ['🔥', '⚡', '🎬', '✨', '🚀', '❤️', '💯', '🎯', '👀', '🎵', '💎', '🏆'];

export const BUILTIN_MUSIC_TRACKS: MusicTrackDef[] = [
  { id: 'lofi-chill', title: 'Midnight Lo-Fi', genre: 'Chillhop', bpm: 88, duration: 16, mood: 'Warm' },
  { id: 'cinematic-pad', title: 'Horizon Drift', genre: 'Ambient', bpm: 72, duration: 18, mood: 'Epic' },
  { id: 'synth-pulse', title: 'Neon Velocity', genre: 'Electronic', bpm: 122, duration: 16, mood: 'Energetic' },
  { id: 'acoustic-pulse', title: 'Morning Pluck', genre: 'Acoustic', bpm: 104, duration: 16, mood: 'Upbeat' },
];

export const SFX_PRESETS: SfxDef[] = [
  { id: 'whoosh', title: 'Cinema Whoosh', category: 'Transition', duration: 0.9 },
  { id: 'bass-drop', title: 'Sub Bass Drop', category: 'Impact', duration: 1.4 },
  { id: 'shutter', title: 'Camera Shutter', category: 'UI', duration: 0.4 },
  { id: 'pop-ding', title: 'Pop Notification', category: 'UI', duration: 0.5 },
  { id: 'glitch-zap', title: 'Glitch Zap', category: 'Retro', duration: 0.6 },
  { id: 'tape-stop', title: 'Tape Stop', category: 'Retro', duration: 1.1 },
];

export const BUILTIN_LUTS = [
  { id: 'none', name: 'No LUT' },
  { id: 'lut-rec709-punch', name: 'Rec709 Punch' },
  { id: 'lut-bleach-bypass', name: 'Bleach Bypass' },
  { id: 'lut-cyber-teal', name: 'Cyber Teal' },
  { id: 'lut-kodak-2383', name: 'Kodak 2383 Print' },
];

export const TEMPLATE_DEFS: TemplateDef[] = [
  {
    id: 'tpl-neon-tokyo',
    title: 'Tokyo Night Beat',
    subtitle: 'Beat-synced urban reel with chromatic transition & bold title',
    aspectRatio: '9:16',
    duration: 10,
    clipCount: 4,
    thumbnail: '/src/assets/images/template_neon_city_1796111163155.jpg',
    musicId: 'synth-pulse',
    filterId: 'tokyo-neon',
    headline: 'MIDNIGHT IN TOKYO',
    subheadline: '35mm Street Cut',
  },
  {
    id: 'tpl-alpine-reel',
    title: 'Alpine Horizon Vlog',
    subtitle: 'Golden hour travel story with smooth keyframe zoom & captions',
    aspectRatio: '9:16',
    duration: 10,
    clipCount: 4,
    thumbnail: '/src/assets/images/template_alpine_vlog_1796111163208.jpg',
    musicId: 'lofi-chill',
    filterId: 'warm-golden',
    headline: 'ABOVE THE RIDGE',
    subheadline: 'Glacial Valley · 2,400m',
  },
  {
    id: 'tpl-studio-launch',
    title: 'Studio Product Launch',
    subtitle: 'Crisp monochrome commercial cut with radial spotlight mask',
    aspectRatio: '9:16',
    duration: 8,
    clipCount: 4,
    thumbnail: '/src/assets/images/template_studio_product_1796111164639.jpg',
    musicId: 'acoustic-pulse',
    filterId: 'vivid-pop',
    headline: 'STUDIO ACOUSTICS',
    subheadline: 'Precision Sound Design',
  },
  {
    id: 'tpl-coastal-cinema',
    title: 'Coastal Widescreen',
    subtitle: '16:9 cinematic documentary opener with Teal & Orange grade',
    aspectRatio: '16:9',
    duration: 12,
    clipCount: 4,
    thumbnail: '/src/assets/images/template_coastal_cinema_1796111164213.jpg',
    musicId: 'cinematic-pad',
    filterId: 'teal-orange',
    headline: 'NORTH ATLANTIC',
    subheadline: 'Field Dispatch · 04',
  },
];

export function createDefaultTracks(): Track[] {
  return [
    { id: 'track-text', kind: 'text', label: 'Text', muted: false, locked: false, hidden: false },
    { id: 'track-sticker', kind: 'sticker', label: 'Stickers', muted: false, locked: false, hidden: false },
    { id: 'track-animation', kind: 'animation', label: 'Animation', muted: false, locked: false, hidden: false },
    { id: 'track-effect', kind: 'effect', label: 'Effects', muted: false, locked: false, hidden: false },
    { id: 'track-filter', kind: 'filter', label: 'Filters', muted: false, locked: false, hidden: false },
    { id: 'track-overlay', kind: 'overlay', label: 'Overlay / PIP', muted: false, locked: false, hidden: false },
    { id: 'track-video', kind: 'video', label: 'Main Video', muted: false, locked: false, hidden: false },
    { id: 'track-audio', kind: 'audio', label: 'Audio', muted: false, locked: false, hidden: false },
    { id: 'track-music', kind: 'music', label: 'Music', muted: false, locked: false, hidden: false },
  ];
}

export function ensureStudioTracks(tracks: Track[]): Track[] {
  const defaults = createDefaultTracks();
  const existingKinds = new Set(tracks.map((t) => t.kind));
  const missing = defaults.filter((d) => !existingKinds.has(d.kind));
  if (missing.length === 0) return tracks;

  const result = [...tracks];
  const videoIdx = result.findIndex((t) => t.kind === 'video');
  for (const m of missing) {
    if (m.kind === 'audio' || m.kind === 'music') {
      result.push(m);
    } else if (videoIdx >= 0) {
      result.splice(videoIdx, 0, m);
    } else {
      result.unshift(m);
    }
  }
  return result;
}

export function createBaseClip(
  partial: Partial<TimelineClip> & Pick<TimelineClip, 'id' | 'trackId' | 'type' | 'name' | 'startTime' | 'duration'>
): TimelineClip {
  return {
    inPoint: 0,
    outPoint: partial.duration,
    sourceDuration: partial.sourceDuration ?? partial.duration,
    transform: { ...DEFAULT_TRANSFORM },
    opacity: 1,
    blendMode: 'source-over',
    borderRadius: 0,
    pipBorderWidth: 0,
    pipBorderColor: '#FFFFFF',
    volume: 1,
    muted: false,
    fadeIn: 0,
    fadeOut: 0,
    noiseReduction: 0,
    voiceChanger: 'none',
    speed: 1,
    speedCurve: 'uniform',
    reversed: false,
    smoothSlowMo: false,
    filterId: 'none',
    filterIntensity: 100,
    effectId: 'none',
    effectIntensity: 65,
    effectSpeed: 1,
    effectBlurRadius: 0,
    stackedEffects: [],
    hdrBoost: 0,
    aiEnhance: 0,
    motionBlur: 0,
    lightLeakId: 'none',
    lutId: 'none',
    colorGrade: { ...DEFAULT_COLOR_GRADE },
    chromaKey: { ...DEFAULT_CHROMA_KEY },
    bgRemover: { ...DEFAULT_BG_REMOVER },
    objectRemover: { ...DEFAULT_OBJECT_REMOVER },
    glow: { ...DEFAULT_GLOW },
    mask: { ...DEFAULT_MASK },
    stabilization: 0,
    transitionIn: { ...DEFAULT_TRANSITION },
    clipAnimation: {
      in: { ...DEFAULT_CLIP_ANIMATION.in },
      out: { ...DEFAULT_CLIP_ANIMATION.out },
      combo: { ...DEFAULT_CLIP_ANIMATION.combo },
      custom: { ...DEFAULT_CLIP_ANIMATION.custom },
    },
    keyframes: [],
    ...partial,
  };
}
