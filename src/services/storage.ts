import { DEFAULT_PLAYLISTS } from '../data/legalMediaCatalog';
import {
  AppSettings,
  DownloadTask,
  MusicPlaylist,
  SearchHistoryItem,
  WatchHistoryItem,
} from '../types/media';

const DB_NAME = 'alfa_editor_pro_db';
const DB_VERSION = 4;
const STORE_BLOBS = 'mediaBlobs';
const STORE_KV = 'storeMeta';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'dark',
  language: 'en',
  preferredQuality: '720p',
  saveToDeviceGallery: true,
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('projects')) {
        db.createObjectStore('projects', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveMediaBlobToDB(id: string, blob: Blob): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readwrite');
    tx.objectStore(STORE_BLOBS).put({ id, blob });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to store offline media'));
  });
}

export async function getMediaBlobFromDB(id: string): Promise<Blob | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readonly');
    const req = tx.objectStore(STORE_BLOBS).get(id);
    req.onsuccess = () => {
      const record = req.result as { id: string; blob: Blob } | undefined;
      resolve(record?.blob);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to read offline media'));
  });
}

export async function deleteMediaBlobFromDB(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readwrite');
    tx.objectStore(STORE_BLOBS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete offline media'));
  });
}

export async function getKV<T>(key: string, fallback: T): Promise<T> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_KV, 'readonly');
      const req = tx.objectStore(STORE_KV).get(key);
      req.onsuccess = () => {
        const rec = req.result as { key: string; value: T } | undefined;
        resolve(rec ? rec.value : fallback);
      };
      req.onerror = () => resolve(fallback);
    });
  } catch {
    return fallback;
  }
}

export async function setKV<T>(key: string, value: T): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_KV, 'readwrite');
    tx.objectStore(STORE_KV).put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save preference'));
  });
}

export async function getAppSettings(): Promise<AppSettings> {
  return getKV<AppSettings>('alfa_video_settings', DEFAULT_APP_SETTINGS);
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  await setKV('alfa_video_settings', settings);
}

export async function getDownloadTasks(): Promise<DownloadTask[]> {
  return getKV<DownloadTask[]>('alfa_video_downloads', []);
}

export async function saveDownloadTasks(tasks: DownloadTask[]): Promise<void> {
  await setKV('alfa_video_downloads', tasks.slice(0, 60));
}

export async function getMusicPlaylists(): Promise<MusicPlaylist[]> {
  const list = await getKV<MusicPlaylist[] | null>('alfa_video_playlists', null);
  if (list && list.length > 0) return list;
  await setKV('alfa_video_playlists', DEFAULT_PLAYLISTS).catch(() => {});
  return DEFAULT_PLAYLISTS;
}

export async function saveMusicPlaylists(playlists: MusicPlaylist[]): Promise<void> {
  await setKV('alfa_video_playlists', playlists);
}

export async function getSearchHistory(): Promise<SearchHistoryItem[]> {
  return getKV<SearchHistoryItem[]>('alfa_video_search_history', []);
}

export async function saveSearchHistory(items: SearchHistoryItem[]): Promise<void> {
  await setKV('alfa_video_search_history', items.slice(0, 30));
}

export async function getWatchHistory(): Promise<WatchHistoryItem[]> {
  return getKV<WatchHistoryItem[]>('alfa_video_watch_history', []);
}

export async function saveWatchHistory(items: WatchHistoryItem[]): Promise<void> {
  await setKV('alfa_video_watch_history', items.slice(0, 40));
}

export async function getCachedYouTubeFeed<T>(cacheKey: string): Promise<{ items: T[]; fetchedAt: number } | null> {
  return getKV<{ items: T[]; fetchedAt: number } | null>(`yt_cache_${cacheKey}`, null);
}

export async function setCachedYouTubeFeed<T>(cacheKey: string, items: T[], fetchedAt: number): Promise<void> {
  await setKV(`yt_cache_${cacheKey}`, { items, fetchedAt });
}
