import { Capacitor, registerPlugin } from '@capacitor/core';

export interface DeviceExportCapabilities {
  supportsH265: boolean;
  supports4k: boolean;
  supports2k: boolean;
  supports60fps: boolean;
  supportsSmartHdr: boolean;
  isNativeAndroid: boolean;
  galleryFolder: string;
}

export interface GallerySaveResult {
  savedToNativeGallery: boolean;
  contentUri?: string;
  fileName: string;
  relativePath: string;
  sizeBytes: number;
}

interface AlfaExportPluginInterface {
  getCapabilities(): Promise<{
    supportsH265: boolean;
    supports4k: boolean;
    supports2k: boolean;
    supports60fps: boolean;
    supportsSmartHdr: boolean;
    androidApi: number;
    galleryFolder: string;
  }>;
  setKeepScreenOn(opts: { active: boolean }): Promise<void>;
  beginTempExport(opts: { fileName: string }): Promise<{ sessionId: string }>;
  appendTempChunk(opts: { sessionId: string; base64Data: string }): Promise<void>;
  abortTempExport(opts: { sessionId: string }): Promise<void>;
  commitTempExport(opts: {
    sessionId: string;
    fileName: string;
    mimeType: string;
  }): Promise<{
    contentUri: string;
    fileName: string;
    relativePath: string;
    sizeBytes: number;
  }>;
  saveImageToGallery(opts: {
    base64Data: string;
    fileName: string;
    mimeType: string;
  }): Promise<{
    contentUri: string;
    fileName: string;
    relativePath: string;
    sizeBytes: number;
  }>;
  playExportedVideo(opts: { contentUri: string }): Promise<void>;
  shareExportedVideo(opts: { contentUri: string; title: string }): Promise<void>;
}

const AlfaExport = registerPlugin<AlfaExportPluginInterface>('AlfaExport');

export function isNativeAndroidPlatform(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

async function probeWebCodecSupport(
  codecs: string[],
  width: number,
  height: number,
  fps: number,
  bitrate: number
): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined') return false;
  for (const codec of codecs) {
    try {
      const res = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        framerate: fps,
        bitrate,
        hardwareAcceleration: 'no-preference',
      });
      if (res.supported) return true;
    } catch {
      // try next candidate
    }
  }
  return false;
}

export async function getDeviceExportCapabilities(): Promise<DeviceExportCapabilities> {
  if (isNativeAndroidPlatform()) {
    try {
      const caps = await AlfaExport.getCapabilities();
      return {
        supportsH265: Boolean(caps.supportsH265),
        supports4k: Boolean(caps.supports4k),
        supports2k: Boolean(caps.supports2k),
        supports60fps: Boolean(caps.supports60fps),
        supportsSmartHdr: Boolean(caps.supportsSmartHdr),
        isNativeAndroid: true,
        galleryFolder: caps.galleryFolder || 'Movies/ALFA Editor',
      };
    } catch {
      return {
        supportsH265: false,
        supports4k: false,
        supports2k: true,
        supports60fps: true,
        supportsSmartHdr: true,
        isNativeAndroid: true,
        galleryFolder: 'Movies/ALFA Editor',
      };
    }
  }

  const [supportsH265, supports4k, supports2k, supports60fps] = await Promise.all([
    probeWebCodecSupport(['hev1.1.6.L120.90', 'hvc1.1.6.L120.90'], 1920, 1080, 30, 12_000_000),
    probeWebCodecSupport(['avc1.640034', 'avc1.640033'], 3840, 2160, 30, 35_000_000),
    probeWebCodecSupport(['avc1.640033', 'avc1.4d002a'], 2560, 1440, 30, 22_000_000),
    probeWebCodecSupport(['avc1.64002a', 'avc1.4d002a'], 1920, 1080, 60, 16_000_000),
  ]);

  return {
    supportsH265,
    supports4k,
    supports2k: supports2k || typeof VideoEncoder === 'undefined',
    supports60fps: supports60fps || typeof VideoEncoder === 'undefined',
    supportsSmartHdr: true,
    isNativeAndroid: false,
    galleryFolder: 'Movies/ALFA Editor',
  };
}

