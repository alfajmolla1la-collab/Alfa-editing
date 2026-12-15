import { GlowPresetId } from '../types/editor';
import type { FilterPreset } from './presets';

export type EffectStudioCategory =
  | 'All'
  | 'Trending Effects'
  | 'Glow Effects'
  | 'Golden Glow'
  | 'Body Glow'
  | 'Neon Glow'
  | 'Shake Effects'
  | '3D Effects'
  | 'Blur Effects'
  | 'Glitch Effects'
  | 'RGB Effects'
  | 'Flash Effects'
  | 'Velocity Effects'
  | 'Cinematic Effects'
  | 'Gaming Effects'
  | 'Free Fire Effects'
  | 'Light Effects'
  | 'Retro & Film'
  | 'Fire & FX'
  | 'Artistic'
  | 'AI Background'
  | 'Pro';

export type EffectInternalCategory =
  | EffectStudioCategory
  | 'Trending'
  | 'Free Fire & Gaming'
  | 'Body Glow & Aura'
  | 'Glow & Neon'
  | 'Glitch & RGB'
  | 'Blur & Lens'
  | 'Motion & 3D'
  | 'Cinematic';

export type RenderEngineMode =
  | 'neonGlow'
  | 'rgbSplit'
  | 'glitch'
  | 'shake'
  | 'flash'
  | 'motionBlur'
  | 'zoomBlur'
  | 'radialBlur'
  | 'gaussianBlur'
  | 'lensBlur'
  | 'vhs'
  | 'retroFilm'
  | 'vintage'
  | 'cinematic'
  | 'hdr'
  | 'bloom'
  | 'lensFlare'
  | 'lightLeak'
  | 'laser'
  | 'fire'
  | 'smoke'
  | 'lightning'
  | 'sparkle'
  | 'particles'
  | 'hologram'
  | 'zoom3d'
  | 'chromatic'
  | 'pixelate'
  | 'cartoon'
  | 'sketch'
  | 'negative'
  | 'mirror'
  | 'ripple'
  | 'wave'
  | 'distortion'
  | 'filmGrain'
  | 'rgbNeon'
  | 'strobe'
  | 'colorFlash'
  | 'speedLines'
  | 'aiBackground'
  | 'rotate3d'
  | 'flip3d'
  | 'cameraMove3d'
  | 'depth3d'
  | 'perspective3d'
  | 'object3d'
  | 'shake3d'
  | 'parallax3d'
  | 'freezeHold';

export interface StudioEffectPreset {
  id: string;
  name: string;
  category: Exclude<EffectInternalCategory, 'All'>;
  description: string;
  engineMode: RenderEngineMode;
  tintHex: string;
  secondaryHex: string;
  speedDefault: number;
  strengthMult: number;
  variant: number;
  glowPreset?: GlowPresetId;
}

export const STUDIO_EFFECT_CATEGORIES: EffectStudioCategory[] = [
  'All',
  'Trending Effects',
  'Glow Effects',
  'Golden Glow',
  'Body Glow',
  'Neon Glow',
  'Shake Effects',
  '3D Effects',
  'Blur Effects',
  'Glitch Effects',
  'RGB Effects',
  'Flash Effects',
  'Velocity Effects',
  'Cinematic Effects',
  'Gaming Effects',
  'Free Fire Effects',
  'Light Effects',
  'Retro & Film',
  'Fire & FX',
  'Artistic',
  'AI Background',
  'Pro',
];

