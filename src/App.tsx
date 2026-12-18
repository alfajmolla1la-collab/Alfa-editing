import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Download,
  Home,
  Moon,
  Music,
  Pause,
  Play,
  Search,
  Settings,
  SkipForward,
  Sun,
  X,
} from 'lucide-react';
import { DownloaderLibraryView } from './components/media/DownloaderLibraryView';
import { HomeFeedView } from './components/media/HomeFeedView';
import { MusicPlayerView } from './components/media/MusicPlayerView';
import { SettingsHistoryView } from './components/media/SettingsHistoryView';
import {
  ActiveVideoSource,
  VideoPlayerOverlay,
} from './components/media/VideoPlayerOverlay';
import { YouTubeDiscoverView } from './components/media/YouTubeDiscoverView';
import { TRANSLATIONS } from './data/i18n';
import {
  DEFAULT_PLAYLISTS,
  OPEN_MUSIC_TRACKS,
} from './data/legalMediaCatalog';
import {
  cancelDownloadTask,
  pauseDownloadTask,
  startOrResumeDownload,
} from './services/downloadManager';
import { browseYouTubeVideos, uid } from './services/mediaApi';
import {
  DEFAULT_APP_SETTINGS,
  deleteMediaBlobFromDB,
  getAppSettings,
  getDownloadTasks,
  getMediaBlobFromDB,
  getMusicPlaylists,
  getSearchHistory,
  getWatchHistory,
  saveAppSettings,
  saveDownloadTasks,
  saveMusicPlaylists,
  saveSearchHistory,
  saveWatchHistory,
} from './services/storage';
import {
  AppSettings,
  AppTabId,
  DownloadTask,
  DownloadableMediaItem,
  MusicPlaylist,
  MusicTrack,
  SearchHistoryItem,
  VideoCategory,
  WatchHistoryItem,
  YouTubeVideoItem,
} from './types/media';

