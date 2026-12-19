export type GameSpaceTab = 'dashboard' | 'games' | 'tools' | 'customize' | 'settings';

export type GraphicsMode = 'balanced' | 'performance' | 'fallback';

export type OrientationPreference = 'auto' | 'landscape' | 'portrait';

export type AccentThemeId = 'emerald' | 'neon-lime' | 'mint-ice' | 'gold-cue';

export type WallpaperId = 'hero-table' | 'emerald-cloth' | 'obsidian-slate' | 'rack-closeup' | 'pure-black';

export interface GameSettingsProfile {
  targetOrientation: OrientationPreference;
  autoDndOnLaunch: boolean;
  keepScreenAwake: boolean;
  graphicsProfile: GraphicsMode;
  brightnessLevel: number;
  volumeLevel: number;
}

export interface ManagedGame {
  id: string;
  name: string;
  packageName: string;
  category: string;
  coverUrl: string;
  iconUrl: string;
  isPrimary?: boolean;
  isFavorite: boolean;
  isInstalled: boolean;
  versionLabel: string;
  totalLaunches: number;
  totalPlaySeconds: number;
  lastPlayedAt?: number;
  customProfile: GameSettingsProfile;
  isManual?: boolean;
}

export interface GameSessionRecord {
  id: string;
  gameId: string;
  gameName: string;
  packageName: string;
  startedAt: number;
  durationSeconds: number;
  avgFps: number;
  ramPercentAtLaunch: number;
  graphicsMode: GraphicsMode;
}

export interface DeviceTelemetry {
  source: 'android-native' | 'browser-runtime';
  ramTotalMb: number | null;
  ramUsedMb: number | null;
  ramFreeMb: number | null;
  ramPercent: number | null;
  lowMemory: boolean;
  cpuCores: number;
  cpuAbi: string;
  hardware: string;
  deviceModel: string;
  androidVersion: string;
  gpuRenderer: string;
  openglSupported: boolean;
  vulkanRequired: boolean;
  batteryPercent: number | null;
  batteryCharging: boolean;
  temperatureC: number | null;
  networkType: string;
  downlinkMbps: number | null;
  fps: number;
  volumePercent: number;
  dndAccessGranted: boolean;
  dndActive: boolean;
}

export interface PlayerProfile {
  displayName: string;
  playerTitle: string;
  avatarBall: '8' | '1' | '9' | 'cue';
  favoriteCue: string;
}

export interface AppPreferences {
  themeAccent: AccentThemeId;
  wallpaperId: WallpaperId;
  animatedBackground: boolean;
  rgbLighting: boolean;
  graphicsMode: GraphicsMode;
  brightnessLevel: number;
  volumeLevel: number;
  orientationMode: OrientationPreference;
  keepScreenOn: boolean;
  autoStartTimerOnLaunch: boolean;
  showLaunchSplash: boolean;
}

export interface DetectedGameEntry {
  packageName: string;
  name: string;
  isEightBallPool: boolean;
}