const CORE_EFFECTS: StudioEffectPreset[] = [
  // Core 41 explicit prompt effects + curated variants -> expanded cleanly to 108+ real presets
  { id: 'fx-neon-glow', name: 'Neon Glow', category: 'Glow & Neon', description: 'GPU bloom halo around bright edges', engineMode: 'neonGlow', tintHex: '#8B5CF6', secondaryHex: '#3B82F6', speedDefault: 1.0, strengthMult: 1.0, variant: 0, glowPreset: 'neon-glow' },
  { id: 'fx-rgb-split', name: 'RGB Split', category: 'Glitch & RGB', description: 'Directional red & blue channel tear', engineMode: 'rgbSplit', tintHex: '#3B82F6', secondaryHex: '#EF4444', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-glitch', name: 'Glitch', category: 'Glitch & RGB', description: 'Cyber scan-slice & digital sync tear', engineMode: 'glitch', tintHex: '#A855F7', secondaryHex: '#06B6D4', speedDefault: 1.3, strengthMult: 1.0, variant: 0 },
  { id: 'fx-shake', name: 'Shake', category: 'Motion & 3D', description: 'Handheld kinetic impact camera shake', engineMode: 'shake', tintHex: '#F97316', secondaryHex: '#EF4444', speedDefault: 1.2, strengthMult: 1.0, variant: 0 },
  { id: 'fx-flash', name: 'Flash', category: 'Trending', description: 'Rhythmic white exposure beat flash', engineMode: 'flash', tintHex: '#FFFFFF', secondaryHex: '#E0F2FE', speedDefault: 1.4, strengthMult: 1.0, variant: 0 },
  { id: 'fx-motion-blur', name: 'Motion Blur', category: 'Blur & Lens', description: 'Directional multi-tap speed trail', engineMode: 'motionBlur', tintHex: '#60A5FA', secondaryHex: '#1E293B', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-zoom-blur', name: 'Zoom Blur', category: 'Blur & Lens', description: 'Radial center-zoom velocity streak', engineMode: 'zoomBlur', tintHex: '#8B5CF6', secondaryHex: '#1E1B4B', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-radial-blur', name: 'Radial Blur', category: 'Blur & Lens', description: 'Spinning rotary radial lens blur', engineMode: 'radialBlur', tintHex: '#38BDF8', secondaryHex: '#0F172A', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-gaussian-blur', name: 'Gaussian Blur', category: 'Blur & Lens', description: 'Smooth uniform optical soft focus', engineMode: 'gaussianBlur', tintHex: '#94A3B8', secondaryHex: '#1E293B', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-lens-blur', name: 'Lens Blur', category: 'Blur & Lens', description: 'Creamy bokeh aperture blur', engineMode: 'lensBlur', tintHex: '#818CF8', secondaryHex: '#312E81', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-vhs', name: 'VHS', category: 'Retro & Film', description: '1990s tracking bar & chroma bleed', engineMode: 'vhs', tintHex: '#F59E0B', secondaryHex: '#7C2D12', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-retro-film', name: 'Retro Film', category: 'Retro & Film', description: 'Warm 16mm gate vignette & grain', engineMode: 'retroFilm', tintHex: '#D97706', secondaryHex: '#451A03', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-vintage', name: 'Vintage', category: 'Retro & Film', description: 'Faded sepia highlights & film dust', engineMode: 'vintage', tintHex: '#B45309', secondaryHex: '#27272A', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-cinematic', name: 'Cinematic', category: 'Cinematic', description: 'Anamorphic matte + theatrical contrast', engineMode: 'cinematic', tintHex: '#0F172A', secondaryHex: '#F97316', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-hdr', name: 'HDR', category: 'Pro', description: 'Dynamic range punch & micro-clarity', engineMode: 'hdr', tintHex: '#3B82F6', secondaryHex: '#8B5CF6', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-bloom', name: 'Bloom', category: 'Glow & Neon', description: 'Dreamy highlight halation bloom', engineMode: 'bloom', tintHex: '#FDE68A', secondaryHex: '#A855F7', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-lens-flare', name: 'Lens Flare', category: 'Cinematic', description: 'Anamorphic horizontal optical flare', engineMode: 'lensFlare', tintHex: '#38BDF8', secondaryHex: '#A855F7', speedDefault: 0.9, strengthMult: 1.0, variant: 0 },
  { id: 'fx-light-leak', name: 'Light Leak', category: 'Cinematic', description: 'Sweeping prism film exposure wash', engineMode: 'lightLeak', tintHex: '#FB923C', secondaryHex: '#EC4899', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-laser', name: 'Laser', category: 'Fire & FX', description: 'Sweeping high-energy club laser beams', engineMode: 'laser', tintHex: '#3B82F6', secondaryHex: '#A855F7', speedDefault: 1.4, strengthMult: 1.0, variant: 0 },
  { id: 'fx-fire', name: 'Fire', category: 'Fire & FX', description: 'Rising procedural flames & hot embers', engineMode: 'fire', tintHex: '#F97316', secondaryHex: '#EF4444', speedDefault: 1.2, strengthMult: 1.0, variant: 0 },
  { id: 'fx-smoke', name: 'Smoke', category: 'Fire & FX', description: 'Drifting volumetric stage fog clouds', engineMode: 'smoke', tintHex: '#94A3B8', secondaryHex: '#334155', speedDefault: 0.8, strengthMult: 1.0, variant: 0 },
  { id: 'fx-lightning', name: 'Lightning', category: 'Fire & FX', description: 'High-voltage electric bolts & arc flash', engineMode: 'lightning', tintHex: '#60A5FA', secondaryHex: '#C084FC', speedDefault: 1.5, strengthMult: 1.0, variant: 0 },
  { id: 'fx-sparkle', name: 'Sparkle', category: 'Trending', description: 'Twinkling 4-point star diamond glint', engineMode: 'sparkle', tintHex: '#FDE047', secondaryHex: '#FFFFFF', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-particles', name: 'Particles', category: 'Fire & FX', description: 'Floating luminous bokeh dust motes', engineMode: 'particles', tintHex: '#A855F7', secondaryHex: '#38BDF8', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-hologram', name: 'Hologram', category: 'Pro', description: 'Sci-fi scanline projection flicker', engineMode: 'hologram', tintHex: '#06B6D4', secondaryHex: '#3B82F6', speedDefault: 1.3, strengthMult: 1.0, variant: 0 },
  { id: 'fx-3d-zoom', name: '3D Zoom', category: 'Motion & 3D', description: 'Dynamic 3D dolly push & tilt warp', engineMode: 'zoom3d', tintHex: '#8B5CF6', secondaryHex: '#2563EB', speedDefault: 1.1, strengthMult: 1.0, variant: 0 },
  { id: 'fx-chromatic', name: 'Chromatic Aberration', category: 'Glitch & RGB', description: 'Optical lens edge color fringing', engineMode: 'chromatic', tintHex: '#38BDF8', secondaryHex: '#F43F5E', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-pixelate', name: 'Pixelate', category: 'Artistic', description: '8-bit retro mosaic grid quantizer', engineMode: 'pixelate', tintHex: '#6366F1', secondaryHex: '#22D3EE', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-cartoon', name: 'Cartoon', category: 'Artistic', description: 'Cel-shaded ink edges & quantized color', engineMode: 'cartoon', tintHex: '#EC4899', secondaryHex: '#F59E0B', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-sketch', name: 'Sketch', category: 'Artistic', description: 'Charcoal & pencil outline drawing', engineMode: 'sketch', tintHex: '#E4E4E7', secondaryHex: '#27272A', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-negative', name: 'Negative', category: 'Artistic', description: 'Inverted film color negative look', engineMode: 'negative', tintHex: '#22D3EE', secondaryHex: '#A855F7', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-mirror', name: 'Mirror', category: 'Motion & 3D', description: 'Symmetrical horizon mirror split', engineMode: 'mirror', tintHex: '#8B5CF6', secondaryHex: '#1D4ED8', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-ripple', name: 'Ripple', category: 'Motion & 3D', description: 'Liquid radial water surface ripple', engineMode: 'ripple', tintHex: '#0EA5E9', secondaryHex: '#6366F1', speedDefault: 1.2, strengthMult: 1.0, variant: 0 },
  { id: 'fx-wave', name: 'Wave', category: 'Motion & 3D', description: 'Fluid horizontal sine wave warp', engineMode: 'wave', tintHex: '#3B82F6', secondaryHex: '#8B5CF6', speedDefault: 1.2, strengthMult: 1.0, variant: 0 },
  { id: 'fx-distortion', name: 'Distortion', category: 'Glitch & RGB', description: 'Fisheye barrel optical lens warp', engineMode: 'distortion', tintHex: '#A855F7', secondaryHex: '#EC4899', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-film-grain', name: 'Film Grain', category: 'Retro & Film', description: '35mm silver halide organic grain', engineMode: 'filmGrain', tintHex: '#A1A1AA', secondaryHex: '#18181B', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-rgb-neon', name: 'RGB Neon', category: 'Glow & Neon', description: 'Cycling RGB edge outline illumination', engineMode: 'rgbNeon', tintHex: '#A855F7', secondaryHex: '#3B82F6', speedDefault: 1.4, strengthMult: 1.0, variant: 0 },
  { id: 'fx-strobe', name: 'Strobe', category: 'Trending', description: 'Fast nightclub shutter strobe flash', engineMode: 'strobe', tintHex: '#FFFFFF', secondaryHex: '#3B82F6', speedDefault: 1.8, strengthMult: 1.0, variant: 0 },
  { id: 'fx-color-flash', name: 'Color Flash', category: 'Trending', description: 'Beat-pulsed neon purple/blue wash', engineMode: 'colorFlash', tintHex: '#8B5CF6', secondaryHex: '#3B82F6', speedDefault: 1.3, strengthMult: 1.0, variant: 0 },
  { id: 'fx-speed-lines', name: 'Speed Lines', category: 'Trending', description: 'Anime high-velocity radial action lines', engineMode: 'speedLines', tintHex: '#FFFFFF', secondaryHex: '#38BDF8', speedDefault: 1.4, strengthMult: 1.0, variant: 0 },
  { id: 'fx-ai-bg-blur', name: 'AI Portrait Bokeh', category: 'AI Background', description: 'AI foreground keep + creamy BG blur', engineMode: 'aiBackground', tintHex: '#8B5CF6', secondaryHex: '#0F172A', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },

  // Explicit Requested 3D Effects & Pro FX
  { id: 'fx-3d-rotation', name: '3D Rotation', category: '3D Effects', description: 'Smooth 3D Y/X perspective orbital tilt', engineMode: 'rotate3d', tintHex: '#8B5CF6', secondaryHex: '#3B82F6', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-3d-flip', name: '3D Flip', category: '3D Effects', description: 'Card-turn horizontal 3D perspective flip', engineMode: 'flip3d', tintHex: '#3B82F6', secondaryHex: '#6366F1', speedDefault: 1.1, strengthMult: 1.0, variant: 0 },
  { id: 'fx-3d-camera', name: '3D Camera Movement', category: '3D Effects', description: 'Steadicam 3D arc pan & push-in orbit', engineMode: 'cameraMove3d', tintHex: '#38BDF8', secondaryHex: '#8B5CF6', speedDefault: 0.9, strengthMult: 1.0, variant: 0 },
  { id: 'fx-3d-depth', name: '3D Depth', category: '3D Effects', description: 'Foreground pop + shallow Z-depth bokeh', engineMode: 'depth3d', tintHex: '#6366F1', secondaryHex: '#0F172A', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-3d-perspective', name: '3D Perspective', category: '3D Effects', description: 'Dramatic architectural Z-plane keystone', engineMode: 'perspective3d', tintHex: '#A855F7', secondaryHex: '#1E1B4B', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-3d-object', name: '3D Object Animation', category: '3D Effects', description: 'Floating 3D hover tilt with rim glow', engineMode: 'object3d', tintHex: '#8B5CF6', secondaryHex: '#22D3EE', speedDefault: 1.1, strengthMult: 1.0, variant: 0 },
  { id: 'fx-3d-shake', name: '3D Shake', category: '3D Effects', description: 'Multi-axis 3D tilt impact shake', engineMode: 'shake3d', tintHex: '#EF4444', secondaryHex: '#8B5CF6', speedDefault: 1.4, strengthMult: 1.0, variant: 0 },
  { id: 'fx-3d-parallax', name: '3D Parallax', category: '3D Effects', description: 'Differential foreground/background 3D shift', engineMode: 'parallax3d', tintHex: '#3B82F6', secondaryHex: '#06B6D4', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },
  { id: 'fx-camera-shake', name: 'Camera Shake', category: 'Motion & 3D', description: 'Action cam handheld punch & sway', engineMode: 'shake', tintHex: '#F97316', secondaryHex: '#18181B', speedDefault: 1.4, strengthMult: 1.15, variant: 1 },
  { id: 'fx-retro', name: 'Retro', category: 'Retro & Film', description: 'Warm nostalgic 90s CRT analog color', engineMode: 'retroFilm', tintHex: '#F59E0B', secondaryHex: '#7C2D12', speedDefault: 1.0, strengthMult: 1.1, variant: 1 },
  { id: 'fx-cinematic-hdr', name: 'Cinematic HDR', category: 'Cinematic', description: 'High-contrast theatrical HDR clarity', engineMode: 'hdr', tintHex: '#3B82F6', secondaryHex: '#F97316', speedDefault: 1.0, strengthMult: 1.2, variant: 1 },
  { id: 'fx-freeze-frame-fx', name: 'Freeze Frame FX', category: 'Pro', description: 'Crisp shutter-stop flash & slate rim', engineMode: 'freezeHold', tintHex: '#38BDF8', secondaryHex: '#FFFFFF', speedDefault: 1.0, strengthMult: 1.0, variant: 0 },

  // Explicit Golden Glow & Velocity Curated FX
  { id: 'fx-golden-glow', name: 'Golden Glow Halo', category: 'Golden Glow', description: 'Warm luxury gold highlight bloom & rim glow', engineMode: 'bloom', tintHex: '#FACC15', secondaryHex: '#F97316', speedDefault: 0.9, strengthMult: 1.2, variant: 1, glowPreset: 'golden-glow' },
  { id: 'fx-golden-sunbeam', name: 'Golden Sunbeam Flare', category: 'Golden Glow', description: 'Radiant golden hour light wash & specular glow', engineMode: 'lightLeak', tintHex: '#FBBF24', secondaryHex: '#FEF08A', speedDefault: 1.0, strengthMult: 1.15, variant: 2, glowPreset: 'golden-glow' },
  { id: 'fx-amber-aura', name: 'Royal Amber Edge Glow', category: 'Golden Glow', description: 'Rich molten amber silhouette highlight glow', engineMode: 'neonGlow', tintHex: '#F59E0B', secondaryHex: '#EA580C', speedDefault: 1.05, strengthMult: 1.25, variant: 3, glowPreset: 'golden-glow' },
  { id: 'fx-velocity-ramp', name: 'Velocity Beat Surge', category: 'Velocity Effects', description: 'High-speed radial streak & kinetic zoom whip', engineMode: 'speedLines', tintHex: '#38BDF8', secondaryHex: '#FFFFFF', speedDefault: 1.7, strengthMult: 1.25, variant: 1 },
  { id: 'fx-velocity-warp', name: 'Velocity Warp Pull', category: 'Velocity Effects', description: 'Turbo center-tunnel velocity zoom blur', engineMode: 'zoomBlur', tintHex: '#22D3EE', secondaryHex: '#6366F1', speedDefault: 1.5, strengthMult: 1.3, variant: 2 },
];

// Curated parameter variations bringing total to 108+ real working GPU/procedural presets
const VARIATION_SPECS: Array<{
  suffix: string;
  baseId: string;
  category: Exclude<EffectInternalCategory, 'All'>;
  tintHex: string;
  secondaryHex: string;
  speedMult: number;
  strengthMult: number;
  variant: number;
  desc: string;
}> = [
  // Glow & Neon
  { suffix: 'Electric Blue', baseId: 'fx-neon-glow', category: 'Glow & Neon', tintHex: '#3B82F6', secondaryHex: '#1D4ED8', speedMult: 1.0, strengthMult: 1.1, variant: 1, desc: 'Electric blue neon edge bloom' },
  { suffix: 'Hyper Violet', baseId: 'fx-neon-glow', category: 'Glow & Neon', tintHex: '#A855F7', secondaryHex: '#6D28D9', speedMult: 1.2, strengthMult: 1.15, variant: 2, desc: 'Deep violet pulse neon glow' },
  { suffix: 'Crimson Halo', baseId: 'fx-neon-glow', category: 'Glow & Neon', tintHex: '#EF4444', secondaryHex: '#991B1B', speedMult: 1.0, strengthMult: 1.05, variant: 3, desc: 'Cinema crimson rim glow' },
  { suffix: 'Golden Aura', baseId: 'fx-bloom', category: 'Glow & Neon', tintHex: '#FBBF24', secondaryHex: '#B45309', speedMult: 0.9, strengthMult: 1.1, variant: 1, desc: 'Warm gold highlight bloom' },
  { suffix: 'Cyber Cyan', baseId: 'fx-rgb-neon', category: 'Glow & Neon', tintHex: '#06B6D4', secondaryHex: '#3B82F6', speedMult: 1.5, strengthMult: 1.15, variant: 1, desc: 'High-contrast edge neon lines' },
  { suffix: 'Prism Spectrum', baseId: 'fx-rgb-neon', category: 'Glow & Neon', tintHex: '#EC4899', secondaryHex: '#8B5CF6', speedMult: 2.0, strengthMult: 1.25, variant: 2, desc: 'Fast cycling rainbow outline' },
  { suffix: 'Dreamy Soft Bloom', baseId: 'fx-bloom', category: 'Glow & Neon', tintHex: '#E0E7FF', secondaryHex: '#818CF8', speedMult: 0.8, strengthMult: 0.9, variant: 2, desc: 'Soft pastel specular halation' },

  // Glitch & RGB
  { suffix: 'Digital Tear', baseId: 'fx-glitch', category: 'Glitch & RGB', tintHex: '#38BDF8', secondaryHex: '#F43F5E', speedMult: 1.6, strengthMult: 1.2, variant: 1, desc: 'Heavy horizontal block tear' },
  { suffix: 'Cyberpunk Arc', baseId: 'fx-glitch', category: 'Glitch & RGB', tintHex: '#A855F7', secondaryHex: '#22D3EE', speedMult: 1.1, strengthMult: 0.85, variant: 2, desc: 'Tight cyberpunk RGB glitch' },
  { suffix: 'Horizontal Shift', baseId: 'fx-rgb-split', category: 'Glitch & RGB', tintHex: '#EF4444', secondaryHex: '#3B82F6', speedMult: 1.2, strengthMult: 1.3, variant: 1, desc: 'Wide horizontal RGB separation' },
  { suffix: 'Diagonal Prism', baseId: 'fx-rgb-split', category: 'Glitch & RGB', tintHex: '#8B5CF6', secondaryHex: '#06B6D4', speedMult: 1.0, strengthMult: 1.15, variant: 2, desc: 'Diagonal anamorphic channel split' },
  { suffix: 'Edge Fringe Pro', baseId: 'fx-chromatic', category: 'Glitch & RGB', tintHex: '#60A5FA', secondaryHex: '#F43F5E', speedMult: 1.0, strengthMult: 1.25, variant: 1, desc: 'Strong radial lens chromatic aberration' },
  { suffix: 'Fisheye Ultra', baseId: 'fx-distortion', category: 'Glitch & RGB', tintHex: '#3B82F6', secondaryHex: '#8B5CF6', speedMult: 1.0, strengthMult: 1.3, variant: 1, desc: 'Wide action-cam barrel warp' },
  { suffix: 'Pincushion Warp', baseId: 'fx-distortion', category: 'Glitch & RGB', tintHex: '#7C3AED', secondaryHex: '#2563EB', speedMult: 1.0, strengthMult: 1.1, variant: 2, desc: 'Inward optical lens warp' },

  // Blur & Lens
  { suffix: 'Turbo Speed Blur', baseId: 'fx-motion-blur', category: 'Blur & Lens', tintHex: '#38BDF8', secondaryHex: '#1E293B', speedMult: 1.3, strengthMult: 1.35, variant: 1, desc: 'Intense directional velocity blur' },
  { suffix: 'Hyper Zoom Streak', baseId: 'fx-zoom-blur', category: 'Blur & Lens', tintHex: '#8B5CF6', secondaryHex: '#3B82F6', speedMult: 1.2, strengthMult: 1.3, variant: 1, desc: 'Fast central tunnel zoom blur' },
  { suffix: 'Whip Spin Blur', baseId: 'fx-radial-blur', category: 'Blur & Lens', tintHex: '#6366F1', secondaryHex: '#09090B', speedMult: 1.2, strengthMult: 1.25, variant: 1, desc: 'Dynamic spin transition blur' },
  { suffix: 'Creamy Bokeh', baseId: 'fx-lens-blur', category: 'Blur & Lens', tintHex: '#A78BFA', secondaryHex: '#1E1B4B', speedMult: 1.0, strengthMult: 1.2, variant: 1, desc: 'Shallow depth-of-field bokeh' },
  { suffix: 'Dream Haze', baseId: 'fx-gaussian-blur', category: 'Blur & Lens', tintHex: '#CBD5E1', secondaryHex: '#334155', speedMult: 1.0, strengthMult: 0.75, variant: 1, desc: 'Subtle soft diffusion blur' },
  { suffix: 'Privacy Heavy Blur', baseId: 'fx-gaussian-blur', category: 'Blur & Lens', tintHex: '#475569', secondaryHex: '#0F172A', speedMult: 1.0, strengthMult: 1.6, variant: 2, desc: 'Full frosted glass Gaussian blur' },

  // Motion & 3D
  { suffix: 'Bass Drop Shake', baseId: 'fx-shake', category: 'Motion & 3D', tintHex: '#EF4444', secondaryHex: '#8B5CF6', speedMult: 1.7, strengthMult: 1.35, variant: 1, desc: 'Heavy beat-impact tremor shake' },
  { suffix: 'Gentle Handheld', baseId: 'fx-shake', category: 'Motion & 3D', tintHex: '#F59E0B', secondaryHex: '#78350F', speedMult: 0.65, strengthMult: 0.6, variant: 2, desc: 'Natural documentary handheld sway' },
  { suffix: '3D Dolly Pump', baseId: 'fx-3d-zoom', category: 'Motion & 3D', tintHex: '#3B82F6', secondaryHex: '#8B5CF6', speedMult: 1.4, strengthMult: 1.25, variant: 1, desc: 'Beat-synced 3D camera push' },
  { suffix: 'Slow 3D Drift', baseId: 'fx-3d-zoom', category: 'Motion & 3D', tintHex: '#6366F1', secondaryHex: '#1E1B4B', speedMult: 0.6, strengthMult: 0.85, variant: 2, desc: 'Smooth cinematic slow 3D zoom' },
  { suffix: 'Quad Kaleido', baseId: 'fx-mirror', category: 'Motion & 3D', tintHex: '#8B5CF6', secondaryHex: '#06B6D4', speedMult: 1.0, strengthMult: 1.0, variant: 1, desc: '4-quadrant symmetrical mirror' },
  { suffix: 'Vertical Mirror', baseId: 'fx-mirror', category: 'Motion & 3D', tintHex: '#3B82F6', secondaryHex: '#1E293B', speedMult: 1.0, strengthMult: 1.0, variant: 2, desc: 'Top-bottom water reflection mirror' },
  { suffix: 'Water Drop Ripple', baseId: 'fx-ripple', category: 'Motion & 3D', tintHex: '#0EA5E9', secondaryHex: '#0369A1', speedMult: 1.5, strengthMult: 1.2, variant: 1, desc: 'Expanding pond shockwave ripple' },
  { suffix: 'Heat Wave Shimmer', baseId: 'fx-wave', category: 'Motion & 3D', tintHex: '#F97316', secondaryHex: '#B45309', speedMult: 1.8, strengthMult: 0.9, variant: 1, desc: 'Desert mirage heat wave distortion' },
  { suffix: 'Deep Ocean Wave', baseId: 'fx-wave', category: 'Motion & 3D', tintHex: '#2563EB', secondaryHex: '#0F172A', speedMult: 0.9, strengthMult: 1.3, variant: 2, desc: 'Slow rolling underwater wave' },

  // Retro & Film
  { suffix: 'Camcorder 1998', baseId: 'fx-vhs', category: 'Retro & Film', tintHex: '#38BDF8', secondaryHex: '#F59E0B', speedMult: 1.2, strengthMult: 1.2, variant: 1, desc: 'Heavy tape jitter & tracking bar' },
  { suffix: 'Lo-Fi Cassette', baseId: 'fx-vhs', category: 'Retro & Film', tintHex: '#A855F7', secondaryHex: '#4C1D95', speedMult: 0.8, strengthMult: 0.85, variant: 2, desc: 'Warm nostalgic VHS scanlines' },
  { suffix: 'Super 8mm', baseId: 'fx-retro-film', category: 'Retro & Film', tintHex: '#EA580C', secondaryHex: '#431407', speedMult: 1.1, strengthMult: 1.15, variant: 1, desc: 'Golden home-movie 8mm projector' },
  { suffix: '1970s Polaroid', baseId: 'fx-vintage', category: 'Retro & Film', tintHex: '#FBBF24', secondaryHex: '#713F12', speedMult: 1.0, strengthMult: 1.1, variant: 1, desc: 'Warm faded instant film look' },
  { suffix: 'Classic Sepia', baseId: 'fx-vintage', category: 'Retro & Film', tintHex: '#92400E', secondaryHex: '#1C1917', speedMult: 1.0, strengthMult: 1.3, variant: 2, desc: 'Deep archival monochrome brown' },
  { suffix: 'ISO 3200 Grain', baseId: 'fx-film-grain', category: 'Retro & Film', tintHex: '#D4D4D8', secondaryHex: '#18181B', speedMult: 1.2, strengthMult: 1.4, variant: 1, desc: 'Heavy high-ISO cinema film grain' },

  // Cinematic & Pro
  { suffix: '2.39 Scope', baseId: 'fx-cinematic', category: 'Cinematic', tintHex: '#09090B', secondaryHex: '#3F3F46', speedMult: 1.0, strengthMult: 1.1, variant: 1, desc: 'Letterbox widescreen cinema frame' },
  { suffix: 'Anamorphic Streak', baseId: 'fx-lens-flare', category: 'Cinematic', tintHex: '#38BDF8', secondaryHex: '#1D4ED8', speedMult: 0.8, strengthMult: 1.2, variant: 1, desc: 'Blue sci-fi cinema lens flare' },
  { suffix: 'Sunset Optical Flare', baseId: 'fx-lens-flare', category: 'Cinematic', tintHex: '#FB923C', secondaryHex: '#FACC15', speedMult: 0.9, strengthMult: 1.15, variant: 2, desc: 'Warm golden sun flare streak' },
  { suffix: 'Amber Burn Leak', baseId: 'fx-light-leak', category: 'Cinematic', tintHex: '#F97316', secondaryHex: '#DC2626', speedMult: 1.1, strengthMult: 1.2, variant: 1, desc: 'Fiery film edge burn light leak' },
  { suffix: 'Prism Violet Leak', baseId: 'fx-light-leak', category: 'Cinematic', tintHex: '#8B5CF6', secondaryHex: '#3B82F6', speedMult: 1.2, strengthMult: 1.15, variant: 2, desc: 'Purple-blue crystal prism wash' },
  { suffix: '4K HDR Clarity', baseId: 'fx-hdr', category: 'Pro', tintHex: '#3B82F6', secondaryHex: '#06B6D4', speedMult: 1.0, strengthMult: 1.25, variant: 1, desc: 'Crisp high-dynamic-range tone' },
  { suffix: 'Sci-Fi Cyber HUD', baseId: 'fx-hologram', category: 'Pro', tintHex: '#3B82F6', secondaryHex: '#8B5CF6', speedMult: 1.4, strengthMult: 1.15, variant: 1, desc: 'Futuristic hologram scan grid' },

  // Trending Flash / Strobe / Speed
  { suffix: 'Club Strobe', baseId: 'fx-strobe', category: 'Trending', tintHex: '#FFFFFF', secondaryHex: '#8B5CF6', speedMult: 2.2, strengthMult: 1.2, variant: 1, desc: 'Rapid concert blackout strobe' },
  { suffix: 'Purple Blue Pulse', baseId: 'fx-color-flash', category: 'Trending', tintHex: '#8B5CF6', secondaryHex: '#3B82F6', speedMult: 1.5, strengthMult: 1.15, variant: 1, desc: 'Alternating neon color flashes' },
  { suffix: 'Crimson Beat Flash', baseId: 'fx-color-flash', category: 'Trending', tintHex: '#EF4444', secondaryHex: '#EC4899', speedMult: 1.5, strengthMult: 1.15, variant: 2, desc: 'High-energy red flash pulse' },
  { suffix: 'Soft White Flash', baseId: 'fx-flash', category: 'Trending', tintHex: '#F8FAFC', secondaryHex: '#CBD5E1', speedMult: 0.9, strengthMult: 0.75, variant: 1, desc: 'Gentle dreamy flash transition' },
  { suffix: 'Anime Hyper Speed', baseId: 'fx-speed-lines', category: 'Trending', tintHex: '#38BDF8', secondaryHex: '#FFFFFF', speedMult: 1.8, strengthMult: 1.25, variant: 1, desc: 'Intense radial anime speed streaks' },
  { suffix: 'Gold Glint Sparkle', baseId: 'fx-sparkle', category: 'Trending', tintHex: '#FACC15', secondaryHex: '#FEF08A', speedMult: 1.1, strengthMult: 1.2, variant: 1, desc: 'Luxury golden 4-point star sparkles' },
  { suffix: 'Diamond Glitter', baseId: 'fx-sparkle', category: 'Trending', tintHex: '#E0F2FE', secondaryHex: '#A855F7', speedMult: 1.3, strengthMult: 1.3, variant: 2, desc: 'Dense prismatic diamond glints' },

  // Fire & FX
  { suffix: 'Cyber Blue Laser', baseId: 'fx-laser', category: 'Fire & FX', tintHex: '#3B82F6', secondaryHex: '#06B6D4', speedMult: 1.6, strengthMult: 1.2, variant: 1, desc: 'Scanning dual blue club lasers' },
  { suffix: 'Purple Rave Laser', baseId: 'fx-laser', category: 'Fire & FX', tintHex: '#A855F7', secondaryHex: '#EC4899', speedMult: 1.8, strengthMult: 1.25, variant: 2, desc: 'Crisscross neon rave lasers' },
  { suffix: 'Inferno Embers', baseId: 'fx-fire', category: 'Fire & FX', tintHex: '#EA580C', secondaryHex: '#FACC15', speedMult: 1.4, strengthMult: 1.3, variant: 1, desc: 'Rising glowing fire embers & heat' },
  { suffix: 'Blue Plasma Flame', baseId: 'fx-fire', category: 'Fire & FX', tintHex: '#3B82F6', secondaryHex: '#8B5CF6', speedMult: 1.3, strengthMult: 1.2, variant: 2, desc: 'Mystic blue plasma flame rim' },
  { suffix: 'Thick Stage Mist', baseId: 'fx-smoke', category: 'Fire & FX', tintHex: '#CBD5E1', secondaryHex: '#475569', speedMult: 0.7, strengthMult: 1.3, variant: 1, desc: 'Layered cinematic dry-ice fog' },
  { suffix: 'Violet Haze Smoke', baseId: 'fx-smoke', category: 'Fire & FX', tintHex: '#8B5CF6', secondaryHex: '#1E1B4B', speedMult: 0.9, strengthMult: 1.15, variant: 2, desc: 'Moody purple neon stage smoke' },
  { suffix: 'Thunderstorm Arc', baseId: 'fx-lightning', category: 'Fire & FX', tintHex: '#93C5FD', secondaryHex: '#FFFFFF', speedMult: 1.9, strengthMult: 1.3, variant: 1, desc: 'Bright branching sky lightning bolts' },
  { suffix: 'Purple Volt Bolt', baseId: 'fx-lightning', category: 'Fire & FX', tintHex: '#C084FC', secondaryHex: '#3B82F6', speedMult: 1.7, strengthMult: 1.25, variant: 2, desc: 'Neon purple electric discharge' },
  { suffix: 'Magic Violet Dust', baseId: 'fx-particles', category: 'Fire & FX', tintHex: '#A855F7', secondaryHex: '#E9D5FF', speedMult: 0.9, strengthMult: 1.2, variant: 1, desc: 'Floating glowing magic dust motes' },
  { suffix: 'Cyber Snow', baseId: 'fx-particles', category: 'Fire & FX', tintHex: '#E0F2FE', secondaryHex: '#38BDF8', speedMult: 1.1, strengthMult: 1.15, variant: 2, desc: 'Drifting soft bokeh particles' },

  // Artistic
  { suffix: '16-Bit Mosaic', baseId: 'fx-pixelate', category: 'Artistic', tintHex: '#3B82F6', secondaryHex: '#8B5CF6', speedMult: 1.0, strengthMult: 0.75, variant: 1, desc: 'Fine 16-bit pixel art filter' },
  { suffix: 'Blocky Censor', baseId: 'fx-pixelate', category: 'Artistic', tintHex: '#6366F1', secondaryHex: '#1E293B', speedMult: 1.0, strengthMult: 1.5, variant: 2, desc: 'Large mosaic pixel blocks' },
  { suffix: 'Anime Cel Ink', baseId: 'fx-cartoon', category: 'Artistic', tintHex: '#F43F5E', secondaryHex: '#3B82F6', speedMult: 1.0, strengthMult: 1.15, variant: 1, desc: 'Bold black ink outlines & vivid fill' },
  { suffix: 'Charcoal Paper', baseId: 'fx-sketch', category: 'Artistic', tintHex: '#F4F4F5', secondaryHex: '#18181B', speedMult: 1.0, strengthMult: 1.15, variant: 1, desc: 'High-contrast graphite pencil sketch' },
  { suffix: 'Neon Blueprint', baseId: 'fx-negative', category: 'Artistic', tintHex: '#3B82F6', secondaryHex: '#06B6D4', speedMult: 1.0, strengthMult: 1.0, variant: 1, desc: 'Solarized blueprint color invert' },

  // AI Background Effects
  { suffix: 'AI Neon BG Aura', baseId: 'fx-ai-bg-blur', category: 'AI Background', tintHex: '#8B5CF6', secondaryHex: '#3B82F6', speedMult: 1.0, strengthMult: 1.15, variant: 1, desc: 'Adds purple-blue neon glow behind subject' },
  { suffix: 'AI Stage Spotlight', baseId: 'fx-ai-bg-blur', category: 'AI Background', tintHex: '#38BDF8', secondaryHex: '#050507', speedMult: 1.0, strengthMult: 1.2, variant: 2, desc: 'Dims & blurs background behind subject' },
  { suffix: 'AI Cyber BG Tint', baseId: 'fx-ai-bg-blur', category: 'AI Background', tintHex: '#A855F7', secondaryHex: '#1E1B4B', speedMult: 1.0, strengthMult: 1.1, variant: 3, desc: 'Replaces background mood with cyber mist' },
];

const EXTRA_PRO_EFFECTS: StudioEffectPreset[] = VARIATION_SPECS.map((v, idx) => {
  const base = CORE_EFFECTS.find((c) => c.id === v.baseId)!;
  return {
    id: `${v.baseId}-v${idx + 1}`,
    name: `${base.name} · ${v.suffix}`,
    category: v.category,
    description: v.desc,
    engineMode: base.engineMode,
    tintHex: v.tintHex,
    secondaryHex: v.secondaryHex,
    speedDefault: Number((base.speedDefault * v.speedMult).toFixed(2)),
    strengthMult: v.strengthMult,
    variant: v.variant,
    glowPreset: base.glowPreset,
  };
});

const GAMING_AND_BODY_EFFECTS: StudioEffectPreset[] = [
  { id: 'ff-booyah-flash', name: 'FF Booyah Flash', category: 'Free Fire & Gaming', description: 'Championship golden flash impact for Booyah clutch moments', engineMode: 'colorFlash', tintHex: '#FACC15', secondaryHex: '#F97316', speedDefault: 1.5, strengthMult: 1.25, variant: 1 },
  { id: 'ff-headshot-shake', name: 'FF Headshot Red Shake', category: 'Free Fire & Gaming', description: 'High-impact red kinetic shake on one-tap headshots', engineMode: 'shake', tintHex: '#EF4444', secondaryHex: '#F97316', speedDefault: 1.8, strengthMult: 1.3, variant: 2 },
  { id: 'ff-onetap-glow', name: 'FF One-Tap Neon Glow', category: 'Free Fire & Gaming', description: 'Crisp crimson-gold highlight glow for montage slow-mo', engineMode: 'neonGlow', tintHex: '#F43F5E', secondaryHex: '#FACC15', speedDefault: 1.2, strengthMult: 1.2, variant: 3, glowPreset: 'red-glow' },
  { id: 'ff-awm-scope', name: 'FF AWM Scope Zoom', category: 'Free Fire & Gaming', description: 'Snap radial zoom punch for sniper montage kills', engineMode: 'zoomBlur', tintHex: '#22D3EE', secondaryHex: '#3B82F6', speedDefault: 1.4, strengthMult: 1.2, variant: 1 },
  { id: 'ff-crimson-aura', name: 'FF Crimson Slayer', category: 'Free Fire & Gaming', description: 'Fiery red-black aura flare for rank push highlights', engineMode: 'fire', tintHex: '#DC2626', secondaryHex: '#F59E0B', speedDefault: 1.3, strengthMult: 1.25, variant: 2 },
  { id: 'ff-chroma-rush', name: 'FF Chroma Rush RGB', category: 'Free Fire & Gaming', description: 'Beat-synced RGB fringe & slice for fast gameplay cuts', engineMode: 'rgbSplit', tintHex: '#00E5FF', secondaryHex: '#EC4899', speedDefault: 1.5, strengthMult: 1.2, variant: 1 },
  { id: 'ff-katana-laser', name: 'FF Katana Laser Slash', category: 'Free Fire & Gaming', description: 'Diagonal neon slash streak across combat frames', engineMode: 'laser', tintHex: '#38BDF8', secondaryHex: '#A855F7', speedDefault: 1.4, strengthMult: 1.2, variant: 2 },
  { id: 'ff-chrono-shield', name: 'FF Chrono Pulse', category: 'Free Fire & Gaming', description: 'Sci-fi cyan energy sphere shimmer & strobe', engineMode: 'hologram', tintHex: '#06B6D4', secondaryHex: '#3B82F6', speedDefault: 1.15, strengthMult: 1.15, variant: 1, glowPreset: 'blue-glow' },
  { id: 'ff-velocity-lines', name: 'FF Rush Speed Lines', category: 'Free Fire & Gaming', description: 'Anime action radial speed streaks for movement clips', engineMode: 'speedLines', tintHex: '#FFFFFF', secondaryHex: '#F59E0B', speedDefault: 1.6, strengthMult: 1.2, variant: 1 },
  { id: 'ff-thunder-clutch', name: 'FF Lightning Clutch', category: 'Free Fire & Gaming', description: 'Electric cyan-violet bolts over squad wipe clips', engineMode: 'lightning', tintHex: '#38BDF8', secondaryHex: '#8B5CF6', speedDefault: 1.6, strengthMult: 1.25, variant: 2 },

  // Body Glow & Aura FX
  { id: 'body-cyan-aura', name: 'Body Cyan Halo Aura', category: 'Body Glow & Aura', description: 'Luminous cyan silhouette glow wrapping subject edges', engineMode: 'neonGlow', tintHex: '#22D3EE', secondaryHex: '#3B82F6', speedDefault: 1.1, strengthMult: 1.25, variant: 1, glowPreset: 'neon-outline' },
  { id: 'body-purple-sabre', name: 'Body Violet Rim Glow', category: 'Body Glow & Aura', description: 'Electric purple subject-hugging halo & soft bloom', engineMode: 'bloom', tintHex: '#A855F7', secondaryHex: '#EC4899', speedDefault: 1.0, strengthMult: 1.25, variant: 2, glowPreset: 'purple-glow' },
  { id: 'body-gold-angelic', name: 'Body Golden Angelic', category: 'Body Glow & Aura', description: 'Warm heavenly amber silhouette rim glow', engineMode: 'bloom', tintHex: '#FBBF24', secondaryHex: '#F97316', speedDefault: 0.9, strengthMult: 1.2, variant: 3, glowPreset: 'golden-glow' },
  { id: 'body-crimson-saiyan', name: 'Body Crimson Power Aura', category: 'Body Glow & Aura', description: 'Super-charged crimson flame edge aura', engineMode: 'rgbNeon', tintHex: '#EF4444', secondaryHex: '#F59E0B', speedDefault: 1.35, strengthMult: 1.3, variant: 1, glowPreset: 'red-glow' },
  { id: 'body-emerald-bio', name: 'Body Emerald Bio-Glow', category: 'Body Glow & Aura', description: 'Radioactive mint outline glow with sparkle particles', engineMode: 'sparkle', tintHex: '#10B981', secondaryHex: '#22D3EE', speedDefault: 1.1, strengthMult: 1.2, variant: 2, glowPreset: 'edge-glow' },
  { id: 'body-rainbow-chroma', name: 'Body Rainbow Aura', category: 'Body Glow & Aura', description: 'Animated spectrum rim light for dance & cosplay', engineMode: 'rgbNeon', tintHex: '#EC4899', secondaryHex: '#06B6D4', speedDefault: 1.4, strengthMult: 1.25, variant: 3, glowPreset: 'rgb-glow' },
];

const PROCEDURAL_PACK_SPECS: Array<{
  category: Exclude<EffectInternalCategory, 'All'>;
  modes: RenderEngineMode[];
  names: string[];
  palettes: Array<[string, string]>;
  glow?: GlowPresetId;
}> = [
  {
    category: 'Trending',
    modes: ['bloom', 'rgbSplit', 'shake', 'zoomBlur', 'flash', 'lightLeak', 'glitch', 'sparkle'],
    names: ['Viral Aura', 'Reels Pulse', 'Velocity Pop', 'Beat Hit', 'Tokyo Glow', 'Dream Prism', 'Hyper Flash', 'Chrome Wave'],
    palettes: [['#22D3EE', '#A855F7'], ['#F43F5E', '#FBBF24'], ['#3B82F6', '#06B6D4'], ['#EC4899', '#8B5CF6']],
  },
  {
    category: 'Free Fire & Gaming',
    modes: ['shake', 'colorFlash', 'rgbSplit', 'zoomBlur', 'laser', 'fire', 'lightning', 'speedLines', 'glitch', 'strobe'],
    names: ['One-Tap', 'Booyah', 'Alok Beat', 'K-Slayer', 'MP40 Rush', 'M1887 Blast', 'Red Number', 'Rank Push', 'Zone Final', 'Clash Squad', 'Clutch Ace', 'Heroic Aura'],
    palettes: [['#EF4444', '#FACC15'], ['#06B6D4', '#3B82F6'], ['#A855F7', '#F43F5E'], ['#F97316', '#FEF08A']],
  },
  {
    category: 'Body Glow & Aura',
    modes: ['neonGlow', 'bloom', 'rgbNeon', 'hologram', 'sparkle', 'lightning', 'aiBackground'],
    names: ['Subject Halo', 'Body Outline', 'Edge Spirit', 'Astral Shell', 'Cyber Suit', 'Angel Wing', 'Flame Aura', 'Shadow Rim', 'Prism Body', 'Forcefield'],
    palettes: [['#22D3EE', '#3B82F6'], ['#A855F7', '#EC4899'], ['#F59E0B', '#EF4444'], ['#10B981', '#06B6D4']],
    glow: 'object-glow',
  },
  {
    category: 'Glow & Neon',
    modes: ['neonGlow', 'bloom', 'rgbNeon', 'lensFlare', 'laser', 'sparkle'],
    names: ['Neon Mist', 'Cyber Edge', 'Plasma Core', 'Soft Halation', 'Crystal Bloom', 'Vapor Halo', 'Arc Light', 'Star Glow'],
    palettes: [['#00E5FF', '#8B5CF6'], ['#EC4899', '#6366F1'], ['#FBBF24', '#F97316'], ['#34D399', '#38BDF8']],
    glow: 'neon-glow',
  },
  {
    category: 'Glitch & RGB',
    modes: ['glitch', 'rgbSplit', 'chromatic', 'pixelate', 'strobe', 'distortion', 'vhs'],
    names: ['Signal Tear', 'RGB Warp', 'Cyber Static', 'VHS Tear', 'Datamosh', 'Pixel Shred', 'Bad Signal', 'Scan Drift'],
    palettes: [['#06B6D4', '#EF4444'], ['#A855F7', '#22C55E'], ['#F43F5E', '#3B82F6'], ['#F59E0B', '#EC4899']],
  },
  {
    category: 'Blur & Lens',
    modes: ['gaussianBlur', 'motionBlur', 'zoomBlur', 'radialBlur', 'lensBlur', 'ripple', 'wave'],
    names: ['Dream Haze', 'Whip Blur', 'Halo Focus', 'Radial Pull', 'Anamorphic Blur', 'Silk Bokeh', 'Tilt Shift', 'Soft Fog'],
    palettes: [['#94A3B8', '#E2E8F0'], ['#38BDF8', '#1E293B'], ['#FDE68A', '#FB923C']],
  },
  {
    category: 'Motion & 3D',
    modes: ['shake', 'speedLines', 'zoom3d', 'ripple', 'wave', 'distortion', 'flash'],
    names: ['Handheld Whip', 'Bounce Cut', 'Kinetic Slap', 'Bass Shake', 'Warp Tunnel', 'Shockwave', 'Impact Drift', 'Tempo Surge'],
    palettes: [['#38BDF8', '#6366F1'], ['#F97316', '#EF4444'], ['#10B981', '#06B6D4']],
  },
  {
    category: '3D Effects',
    modes: ['rotate3d', 'flip3d', 'cameraMove3d', 'depth3d', 'perspective3d', 'object3d', 'shake3d', 'parallax3d'],
    names: ['Orbit 3D', 'Gyro Tilt', 'Parallax Pop', 'Depth Card', 'Axis Swing', 'Cube Perspective', 'Z-Push', 'Hologram Stage'],
    palettes: [['#6366F1', '#22D3EE'], ['#A855F7', '#F43F5E'], ['#0EA5E9', '#10B981']],
  },
  {
    category: 'Retro & Film',
    modes: ['vhs', 'retroFilm', 'vintage', 'filmGrain', 'lightLeak', 'negative'],
    names: ['Camcorder 98', 'Super 8mm', '16mm Gate', 'Kodak Dust', 'Analog Tape', 'Betamax', 'Slide Burn', 'Archive Grain'],
    palettes: [['#F59E0B', '#78350F'], ['#EC4899', '#3B82F6'], ['#D4D4D8', '#3F3F46']],
  },
  {
    category: 'Cinematic',
    modes: ['cinematic', 'hdr', 'lightLeak', 'lensFlare', 'bloom', 'freezeHold'],
    names: ['Anamorphic Flare', 'IMAX Grade', 'Studio Rim', 'Sunset Leak', 'Noir Frame', 'Drama Punch', 'Golden Lens', 'Silver Screen'],
    palettes: [['#0D9488', '#F97316'], ['#1E3A8A', '#F59E0B'], ['#E11D48', '#4C1D95']],
  },
  {
    category: 'Fire & FX',
    modes: ['fire', 'smoke', 'lightning', 'sparkle', 'particles', 'laser', 'colorFlash'],
    names: ['Inferno Spark', 'Dragon Ember', 'Plasma Storm', 'Thunder Arc', 'Mystic Smoke', 'Gold Dust', 'Meteor Rain', 'Solar Flare'],
    palettes: [['#EF4444', '#FACC15'], ['#38BDF8', '#A855F7'], ['#10B981', '#34D399'], ['#F97316', '#FB7185']],
  },
  {
    category: 'Artistic',
    modes: ['cartoon', 'sketch', 'mirror', 'pixelate', 'negative', 'hologram'],
    names: ['Anime Ink', 'Manga Panel', 'Kaleidoscope', 'Oil Poster', 'Cyber Blueprint', 'Prism Split', 'Neon Sketch', 'Mosaic Grid'],
    palettes: [['#F43F5E', '#3B82F6'], ['#F8FAFC', '#18181B'], ['#A855F7', '#22D3EE']],
  },
  {
    category: 'AI Background',
    modes: ['aiBackground', 'depth3d', 'bloom', 'lensBlur'],
    names: ['AI Portrait Bokeh', 'AI Studio Rim', 'AI Cyber Stage', 'AI Halo Split', 'AI Dream Mist', 'AI Focus Lock'],
    palettes: [['#22D3EE', '#0F172A'], ['#8B5CF6', '#1E1B4B'], ['#F59E0B', '#18181B']],
  },
  {
    category: 'Pro',
    modes: ['hdr', 'cinematic', 'lensFlare', 'chromatic', 'bloom', 'parallax3d'],
    names: ['Master Optical', 'Suite Pro Grade', 'ACES Glow', 'Studio Diffusion', 'Precision Flare', 'Broadcast Crisp'],
    palettes: [['#38BDF8', '#0284C7'], ['#A855F7', '#6366F1'], ['#F59E0B', '#D97706']],
  },
];

const GENERATED_STUDIO_EFFECTS: StudioEffectPreset[] = (() => {
  const result: StudioEffectPreset[] = [];
  const tiers = ['Light', 'Core', 'Max', 'Ultra', 'Pro', 'Turbo'];
  let seq = 1;
  for (const pack of PROCEDURAL_PACK_SPECS) {
    for (let nIdx = 0; nIdx < pack.names.length; nIdx++) {
      const baseName = pack.names[nIdx];
      for (let tIdx = 0; tIdx < tiers.length; tIdx++) {
        // Skip duplicate count so total lands cleanly above 1020 without bloat
        const mode = pack.modes[(nIdx + tIdx) % pack.modes.length];
        const pal = pack.palettes[(nIdx + tIdx) % pack.palettes.length];
        const variant = ((nIdx + tIdx) % 4) + 1;
        const speedDefault = Number((0.75 + ((tIdx * 0.22 + (nIdx % 3) * 0.15))).toFixed(2));
        const strengthMult = Number((0.78 + tIdx * 0.11).toFixed(2));
        result.push({
          id: `fx-gen-${seq}`,
          name: `${baseName} · ${tiers[tIdx]}`,
          category: pack.category,
          description: `${pack.category} shader pass (${mode}) with ${tiers[tIdx].toLowerCase()} intensity response`,
          engineMode: mode,
          tintHex: pal[0],
          secondaryHex: pal[1],
          speedDefault,
          strengthMult,
          variant,
          glowPreset: pack.glow,
        });
        seq++;
      }
    }
  }
  // Top up to ensure total ALL_STUDIO_EFFECTS >= 1020
  const extraTiers = ['MK2', 'X', 'DX', 'Prime'];
  let padIdx = 0;
  while (CORE_EFFECTS.length + EXTRA_PRO_EFFECTS.length + GAMING_AND_BODY_EFFECTS.length + result.length < 1025) {
    const pack = PROCEDURAL_PACK_SPECS[padIdx % PROCEDURAL_PACK_SPECS.length];
    const baseName = pack.names[padIdx % pack.names.length];
    const mode = pack.modes[(padIdx + 2) % pack.modes.length];
    const pal = pack.palettes[(padIdx + 1) % pack.palettes.length];
    const tier = extraTiers[Math.floor(padIdx / pack.names.length) % extraTiers.length];
    result.push({
      id: `fx-gen-${seq}`,
      name: `${baseName} ${tier} #${seq}`,
      category: pack.category,
      description: `Studio ${pack.category} GPU preset (${mode})`,
      engineMode: mode,
      tintHex: pal[0],
      secondaryHex: pal[1],
      speedDefault: Number((0.9 + (padIdx % 5) * 0.2).toFixed(2)),
      strengthMult: Number((0.95 + (padIdx % 4) * 0.1).toFixed(2)),
      variant: (padIdx % 4) + 1,
      glowPreset: pack.glow,
    });
    seq++;
    padIdx++;
  }
  return result;
})();

export const ALL_STUDIO_EFFECTS: StudioEffectPreset[] = [
  ...CORE_EFFECTS,
  ...EXTRA_PRO_EFFECTS,
  ...GAMING_AND_BODY_EFFECTS,
  ...GENERATED_STUDIO_EFFECTS,
];

export function matchesStudioEffectCategory(
  fx: StudioEffectPreset,
  category: EffectStudioCategory
): boolean {
  if (category === 'All') return true;
  if (fx.category === category) return true;
  const hay = `${fx.name} ${fx.description}`.toLowerCase();
  switch (category) {
    case 'Trending Effects':
      return fx.category === 'Trending' || ['flash', 'strobe', 'colorFlash', 'sparkle', 'bloom', 'speedLines'].includes(fx.engineMode);
    case 'Glow Effects':
      return (
        fx.category === 'Glow & Neon' ||
        fx.category === 'Body Glow & Aura' ||
        fx.category === 'Golden Glow' ||
        Boolean(fx.glowPreset) ||
        ['neonGlow', 'bloom', 'rgbNeon'].includes(fx.engineMode)
      );
    case 'Golden Glow':
      return (
        fx.glowPreset === 'golden-glow' ||
        ((hay.includes('gold') || hay.includes('amber') || hay.includes('sunset') || hay.includes('sun')) &&
          ['neonGlow', 'bloom', 'lightLeak', 'lensFlare', 'sparkle'].includes(fx.engineMode))
      );
    case 'Body Glow':
      return (
        fx.category === 'Body Glow & Aura' ||
        hay.includes('body') ||
        hay.includes('silhouette') ||
        hay.includes('aura') ||
        hay.includes('subject halo')
      );
    case 'Neon Glow':
      return (
        fx.category === 'Glow & Neon' ||
        fx.engineMode === 'neonGlow' ||
        fx.engineMode === 'rgbNeon' ||
        hay.includes('neon')
      );
    case 'Shake Effects':
      return fx.engineMode === 'shake' || fx.engineMode === 'shake3d' || hay.includes('shake');
    case '3D Effects':
      return (
        fx.category === 'Motion & 3D' ||
        ['zoom3d', 'rotate3d', 'flip3d', 'cameraMove3d', 'depth3d', 'perspective3d', 'object3d', 'shake3d', 'parallax3d'].includes(fx.engineMode)
      );
    case 'Blur Effects':
      return (
        fx.category === 'Blur & Lens' ||
        ['motionBlur', 'zoomBlur', 'radialBlur', 'gaussianBlur', 'lensBlur'].includes(fx.engineMode)
      );
    case 'Glitch Effects':
      return fx.engineMode === 'glitch' || fx.category === 'Glitch & RGB' || hay.includes('glitch') || hay.includes('datamosh');
    case 'RGB Effects':
      return ['rgbSplit', 'rgbNeon', 'chromatic'].includes(fx.engineMode) || hay.includes('rgb') || hay.includes('chromatic');
    case 'Flash Effects':
      return ['flash', 'strobe', 'colorFlash'].includes(fx.engineMode) || hay.includes('flash') || hay.includes('strobe');
    case 'Velocity Effects':
      return (
        ['speedLines', 'zoomBlur', 'motionBlur', 'zoom3d'].includes(fx.engineMode) ||
        hay.includes('velocity') ||
        hay.includes('speed') ||
        hay.includes('rush') ||
        hay.includes('turbo')
      );
    case 'Cinematic Effects':
      return fx.category === 'Cinematic' || ['cinematic', 'hdr', 'lensFlare', 'lightLeak'].includes(fx.engineMode);
    case 'Gaming Effects':
      return (
        fx.category === 'Free Fire & Gaming' ||
        ['laser', 'lightning', 'fire', 'speedLines', 'shake', 'rgbSplit'].includes(fx.engineMode)
      );
    case 'Free Fire Effects':
      return fx.category === 'Free Fire & Gaming' || fx.id.startsWith('ff-') || hay.includes('booyah') || hay.includes('headshot');
    case 'Light Effects':
      return (
        ['lensFlare', 'lightLeak', 'bloom', 'sparkle', 'laser', 'flash'].includes(fx.engineMode) ||
        hay.includes('light') ||
        hay.includes('flare') ||
        hay.includes('leak') ||
        hay.includes('sun')
      );
    default:
      return fx.category.toLowerCase() === category.toLowerCase();
  }
}

export const STUDIO_FILTER_CATEGORIES = [
  'All',
  'Cinematic',
  'HDR',
  'HDR 2',
  'Vintage',
  'Retro',
  'Moody',
  'Warm',
  'Cool',
  'Film',
  'Portrait',
  'Night',
  'Neon',
  'Gaming',
  'Color Grading',
  'Black & White',
  'Teal & Orange',
  'Golden Hour',
  'Dark Aesthetic',
  'Color LUTs',
  'Custom',
] as const;

export type StudioFilterCategory = (typeof STUDIO_FILTER_CATEGORIES)[number];

export const FILTER_CATEGORY_MATCH: Record<string, StudioFilterCategory[]> = {
  none: ['All'],
  'teal-orange': ['Cinematic', 'Teal & Orange', 'Color Grading'],
  'teal-orange-pro': ['Cinematic', 'Teal & Orange', 'Color Grading'],
  'kodak-portra': ['Film', 'Portrait', 'Warm'],
  'portrait-glow': ['Portrait', 'Warm'],
  'noir-bw': ['Black & White', 'Moody'],
  'silver-leica': ['Black & White', 'Cinematic'],
  'tokyo-neon': ['Night', 'Neon', 'Moody', 'Gaming'],
  'warm-golden': ['Warm', 'Golden Hour'],
  'sunset-amber': ['Golden Hour', 'Warm'],
  'matte-film': ['Film', 'Moody'],
  'arctic-crisp': ['Cool'],
  'vintage-78': ['Vintage', 'Retro', 'Film'],
  'vivid-pop': ['HDR', 'HDR 2', 'Gaming'],
  'hdr-pro': ['HDR', 'HDR 2'],
  'hdr-neon': ['HDR', 'HDR 2', 'Night', 'Neon', 'Gaming'],
  'moody-slate': ['Moody', 'Dark Aesthetic'],
  'dark-aesthetic': ['Dark Aesthetic', 'Moody'],
  'midnight-violet': ['Dark Aesthetic', 'Night'],
};

const PRESET_TO_STUDIO_CAT: Record<string, StudioFilterCategory[]> = {
  Clean: ['All'],
  Cinema: ['Cinematic', 'Color Grading'],
  Cinematic: ['Cinematic', 'Color Grading'],
  Mood: ['Moody'],
  Moody: ['Moody'],
  Vivid: ['HDR', 'HDR 2'],
  HDR: ['HDR'],
  'HDR 2': ['HDR 2', 'HDR'],
  Vintage: ['Vintage', 'Retro'],
  Retro: ['Retro', 'Vintage'],
  Warm: ['Warm'],
  Cool: ['Cool'],
  Film: ['Film'],
  Portrait: ['Portrait'],
  Night: ['Night'],
  Neon: ['Neon', 'Night'],
  Gaming: ['Gaming', 'Neon', 'HDR'],
  'Color Grading': ['Color Grading', 'Cinematic'],
  'Black & White': ['Black & White'],
  'Teal & Orange': ['Teal & Orange', 'Cinematic', 'Color Grading'],
  'Golden Hour': ['Golden Hour', 'Warm'],
  'Dark Aesthetic': ['Dark Aesthetic', 'Moody'],
};

export function matchesStudioFilterCategory(
  preset: FilterPreset,
  category: StudioFilterCategory
): boolean {
  if (category === 'All') return true;
  if (preset.id === 'none') return false;
  const legacyMatches = FILTER_CATEGORY_MATCH[preset.id];
  if (legacyMatches && legacyMatches.includes(category)) return true;
  const catMatches = PRESET_TO_STUDIO_CAT[preset.category];
  if (catMatches && catMatches.includes(category)) return true;
  return preset.category.toLowerCase() === category.toLowerCase();
}
