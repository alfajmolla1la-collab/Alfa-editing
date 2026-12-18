export type GamingTabId = 'dashboard' | 'guides' | 'studios' | 'arena' | 'profile';

export type StudioSubTabId = 'sensitivity' | 'hud' | 'optimizer';
export type GuidesSubTabId = 'all' | 'freefire' | 'headshot' | 'dpi' | 'devices';
export type ArenaSubTabId = 'games' | 'news' | 'videos' | 'tournaments' | 'wallpapers';

export interface GamerProfile {
  uid: string;
  ign: string;
  email: string;
  favoriteGame: string;
  region: string;
  deviceModel: string;
  ramGb: number;
  refreshRateHz: 60 | 90 | 120 | 144;
  tierRank: string;
  signedIn: boolean;
  updatedAt: number;
}

export interface SensitivityPreset {
  id: string;
  name: string;
  game: 'Free Fire MAX' | 'Free Fire' | 'BGMI / PUBG';
  playstyle: 'one-tap' | 'rush' | 'all-rounder' | 'sniper';
  scaleMode: 100 | 200;
  ramGb: number;
  screenInches: number;
  refreshRateHz: 60 | 90 | 120 | 144;
  dpi: number;
  general: number;
  redDot: number;
  scope2x: number;
  scope4x: number;
  sniperScope: number;
  freeLook: number;
  fireButtonSize: number;
  createdAt: number;
}

export interface HudButtonNode {
  id: string;
  label: string;
  x: number; // 0..100 (% canvas)
  y: number; // 0..100 (% canvas)
  size: number; // 30..150 (%)
  opacity: number; // 20..100 (%)
  finger: 'left-thumb' | 'right-thumb' | 'left-index' | 'right-index' | 'extra';
  color: 'neon' | 'blue' | 'white' | 'amber';
}

export interface CustomHudLayout {
  id: string;
  name: string;
  fingers: '2-finger' | '3-finger' | '4-finger' | '5-finger';
  description: string;
  buttons: HudButtonNode[];
  updatedAt: number;
}

export interface GamingGuide {
  id: string;
  category: 'freefire' | 'headshot' | 'dpi' | 'fps';
  title: string;
  summary: string;
  readMinutes: number;
  difficulty: 'Beginner' | 'Pro' | 'Competitive';
  gameTag: string;
  steps: Array<{
    heading: string;
    detail: string;
    metric?: string;
  }>;
  proTip: string;
}

export interface DeviceOptimizationProfile {
  id: string;
  tierLabel: string;
  ramRange: string;
  chipsets: string;
  examples: string;
  ffGraphics: 'Smooth' | 'Standard' | 'Ultra' | 'Max';
  ffFps: 'Normal (30)' | 'High (60)' | '90 / 120 FPS';
  shadow: 'Off' | 'On';
  highResTexture: 'Normal' | 'High';
  filterMode: 'Classic' | 'Bright' | 'Vivid';
  recommendedDpi: number;
  androidSteps: string[];
}

export interface GameLibraryItem {
  id: string;
  title: string;
  developer: string;
  genre: string;
  minRam: string;
  downloadSize: string;
  maxFps: string;
  featured?: boolean;
  accentFrom: string;
  accentTo: string;
  playStoreUrl: string;
  officialSiteUrl: string;
  summary: string;
}

export interface LiveNewsItem {
  id: string;
  title: string;
  link: string;
  source: string;
  category: 'freefire' | 'mobile' | 'esports';
  publishedAt: string;
  snippet: string;
}

export interface LiveVideoItem {
  id: string;
  videoId: string;
  title: string;
  channel: string;
  channelKey: 'freefire' | 'esports' | 'pubg' | 'codm';
  publishedAt: string;
  thumbnail: string;
  watchUrl: string;
  embedUrl: string;
  isShort: boolean;
  views?: number;
}

export interface TournamentItem {
  id: string;
  title: string;
  game: string;
  source: string;
  publishedAt: string;
  url: string;
  summary: string;
}

export interface WallpaperItem {
  id: string;
  title: string;
  category: 'AMOLED' | 'Free Fire' | 'Cyber Tactical' | 'Esports';
  resolution: string;
  imageUrl: string;
  fileName: string;
}

export interface GamingFavorites {
  guideIds: string[];
  gameIds: string[];
  sensitivityIds: string[];
  hudIds: string[];
  wallpaperIds: string[];
  newsIds: string[];
  videoIds: string[];
}
