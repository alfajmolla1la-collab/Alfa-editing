import { AspectRatio, CustomLut, Project } from '../types/editor';
import {
  CustomHudLayout,
  GamerProfile,
  GamingFavorites,
  SensitivityPreset,
} from '../types/gaming';

const DB_NAME = 'alfa_editor_pro_db';
const DB_VERSION = 3;
const STORE_PROJECTS = 'projects';
const STORE_BLOBS = 'mediaBlobs';
const STORE_KV = 'storeMeta';
const STORE_GAMING_PROFILES = 'gamingProfiles';

export const DEFAULT_GAMER_PROFILE: GamerProfile = {
  uid: 'ALFA-104829',
  ign: 'ALFA_PLAYER',
  email: '',
  favoriteGame: 'Free Fire MAX',
  region: 'India / Global',
  deviceModel: 'Android 120Hz Gaming Device',
  ramGb: 8,
  refreshRateHz: 120,
  tierRank: 'Heroic',
  signedIn: true,
  updatedAt: Date.now(),
};

export const DEFAULT_GAMING_FAVORITES: GamingFavorites = {
  guideIds: ['guide-one-tap-m1887', 'guide-dpi-safe'],
  gameIds: ['game-freefire-max', 'game-freefire'],
  sensitivityIds: [],
  hudIds: ['hud-4-finger-pro'],
  wallpaperIds: ['wp-cyber-striker'],
  newsIds: [],
  videoIds: [],
};

export interface SavedCustomFilter {
  id: string;
  name: string;
  filterId: string;
  filterIntensity: number;
  hdrBoost: number;
  colorGrade: {
    exposure: number;
    brightness: number;
    contrast: number;
    saturation: number;
    temperature: number;
    tint: number;
    highlights?: number;
    shadows?: number;
    sharpen: number;
    denoise?: number;
    clarity?: number;
    vibrance?: number;
    fade?: number;
    vignette: number;
  };
}

export interface CustomStoreUpload {
  id: string;
  kind: 'template' | 'music' | 'sfx';
  title: string;
  category: string;
  tier: 'Free' | 'Premium';
  duration: number;
  aspectRatio?: AspectRatio;
  blobId: string;
  mimeType: string;
  createdAt: number;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_GAMING_PROFILES)) {
        db.createObjectStore(STORE_GAMING_PROFILES, { keyPath: 'uid' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveProjectToDB(project: Project): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).put(project);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save project'));
  });
}

export async function listProjectsFromDB(): Promise<Project[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readonly');
    const req = tx.objectStore(STORE_PROJECTS).getAll();
    req.onsuccess = () => {
      const items = (req.result as Project[]) || [];
      items.sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(items);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to load projects'));
  });
}

export async function getProjectFromDB(id: string): Promise<Project | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readonly');
    const req = tx.objectStore(STORE_PROJECTS).get(id);
    req.onsuccess = () => resolve(req.result as Project | undefined);
    req.onerror = () => reject(req.error ?? new Error('Failed to read project'));
  });
}

export async function deleteProjectFromDB(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete project'));
  });
}

export async function saveMediaBlobToDB(id: string, blob: Blob): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readwrite');
    tx.objectStore(STORE_BLOBS).put({ id, blob });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to store media blob'));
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
    req.onerror = () => reject(req.error ?? new Error('Failed to read media blob'));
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
    tx.onerror = () => reject(tx.error ?? new Error('Failed to store preference'));
  });
}

export async function saveCustomLutToDB(lut: CustomLut): Promise<void> {
  const existing = await getKV<CustomLut[]>('custom_luts', []);
  await setKV('custom_luts', [lut, ...existing.filter((l) => l.id !== lut.id)]);
}

// ============================================================
// ALFA GAMING HUB Persistent Profile, Favorites & Studio Helpers
// ============================================================

export async function getGamingProfile(): Promise<GamerProfile> {
  const profile = await getKV<GamerProfile | null>('gaming_active_profile', null);
  if (profile) return profile;
  const seeded = { ...DEFAULT_GAMER_PROFILE, updatedAt: Date.now() };
  await setKV('gaming_active_profile', seeded).catch(() => {});
  return seeded;
}

export async function saveGamingProfile(profile: GamerProfile): Promise<void> {
  const stamped: GamerProfile = { ...profile, updatedAt: Date.now() };
  await setKV('gaming_active_profile', stamped);
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_GAMING_PROFILES, 'readwrite');
      tx.objectStore(STORE_GAMING_PROFILES).put(stamped);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save gaming profile'));
    });
  } catch {
    // KV copy already saved
  }
}

