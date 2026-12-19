import { DeviceTelemetry } from '../types/gamespace';
import { fetchNativeTelemetry, isNativeAndroid } from './gameSpaceNative';

let cachedBrowserGpu: string | null = null;

function readBrowserGpuRenderer(): string {
  if (cachedBrowserGpu) return cachedBrowserGpu;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    if (gl && 'getExtension' in gl) {
      const webgl = gl as WebGLRenderingContext;
      const ext = webgl.getExtension('WEBGL_debug_renderer_info');
      if (ext) {
        const renderer = String(webgl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '').trim();
        if (renderer) {
          cachedBrowserGpu = renderer.slice(0, 48);
          return cachedBrowserGpu;
        }
      }
      cachedBrowserGpu = 'OpenGL ES / WebGL Ready';
      return cachedBrowserGpu;
    }
  } catch {
    // fallback below
  }
  cachedBrowserGpu = 'OpenGL ES 2.0 Fallback';
  return cachedBrowserGpu;
}

interface BatteryManagerLike {
  level: number;
  charging: boolean;
}

interface NavigatorExtended extends Navigator {
  deviceMemory?: number;
  connection?: {
    effectiveType?: string;
    downlink?: number;
    type?: string;
  };
  getBattery?: () => Promise<BatteryManagerLike>;
}

export async function collectDeviceTelemetry(
  measuredFps: number,
  fallbackVolume: number
): Promise<DeviceTelemetry> {
  const native = await fetchNativeTelemetry();
  if (native && isNativeAndroid()) {
    return {
      source: 'android-native',
      ramTotalMb: native.ramTotalMb ?? null,
      ramUsedMb: native.ramUsedMb ?? null,
      ramFreeMb: native.ramFreeMb ?? null,
      ramPercent: native.ramPercent ?? null,
      lowMemory: Boolean(native.lowMemory),
      cpuCores: native.cpuCores ?? (navigator.hardwareConcurrency || 4),
      cpuAbi: native.cpuAbi ?? 'arm64-v8a',
      hardware: native.hardware ?? 'Android SoC',
      deviceModel: native.deviceModel ?? 'Android Device',
      androidVersion: native.androidVersion ?? 'Android',
      gpuRenderer: native.gpuRenderer ?? 'OpenGL ES Compatible',
      openglSupported: native.openglSupported !== false,
      vulkanRequired: false,
      batteryPercent: native.batteryPercent ?? null,
      batteryCharging: Boolean(native.batteryCharging),
      temperatureC: native.temperatureC ?? null,
      networkType: native.networkType ?? 'Connected',
      downlinkMbps: native.downlinkMbps ?? null,
      fps: measuredFps,
      volumePercent: native.volumePercent ?? fallbackVolume,
      dndAccessGranted: Boolean(native.dndAccessGranted),
      dndActive: Boolean(native.dndActive),
    };
  }

  // Real browser runtime APIs (no fabricated numbers)
  const nav = navigator as NavigatorExtended;
  const perfMem = (performance as unknown as {
    memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
  }).memory;

  let ramTotalMb: number | null = null;
  let ramUsedMb: number | null = null;
  let ramFreeMb: number | null = null;
  let ramPercent: number | null = null;

  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory > 0) {
    ramTotalMb = Math.round(nav.deviceMemory * 1024);
  }
  if (perfMem && perfMem.jsHeapSizeLimit > 0) {
    ramUsedMb = Math.round(perfMem.usedJSHeapSize / (1024 * 1024));
    const totalHeap = Math.round(perfMem.jsHeapSizeLimit / (1024 * 1024));
    ramTotalMb = ramTotalMb ?? totalHeap;
    ramFreeMb = Math.max(0, totalHeap - ramUsedMb);
    ramPercent = Math.min(100, Math.round((perfMem.usedJSHeapSize / perfMem.jsHeapSizeLimit) * 100));
  }

  let batteryPercent: number | null = null;
  let batteryCharging = false;
  if (typeof nav.getBattery === 'function') {
    try {
      const bat = await nav.getBattery();
      batteryPercent = Math.round(bat.level * 100);
      batteryCharging = Boolean(bat.charging);
    } catch {
      // battery API unavailable
    }
  }

  const conn = nav.connection;
  const netType = navigator.onLine
    ? conn?.type === 'wifi'
      ? 'Wi-Fi'
      : conn?.effectiveType
      ? conn.effectiveType.toUpperCase()
      : 'Online'
    : 'Offline';

  return {
    source: 'browser-runtime',
    ramTotalMb,
    ramUsedMb,
    ramFreeMb,
    ramPercent,
    lowMemory: (nav.deviceMemory ?? 4) <= 2,
    cpuCores: nav.hardwareConcurrency || 4,
    cpuAbi: navigator.platform || 'Web Runtime',
    hardware: 'Browser Runtime',
    deviceModel: navigator.userAgent.includes('Android') ? 'Android WebView' : 'Desktop / Web Preview',
    androidVersion: 'APK reads full hardware',
    gpuRenderer: readBrowserGpuRenderer(),
    openglSupported: true,
    vulkanRequired: false,
    batteryPercent,
    batteryCharging,
    temperatureC: null,
    networkType: netType,
    downlinkMbps: typeof conn?.downlink === 'number' ? Math.round(conn.downlink * 10) / 10 : null,
    fps: measuredFps,
    volumePercent: fallbackVolume,
    dndAccessGranted: false,
    dndActive: false,
  };
}

export function startFpsSampler(onSample: (fps: number) => void): () => void {
  let rafId = 0;
  let frames = 0;
  let lastTime = performance.now();
  let stopped = false;

  const tick = (now: number) => {
    if (stopped) return;
    frames += 1;
    const elapsed = now - lastTime;
    if (elapsed >= 1000) {
      const fps = Math.max(1, Math.round((frames * 1000) / elapsed));
      onSample(Math.min(120, fps));
      frames = 0;
      lastTime = now;
    }
    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);
  return () => {
    stopped = true;
    cancelAnimationFrame(rafId);
  };
}
