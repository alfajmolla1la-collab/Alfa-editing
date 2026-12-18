import { Capacitor, registerPlugin } from '@capacitor/core';

export interface GallerySaveResult {
  savedToNativeGallery: boolean;
  contentUri?: string;
  fileName: string;
  relativePath: string;
  sizeBytes: number;
}

interface AlfaExportPluginInterface {
  getCapabilities(): Promise<{
    supportsPip?: boolean;
    androidApi: number;
    galleryFolder: string;
  }>;
  enterPictureInPicture(): Promise<{ entered: boolean }>;
  setKeepScreenOn(opts: { active: boolean }): Promise<void>;
  beginTempExport(opts: { fileName: string; mediaKind?: 'video' | 'audio' }): Promise<{ sessionId: string }>;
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
  playExportedVideo(opts: { contentUri: string; mimeType?: string }): Promise<void>;
  shareExportedVideo(opts: { contentUri: string; title: string; mimeType?: string }): Promise<void>;
}

const AlfaExport = registerPlugin<AlfaExportPluginInterface>('AlfaExport');

export function isNativeAndroidPlatform(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export async function enterNativePictureInPicture(): Promise<boolean> {
  if (!isNativeAndroidPlatform()) return false;
  try {
    const res = await AlfaExport.enterPictureInPicture();
    return Boolean(res.entered);
  } catch {
    return false;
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
 * Saves a legal downloaded video or audio Blob directly to Android MediaStore
 * (Movies/ALFA Video Pro or Music/ALFA Video Pro) in 512KB chunks, or triggers browser download on web.
 */
export async function saveMediaBlobToDevice(
  blob: Blob,
  fileName: string,
  mimeType: string,
  mediaKind: 'video' | 'audio'
): Promise<GallerySaveResult> {
  if (isNativeAndroidPlatform()) {
    const { sessionId } = await AlfaExport.beginTempExport({ fileName, mediaKind });
    try {
      const chunkSize = 512 * 1024;
      let offset = 0;
      while (offset < blob.size) {
        const end = Math.min(offset + chunkSize, blob.size);
        const buf = await blob.slice(offset, end).arrayBuffer();
        await AlfaExport.appendTempChunk({
          sessionId,
          base64Data: uint8ArrayToBase64(new Uint8Array(buf)),
        });
        offset = end;
      }
      const saved = await AlfaExport.commitTempExport({ sessionId, fileName, mimeType });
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

export async function shareMediaNative(
  blob: Blob,
  fileName: string,
  title: string,
  mimeType: string,
  contentUri?: string
): Promise<'native' | 'web-share' | 'download'> {
  if (isNativeAndroidPlatform() && contentUri) {
    try {
      await AlfaExport.shareExportedVideo({ contentUri, title, mimeType });
      return 'native';
    } catch {
      // fallback to web share / download
    }
  }

  if (typeof navigator.share === 'function') {
    try {
      const file = new File([blob], fileName, { type: mimeType });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title,
          text: 'Shared from ALFA VIDEO PRO',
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