export async function setExportKeepScreenOn(active: boolean): Promise<void> {
  if (!isNativeAndroidPlatform()) return;
  try {
    await AlfaExport.setKeepScreenOn({ active });
  } catch {
    // ignore
  }
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, Math.min(i + step, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Streams a finalized MP4 blob directly into Android MediaStore (Movies/ALFA Editor)
 * in safe 512 KB chunks so 6GB RAM devices never hit WebView memory spikes or write partial files.
 */
export async function saveMp4ToGalleryNative(
  blob: Blob,
  fileName: string,
  onChunkProgress?: (pct: number) => void
): Promise<GallerySaveResult> {
  if (isNativeAndroidPlatform()) {
    const { sessionId } = await AlfaExport.beginTempExport({ fileName });
    try {
      const chunkSize = 512 * 1024;
      const total = Math.max(1, blob.size);
      let offset = 0;

      while (offset < blob.size) {
        const end = Math.min(offset + chunkSize, blob.size);
        const buf = await blob.slice(offset, end).arrayBuffer();
        const base64Data = uint8ArrayToBase64(new Uint8Array(buf));
        await AlfaExport.appendTempChunk({ sessionId, base64Data });
        offset = end;
        onChunkProgress?.(Math.min(99, Math.round((offset / total) * 100)));
      }

      const saved = await AlfaExport.commitTempExport({
        sessionId,
        fileName,
        mimeType: 'video/mp4',
      });
      onChunkProgress?.(100);
      return {
        savedToNativeGallery: true,
        contentUri: saved.contentUri,
        fileName: saved.fileName,
        relativePath: saved.relativePath,
        sizeBytes: saved.sizeBytes,
      };
    } catch (err) {
      await AlfaExport.abortTempExport({ sessionId }).catch(() => {});
      throw err;
    }
  }

  // Web / PWA fallback: trigger browser download so user gets completed MP4 immediately
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  onChunkProgress?.(100);
  return {
    savedToNativeGallery: false,
    fileName,
    relativePath: `Downloads/${fileName}`,
    sizeBytes: blob.size,
  };
}

export async function openGalleryVideoNative(contentUri: string): Promise<boolean> {
  if (!isNativeAndroidPlatform() || !contentUri) return false;
  try {
    await AlfaExport.playExportedVideo({ contentUri });
    return true;
  } catch {
    return false;
  }
}

export async function saveImageToGalleryNative(
  blob: Blob,
  fileName: string,
  mimeType = 'image/jpeg'
): Promise<GallerySaveResult> {
  if (isNativeAndroidPlatform()) {
    const buf = await blob.arrayBuffer();
    const base64Data = uint8ArrayToBase64(new Uint8Array(buf));
    const saved = await AlfaExport.saveImageToGallery({ base64Data, fileName, mimeType });
    return {
      savedToNativeGallery: true,
      contentUri: saved.contentUri,
      fileName: saved.fileName,
      relativePath: saved.relativePath,
      sizeBytes: saved.sizeBytes,
    };
  }

  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  return {
    savedToNativeGallery: false,
    fileName,
    relativePath: `Downloads/${fileName}`,
    sizeBytes: blob.size,
  };
}

export async function shareGalleryVideoNative(
  blob: Blob,
  fileName: string,
  title: string,
  contentUri?: string
): Promise<'native' | 'web-share' | 'download'> {
  if (isNativeAndroidPlatform() && contentUri) {
    try {
      await AlfaExport.shareExportedVideo({ contentUri, title });
      return 'native';
    } catch {
      // fall through
    }
  }

  if (typeof navigator.share === 'function') {
    try {
      const file = new File([blob], fileName, { type: 'video/mp4' });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title,
          text: 'Shared from ALFA GAMING HUB',
        });
        return 'web-share';
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return 'web-share';
    }
  }

  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  return 'download';
}