export async function getGamingFavorites(): Promise<GamingFavorites> {
  return getKV<GamingFavorites>('gaming_favorites', DEFAULT_GAMING_FAVORITES);
}

export async function saveGamingFavorites(favs: GamingFavorites): Promise<void> {
  await setKV('gaming_favorites', favs);
}

export async function getSavedSensitivities(): Promise<SensitivityPreset[]> {
  return getKV<SensitivityPreset[]>('gaming_saved_sensitivities', []);
}

export async function saveSensitivityPreset(preset: SensitivityPreset): Promise<SensitivityPreset[]> {
  const list = await getSavedSensitivities();
  const next = [preset, ...list.filter((p) => p.id !== preset.id)].slice(0, 24);
  await setKV('gaming_saved_sensitivities', next);
  return next;
}

export async function deleteSensitivityPreset(id: string): Promise<SensitivityPreset[]> {
  const list = await getSavedSensitivities();
  const next = list.filter((p) => p.id !== id);
  await setKV('gaming_saved_sensitivities', next);
  return next;
}

export async function getSavedHudLayouts(): Promise<CustomHudLayout[]> {
  return getKV<CustomHudLayout[]>('gaming_saved_huds', []);
}

export async function saveHudLayout(layout: CustomHudLayout): Promise<CustomHudLayout[]> {
  const list = await getSavedHudLayouts();
  const next = [layout, ...list.filter((l) => l.id !== layout.id)].slice(0, 16);
  await setKV('gaming_saved_huds', next);
  return next;
}

export async function deleteHudLayout(id: string): Promise<CustomHudLayout[]> {
  const list = await getSavedHudLayouts();
  const next = list.filter((l) => l.id !== id);
  await setKV('gaming_saved_huds', next);
  return next;
}

export interface CachedFeedEnvelope<T> {
  items: T[];
  fetchedAt: number;
}

export async function getCachedFeed<T>(feedKey: string): Promise<CachedFeedEnvelope<T> | null> {
  return getKV<CachedFeedEnvelope<T> | null>(`gaming_cache_${feedKey}`, null);
}

export async function setCachedFeed<T>(feedKey: string, items: T[], fetchedAt: number): Promise<void> {
  await setKV(`gaming_cache_${feedKey}`, { items, fetchedAt });
}

class MediaPoolManager {
  private urlCache = new Map<string, string>();
  private blobCache = new Map<string, Blob>();

  async registerBlob(assetId: string, blob: Blob, persist = true): Promise<string> {
    this.blobCache.set(assetId, blob);
    const existing = this.urlCache.get(assetId);
    if (existing) {
      URL.revokeObjectURL(existing);
    }
    const url = URL.createObjectURL(blob);
    this.urlCache.set(assetId, url);
    if (persist) {
      try {
        await saveMediaBlobToDB(assetId, blob);
      } catch (e) {
        console.warn('Could not persist blob to IndexedDB (quota may be full):', e);
      }
    }
    return url;
  }

  getCachedUrl(assetId: string): string | undefined {
    return this.urlCache.get(assetId);
  }

  async resolveAssetUrl(assetId: string, staticUrl?: string): Promise<string | undefined> {
    if (staticUrl) return staticUrl;
    const cached = this.urlCache.get(assetId);
    if (cached) return cached;
    const blob = await this.resolveBlob(assetId);
    if (!blob) return undefined;
    const url = URL.createObjectURL(blob);
    this.urlCache.set(assetId, url);
    return url;
  }

  async resolveBlob(assetId: string, staticUrl?: string): Promise<Blob | undefined> {
    const mem = this.blobCache.get(assetId);
    if (mem) return mem;
    if (staticUrl) {
      const resp = await fetch(staticUrl);
      const blob = await resp.blob();
      this.blobCache.set(assetId, blob);
      return blob;
    }
    const dbBlob = await getMediaBlobFromDB(assetId);
    if (dbBlob) {
      this.blobCache.set(assetId, dbBlob);
      return dbBlob;
    }
    return undefined;
  }

  releaseAsset(assetId: string): void {
    const url = this.urlCache.get(assetId);
    if (url) {
      URL.revokeObjectURL(url);
      this.urlCache.delete(assetId);
    }
    this.blobCache.delete(assetId);
  }
}

export const mediaPool = new MediaPoolManager();
