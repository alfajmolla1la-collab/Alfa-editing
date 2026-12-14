import type { FilterPreset } from './presets';
import { AspectRatio, GlowPresetId, LightLeakId } from '../types/editor';

export interface FontStyleItem {
  id: string;
  label: string;
  fontFamily: string;
  bold: boolean;
  italic: boolean;
  uppercase: boolean;
  letterSpacing: number;
  category: 'Modern' | 'Display' | 'Editorial' | 'Hand' | 'Tech';
}

const BASE_FONTS: Array<{
  family: string;
  category: FontStyleItem['category'];
  variants: Array<{ suffix: string; bold: boolean; italic: boolean; uppercase: boolean; spacing: number }>;
}> = [
  {
    family: 'Outfit',
    category: 'Modern',
    variants: [
      { suffix: 'Clean', bold: false, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Bold', bold: true, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Wide', bold: true, italic: false, uppercase: true, spacing: 6 },
      { suffix: 'Italic', bold: true, italic: true, uppercase: false, spacing: 1 },
      { suffix: 'Tight', bold: true, italic: false, uppercase: true, spacing: -1 },
    ],
  },
  {
    family: 'Plus Jakarta Sans',
    category: 'Modern',
    variants: [
      { suffix: 'Regular', bold: false, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Semi', bold: true, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Caption', bold: true, italic: false, uppercase: true, spacing: 2 },
      { suffix: 'Editorial', bold: false, italic: true, uppercase: false, spacing: 1 },
      { suffix: 'Spaced', bold: true, italic: false, uppercase: true, spacing: 8 },
    ],
  },
  {
    family: 'Bebas Neue',
    category: 'Display',
    variants: [
      { suffix: 'Poster', bold: true, italic: false, uppercase: true, spacing: 2 },
      { suffix: 'Wide', bold: true, italic: false, uppercase: true, spacing: 8 },
      { suffix: 'Slant', bold: true, italic: true, uppercase: true, spacing: 3 },
      { suffix: 'Compact', bold: false, italic: false, uppercase: true, spacing: 0 },
      { suffix: 'Cinema', bold: true, italic: false, uppercase: true, spacing: 12 },
    ],
  },
  {
    family: 'Oswald',
    category: 'Display',
    variants: [
      { suffix: 'Condensed', bold: true, italic: false, uppercase: true, spacing: 1 },
      { suffix: 'Headline', bold: true, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Track', bold: false, italic: false, uppercase: true, spacing: 6 },
      { suffix: 'Action', bold: true, italic: true, uppercase: true, spacing: 2 },
      { suffix: 'Title', bold: false, italic: false, uppercase: false, spacing: 1 },
    ],
  },
  {
    family: 'Anton',
    category: 'Display',
    variants: [
      { suffix: 'Impact', bold: true, italic: false, uppercase: true, spacing: 1 },
      { suffix: 'Viral', bold: true, italic: false, uppercase: true, spacing: 4 },
      { suffix: 'Slant', bold: true, italic: true, uppercase: true, spacing: 2 },
      { suffix: 'Block', bold: true, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Wide', bold: true, italic: false, uppercase: true, spacing: 9 },
    ],
  },
  {
    family: 'Archivo Black',
    category: 'Display',
    variants: [
      { suffix: 'Heavy', bold: true, italic: false, uppercase: true, spacing: 0 },
      { suffix: 'Street', bold: true, italic: true, uppercase: true, spacing: 2 },
      { suffix: 'Banner', bold: true, italic: false, uppercase: true, spacing: 5 },
      { suffix: 'Lowercase', bold: true, italic: false, uppercase: false, spacing: -1 },
      { suffix: 'Poster', bold: true, italic: false, uppercase: true, spacing: 10 },
    ],
  },
  {
    family: 'Montserrat',
    category: 'Modern',
    variants: [
      { suffix: 'Classic', bold: false, italic: false, uppercase: false, spacing: 1 },
      { suffix: 'Bold', bold: true, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Trailer', bold: true, italic: false, uppercase: true, spacing: 10 },
      { suffix: 'Luxury', bold: false, italic: false, uppercase: true, spacing: 14 },
      { suffix: 'Italic', bold: true, italic: true, uppercase: false, spacing: 1 },
    ],
  },
  {
    family: 'Poppins',
    category: 'Modern',
    variants: [
      { suffix: 'Clean', bold: false, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Pop', bold: true, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Reel', bold: true, italic: false, uppercase: true, spacing: 3 },
      { suffix: 'Soft', bold: false, italic: true, uppercase: false, spacing: 1 },
      { suffix: 'Hook', bold: true, italic: true, uppercase: true, spacing: 2 },
    ],
  },
  {
    family: 'Syne',
    category: 'Display',
    variants: [
      { suffix: 'Avant', bold: true, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Studio', bold: true, italic: false, uppercase: true, spacing: 4 },
      { suffix: 'Gallery', bold: false, italic: false, uppercase: true, spacing: 8 },
      { suffix: 'Tilt', bold: true, italic: true, uppercase: false, spacing: 1 },
      { suffix: 'Wide', bold: true, italic: false, uppercase: true, spacing: 12 },
    ],
  },
  {
    family: 'Bricolage Grotesque',
    category: 'Modern',
    variants: [
      { suffix: 'Grotesque', bold: true, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Friendly', bold: false, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Caps', bold: true, italic: false, uppercase: true, spacing: 3 },
      { suffix: 'Slant', bold: true, italic: true, uppercase: false, spacing: 1 },
      { suffix: 'Tight', bold: true, italic: false, uppercase: false, spacing: -2 },
    ],
  },
  {
    family: 'Playfair Display',
    category: 'Editorial',
    variants: [
      { suffix: 'Serif', bold: false, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Bold', bold: true, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Italic', bold: true, italic: true, uppercase: false, spacing: 1 },
      { suffix: 'Vogue', bold: false, italic: false, uppercase: true, spacing: 8 },
      { suffix: 'Romantic', bold: false, italic: true, uppercase: false, spacing: 2 },
    ],
  },
  {
    family: 'Cinzel',
    category: 'Editorial',
    variants: [
      { suffix: 'Epic', bold: true, italic: false, uppercase: true, spacing: 6 },
      { suffix: 'Classic', bold: false, italic: false, uppercase: true, spacing: 4 },
      { suffix: 'Wide', bold: true, italic: false, uppercase: true, spacing: 14 },
      { suffix: 'Crown', bold: true, italic: true, uppercase: true, spacing: 5 },
      { suffix: 'Story', bold: false, italic: false, uppercase: true, spacing: 10 },
    ],
  },
  {
    family: 'Cormorant Garamond',
    category: 'Editorial',
    variants: [
      { suffix: 'Poetic', bold: false, italic: true, uppercase: false, spacing: 1 },
      { suffix: 'Fine', bold: false, italic: false, uppercase: false, spacing: 1 },
      { suffix: 'Cinema', bold: true, italic: false, uppercase: true, spacing: 7 },
      { suffix: 'Drama', bold: true, italic: true, uppercase: false, spacing: 1 },
      { suffix: 'Book', bold: true, italic: false, uppercase: false, spacing: 0 },
    ],
  },
  {
    family: 'Lora',
    category: 'Editorial',
    variants: [
      { suffix: 'Journal', bold: false, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Quote', bold: false, italic: true, uppercase: false, spacing: 1 },
      { suffix: 'Headline', bold: true, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Serif Caps', bold: true, italic: false, uppercase: true, spacing: 5 },
      { suffix: 'Whisper', bold: true, italic: true, uppercase: false, spacing: 2 },
    ],
  },
  {
    family: 'Abril Fatface',
    category: 'Editorial',
    variants: [
      { suffix: 'Magazine', bold: false, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Poster', bold: true, italic: false, uppercase: true, spacing: 2 },
      { suffix: 'Slant', bold: false, italic: true, uppercase: false, spacing: 1 },
      { suffix: 'Fashion', bold: true, italic: false, uppercase: true, spacing: 6 },
      { suffix: 'Curve', bold: true, italic: true, uppercase: true, spacing: 2 },
    ],
  },
  {
    family: 'Righteous',
    category: 'Display',
    variants: [
      { suffix: 'Retro', bold: false, italic: false, uppercase: false, spacing: 1 },
      { suffix: 'Neon', bold: true, italic: false, uppercase: true, spacing: 4 },
      { suffix: 'Arcade', bold: true, italic: true, uppercase: true, spacing: 3 },
      { suffix: 'Smooth', bold: false, italic: false, uppercase: true, spacing: 6 },
      { suffix: 'Club', bold: true, italic: false, uppercase: false, spacing: 0 },
    ],
  },
  {
    family: 'Rubik',
    category: 'Modern',
    variants: [
      { suffix: 'Rounded', bold: false, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Heavy', bold: true, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Gamer', bold: true, italic: true, uppercase: true, spacing: 2 },
      { suffix: 'Badge', bold: true, italic: false, uppercase: true, spacing: 4 },
      { suffix: 'Soft', bold: false, italic: true, uppercase: false, spacing: 1 },
    ],
  },
  {
    family: 'DM Sans',
    category: 'Modern',
    variants: [
      { suffix: 'Minimal', bold: false, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'UI Bold', bold: true, italic: false, uppercase: false, spacing: -1 },
      { suffix: 'Tag', bold: true, italic: false, uppercase: true, spacing: 5 },
      { suffix: 'Note', bold: false, italic: true, uppercase: false, spacing: 0 },
      { suffix: 'Clean', bold: true, italic: false, uppercase: true, spacing: 2 },
    ],
  },
  {
    family: 'JetBrains Mono',
    category: 'Tech',
    variants: [
      { suffix: 'Timecode', bold: false, italic: false, uppercase: true, spacing: 2 },
      { suffix: 'Terminal', bold: true, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'HUD', bold: true, italic: false, uppercase: true, spacing: 5 },
      { suffix: 'Code Slant', bold: false, italic: true, uppercase: false, spacing: 0 },
      { suffix: 'Telemetry', bold: true, italic: false, uppercase: true, spacing: 8 },
    ],
  },
  {
    family: 'Pacifico',
    category: 'Hand',
    variants: [
      { suffix: 'Brush', bold: false, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Bold Script', bold: true, italic: false, uppercase: false, spacing: 1 },
      { suffix: 'Summer', bold: false, italic: false, uppercase: false, spacing: 2 },
      { suffix: 'Vibe', bold: true, italic: true, uppercase: false, spacing: 1 },
      { suffix: 'Signature', bold: false, italic: true, uppercase: false, spacing: 3 },
    ],
  },
  {
    family: 'Permanent Marker',
    category: 'Hand',
    variants: [
      { suffix: 'Marker', bold: false, italic: false, uppercase: true, spacing: 1 },
      { suffix: 'Street', bold: true, italic: false, uppercase: true, spacing: 3 },
      { suffix: 'Sketch', bold: false, italic: true, uppercase: false, spacing: 1 },
      { suffix: 'Tag', bold: true, italic: true, uppercase: true, spacing: 2 },
      { suffix: 'Note', bold: false, italic: false, uppercase: false, spacing: 0 },
    ],
  },
  {
    family: 'System UI',
    category: 'Modern',
    variants: [
      { suffix: 'Native Clean', bold: false, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Native Bold', bold: true, italic: false, uppercase: false, spacing: 0 },
      { suffix: 'Native Caps', bold: true, italic: false, uppercase: true, spacing: 4 },
    ],
  },
];

export const FONT_STYLE_CATALOG: FontStyleItem[] = BASE_FONTS.flatMap((entry) =>
  entry.variants.map((v, idx) => ({
    id: `${entry.family.toLowerCase().replace(/\s+/g, '-')}-${idx}`,
    label: `${entry.family} ${v.suffix}`,
    fontFamily: entry.family,
    bold: v.bold,
    italic: v.italic,
    uppercase: v.uppercase,
    letterSpacing: v.spacing,
    category: entry.category,
  }))
);

export type EffectCategory =
  | 'All'
  | 'Trending'
  | 'Pro'
  | 'Glitch'
  | 'Neon'
  | 'Glow'
  | 'Blur'
  | 'Cinematic'
  | 'Retro'
  | '3D'
  | 'AI Effects';

export interface EffectStudioItem {
  id: string;
  name: string;
  category: Exclude<EffectCategory, 'All'>;
  gradient: string;
  description: string;
  applyPatch: {
    effectId?: string;
    hdrBoost?: number;
    motionBlur?: number;
    lightLeakId?: LightLeakId;
    aiEnhance?: number;
    glowPreset?: GlowPresetId;
  };
}

export const EFFECT_CATEGORIES: EffectCategory[] = [
  'All',
  'Trending',
  'Pro',
  'Glitch',
  'Neon',
  'Glow',
  'Blur',
  'Cinematic',
  'Retro',
  '3D',
  'AI Effects',
];

export const EFFECT_STUDIO_CATALOG: EffectStudioItem[] = [
  { id: 'fx-glitch', name: 'Cyber Glitch', category: 'Glitch', gradient: 'linear-gradient(135deg, #7c3aed, #06b6d4)', description: 'RGB slice distortion & scanlines', applyPatch: { effectId: 'glitch' } },
  { id: 'fx-pulse', name: 'Beat Pulse', category: 'Trending', gradient: 'linear-gradient(135deg, #6366f1, #ec4899)', description: 'Rhythmic kinetic pump zoom', applyPatch: { effectId: 'pulse' } },
  { id: 'fx-chromatic', name: 'RGB Split', category: 'Neon', gradient: 'linear-gradient(135deg, #3b82f6, #ef4444)', description: 'Chromatic lens edge separation', applyPatch: { effectId: 'chromatic' } },
  { id: 'fx-vhs', name: 'VHS 1994', category: 'Retro', gradient: 'linear-gradient(135deg, #f59e0b, #7c2d12)', description: 'Analog tape lines & color drift', applyPatch: { effectId: 'vhs' } },
  { id: 'fx-grain', name: '35mm Silver', category: 'Cinematic', gradient: 'linear-gradient(135deg, #52525b, #18181b)', description: 'Organic cinema grain texture', applyPatch: { effectId: 'grain' } },
  { id: 'fx-shake', name: 'Action Shake', category: 'Trending', gradient: 'linear-gradient(135deg, #f97316, #b91c1c)', description: 'Handheld camera impact shake', applyPatch: { effectId: 'shake' } },
  { id: 'fx-mirror', name: 'Mirror 3D', category: '3D', gradient: 'linear-gradient(135deg, #8b5cf6, #1d4ed8)', description: 'Symmetrical split reflection', applyPatch: { effectId: 'mirror' } },
  { id: 'fx-cinema', name: 'Anamorphic Bars', category: 'Cinematic', gradient: 'linear-gradient(135deg, #09090b, #3f3f46)', description: '2.39:1 theatrical widescreen matte', applyPatch: { effectId: 'halftone' } },
  { id: 'fx-hdr', name: 'HDR Pro Pop', category: 'Pro', gradient: 'linear-gradient(135deg, #38bdf8, #8b5cf6)', description: 'Dynamic range micro-contrast', applyPatch: { hdrBoost: 80 } },
  { id: 'fx-motionblur', name: 'Motion Blur', category: 'Blur', gradient: 'linear-gradient(135deg, #64748b, #0f172a)', description: 'Smooth directional speed trail', applyPatch: { motionBlur: 65 } },
  { id: 'fx-leak-amber', name: 'Amber Leak', category: 'Cinematic', gradient: 'linear-gradient(135deg, #f59e0b, #db2777)', description: 'Warm organic film light leak', applyPatch: { lightLeakId: 'warm-amber' } },
  { id: 'fx-leak-prism', name: 'Prism Flare', category: 'Neon', gradient: 'linear-gradient(135deg, #a855f7, #38bdf8)', description: 'Spectral prism refraction', applyPatch: { lightLeakId: 'prism-rgb' } },
  { id: 'fx-neon-glow', name: 'Neon Halo', category: 'Glow', gradient: 'linear-gradient(135deg, #8b5cf6, #00e5cc)', description: 'GPU accelerated outer neon bloom', applyPatch: { glowPreset: 'neon-glow' } },
  { id: 'fx-bloom', name: 'Soft Bloom', category: 'Glow', gradient: 'linear-gradient(135deg, #f4f4f5, #6366f1)', description: 'Dreamy highlight halation', applyPatch: { glowPreset: 'bloom-effect' } },
  { id: 'fx-ai-enhance', name: 'AI Ultra Clarity', category: 'AI Effects', gradient: 'linear-gradient(135deg, #2563eb, #9333ea)', description: 'Smart contrast, sharpness & vibrance', applyPatch: { aiEnhance: 85 } },
];

export type FilterCategory =
  | 'All'
  | 'Cinematic'
  | 'HDR'
  | 'Vintage'
  | 'Retro'
  | 'Warm'
  | 'Cool'
  | 'Film'
  | 'Portrait'
  | 'Night'
  | 'Neon'
  | 'Moody'
  | 'Black & White'
  | 'Vivid'
  | 'Custom';

export const FILTER_CATEGORIES: FilterCategory[] = [
  'All',
  'Cinematic',
  'HDR',
  'Vintage',
  'Retro',
  'Warm',
  'Cool',
  'Film',
  'Portrait',
  'Night',
  'Neon',
  'Moody',
  'Black & White',
  'Vivid',
  'Custom',
];

export const FILTER_STUDIO_MAP: Record<string, FilterCategory> = {
  none: 'All',
  'teal-orange': 'Cinematic',
  'kodak-portra': 'Portrait',
  'noir-bw': 'Black & White',
  'tokyo-neon': 'Night',
  'warm-golden': 'Warm',
  'matte-film': 'Film',
  'arctic-crisp': 'Cool',
  'vintage-78': 'Vintage',
  'vivid-pop': 'Vivid',
};

export function matchesStoreFilterCategory(preset: FilterPreset, cat: FilterCategory): boolean {
  if (cat === 'All') return true;
  if (preset.id === 'none') return false;
  if (FILTER_STUDIO_MAP[preset.id] === cat) return true;
  if (cat === 'Cinematic' && (preset.category === 'Cinema' || preset.category === 'Teal & Orange')) return true;
  if (cat === 'HDR' && (preset.category === 'HDR' || preset.category === 'Vivid')) return true;
  if (cat === 'Vivid' && (preset.category === 'Vivid' || preset.category === 'HDR')) return true;
  if (cat === 'Retro' && (preset.category === 'Retro' || preset.category === 'Vintage')) return true;
  if (cat === 'Moody' && (preset.category === 'Mood' || preset.category === 'Dark Aesthetic')) return true;
  if (cat === 'Warm' && (preset.category === 'Warm' || preset.category === 'Golden Hour')) return true;
  if (cat === 'Night' && (preset.category === 'Night' || preset.category === 'Neon')) return true;
  return preset.category.toLowerCase() === cat.toLowerCase();
}

export interface StoreTemplateItem {
  id: string;
  title: string;
  category:
    | 'Trending'
    | 'YouTube Shorts'
    | 'Instagram Reels'
    | 'Cinematic'
    | 'Birthday'
    | 'Love & Romantic'
    | 'Gaming'
    | 'Free Fire Gaming'
    | 'Slow Motion'
    | 'Beat Sync'
    | 'Photo Slideshow'
    | '3D Animation'
    | '4K Cinematic'
    | 'Trending Transition';
  aspectRatio: AspectRatio;
  duration: number;
  tier: 'Free' | 'Premium';
  thumbnail: string;
  musicId: string;
  filterId: string;
  effectId: string;
  glowPreset?: GlowPresetId;
  headline: string;
  subheadline: string;
}

export const STORE_TEMPLATE_CATEGORIES = [
  'All',
  'Trending',
  'YouTube Shorts',
  'Instagram Reels',
  'Cinematic',
  'Birthday',
  'Love & Romantic',
  'Gaming',
  'Free Fire Gaming',
  'Slow Motion',
  'Beat Sync',
  'Photo Slideshow',
  '3D Animation',
  '4K Cinematic',
  'Trending Transition',
] as const;

export const STORE_TEMPLATES: StoreTemplateItem[] = [
  {
    id: 'st-tpl-1',
    title: 'Tokyo Beat Velocity',
    category: 'Trending',
    aspectRatio: '9:16',
    duration: 10,
    tier: 'Free',
    thumbnail: '/src/assets/images/template_neon_city_1796111163155.jpg',
    musicId: 'st-mus-1',
    filterId: 'tokyo-neon',
    effectId: 'pulse',
    glowPreset: 'neon-glow',
    headline: 'MIDNIGHT PULSE',
    subheadline: 'Beat Sync Edition',
  },
  {
    id: 'st-tpl-2',
    title: 'Free Fire Headshot Montage',
    category: 'Free Fire Gaming',
    aspectRatio: '9:16',
    duration: 8,
    tier: 'Premium',
    thumbnail: '/src/assets/images/template_studio_product_1796111164639.jpg',
    musicId: 'st-mus-6',
    filterId: 'vivid-pop',
    effectId: 'shake',
    glowPreset: 'red-glow',
    headline: 'BOOYAH CLUTCH',
    subheadline: 'FF Velocity Edit',
  },
  {
    id: 'st-tpl-3',
    title: '4K Alpine Horizon',
    category: '4K Cinematic',
    aspectRatio: '16:9',
    duration: 12,
    tier: 'Premium',
    thumbnail: '/src/assets/images/template_alpine_vlog_1796111163208.jpg',
    musicId: 'st-mus-3',
    filterId: 'teal-orange',
    effectId: 'halftone',
    glowPreset: 'cinematic-glow',
    headline: 'ABOVE THE CLOUDS',
    subheadline: '4K Anamorphic Grade',
  },
  {
    id: 'st-tpl-4',
    title: 'Coastal Reels Story',
    category: 'Instagram Reels',
    aspectRatio: '9:16',
    duration: 10,
    tier: 'Free',
    thumbnail: '/src/assets/images/template_coastal_cinema_1796111164213.jpg',
    musicId: 'st-mus-2',
    filterId: 'warm-golden',
    effectId: 'grain',
    glowPreset: 'soft-light-glow',
    headline: 'GOLDEN TIDES',
    subheadline: 'Reels Travel Cut',
  },
  {
    id: 'st-tpl-5',
    title: 'YT Shorts Tech Hook',
    category: 'YouTube Shorts',
    aspectRatio: '9:16',
    duration: 8,
    tier: 'Free',
    thumbnail: '/src/assets/images/template_studio_product_1796111164639.jpg',
    musicId: 'st-mus-8',
    filterId: 'arctic-crisp',
    effectId: 'glitch',
    glowPreset: 'blue-glow',
    headline: 'NEXT GEN GEAR',
    subheadline: '60 Seconds Review',
  },
  {
    id: 'st-tpl-6',
    title: 'Golden Birthday Celebration',
    category: 'Birthday',
    aspectRatio: '9:16',
    duration: 10,
    tier: 'Free',
    thumbnail: '/src/assets/images/template_alpine_vlog_1796111163208.jpg',
    musicId: 'st-mus-5',
    filterId: 'warm-golden',
    effectId: 'none',
    glowPreset: 'golden-glow',
    headline: 'HAPPY BIRTHDAY',
    subheadline: 'Memories & Highlights',
  },
  {
    id: 'st-tpl-7',
    title: 'Forever Love Story',
    category: 'Love & Romantic',
    aspectRatio: '4:5',
    duration: 10,
    tier: 'Free',
    thumbnail: '/src/assets/images/template_coastal_cinema_1796111164213.jpg',
    musicId: 'st-mus-4',
    filterId: 'kodak-portra',
    effectId: 'none',
    glowPreset: 'pink-glow',
    headline: 'OUR STORY',
    subheadline: 'Timeless Moments',
  },
  {
    id: 'st-tpl-8',
    title: 'Esports Arena Intro',
    category: 'Gaming',
    aspectRatio: '16:9',
    duration: 8,
    tier: 'Premium',
    thumbnail: '/src/assets/images/template_neon_city_1796111163155.jpg',
    musicId: 'st-mus-6',
    filterId: 'tokyo-neon',
    effectId: 'chromatic',
    glowPreset: 'purple-glow',
    headline: 'ARENA FINALS',
    subheadline: 'Pro Montage',
  },
  {
    id: 'st-tpl-9',
    title: 'Smooth Slow-Mo Drift',
    category: 'Slow Motion',
    aspectRatio: '9:16',
    duration: 10,
    tier: 'Free',
    thumbnail: '/src/assets/images/template_alpine_vlog_1796111163208.jpg',
    musicId: 'st-mus-7',
    filterId: 'matte-film',
    effectId: 'none',
    glowPreset: 'white-glow',
    headline: 'TIME STANDS STILL',
    subheadline: '0.25x Optical Flow',
  },
  {
    id: 'st-tpl-10',
    title: 'Beat Sync Flash Cut',
    category: 'Beat Sync',
    aspectRatio: '9:16',
    duration: 8,
    tier: 'Premium',
    thumbnail: '/src/assets/images/template_neon_city_1796111163155.jpg',
    musicId: 'st-mus-1',
    filterId: 'vivid-pop',
    effectId: 'pulse',
    glowPreset: 'flash-glow',
    headline: 'DROP THE BEAT',
    subheadline: '122 BPM Sync',
  },
  {
    id: 'st-tpl-11',
    title: 'Polaroid Photo Slideshow',
    category: 'Photo Slideshow',
    aspectRatio: '1:1',
    duration: 10,
    tier: 'Free',
    thumbnail: '/src/assets/images/template_coastal_cinema_1796111164213.jpg',
    musicId: 'st-mus-7',
    filterId: 'vintage-78',
    effectId: 'grain',
    glowPreset: 'soft-light-glow',
    headline: 'WEEKEND ROLL',
    subheadline: '35mm Slideshow',
  },
  {
    id: 'st-tpl-12',
    title: '3D Cyber Cube Spin',
    category: '3D Animation',
    aspectRatio: '9:16',
    duration: 8,
    tier: 'Premium',
    thumbnail: '/src/assets/images/template_studio_product_1796111164639.jpg',
    musicId: 'st-mus-6',
    filterId: 'tokyo-neon',
    effectId: 'mirror',
    glowPreset: 'rgb-glow',
    headline: '3D MOTION',
    subheadline: 'Keyframe Orbit',
  },
  {
    id: 'st-tpl-13',
    title: 'Directors Cut Film',
    category: 'Cinematic',
    aspectRatio: '16:9',
    duration: 12,
    tier: 'Premium',
    thumbnail: '/src/assets/images/template_coastal_cinema_1796111164213.jpg',
    musicId: 'st-mus-3',
    filterId: 'teal-orange',
    effectId: 'halftone',
    glowPreset: 'bloom-effect',
    headline: 'THE EXPEDITION',
    subheadline: 'Directed in Alfa Pro',
  },
  {
    id: 'st-tpl-14',
    title: 'Hyper Transition Reel',
    category: 'Trending Transition',
    aspectRatio: '9:16',
    duration: 8,
    tier: 'Free',
    thumbnail: '/src/assets/images/template_neon_city_1796111163155.jpg',
    musicId: 'st-mus-8',
    filterId: 'vivid-pop',
    effectId: 'glitch',
    glowPreset: 'laser-glow',
    headline: 'SEAMLESS CUTS',
    subheadline: 'Slide & Zoom Transitions',
  },
];

export type MusicStoreCategory =
  | 'All'
  | 'Background Music'
  | 'Trending'
  | 'Cinematic'
  | 'Sad'
  | 'Romantic'
  | 'Gaming'
  | 'Lo-Fi'
  | 'Instrumental';

export const MUSIC_STORE_CATEGORIES: MusicStoreCategory[] = [
  'All',
  'Background Music',
  'Trending',
  'Cinematic',
  'Sad',
  'Romantic',
  'Gaming',
  'Lo-Fi',
  'Instrumental',
];

export interface StoreMusicItem {
  id: string;
  title: string;
  artist: string;
  category: Exclude<MusicStoreCategory, 'All'>;
  bpm: number;
  duration: number;
  tier: 'Free' | 'Premium';
  synthPreset: 'lofi-chill' | 'cinematic-pad' | 'synth-pulse' | 'acoustic-pulse';
  basePitchHz: number;
}

export const STORE_MUSIC_ITEMS: StoreMusicItem[] = [
  { id: 'st-mus-1', title: 'Neon Velocity', artist: 'Alfa Studio Synth', category: 'Trending', bpm: 124, duration: 16, tier: 'Free', synthPreset: 'synth-pulse', basePitchHz: 220 },
  { id: 'st-mus-2', title: 'Midnight Lo-Fi Rain', artist: 'Alfa Chill Lab', category: 'Lo-Fi', bpm: 84, duration: 16, tier: 'Free', synthPreset: 'lofi-chill', basePitchHz: 246 },
  { id: 'st-mus-3', title: 'Horizon Orchestra', artist: 'Alfa Cinema', category: 'Cinematic', bpm: 72, duration: 18, tier: 'Premium', synthPreset: 'cinematic-pad', basePitchHz: 196 },
  { id: 'st-mus-4', title: 'Velvet Sunset', artist: 'Alfa Acoustics', category: 'Romantic', bpm: 92, duration: 16, tier: 'Free', synthPreset: 'acoustic-pulse', basePitchHz: 261 },
  { id: 'st-mus-5', title: 'Distant Piano Echo', artist: 'Alfa Cinema', category: 'Sad', bpm: 68, duration: 16, tier: 'Free', synthPreset: 'cinematic-pad', basePitchHz: 174 },
  { id: 'st-mus-6', title: 'Overdrive Arena', artist: 'Alfa Gaming Audio', category: 'Gaming', bpm: 136, duration: 16, tier: 'Premium', synthPreset: 'synth-pulse', basePitchHz: 293 },
  { id: 'st-mus-7', title: 'Warm Morning Coffee', artist: 'Alfa Chill Lab', category: 'Background Music', bpm: 96, duration: 16, tier: 'Free', synthPreset: 'lofi-chill', basePitchHz: 220 },
  { id: 'st-mus-8', title: 'Fingerstyle Pluck', artist: 'Alfa Acoustics', category: 'Instrumental', bpm: 108, duration: 16, tier: 'Free', synthPreset: 'acoustic-pulse', basePitchHz: 246 },
  { id: 'st-mus-9', title: 'Cyber Phonk Drive', artist: 'Alfa Gaming Audio', category: 'Trending', bpm: 130, duration: 14, tier: 'Premium', synthPreset: 'synth-pulse', basePitchHz: 164 },
  { id: 'st-mus-10', title: 'Starlight Strings', artist: 'Alfa Cinema', category: 'Romantic', bpm: 78, duration: 18, tier: 'Premium', synthPreset: 'cinematic-pad', basePitchHz: 261 },
];

export type SfxStoreCategory =
  | 'All'
  | 'Whoosh'
  | 'Transition Sounds'
  | 'Cinematic Hits'
  | 'Bass Drops'
  | 'Glitch Sounds'
  | 'Camera Shutter'
  | 'Explosion Sounds'
  | 'Funny Sounds'
  | 'Ambient Sounds';

export const SFX_STORE_CATEGORIES: SfxStoreCategory[] = [
  'All',
  'Whoosh',
  'Transition Sounds',
  'Cinematic Hits',
  'Bass Drops',
  'Glitch Sounds',
  'Camera Shutter',
  'Explosion Sounds',
  'Funny Sounds',
  'Ambient Sounds',
];

export interface StoreSfxItem {
  id: string;
  title: string;
  category: Exclude<SfxStoreCategory, 'All'>;
  duration: number;
  tier: 'Free' | 'Premium';
  synthType: 'whoosh' | 'transition' | 'hit' | 'bass' | 'glitch' | 'shutter' | 'explosion' | 'funny' | 'ambient';
}

export const STORE_SFX_ITEMS: StoreSfxItem[] = [
  { id: 'sfx-whoosh-fast', title: 'Fast Air Whoosh', category: 'Whoosh', duration: 0.8, tier: 'Free', synthType: 'whoosh' },
  { id: 'sfx-trans-swish', title: 'Whip Pan Transition', category: 'Transition Sounds', duration: 0.7, tier: 'Free', synthType: 'transition' },
  { id: 'sfx-cine-braam', title: 'Trailer Impact Hit', category: 'Cinematic Hits', duration: 1.8, tier: 'Premium', synthType: 'hit' },
  { id: 'sfx-bass-808', title: 'Sub 808 Drop', category: 'Bass Drops', duration: 1.5, tier: 'Free', synthType: 'bass' },
  { id: 'sfx-glitch-bit', title: 'Digital Glitch Zap', category: 'Glitch Sounds', duration: 0.6, tier: 'Free', synthType: 'glitch' },
  { id: 'sfx-shutter-dslr', title: 'DSLR Camera Snap', category: 'Camera Shutter', duration: 0.4, tier: 'Free', synthType: 'shutter' },
  { id: 'sfx-boom-exp', title: 'Deep Explosion Boom', category: 'Explosion Sounds', duration: 2.0, tier: 'Premium', synthType: 'explosion' },
  { id: 'sfx-funny-boing', title: 'Cartoon Pop Boing', category: 'Funny Sounds', duration: 0.6, tier: 'Free', synthType: 'funny' },
  { id: 'sfx-amb-wind', title: 'Night Rain & Wind Pad', category: 'Ambient Sounds', duration: 4.0, tier: 'Free', synthType: 'ambient' },
];
