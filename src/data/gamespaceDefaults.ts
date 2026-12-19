import {
  AccentThemeId,
  AppPreferences,
  ManagedGame,
  PlayerProfile,
  WallpaperId,
} from '../types/gamespace';

export const EIGHT_BALL_POOL_PACKAGE = 'com.miniclip.eightballpool';

export const DEFAULT_PROFILE: PlayerProfile = {
  displayName: 'Alfaj Player',
  playerTitle: '8 Ball Pool Contender',
  avatarBall: '8',
  favoriteCue: 'Tournament Maple Cue',
};

export const DEFAULT_PREFERENCES: AppPreferences = {
  themeAccent: 'emerald',
  wallpaperId: 'hero-table',
  animatedBackground: true,
  rgbLighting: true,
  graphicsMode: 'balanced',
  brightnessLevel: 85,
  volumeLevel: 70,
  orientationMode: 'auto',
  keepScreenOn: true,
  autoStartTimerOnLaunch: true,
  showLaunchSplash: true,
};

export const ACCENT_THEMES: Array<{
  id: AccentThemeId;
  label: string;
  accentHex: string;
  dimRgba: string;
  glowRgba: string;
  canvasBg: string;
}> = [
  {
    id: 'emerald',
    label: 'Billiards Emerald',
    accentHex: '#00E676',
    dimRgba: 'rgba(0, 230, 118, 0.16)',
    glowRgba: 'rgba(0, 230, 118, 0.38)',
    canvasBg: '#060A08',
  },
  {
    id: 'neon-lime',
    label: 'Arena Lime',
    accentHex: '#A3E635',
    dimRgba: 'rgba(163, 230, 53, 0.16)',
    glowRgba: 'rgba(163, 230, 53, 0.34)',
    canvasBg: '#080B06',
  },
  {
    id: 'mint-ice',
    label: 'Mint Slate',
    accentHex: '#2DD4BF',
    dimRgba: 'rgba(45, 212, 191, 0.16)',
    glowRgba: 'rgba(45, 212, 191, 0.34)',
    canvasBg: '#060A0B',
  },
  {
    id: 'gold-cue',
    label: 'Brass Tournament',
    accentHex: '#FACC15',
    dimRgba: 'rgba(250, 204, 21, 0.16)',
    glowRgba: 'rgba(250, 204, 21, 0.32)',
    canvasBg: '#0A0906',
  },
];

export const WALLPAPER_OPTIONS: Array<{
  id: WallpaperId;
  label: string;
  subtitle: string;
  imageUrl: string | null;
}> = [
  {
    id: 'hero-table',
    label: 'Tournament Lounge',
    subtitle: 'Overhead emerald felt & spotlight',
    imageUrl: '/assets/pool/hero-table.jpg',
  },
  {
    id: 'emerald-cloth',
    label: 'Emerald Cloth Corner',
    subtitle: 'Classic walnut rail & pocket view',
    imageUrl: '/assets/pool/wallpaper-emerald.jpg',
  },
  {
    id: 'obsidian-slate',
    label: 'Obsidian LED Table',
    subtitle: 'Matte black slate with green rim',
    imageUrl: '/assets/pool/wallpaper-obsidian.jpg',
  },
  {
    id: 'rack-closeup',
    label: 'Tight 8-Ball Rack',
    subtitle: 'Glossy studio rack closeup',
    imageUrl: '/assets/pool/cover-rack.jpg',
  },
  {
    id: 'pure-black',
    label: 'OLED Pure Black',
    subtitle: 'Maximum battery & low-RAM savings',
    imageUrl: null,
  },
];

export const DEFAULT_GAMES: ManagedGame[] = [
  {
    id: 'game-8-ball-pool',
    name: '8 Ball Pool',
    packageName: EIGHT_BALL_POOL_PACKAGE,
    category: 'Billiards · Sports',
    coverUrl: '/assets/pool/hero-table.jpg',
    iconUrl: '/assets/pool/alfaj-logo.png',
    isPrimary: true,
    isFavorite: true,
    isInstalled: false,
    versionLabel: 'Tap Scan to detect',
    totalLaunches: 0,
    totalPlaySeconds: 0,
    customProfile: {
      targetOrientation: 'landscape',
      autoDndOnLaunch: true,
      keepScreenAwake: true,
      graphicsProfile: 'balanced',
      brightnessLevel: 90,
      volumeLevel: 75,
    },
  },
];

export const QUICK_ADD_SUGGESTIONS: Array<{
  name: string;
  packageName: string;
  category: string;
  coverUrl: string;
}> = [
  {
    name: 'Snooker Stars',
    packageName: 'com.giraffegames.snookerstars',
    category: 'Snooker · Sports',
    coverUrl: '/assets/pool/wallpaper-emerald.jpg',
  },
  {
    name: 'Pool Billiards Pro',
    packageName: 'com.pool.billiards.pro',
    category: 'Billiards · Arcade',
    coverUrl: '/assets/pool/cover-rack.jpg',
  },
  {
    name: 'Carrom Pool',
    packageName: 'com.miniclip.carrom',
    category: 'Board · Multiplayer',
    coverUrl: '/assets/pool/wallpaper-obsidian.jpg',
  },
];
