export type AppTabId = 'home' | 'discover' | 'downloads' | 'music' | 'settings';

export type AppLanguage = 'en' | 'hi' | 'bn' | 'es' | 'ar';
export type ThemeMode = 'dark' | 'light';
export type VideoCategory = 'all' | 'trending' | 'music' | 'science' | 'education' | 'films';

export interface YouTubeVideoItem {
  id: string;
  videoId: string;
  title: string;
  channelTitle: string;
  channelId: string;
  category: Exclude<VideoCategory, 'all'>;
  publishedAt: string;
  thumbnail: string;
  watchUrl: string;
  embedUrl: string;
  description: string;
  viewCount?: number;
  durationLabel?: string;
  sourceMode: 'youtube-api' | 'youtube-rss';
}

export interface DownloadableMediaItem {
  id: string;
  title: string;
  creator: string;
  license: string;
  kind: 'video' | 'audio';
  category: Exclude<VideoCategory, 'all'>;
  mimeType: string;
  url: string;
  thumbnail: string;
  durationSeconds: number;
  qualityLabel: string;
  fileName: string;
  description: string;
}

export type DownloadStatus =
  | 'queued'
  | 'downloading'
  | 'paused'
  | 'completed'
  | 'cancelled'
  | 'error';

export interface DownloadTask {
  id: string;
  title: string;
  creator: string;
  url: string;
  kind: 'video' | 'audio';
  mimeType: string;
  fileName: string;
  thumbnail: string;
  qualityLabel: string;
  status: DownloadStatus;
  receivedBytes: number;
  totalBytes: number;
  speedBps: number;
  blobId?: string;
  contentUri?: string;
  relativePath?: string;
  errorMessage?: string;
  createdAt: number;
  updatedAt: number;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSeconds: number;
  url: string;
  mimeType: string;
  coverUrl: string;
  blobId?: string;
  license: string;
}

export interface MusicPlaylist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  isSystem: boolean;
  createdAt: number;
}

export interface SearchHistoryItem {
  id: string;
  query: string;
  timestamp: number;
}

export interface WatchHistoryItem {
  id: string;
  mediaType: 'youtube' | 'video' | 'audio';
  title: string;
  subtitle: string;
  thumbnail: string;
  videoId?: string;
  embedUrl?: string;
  watchUrl?: string;
  directUrl?: string;
  blobId?: string;
  watchedAt: number;
}

export interface AppSettings {
  theme: ThemeMode;
  language: AppLanguage;
  preferredQuality: '1080p' | '720p' | '480p';
  saveToDeviceGallery: boolean;
}