export function App() {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTabId>('home');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [category, setCategory] = useState<VideoCategory>('all');
  const [searchInput, setSearchInput] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');

  // YouTube Discovery Feed
  const [youtubeVideos, setYoutubeVideos] = useState<YouTubeVideoItem[]>([]);
  const [ytSourceMode, setYtSourceMode] = useState<'youtube-api' | 'youtube-rss' | 'cache'>(
    'youtube-rss'
  );
  const [ytLoading, setYtLoading] = useState(false);
  const [ytError, setYtError] = useState<string | null>(null);

  // Download Queue & Offline Library
  const [downloads, setDownloads] = useState<DownloadTask[]>([]);
  const downloadsRef = useRef<DownloadTask[]>([]);

  // Music Player & Playlists
  const [playlists, setPlaylists] = useState<MusicPlaylist[]>(DEFAULT_PLAYLISTS);
  const [currentTrack, setCurrentTrack] = useState<MusicTrack | null>(null);
  const [activeQueue, setActiveQueue] = useState<MusicTrack[]>(OPEN_MUSIC_TRACKS);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('all');

  // History
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);
  const [watchHistory, setWatchHistory] = useState<WatchHistoryItem[]>([]);

  // Active Video Player Overlay (Theater & Mini PiP)
  const [activeVideo, setActiveVideo] = useState<ActiveVideoSource | null>(null);
  const [videoMinimized, setVideoMinimized] = useState(false);

  const audioRef = useRef<HTMLAudioElement>(null);
  const audioObjectUrlRef = useRef<string | null>(null);
  const videoObjectUrlRef = useRef<string | null>(null);
  const settingsRef = useRef<AppSettings>(settings);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Apply Dark/Light theme and RTL/LTR direction cleanly
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', settings.theme === 'dark');
    root.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    root.lang = settings.language;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', settings.theme === 'dark' ? '#0C0D12' : '#FAFAFA');
    }
  }, [settings.theme, settings.language]);

  const t = TRANSLATIONS[settings.language] || TRANSLATIONS.en;

  // Cleanup active Object URLs on unmount
  useEffect(() => {
    return () => {
      if (audioObjectUrlRef.current) URL.revokeObjectURL(audioObjectUrlRef.current);
      if (videoObjectUrlRef.current) URL.revokeObjectURL(videoObjectUrlRef.current);
    };
  }, []);

  // Hydrate persistent state from IndexedDB on boot
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [savedSettings, savedDownloads, savedPlaylists, savedSearches, savedWatches] =
          await Promise.all([
            getAppSettings(),
            getDownloadTasks(),
            getMusicPlaylists(),
            getSearchHistory(),
            getWatchHistory(),
          ]);

        if (!mounted) return;
        setSettings(savedSettings);
        // Any task previously marked 'downloading' at app close resumes cleanly as 'paused'
        const normalizedDownloads = savedDownloads.map((d) =>
          d.status === 'downloading' ? { ...d, status: 'paused' as const, speedBps: 0 } : d
        );
        downloadsRef.current = normalizedDownloads;
        setDownloads(normalizedDownloads);
        setPlaylists(savedPlaylists);
        setSearchHistory(savedSearches);
        setWatchHistory(savedWatches);
      } finally {
        if (mounted) setHydrated(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Persist downloads whenever updated after hydration
  const persistDownloads = useCallback((next: DownloadTask[]) => {
    downloadsRef.current = next;
    setDownloads(next);
    saveDownloadTasks(next).catch(() => {});
  }, []);

  // Fetch YouTube feed whenever category, search query, or manual refresh changes
  const fetchYouTubeFeed = useCallback(
    async (cat: VideoCategory, query: string, force = false) => {
      setYtLoading(true);
      const res = await browseYouTubeVideos(cat, query, force);
      setYoutubeVideos(res.items);
      setYtSourceMode(res.sourceMode);
      setYtError(res.error);
      setYtLoading(false);
    },
    []
  );

  useEffect(() => {
    fetchYouTubeFeed(category, submittedSearch);
  }, [category, submittedSearch, fetchYouTubeFeed]);

  // Combine built-in open-license tracks with any completed downloaded audio files
  const allMusicTracks = useMemo<MusicTrack[]>(() => {
    const knownUrls = new Set(OPEN_MUSIC_TRACKS.map((tr) => tr.url));
    const hydratedDefaults = OPEN_MUSIC_TRACKS.map((tr) => {
      const offlineMatch = downloads.find(
        (d) => d.status === 'completed' && d.url === tr.url && d.blobId
      );
      return offlineMatch?.blobId ? { ...tr, blobId: offlineMatch.blobId } : tr;
    });

    const offlineCustomAudio: MusicTrack[] = downloads
      .filter(
        (d) => d.status === 'completed' && d.kind === 'audio' && d.blobId && !knownUrls.has(d.url)
      )
      .map((d) => ({
        id: `offline-audio-${d.id}`,
        title: d.title,
        artist: d.creator || 'Offline Audio',
        album: 'Offline Library',
        durationSeconds: 0,
        url: d.url,
        mimeType: d.mimeType || 'audio/mpeg',
        coverUrl: d.thumbnail || '/assets/media/music-cover.jpg',
        blobId: d.blobId,
        license: 'Downloaded Offline',
      }));

    return [...offlineCustomAudio, ...hydratedDefaults];
  }, [downloads]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveAppSettings(next).catch(() => {});
      return next;
    });
  }, []);

  const recordSearch = useCallback((q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setSearchHistory((prev) => {
      const deduped = prev.filter((item) => item.query.toLowerCase() !== clean.toLowerCase());
      const next: SearchHistoryItem[] = [
        { id: uid('srch'), query: clean, timestamp: Date.now() },
        ...deduped,
      ].slice(0, 30);
      saveSearchHistory(next).catch(() => {});
      return next;
    });
  }, []);

  const recordWatchItem = useCallback((entry: Omit<WatchHistoryItem, 'id' | 'watchedAt'>) => {
    setWatchHistory((prev) => {
      const key = entry.videoId || entry.directUrl || entry.blobId || entry.title;
      const deduped = prev.filter(
        (w) => (w.videoId || w.directUrl || w.blobId || w.title) !== key
      );
      const next: WatchHistoryItem[] = [
        { ...entry, id: uid('watch'), watchedAt: Date.now() },
        ...deduped,
      ].slice(0, 40);
      saveWatchHistory(next).catch(() => {});
      return next;
    });
  }, []);

  // Download Queue Handlers
  const applyDownloadPatch = useCallback(
    (patch: Partial<DownloadTask> & { id: string }) => {
      const next = downloadsRef.current.map((task) =>
        task.id === patch.id ? { ...task, ...patch } : task
      );
      persistDownloads(next);
    },
    [persistDownloads]
  );

  const enqueueTask = useCallback(
    (task: DownloadTask) => {
      const existing = downloadsRef.current.find(
        (d) => d.url === task.url && (d.status === 'completed' || d.status === 'downloading')
      );
      if (existing) {
        setActiveTab('downloads');
        return;
      }
      const next = [task, ...downloadsRef.current.filter((d) => d.url !== task.url)];
      persistDownloads(next);
      startOrResumeDownload(
        task,
        settingsRef.current.saveToDeviceGallery,
        applyDownloadPatch
      );
    },
    [applyDownloadPatch, persistDownloads]
  );

  const handleEnqueueCatalogItem = useCallback(
    (item: DownloadableMediaItem) => {
      const task: DownloadTask = {
        id: uid('dl'),
        title: item.title,
        creator: item.creator,
        url: item.url,
        kind: item.kind,
        mimeType: item.mimeType,
        fileName: item.fileName,
        thumbnail: item.thumbnail,
        qualityLabel: item.qualityLabel,
        status: 'queued',
        receivedBytes: 0,
        totalBytes: 0,
        speedBps: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      enqueueTask(task);
    },
    [enqueueTask]
  );

  const handleEnqueueCustomUrl = useCallback(
    (info: {
      url: string;
      title: string;
      fileName: string;
      mimeType: string;
      kind: 'video' | 'audio';
      totalBytes: number;
    }) => {
      const task: DownloadTask = {
        id: uid('dl'),
        title: info.title,
        creator: 'Direct Legal URL',
        url: info.url,
        kind: info.kind,
        mimeType: info.mimeType,
        fileName: info.fileName,
        thumbnail: info.kind === 'audio' ? '/assets/media/music-cover.jpg' : '/assets/media/vault-cover.jpg',
        qualityLabel: info.kind === 'audio' ? 'MP3 Audio' : 'Direct HD',
        status: 'queued',
        receivedBytes: 0,
        totalBytes: info.totalBytes,
        speedBps: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      enqueueTask(task);
    },
    [enqueueTask]
  );

  const handlePauseTask = useCallback(
    (id: string) => {
      pauseDownloadTask(id, applyDownloadPatch);
    },
    [applyDownloadPatch]
  );

  const handleResumeTask = useCallback(
    (task: DownloadTask) => {
      startOrResumeDownload(
        task,
        settingsRef.current.saveToDeviceGallery,
        applyDownloadPatch
      );
    },
    [applyDownloadPatch]
  );

  const handleCancelTask = useCallback(
    (id: string) => {
      cancelDownloadTask(id, applyDownloadPatch);
      const next = downloadsRef.current.filter((d) => d.id !== id);
      persistDownloads(next);
    },
    [applyDownloadPatch, persistDownloads]
  );

  const handleDeleteTask = useCallback(
    async (task: DownloadTask) => {
      if (task.blobId) {
        await deleteMediaBlobFromDB(task.blobId).catch(() => {});
      }
      const next = downloadsRef.current.filter((d) => d.id !== task.id);
      persistDownloads(next);
    },
    [persistDownloads]
  );

  // Music Player Controls (Background Playback + MediaSession API)
  const playTrack = useCallback(
    async (track: MusicTrack, queueSource?: MusicTrack[]) => {
      if (queueSource && queueSource.length > 0) {
        setActiveQueue(queueSource);
      }

      // Pause active video playback if switching into music track
      setCurrentTrack(track);

      let playSrc = track.url;
      if (track.blobId) {
        const blob = await getMediaBlobFromDB(track.blobId).catch(() => undefined);
        if (blob) {
          if (audioObjectUrlRef.current) URL.revokeObjectURL(audioObjectUrlRef.current);
          playSrc = URL.createObjectURL(blob);
          audioObjectUrlRef.current = playSrc;
        }
      } else if (audioObjectUrlRef.current) {
        URL.revokeObjectURL(audioObjectUrlRef.current);
        audioObjectUrlRef.current = null;
      }

      const audioEl = audioRef.current;
      if (audioEl) {
        audioEl.src = playSrc;
        audioEl.currentTime = 0;
        audioEl
          .play()
          .then(() => setIsAudioPlaying(true))
          .catch(() => setIsAudioPlaying(false));
      }

      recordWatchItem({
        mediaType: 'audio',
        title: track.title,
        subtitle: track.artist,
        thumbnail: track.coverUrl,
        directUrl: track.url,
        blobId: track.blobId,
      });
    },
    [recordWatchItem]
  );

  const toggleAudioPlay = useCallback(() => {
    const audioEl = audioRef.current;
    if (!audioEl || !currentTrack) return;
    if (audioEl.paused) {
      audioEl
        .play()
        .then(() => setIsAudioPlaying(true))
        .catch(() => {});
    } else {
      audioEl.pause();
      setIsAudioPlaying(false);
    }
  }, [currentTrack]);

  const playNextTrack = useCallback(() => {
    const list = activeQueue.length > 0 ? activeQueue : allMusicTracks;
    if (list.length === 0) return;
    if (!currentTrack) {
      playTrack(list[0], list);
      return;
    }
    if (shuffle && list.length > 1) {
      const candidates = list.filter((tr) => tr.id !== currentTrack.id);
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      if (next) playTrack(next, list);
      return;
    }
    const idx = list.findIndex((tr) => tr.id === currentTrack.id);
    const nextIdx = (idx + 1) % list.length;
    playTrack(list[nextIdx], list);
  }, [activeQueue, allMusicTracks, currentTrack, shuffle, playTrack]);

  const playPrevTrack = useCallback(() => {
    const list = activeQueue.length > 0 ? activeQueue : allMusicTracks;
    if (list.length === 0) return;
    if (!currentTrack) {
      playTrack(list[0], list);
      return;
    }
    const audioEl = audioRef.current;
    if (audioEl && audioEl.currentTime > 4) {
      audioEl.currentTime = 0;
      return;
    }
    const idx = list.findIndex((tr) => tr.id === currentTrack.id);
    const prevIdx = (idx - 1 + list.length) % list.length;
    playTrack(list[prevIdx], list);
  }, [activeQueue, allMusicTracks, currentTrack, playTrack]);

  // Register MediaSession metadata & hardware/lock-screen controls for background playback
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album || 'ALFA VIDEO PRO',
        artwork: [
          {
            src: currentTrack.coverUrl || '/assets/media/music-cover.jpg',
            sizes: '512x512',
            type: 'image/jpeg',
          },
        ],
      });
      navigator.mediaSession.setActionHandler('play', () => {
        audioRef.current?.play().catch(() => {});
        setIsAudioPlaying(true);
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        audioRef.current?.pause();
        setIsAudioPlaying(false);
      });
      navigator.mediaSession.setActionHandler('previoustrack', playPrevTrack);
      navigator.mediaSession.setActionHandler('nexttrack', playNextTrack);
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number' && audioRef.current) {
          audioRef.current.currentTime = details.seekTime;
          setAudioCurrentTime(details.seekTime);
        }
      });
    } catch {
      // MediaSession not supported in some webviews
    }
  }, [currentTrack, playPrevTrack, playNextTrack]);

  // Playlist Management
  const handleCreatePlaylist = useCallback((name: string) => {
    setPlaylists((prev) => {
      const next: MusicPlaylist[] = [
        ...prev,
        {
          id: uid('pl'),
          name,
          description: 'Custom playlist',
          trackIds: [],
          isSystem: false,
          createdAt: Date.now(),
        },
      ];
      saveMusicPlaylists(next).catch(() => {});
      return next;
    });
  }, []);

  const handleDeletePlaylist = useCallback((playlistId: string) => {
    setPlaylists((prev) => {
      const next = prev.filter((p) => p.id !== playlistId || p.isSystem);
      saveMusicPlaylists(next).catch(() => {});
      return next;
    });
  }, []);

  const handleToggleTrackInPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) => {
      const next = prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const exists = pl.trackIds.includes(trackId);
        return {
          ...pl,
          trackIds: exists
            ? pl.trackIds.filter((id) => id !== trackId)
            : [...pl.trackIds, trackId],
        };
      });
      saveMusicPlaylists(next).catch(() => {});
      return next;
    });
  }, []);

  const handleDownloadTrack = useCallback(
    (track: MusicTrack) => {
      const cleanName = track.title.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 40);
      const task: DownloadTask = {
        id: uid('dl'),
        title: track.title,
        creator: track.artist,
        url: track.url,
        kind: 'audio',
        mimeType: track.mimeType || 'audio/mpeg',
        fileName: `${cleanName || 'ALFA-Track'}.mp3`,
        thumbnail: track.coverUrl || '/assets/media/music-cover.jpg',
        qualityLabel: 'MP3 Audio',
        status: 'queued',
        receivedBytes: 0,
        totalBytes: 0,
        speedBps: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      enqueueTask(task);
    },
    [enqueueTask]
  );

  // Open Video Players
  const closeVideoPlayer = useCallback(() => {
    if (videoObjectUrlRef.current) {
      URL.revokeObjectURL(videoObjectUrlRef.current);
      videoObjectUrlRef.current = null;
    }
    setActiveVideo(null);
    setVideoMinimized(false);
  }, []);

  const handlePlayYouTube = useCallback(
    (video: YouTubeVideoItem) => {
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
        setIsAudioPlaying(false);
      }
      if (videoObjectUrlRef.current) {
        URL.revokeObjectURL(videoObjectUrlRef.current);
        videoObjectUrlRef.current = null;
      }
      setVideoMinimized(false);
      setActiveVideo({
        kind: 'youtube',
        id: video.id,
        videoId: video.videoId,
        title: video.title,
        subtitle: video.channelTitle,
        thumbnail: video.thumbnail,
        embedUrl: video.embedUrl,
        watchUrl: video.watchUrl,
      });
      recordWatchItem({
        mediaType: 'youtube',
        title: video.title,
        subtitle: video.channelTitle,
        thumbnail: video.thumbnail,
        videoId: video.videoId,
        embedUrl: video.embedUrl,
        watchUrl: video.watchUrl,
      });
    },
    [recordWatchItem]
  );

  const handlePlayLegalVideo = useCallback(
    async (item: DownloadableMediaItem) => {
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
        setIsAudioPlaying(false);
      }
      if (videoObjectUrlRef.current) {
        URL.revokeObjectURL(videoObjectUrlRef.current);
        videoObjectUrlRef.current = null;
      }

      // Use offline blob automatically if already downloaded
      const downloaded = downloadsRef.current.find(
        (d) => d.status === 'completed' && d.url === item.url && d.blobId
      );
      let src = item.url;
      let isOffline = false;
      if (downloaded?.blobId) {
        const blob = await getMediaBlobFromDB(downloaded.blobId).catch(() => undefined);
        if (blob) {
          src = URL.createObjectURL(blob);
          videoObjectUrlRef.current = src;
          isOffline = true;
        }
      }

      setVideoMinimized(false);
      setActiveVideo({
        kind: 'direct',
        id: item.id,
        title: item.title,
        subtitle: item.creator,
        thumbnail: item.thumbnail,
        src,
        isOffline,
        downloadUrl: item.url,
        fileName: item.fileName,
        mimeType: item.mimeType,
      });

      recordWatchItem({
        mediaType: 'video',
        title: item.title,
        subtitle: item.creator,
        thumbnail: item.thumbnail,
        directUrl: item.url,
        blobId: downloaded?.blobId,
      });
    },
    [recordWatchItem]
  );

  const handlePlayOfflineTask = useCallback(
    async (task: DownloadTask) => {
      if (task.kind === 'audio') {
        const audioTrack: MusicTrack = {
          id: `offline-${task.id}`,
          title: task.title,
          artist: task.creator || 'Offline Library',
          album: 'Offline Media',
          durationSeconds: 0,
          url: task.url,
          mimeType: task.mimeType,
          coverUrl: task.thumbnail || '/assets/media/music-cover.jpg',
          blobId: task.blobId,
          license: 'Saved Offline',
        };
        await playTrack(audioTrack, allMusicTracks);
        setActiveTab('music');
        return;
      }

      if (!task.blobId) return;
      const blob = await getMediaBlobFromDB(task.blobId).catch(() => undefined);
      if (!blob) return;

      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
        setIsAudioPlaying(false);
      }
      if (videoObjectUrlRef.current) {
        URL.revokeObjectURL(videoObjectUrlRef.current);
      }
      const objectUrl = URL.createObjectURL(blob);
      videoObjectUrlRef.current = objectUrl;

      setVideoMinimized(false);
      setActiveVideo({
        kind: 'direct',
        id: task.id,
        title: task.title,
        subtitle: `Offline · ${task.qualityLabel}`,
        thumbnail: task.thumbnail || '/assets/media/vault-cover.jpg',
        src: objectUrl,
        isOffline: true,
        downloadUrl: task.url,
        fileName: task.fileName,
        mimeType: task.mimeType,
      });
      recordWatchItem({
        mediaType: 'video',
        title: task.title,
        subtitle: 'Offline Library',
        thumbnail: task.thumbnail,
        blobId: task.blobId,
        directUrl: task.url,
      });
    },
    [allMusicTracks, playTrack, recordWatchItem]
  );

  const handleReplayWatchItem = useCallback(
    async (item: WatchHistoryItem) => {
      if (item.mediaType === 'youtube' && item.videoId && item.embedUrl) {
        handlePlayYouTube({
          id: `hist-${item.videoId}`,
          videoId: item.videoId,
          title: item.title,
          channelTitle: item.subtitle,
          channelId: '',
          category: 'trending',
          publishedAt: new Date(item.watchedAt).toISOString(),
          thumbnail: item.thumbnail,
          watchUrl: item.watchUrl || `https://www.youtube.com/watch?v=${item.videoId}`,
          embedUrl: item.embedUrl,
          description: '',
          sourceMode: 'youtube-rss',
        });
        return;
      }

      if (item.mediaType === 'audio') {
        const match = allMusicTracks.find(
          (tr) => (item.blobId && tr.blobId === item.blobId) || (item.directUrl && tr.url === item.directUrl)
        );
        if (match) {
          await playTrack(match, allMusicTracks);
          setActiveTab('music');
          return;
        }
      }

      if (item.blobId) {
        const task = downloads.find((d) => d.blobId === item.blobId);
        if (task) {
          await handlePlayOfflineTask(task);
          return;
        }
      }

      if (item.directUrl) {
        setVideoMinimized(false);
        setActiveVideo({
          kind: 'direct',
          id: item.id,
          title: item.title,
          subtitle: item.subtitle,
          thumbnail: item.thumbnail,
          src: item.directUrl,
          downloadUrl: item.directUrl,
        });
      }
    },
    [allMusicTracks, downloads, handlePlayOfflineTask, handlePlayYouTube, playTrack]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    setSubmittedSearch(q);
    if (q) {
      recordSearch(q);
      if (activeTab === 'home' || activeTab === 'settings') {
        setActiveTab('discover');
      }
    }
  };

  const navItems: Array<{
    id: AppTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'home', label: t.navHome, icon: Home },
    { id: 'discover', label: t.navDiscover, icon: Compass },
    {
      id: 'downloads',
      label: t.navDownloads,
      icon: Download,
      badge: downloads.filter((d) => d.status === 'downloading').length || undefined,
    },
    { id: 'music', label: t.navMusic, icon: Music },
    { id: 'settings', label: t.navSettings, icon: Settings },
  ];

  const activeDownloadingVideo =
    activeVideo?.kind === 'direct' && activeVideo.downloadUrl
      ? downloads.some((d) => d.url === activeVideo.downloadUrl && d.status === 'completed')
      : false;

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-[#0C0D12] flex items-center justify-center">
        <div className="w-9 h-9 rounded-full border-2 border-zinc-300 dark:border-zinc-700 border-t-rose-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#0C0D12] text-zinc-900 dark:text-zinc-100 flex flex-col transition-colors">
      {/* Persistent Background Audio Element */}
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={(e) => setAudioCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setAudioDuration(e.currentTarget.duration)}
        onPlay={() => setIsAudioPlaying(true)}
        onPause={() => setIsAudioPlaying(false)}
        onEnded={() => {
          if (repeatMode === 'one' && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => {});
          } else if (repeatMode === 'all' || shuffle) {
            playNextTrack();
          } else {
            const list = activeQueue.length > 0 ? activeQueue : allMusicTracks;
            const idx = currentTrack ? list.findIndex((tr) => tr.id === currentTrack.id) : -1;
            if (idx >= 0 && idx + 1 < list.length) {
              playNextTrack();
            } else {
              setIsAudioPlaying(false);
            }
          }
        }}
      />

      {/* Top Navigation & Search Header */}
      <header className="sticky top-0 z-30 h-15 bg-white/90 dark:bg-[#0C0D12]/90 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800/90 px-3 sm:px-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="flex items-center gap-2.5 shrink-0 cursor-pointer"
        >
          <img
            src="/assets/media/alfa-logo.png"
            alt="ALFA VIDEO PRO"
            className="w-9 h-9 rounded-xl object-cover border border-zinc-200 dark:border-zinc-800"
          />
          <span className="font-display font-extrabold text-sm sm:text-base tracking-tight text-zinc-900 dark:text-white hidden sm:inline">
            {t.appTitle}
          </span>
        </button>

        <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-xl">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => {
              const val = e.target.value;
              setSearchInput(val);
              if (!val.trim()) setSubmittedSearch('');
            }}
            placeholder={t.searchPlaceholder}
            className="w-full h-10 pl-10 pr-9 rounded-xl bg-zinc-100 dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm text-zinc-900 dark:text-white placeholder-zinc-500 focus:border-rose-500 focus:outline-none"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setSubmittedSearch('');
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>

        <button
          type="button"
          onClick={() =>
            updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
          }
          aria-label={settings.theme === 'dark' ? t.lightMode : t.darkMode}
          className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-rose-500 flex items-center justify-center shrink-0 cursor-pointer"
        >
          {settings.theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-zinc-700" />
          )}
        </button>
      </header>

      {/* Main Content Shell */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        {/* Desktop Sidebar Navigation */}
        <aside className="hidden lg:flex flex-col w-56 shrink-0 border-r border-zinc-200 dark:border-zinc-800/80 p-4 justify-between">
          <nav className="space-y-1.5" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center justify-between text-xs font-bold cursor-pointer transition-colors ${
                    active
                      ? 'bg-rose-600 text-white'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-[#15171F] hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span className="px-1.5 py-0.5 rounded-md bg-white/20 text-[10px] font-mono-tabular">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="p-3.5 rounded-2xl bg-zinc-100 dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 text-[11px] space-y-1">
            <div className="font-bold text-zinc-900 dark:text-white">Offline Media Vault</div>
            <div className="text-zinc-500 dark:text-zinc-400 font-mono-tabular">
              {downloads.filter((d) => d.status === 'completed').length} saved ·{' '}
              {playlists.length} playlists
            </div>
          </div>
        </aside>

        {/* Active View Area */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 pb-36 lg:pb-24">
          {activeTab === 'home' && (
            <HomeFeedView
              t={t}
              category={category}
              onSelectCategory={setCategory}
              youtubeVideos={youtubeVideos}
              ytLoading={ytLoading}
              ytError={ytError}
              onRefreshYouTube={() => fetchYouTubeFeed(category, submittedSearch, true)}
              downloads={downloads}
              onPlayYouTube={handlePlayYouTube}
              onPlayLegalVideo={handlePlayLegalVideo}
              onStartDownload={handleEnqueueCatalogItem}
              onPlayTrack={(tr) => {
                playTrack(tr, allMusicTracks);
                setActiveTab('music');
              }}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'discover' && (
            <YouTubeDiscoverView
              t={t}
              category={category}
              searchQuery={submittedSearch}
              videos={youtubeVideos}
              sourceMode={ytSourceMode}
              loading={ytLoading}
              error={ytError}
              searchHistory={searchHistory}
              onSelectCategory={setCategory}
              onRunSearch={(q) => {
                setSearchInput(q);
                setSubmittedSearch(q);
                recordSearch(q);
              }}
              onRefresh={() => fetchYouTubeFeed(category, submittedSearch, true)}
              onPlayVideo={handlePlayYouTube}
            />
          )}

          {activeTab === 'downloads' && (
            <DownloaderLibraryView
              t={t}
              downloads={downloads}
              searchQuery={submittedSearch}
              onEnqueueCustomUrl={handleEnqueueCustomUrl}
              onEnqueueCatalogItem={handleEnqueueCatalogItem}
              onPauseTask={handlePauseTask}
              onResumeTask={handleResumeTask}
              onCancelTask={handleCancelTask}
              onDeleteTask={handleDeleteTask}
              onPlayOfflineTask={handlePlayOfflineTask}
            />
          )}

          {activeTab === 'music' && (
            <MusicPlayerView
              t={t}
              tracks={allMusicTracks}
              playlists={playlists}
              currentTrack={currentTrack}
              isPlaying={isAudioPlaying}
              currentTime={audioCurrentTime}
              duration={audioDuration}
              shuffle={shuffle}
              repeatMode={repeatMode}
              downloads={downloads}
              searchQuery={submittedSearch}
              onSelectTrack={playTrack}
              onTogglePlay={toggleAudioPlay}
              onNext={playNextTrack}
              onPrev={playPrevTrack}
              onSeek={(sec) => {
                setAudioCurrentTime(sec);
                if (audioRef.current) audioRef.current.currentTime = sec;
              }}
              onToggleShuffle={() => setShuffle((s) => !s)}
              onCycleRepeat={() =>
                setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
              }
              onCreatePlaylist={handleCreatePlaylist}
              onToggleTrackInPlaylist={handleToggleTrackInPlaylist}
              onDeletePlaylist={handleDeletePlaylist}
              onDownloadTrack={handleDownloadTrack}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsHistoryView
              t={t}
              settings={settings}
              searchHistory={searchHistory}
              watchHistory={watchHistory}
              offlineCount={downloads.filter((d) => d.status === 'completed').length}
              onUpdateSettings={updateSettings}
              onReplaySearch={(q) => {
                setSearchInput(q);
                setSubmittedSearch(q);
                setActiveTab('discover');
              }}
              onClearSearchHistory={() => {
                setSearchHistory([]);
                saveSearchHistory([]).catch(() => {});
              }}
              onReplayWatchItem={handleReplayWatchItem}
              onClearWatchHistory={() => {
                setWatchHistory([]);
                saveWatchHistory([]).catch(() => {});
              }}
            />
          )}
        </main>
      </div>

      {/* Persistent Mini Audio Player Bar (shown outside Music tab when track loaded) */}
      {currentTrack && activeTab !== 'music' && (
        <div className="fixed bottom-16 lg:bottom-4 left-3 right-3 lg:left-60 lg:right-6 z-40 rounded-2xl bg-white/95 dark:bg-[#15171F]/95 backdrop-blur-md border border-zinc-200 dark:border-zinc-800 shadow-xl px-3.5 py-2.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('music')}
            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
          >
            <img
              src={currentTrack.coverUrl || '/assets/media/music-cover.jpg'}
              alt={currentTrack.title}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-xl object-cover shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                {currentTrack.title}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {currentTrack.artist}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleAudioPlay}
              aria-label={isAudioPlaying ? 'Pause' : 'Play'}
              className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center cursor-pointer"
            >
              {isAudioPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={playNextTrack}
              aria-label="Next track"
              className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                audioRef.current?.pause();
                setIsAudioPlaying(false);
                setCurrentTrack(null);
              }}
              aria-label="Dismiss mini player"
              className="w-8 h-8 rounded-lg text-zinc-400 hover:text-rose-500 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom 5-Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-15 pb-safe bg-white/95 dark:bg-[#0C0D12]/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-5"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer ${
                active
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-1">{item.label}</span>
              {item.badge ? (
                <span className="absolute top-1.5 right-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-mono-tabular">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Active Video Player (Fullscreen Theater + Floating PiP Window) */}
      {activeVideo && (
        <VideoPlayerOverlay
          media={activeVideo}
          minimized={videoMinimized}
          t={t}
          onToggleMinimize={() => setVideoMinimized((m) => !m)}
          onClose={closeVideoPlayer}
          alreadyDownloaded={activeDownloadingVideo}
          onDownloadDirect={
            activeVideo.kind === 'direct' && activeVideo.downloadUrl
              ? () =>
                  enqueueTask({
                    id: uid('dl'),
                    title: activeVideo.title,
                    creator: activeVideo.subtitle,
                    url: activeVideo.downloadUrl!,
                    kind: 'video',
                    mimeType: activeVideo.mimeType || 'video/mp4',
                    fileName: activeVideo.fileName || 'ALFA-Video.mp4',
                    thumbnail: activeVideo.thumbnail,
                    qualityLabel: 'HD Video',
                    status: 'queued',
                    receivedBytes: 0,
                    totalBytes: 0,
                    speedBps: 0,
                    createdAt: Date.now(),
                    updatedAt: Date.now(),
                  })
              : undefined
          }
        />
      )}
    </div>
  );
}

export default App;
