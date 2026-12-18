import React, { useMemo } from 'react';
import {
  ChevronRight,
  Download,
  Headphones,
  Play,
  RefreshCw,
  Video,
} from 'lucide-react';
import { TranslationStrings } from '../../data/i18n';
import {
  LEGAL_DOWNLOADABLE_VIDEOS,
  OPEN_MUSIC_TRACKS,
} from '../../data/legalMediaCatalog';
import {
  AppTabId,
  DownloadTask,
  DownloadableMediaItem,
  MusicTrack,
  VideoCategory,
  YouTubeVideoItem,
} from '../../types/media';

interface HomeFeedViewProps {
  t: TranslationStrings;
  category: VideoCategory;
  onSelectCategory: (cat: VideoCategory) => void;
  youtubeVideos: YouTubeVideoItem[];
  ytLoading: boolean;
  ytError: string | null;
  onRefreshYouTube: () => void;
  downloads: DownloadTask[];
  onPlayYouTube: (video: YouTubeVideoItem) => void;
  onPlayLegalVideo: (item: DownloadableMediaItem) => void;
  onStartDownload: (item: DownloadableMediaItem) => void;
  onPlayTrack: (track: MusicTrack) => void;
  onNavigateTab: (tab: AppTabId) => void;
}

const CATEGORIES: Array<{ id: VideoCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'trending', label: 'Trending' },
  { id: 'music', label: 'Music' },
  { id: 'science', label: 'Science & Space' },
  { id: 'education', label: 'Education' },
  { id: 'films', label: 'Open Films' },
];

