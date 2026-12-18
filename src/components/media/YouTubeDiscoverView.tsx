import React from 'react';
import {
  ExternalLink,
  History,
  Play,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { TranslationStrings } from '../../data/i18n';
import {
  SearchHistoryItem,
  VideoCategory,
  YouTubeVideoItem,
} from '../../types/media';

interface YouTubeDiscoverViewProps {
  t: TranslationStrings;
  category: VideoCategory;
  searchQuery: string;
  videos: YouTubeVideoItem[];
  sourceMode: 'youtube-api' | 'youtube-rss' | 'cache';
  loading: boolean;
  error: string | null;
  searchHistory: SearchHistoryItem[];
  onSelectCategory: (cat: VideoCategory) => void;
  onRunSearch: (q: string) => void;
  onRefresh: () => void;
  onPlayVideo: (video: YouTubeVideoItem) => void;
}

const YT_CATEGORIES: Array<{ id: VideoCategory; label: string }> = [
  { id: 'all', label: 'All Channels' },
  { id: 'trending', label: 'Trending' },
  { id: 'science', label: 'Science & Space' },
  { id: 'education', label: 'Education' },
  { id: 'films', label: 'Open Movies' },
  { id: 'music', label: 'Music' },
];

export const YouTubeDiscoverView: React.FC<YouTubeDiscoverViewProps> = ({
  t,
  category,
  searchQuery,
  videos,
  sourceMode,
  loading,
  error,
  searchHistory,
  onSelectCategory,
  onRunSearch,
  onRefresh,
  onPlayVideo,
}) => {
  const formatDate = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
            {sourceMode === 'youtube-api'
              ? 'YouTube Data API v3'
              : sourceMode === 'cache'
              ? 'Cached Official Feed'
              : 'Official YouTube Channel Feeds'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white tracking-tight mt-0.5">
            {t.discoverTitle}
          </h1>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 hover:border-rose-500 text-xs font-bold text-zinc-900 dark:text-white flex items-center justify-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Feed</span>
        </button>
      </div>

      {/* Authorized Streaming Terms Banner */}
      <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-4 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
          {t.discoverNote}
        </div>
      </div>

      {/* Quick Search History Chips */}
      {searchHistory.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <span className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1 shrink-0">
            <History className="w-3.5 h-3.5" />
            <span>Recent:</span>
          </span>
          {searchHistory.slice(0, 6).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onRunSearch(item.query)}
              className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 hover:border-rose-500 text-xs font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {item.query}
            </button>
          ))}
        </div>
      )}

      {/* Category Filter Buttons */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {YT_CATEGORIES.map((c) => {
          const active = category === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectCategory(c.id)}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-rose-600 text-white font-bold'
                  : 'bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {/* Video Grid */}
      {error && videos.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-8 text-center space-y-3">
          <div className="text-sm font-bold text-zinc-900 dark:text-white">
            Could not load YouTube videos
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">{error}</p>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[42px] px-5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
          >
            {t.retry}
          </button>
        </div>
      ) : loading && videos.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-60 rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800"
            />
          ))}
        </div>
      ) : videos.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
          No videos matched &ldquo;{searchQuery}&rdquo;. Try another keyword or switch channel categories.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {videos.map((v) => (
            <div
              key={v.id}
              className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800/90 overflow-hidden flex flex-col justify-between"
            >
              <div>
                <button
                  type="button"
                  onClick={() => onPlayVideo(v)}
                  className="relative aspect-video w-full bg-black overflow-hidden block cursor-pointer group"
                >
                  <img
                    src={v.thumbnail}
                    alt={v.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-lg">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </div>
                  </div>
                </button>
                <div className="p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="text-rose-600 dark:text-rose-400 font-semibold truncate">
                      {v.channelTitle}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular shrink-0">{formatDate(v.publishedAt)}</span>
                  </div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white line-clamp-2 leading-snug">
                    {v.title}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">
                    {v.description}
                  </p>
                </div>
              </div>

              <div className="px-4 pb-4 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onPlayVideo(v)}
                  className="min-h-[40px] flex-1 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{t.streamViaYoutube}</span>
                </button>
                <a
                  href={v.watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Watch on YouTube"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
