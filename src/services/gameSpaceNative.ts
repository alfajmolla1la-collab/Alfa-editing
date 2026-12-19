import { Capacitor, registerPlugin } from '@capacitor/core';
import { DetectedGameEntry, OrientationPreference } from '../types/gamespace';

export interface NativeTelemetryResponse {
  ramTotalMb?: number;
  ramUsedMb?: number;
  ramFreeMb?: number;
  ramPercent?: number;
  lowMemory?: boolean;
  cpuCores?: number;
  cpuAbi?: string;
  hardware?: string;
  deviceModel?: string;
  androidVersion?: string;
  androidSdk?: number;
  gpuRenderer?: string;
  openglSupported?: boolean;
  vulkanRequired?: boolean;
  batteryPercent?: number;
  batteryCharging?: boolean;
  temperatureC?: number;
  networkType?: string;
  downlinkMbps?: number;
  volumePercent?: number;
  dndAccessGranted?: boolean;
  dndActive?: boolean;
}

export interface DetectGamesResponse {
  eightBallInstalled: boolean;
  eightBallPackage: string;
  eightBallVersion: string;
  detectedGames: DetectedGameEntry[];
}

interface AlfaGameSpacePluginInterface {
  getDeviceTelemetry(): Promise<NativeTelemetryResponse>;
  detectGames(): Promise<DetectGamesResponse>;
  launchGame(opts: { packageName: string }): Promise<{ launched: boolean; openedStore: boolean }>;
  toggleDnd(): Promise<{ needsPermission: boolean; dndActive: boolean }>;
  setWindowBrightness(opts: { level: number }): Promise<void>;
  setMediaVolume(opts: { level: number }): Promise<void>;
  setOrientationMode(opts: { mode: OrientationPreference }): Promise<void>;
  openSystemSettings(opts: { target: 'wifi' | 'display' | 'sound' | 'dnd' | 'battery' }): Promise<void>;
  setKeepScreenOn(opts: { active: boolean }): Promise<void>;
}

const AlfaGameSpace = registerPlugin<AlfaGameSpacePluginInterface>('AlfaGameSpace');

export function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export async function fetchNativeTelemetry(): Promise<NativeTelemetryResponse | null> {
  if (!isNativeAndroid()) return null;
  try {
    return await AlfaGameSpace.getDeviceTelemetry();
  } catch {
    return null;
  }
}

export async function scanInstalledGamesNative(): Promise<DetectGamesResponse | null> {
  if (!isNativeAndroid()) return null;
  try {
    return await AlfaGameSpace.detectGames();
  } catch {
    return null;
  }
}

export async function launchGameNative(
  packageName: string
): Promise<{ launched: boolean; openedStore: boolean; fallbackWeb?: boolean }> {
  if (isNativeAndroid()) {
    try {
      return await AlfaGameSpace.launchGame({ packageName });
    } catch {
      return { launched: false, openedStore: false };
    }
  }
  return { launched: false, openedStore: false, fallbackWeb: true };
}

export async function toggleDndNative(): Promise<{ needsPermission: boolean; dndActive: boolean }> {
  if (isNativeAndroid()) {
    try {
      return await AlfaGameSpace.toggleDnd();
    } catch {
      return { needsPermission: false, dndActive: false };
    }
  }
  return { needsPermission: false, dndActive: false };
}

export async function applyWindowBrightnessNative(percent: number): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await AlfaGameSpace.setWindowBrightness({ level: Math.max(0.08, Math.min(1, percent / 100)) });
  } catch {
    // ignore on web
  }
}

export async function applyMediaVolumeNative(percent: number): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await AlfaGameSpace.setMediaVolume({ level: Math.max(0, Math.min(100, Math.round(percent))) });
  } catch {
    // ignore on web
  }
}

export async function applyOrientationNative(mode: OrientationPreference): Promise<void> {
  if (isNativeAndroid()) {
    try {
      await AlfaGameSpace.setOrientationMode({ mode });
    } catch {
      // ignore
    }
    return;
  }
  try {
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (m: string) => Promise<void>;
      unlock?: () => void;
    };
    if (mode === 'auto') {
      orient.unlock?.();
    } else if (orient.lock) {
      await orient.lock(mode);
    }
  } catch {
    // Desktop browsers often block orientation lock outside fullscreen
  }
}

export async function openAndroidSettingsNative(
  target: 'wifi' | 'display' | 'sound' | 'dnd' | 'battery'
): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  try {
    await AlfaGameSpace.openSystemSettings({ target });
    return true;
  } catch {
    return false;
  }
}

export async function applyKeepScreenOnNative(active: boolean): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await AlfaGameSpace.setKeepScreenOn({ active });
  } catch {
    // ignore
  }
}