export const HomeFeedView: React.FC<HomeFeedViewProps> = ({
  t,
  category,
  onSelectCategory,
  youtubeVideos,
  ytLoading,
  ytError,
  onRefreshYouTube,
  downloads,
  onPlayYouTube,
  onPlayLegalVideo,
  onStartDownload,
  onPlayTrack,
  onNavigateTab,
}) => {
  const filteredYouTube = useMemo(() => {
    if (category === 'all' || category === 'trending') return youtubeVideos;
    return youtubeVideos.filter((v) => v.category === category);
  }, [youtubeVideos, category]);

  const filteredLegal = useMemo(() => {
    if (category === 'all' || category === 'trending') return LEGAL_DOWNLOADABLE_VIDEOS;
    const matched = LEGAL_DOWNLOADABLE_VIDEOS.filter((v) => v.category === category);
    return matched.length > 0 ? matched : LEGAL_DOWNLOADABLE_VIDEOS;
  }, [category]);

  const featuredFilm = LEGAL_DOWNLOADABLE_VIDEOS[0];

  const getDownloadState = (url: string) => downloads.find((d) => d.url === url);

  return (
    <div className="space-y-8">
      {/* Hero Focal Showcase */}
      <section className="relative rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-900">
        <img
          src="/assets/media/hero-stream.jpg"
          alt="ALFA VIDEO PRO Cinema Studio"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(96deg, rgba(12,13,18,0.96) 0%, rgba(12,13,18,0.82) 55%, rgba(12,13,18,0.35) 100%)',
          }}
        />
        <div className="relative z-10 p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-xl space-y-3">
            <p className="text-xs font-semibold text-rose-400 tracking-wide">
              ALFA VIDEO PRO · Cinema &amp; Audio Hub
            </p>
            <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight leading-[1.12]">
              {t.homeTitle}
            </h1>
            <p className="text-sm text-zinc-300 leading-relaxed max-w-lg">
              {t.homeSubtitle}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onPlayLegalVideo(featuredFilm)}
                className="min-h-[46px] px-5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{t.watchNow}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('downloads')}
                className="min-h-[46px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-sm font-semibold text-white flex items-center gap-2 cursor-pointer backdrop-blur-sm"
              >
                <Download className="w-4 h-4 text-rose-400" />
                <span>{t.navDownloads}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-5 pt-4 lg:pt-0 border-t lg:border-t-0 border-white/10 text-left lg:text-right">
            <div>
              <div className="text-xs text-zinc-400">YouTube Feed</div>
              <div className="text-lg font-bold font-mono-tabular text-white">
                {youtubeVideos.length} Videos
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Offline Saved</div>
              <div className="text-lg font-bold font-mono-tabular text-rose-400">
                {downloads.filter((d) => d.status === 'completed').length} Files
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Music Tracks</div>
              <div className="text-lg font-bold font-mono-tabular text-amber-400">
                {OPEN_MUSIC_TRACKS.length} Audio
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Category Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-rose-600 text-white font-bold'
                  : 'bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Trending on YouTube (Official Player Stream) */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-white">
              {t.trendingVideos}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Official creator streams · Click any video to play in Theater or Mini PiP
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onRefreshYouTube}
              disabled={ytLoading}
              className="text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${ytLoading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('discover')}
              className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              <span>Explore</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {ytError && filteredYouTube.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-6 text-center space-y-2.5">
            <div className="text-sm font-bold text-zinc-900 dark:text-white">
              YouTube Feed Temporarily Unavailable
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{ytError}</p>
            <button
              type="button"
              onClick={onRefreshYouTube}
              className="min-h-[40px] px-4 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
            >
              {t.retry}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredYouTube.slice(0, 8).map((video) => (
              <button
                key={video.id}
                type="button"
                onClick={() => onPlayYouTube(video)}
                className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800/90 hover:border-rose-500/60 overflow-hidden text-left cursor-pointer group transition-colors"
              >
                <div className="relative aspect-video bg-zinc-900 overflow-hidden">
                  <img
                    src={video.thumbnail}
                    alt={video.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent flex items-center justify-center">
                    <div className="w-11 h-11 rounded-full bg-rose-600/95 text-white flex items-center justify-center shadow-lg">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  </div>
                </div>
                <div className="p-3.5 space-y-1">
                  <div className="text-xs text-rose-600 dark:text-rose-400 font-medium truncate">
                    {video.channelTitle}
                  </div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white line-clamp-2 leading-snug">
                    {video.title}
                  </h3>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Legally Downloadable HD Open-License Videos */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-white">
              {t.openLicenseDownloads}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Creative Commons &amp; open standard MP4 reels with instant Pause / Resume offline saving
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('downloads')}
            className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-0.5 cursor-pointer"
          >
            <span>Download Manager</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredLegal.map((item) => {
            const task = getDownloadState(item.url);
            const pct =
              task && task.totalBytes > 0
                ? Math.min(100, Math.round((task.receivedBytes / task.totalBytes) * 100))
                : 0;
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800/90 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onPlayLegalVideo(item)}
                    className="relative aspect-video w-full bg-zinc-900 overflow-hidden block cursor-pointer group"
                  >
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-center justify-center">
                      <div className="w-10 h-10 rounded-full bg-white/90 text-zinc-950 flex items-center justify-center">
                        <Video className="w-4 h-4" />
                      </div>
                    </div>
                  </button>
                  <div className="p-3.5 space-y-1">
                    <div className="text-[11px] font-mono-tabular text-zinc-500 dark:text-zinc-400">
                      {item.qualityLabel} · {item.durationSeconds}s
                    </div>
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">
                      {item.creator}
                    </p>
                  </div>
                </div>

                <div className="p-3.5 pt-0 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPlayLegalVideo(item)}
                    className="min-h-[40px] flex-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-bold text-zinc-900 dark:text-white flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Play</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartDownload(item)}
                    disabled={task?.status === 'downloading' || task?.status === 'completed'}
                    className="min-h-[40px] px-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {task?.status === 'completed'
                        ? 'Saved'
                        : task?.status === 'downloading'
                        ? `${pct}%`
                        : 'Save'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Music Mixes */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-white">
              {t.musicMixes}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Background streaming &amp; offline playlist playback
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('music')}
            className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-0.5 cursor-pointer"
          >
            <span>Open Player</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {OPEN_MUSIC_TRACKS.slice(0, 3).map((track) => (
            <button
              key={track.id}
              type="button"
              onClick={() => onPlayTrack(track)}
              className="p-3.5 rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800/90 hover:border-rose-500/60 flex items-center gap-3.5 text-left cursor-pointer transition-colors"
            >
              <img
                src={track.coverUrl}
                alt={track.title}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                  {track.title}
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  {track.artist} · {Math.floor(track.durationSeconds / 60)}:
                  {String(track.durationSeconds % 60).padStart(2, '0')}
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-rose-600/10 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4" />
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
