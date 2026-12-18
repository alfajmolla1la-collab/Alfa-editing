import { DownloadTask } from '../types/media';
import { getApiOrigin, uid } from './mediaApi';
import { isNativeAndroidPlatform, saveMediaBlobToDevice } from './nativeGallery';
import { saveMediaBlobToDB } from './storage';

interface ActiveDownloadRuntime {
  controller: AbortController;
  chunks: Uint8Array[];
  receivedBytes: number;
  totalBytes: number;
}

const runtimeMap = new Map<string, ActiveDownloadRuntime>();

export function hasPausedBuffer(taskId: string): boolean {
  return runtimeMap.has(taskId);
}

export async function startOrResumeDownload(
  task: DownloadTask,
  saveToDevice: boolean,
  onProgress: (patch: Partial<DownloadTask> & { id: string }) => void
): Promise<void> {
  let rt = runtimeMap.get(task.id);
  if (!rt) {
    rt = {
      controller: new AbortController(),
      chunks: [],
      receivedBytes: 0,
      totalBytes: task.totalBytes || 0,
    };
    runtimeMap.set(task.id, rt);
  } else {
    rt.controller = new AbortController();
  }

  onProgress({
    id: task.id,
    status: 'downloading',
    errorMessage: undefined,
    updatedAt: Date.now(),
  });

  const proxyUrl = `${getApiOrigin()}/api/media/download?url=${encodeURIComponent(task.url)}`;
  const headers: Record<string, string> = {};
  if (rt.receivedBytes > 0) {
    headers.Range = `bytes=${rt.receivedBytes}-`;
  }

  try {
    const resp = await fetch(proxyUrl, {
      headers,
      signal: rt.controller.signal,
    });

    if (!resp.ok && resp.status !== 206) {
      throw new Error(`HTTP ${resp.status} while downloading`);
    }

    // If upstream ignored Range and sent 200 full stream, reset buffer
    if (rt.receivedBytes > 0 && resp.status === 200) {
      rt.chunks = [];
      rt.receivedBytes = 0;
    }

    const contentRange = resp.headers.get('content-range');
    const clHeader = Number(resp.headers.get('content-length') || 0);
    if (contentRange) {
      const m = contentRange.match(/\/(\d+)$/);
      if (m) rt.totalBytes = Number(m[1]);
    } else if (clHeader > 0) {
      rt.totalBytes = rt.receivedBytes + clHeader;
    }

    if (!resp.body) {
      const buf = await resp.arrayBuffer();
      const bytes = new Uint8Array(buf);
      rt.chunks.push(bytes);
      rt.receivedBytes += bytes.byteLength;
      rt.totalBytes = rt.totalBytes || rt.receivedBytes;
    } else {
      const reader = resp.body.getReader();
      let lastReportAt = Date.now();
      let bytesSinceLast = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          rt.chunks.push(value);
          rt.receivedBytes += value.byteLength;
          bytesSinceLast += value.byteLength;

          const now = Date.now();
          if (now - lastReportAt >= 260) {
            const elapsedSec = Math.max(0.1, (now - lastReportAt) / 1000);
            onProgress({
              id: task.id,
              receivedBytes: rt.receivedBytes,
              totalBytes: rt.totalBytes || rt.receivedBytes,
              speedBps: Math.round(bytesSinceLast / elapsedSec),
              updatedAt: now,
            });
            lastReportAt = now;
            bytesSinceLast = 0;
          }
        }
      }
    }

    // Completed cleanly! Merge chunks into Blob and save offline to IndexedDB
    const mime = resp.headers.get('content-type')?.split(';')[0] || task.mimeType || 'video/mp4';
    const blobParts = rt.chunks.map((c) => c.slice().buffer as ArrayBuffer);
    const blob = new Blob(blobParts, { type: mime });
    const blobId = uid('offline');
    await saveMediaBlobToDB(blobId, blob);

    let contentUri: string | undefined;
    let relativePath = `Offline Library (${task.fileName})`;

    if (saveToDevice && isNativeAndroidPlatform()) {
      const saved = await saveMediaBlobToDevice(blob, task.fileName, mime, task.kind);
      contentUri = saved.contentUri;
      relativePath = saved.relativePath;
    }

    runtimeMap.delete(task.id);
    onProgress({
      id: task.id,
      status: 'completed',
      receivedBytes: blob.size,
      totalBytes: blob.size,
      speedBps: 0,
      mimeType: mime,
      blobId,
      contentUri,
      relativePath,
      updatedAt: Date.now(),
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      return; // paused or cancelled explicitly by user
    }
    onProgress({
      id: task.id,
      status: 'error',
      speedBps: 0,
      errorMessage: err instanceof Error ? err.message : 'Download interrupted',
      updatedAt: Date.now(),
    });
  }
}

export function pauseDownloadTask(
  taskId: string,
  onProgress: (patch: Partial<DownloadTask> & { id: string }) => void
): void {
  const rt = runtimeMap.get(taskId);
  if (rt) {
    rt.controller.abort();
  }
  onProgress({
    id: taskId,
    status: 'paused',
    speedBps: 0,
    updatedAt: Date.now(),
  });
}

export function cancelDownloadTask(
  taskId: string,
  onProgress: (patch: Partial<DownloadTask> & { id: string }) => void
): void {
  const rt = runtimeMap.get(taskId);
  if (rt) {
    rt.controller.abort();
    rt.chunks = [];
    runtimeMap.delete(taskId);
  }
  onProgress({
    id: taskId,
    status: 'cancelled',
    speedBps: 0,
    updatedAt: Date.now(),
  });
}
