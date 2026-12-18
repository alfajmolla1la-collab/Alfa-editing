import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Download,
  ExternalLink,
  Gamepad2,
  Image as ImageIcon,
  Newspaper,
  Play,
  RefreshCw,
  Trophy,
  Video,
  X,
} from 'lucide-react';
import {
  GAME_LIBRARY,
  GAMING_WALLPAPERS,
  OFFICIAL_TOURNAMENT_PORTALS,
} from '../../data/gamingData';
import { saveImageToGalleryNative } from '../../services/nativeGallery';
import {
  ArenaSubTabId,
  GamingFavorites,
  LiveNewsItem,
  LiveVideoItem,
  TournamentItem,
  WallpaperItem,
} from '../../types/gaming';

interface ArenaLibraryViewProps {
  initialSubTab?: ArenaSubTabId;
  searchQuery: string;
  favorites: GamingFavorites;
  news: LiveNewsItem[];
  newsFetchedAt: number | null;
  newsLoading: boolean;
  newsError: string | null;
  onRefreshNews: (category?: 'all' | 'freefire' | 'mobile' | 'esports') => void;
  videos: LiveVideoItem[];
  videosFetchedAt: number | null;
  videosLoading: boolean;
  videosError: string | null;
  onRefreshVideos: (channel?: 'all' | 'freefire' | 'esports' | 'pubg' | 'codm') => void;
  tournaments: TournamentItem[];
  tournamentsFetchedAt: number | null;
  tournamentsLoading: boolean;
  tournamentsError: string | null;
  onRefreshTournaments: () => void;
  onToggleFavoriteGame: (id: string) => void;
  onToggleFavoriteWallpaper: (id: string) => void;
  onToggleFavoriteNews: (id: string) => void;
  onToggleFavoriteVideo: (id: string) => void;
}

const SUB_TABS: Array<{
  id: ArenaSubTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'games', label: 'Game Library', icon: Gamepad2 },
  { id: 'news', label: 'Gaming News', icon: Newspaper },
  { id: 'videos', label: 'Videos & Shorts', icon: Video },
  { id: 'tournaments', label: 'Tournaments', icon: Trophy },
  { id: 'wallpapers', label: 'Wallpapers', icon: ImageIcon },
];

export const ArenaLibraryView: React.FC<ArenaLibraryViewProps> = ({
  initialSubTab = 'games',
  searchQuery,
  favorites,
  news,
  newsFetchedAt,
  newsLoading,
  newsError,
  onRefreshNews,
  videos,
  videosFetchedAt,
  videosLoading,
  videosError,
  onRefreshVideos,
  tournaments,
  tournamentsFetchedAt,
  tournamentsLoading,
  tournamentsError,
  onRefreshTournaments,
  onToggleFavoriteGame,
  onToggleFavoriteWallpaper,
  onToggleFavoriteNews,
  onToggleFavoriteVideo,
}) => {
  const [subTab, setSubTab] = useState<ArenaSubTabId>(initialSubTab);
  const [gameFilter, setGameFilter] = useState<'all' | 'featured' | 'lowram' | '120fps'>('all');
  const [newsFilter, setNewsFilter] = useState<'all' | 'freefire' | 'mobile' | 'esports'>('all');
  const [videoFilter, setVideoFilter] = useState<'all' | 'shorts' | 'freefire' | 'esports' | 'pubg' | 'codm'>('all');
  const [activeVideo, setActiveVideo] = useState<LiveVideoItem | null>(null);
  const [activeWallpaper, setActiveWallpaper] = useState<WallpaperItem | null>(null);
  const [wpStatus, setWpStatus] = useState<string | null>(null);
  const [savingWpId, setSavingWpId] = useState<string | null>(null);

  const q = searchQuery.trim().toLowerCase();

  const filteredGames = useMemo(() => {
    return GAME_LIBRARY.filter((g) => {
      const fMatch =
        gameFilter === 'all' ||
        (gameFilter === 'featured' && g.featured) ||
        (gameFilter === 'lowram' && (g.minRam.startsWith('2') || g.minRam.startsWith('3'))) ||
        (gameFilter === '120fps' && g.maxFps.includes('120'));
      const qMatch =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.genre.toLowerCase().includes(q) ||
        g.developer.toLowerCase().includes(q);
      return fMatch && qMatch;
    });
  }, [gameFilter, q]);

  const filteredNews = useMemo(() => {
    return news.filter((item) => {
      const cMatch = newsFilter === 'all' || item.category === newsFilter;
      const qMatch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        item.snippet.toLowerCase().includes(q);
      return cMatch && qMatch;
    });
  }, [news, newsFilter, q]);

  const filteredVideos = useMemo(() => {
    return videos.filter((v) => {
      const cMatch =
        videoFilter === 'all' ||
        (videoFilter === 'shorts' ? v.isShort : v.channelKey === videoFilter);
      const qMatch =
        !q ||
        v.title.toLowerCase().includes(q) ||
        v.channel.toLowerCase().includes(q);
      return cMatch && qMatch;
    });
  }, [videos, videoFilter, q]);

  const filteredTournaments = useMemo(() => {
    return tournaments.filter(
      (t) =>
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.game.toLowerCase().includes(q) ||
        t.summary.toLowerCase().includes(q)
    );
  }, [tournaments, q]);

  const filteredWallpapers = useMemo(() => {
    return GAMING_WALLPAPERS.filter(
      (w) => !q || w.title.toLowerCase().includes(q) || w.category.toLowerCase().includes(q)
    );
  }, [q]);

  const handleSaveWallpaper = async (wp: WallpaperItem) => {
    setSavingWpId(wp.id);
    setWpStatus(null);
    try {
      const resp = await fetch(wp.imageUrl);
      const blob = await resp.blob();
      const saved = await saveImageToGalleryNative(blob, wp.fileName, blob.type || 'image/jpeg');
      setWpStatus(
        saved.savedToNativeGallery
          ? `Saved "${wp.title}" to Gallery (${saved.relativePath})`
          : `Downloaded "${wp.fileName}"`
      );
      window.setTimeout(() => setWpStatus(null), 3200);
    } catch {
      setWpStatus('Could not save wallpaper file.');
    } finally {
      setSavingWpId(null);
    }
  };

  const formatTime = (isoOrMs: string | number | null) => {
    if (!isoOrMs) return '';
    const d = new Date(isoOrMs);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#00C2FF]">
          Games, Official Streams & Esports
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
          Gaming Arena & Media Hub
        </h1>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {SUB_TABS.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#00FF87] text-[#05070A] font-bold'
                  : 'bg-[#0D1117] border border-zinc-800 text-zinc-300 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. GAME LIBRARY & OFFICIAL DOWNLOAD LINKS */}
      {subTab === 'games' && (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                ['all', 'All Games'],
                ['featured', 'Featured'],
                ['lowram', '2GB–3GB RAM Friendly'],
                ['120fps', '120 FPS Supported'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setGameFilter(id)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  gameFilter === id
                    ? 'bg-[#00C2FF] text-[#05070A] font-bold'
                    : 'bg-[#0D1117] border border-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredGames.map((g) => {
              const isFav = favorites.gameIds.includes(g.id);
              return (
                <div
                  key={g.id}
                  className="rounded-2xl bg-[#0D1117] border border-zinc-800/90 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div
                      className="h-24 p-4 flex items-end justify-between relative"
                      style={{
                        background: `linear-gradient(135deg, ${g.accentFrom}30, ${g.accentTo}25 60%, #0D1117)`,
                      }}
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-zinc-300 truncate">
                          {g.developer}
                        </div>
                        <h3 className="text-lg font-bold text-white truncate">{g.title}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteGame(g.id)}
                        aria-label={`Favorite ${g.title}`}
                        className="min-w-[40px] min-h-[40px] rounded-xl bg-black/45 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Bookmark
                          className={`w-4 h-4 ${
                            isFav ? 'text-[#00FF87] fill-[#00FF87]' : 'text-zinc-200'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="p-4 space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                        <span className="text-[#00C2FF]">{g.genre}</span>
                      </div>
                      <p className="text-xs text-zinc-300 leading-relaxed">{g.summary}</p>
                      <div className="flex items-center gap-3 text-xs font-mono-tabular text-zinc-400 pt-1">
                        <span>{g.minRam}</span>
                        <span aria-hidden="true">·</span>
                        <span>{g.downloadSize}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#00FF87]">{g.maxFps}</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 pt-0 flex items-center gap-2">
                    <a
                      href={g.playStoreUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] flex-1 px-3 rounded-xl bg-[#00FF87] hover:bg-[#24ff99] text-[#05070A] text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Google Play</span>
                    </a>
                    <a
                      href={g.officialSiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] px-3.5 rounded-xl bg-[#131A24] border border-zinc-800 hover:border-[#00C2FF] text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#00C2FF]" />
                      <span>Site</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. LIVE GAMING NEWS & UPDATES */}
      {subTab === 'news' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  ['all', 'All News'],
                  ['freefire', 'Free Fire / MAX'],
                  ['esports', 'Esports'],
                  ['mobile', 'Mobile Gaming'],
                ] as const
              ).map(([cat, label]) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setNewsFilter(cat);
                    onRefreshNews(cat);
                  }}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    newsFilter === cat
                      ? 'bg-[#00C2FF] text-[#05070A] font-bold'
                      : 'bg-[#0D1117] border border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-xs text-zinc-400">
              {newsFetchedAt && (
                <span className="font-mono-tabular">Synced {formatTime(newsFetchedAt)}</span>
              )}
              <button
                type="button"
                onClick={() => onRefreshNews(newsFilter)}
                disabled={newsLoading}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#0D1117] border border-zinc-800 hover:border-[#00FF87] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${newsLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {newsError && news.length === 0 ? (
            <div className="rounded-2xl bg-[#0D1117] border border-zinc-800 p-6 text-center space-y-3">
              <div className="text-sm font-bold text-white">Live News Feed Unavailable</div>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">{newsError}</p>
              <button
                type="button"
                onClick={() => onRefreshNews(newsFilter)}
                className="min-h-[44px] px-5 rounded-xl bg-[#00FF87] text-[#05070A] text-xs font-bold cursor-pointer"
              >
                Retry Live Sync
              </button>
            </div>
          ) : newsLoading && news.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-32 rounded-2xl bg-[#0D1117] border border-zinc-800/70 p-4" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredNews.map((item) => {
                const isFav = favorites.newsIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-[#0D1117] border border-zinc-800/90 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                        <span className="truncate">
                          <span className="text-[#00FF87] font-medium">{item.source}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono-tabular">{formatTime(item.publishedAt)}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleFavoriteNews(item.id)}
                          aria-label="Bookmark article"
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-[#00FF87] cursor-pointer shrink-0"
                        >
                          <Bookmark
                            className={`w-4 h-4 ${
                              isFav ? 'text-[#00FF87] fill-[#00FF87]' : ''
                            }`}
                          />
                        </button>
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-white leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-zinc-400 line-clamp-2">{item.snippet}</p>
                    </div>
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3 rounded-xl bg-[#131A24] border border-zinc-800 hover:border-[#00C2FF] text-xs font-semibold text-[#00C2FF] inline-flex items-center justify-center gap-1.5 self-start"
                    >
                      <span>Read Full Update</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 3. REAL GAMING VIDEOS & SHORTS (OFFICIAL YOUTUBE RSS FEEDS) */}
      {subTab === 'videos' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  ['all', 'All Videos'],
                  ['shorts', 'Shorts'],
                  ['freefire', 'Free Fire'],
                  ['esports', 'FF Esports'],
                  ['pubg', 'PUBG Mobile'],
                  ['codm', 'COD Mobile'],
                ] as const
              ).map(([ch, label]) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setVideoFilter(ch)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    videoFilter === ch
                      ? 'bg-[#00C2FF] text-[#05070A] font-bold'
                      : 'bg-[#0D1117] border border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-xs text-zinc-400">
              {videosFetchedAt && (
                <span className="font-mono-tabular">Synced {formatTime(videosFetchedAt)}</span>
              )}
              <button
                type="button"
                onClick={() => onRefreshVideos('all')}
                disabled={videosLoading}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#0D1117] border border-zinc-800 hover:border-[#00FF87] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${videosLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {videosError && videos.length === 0 ? (
            <div className="rounded-2xl bg-[#0D1117] border border-zinc-800 p-6 text-center space-y-3">
              <div className="text-sm font-bold text-white">Live Videos Feed Unavailable</div>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">{videosError}</p>
              <button
                type="button"
                onClick={() => onRefreshVideos('all')}
                className="min-h-[44px] px-5 rounded-xl bg-[#00FF87] text-[#05070A] text-xs font-bold cursor-pointer"
              >
                Retry Video Sync
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredVideos.map((v) => {
                const isFav = favorites.videoIds.includes(v.id);
                return (
                  <div
                    key={v.id}
                    className="rounded-2xl bg-[#0D1117] border border-zinc-800/90 overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-video bg-[#080B10] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setActiveVideo(v)}
                          className="block w-full h-full cursor-pointer group"
                          aria-label={`Play ${v.title}`}
                        >
                          <img
                            src={v.thumbnail}
                            alt={v.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-center justify-center">
                            <div className="w-12 h-12 rounded-full bg-[#00FF87] text-[#05070A] flex items-center justify-center shadow-lg">
                              <Play className="w-5 h-5 fill-current ml-0.5" />
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleFavoriteVideo(v.id)}
                          aria-label="Favorite video"
                          className="absolute top-2.5 right-2.5 min-w-[38px] min-h-[38px] rounded-xl bg-black/65 backdrop-blur-sm flex items-center justify-center cursor-pointer"
                        >
                          <Bookmark
                            className={`w-4 h-4 ${
                              isFav ? 'text-[#00FF87] fill-[#00FF87]' : 'text-zinc-200'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="p-4 space-y-1.5">
                        <div className="flex items-center gap-2 text-xs text-zinc-400">
                          <span className="text-[#00C2FF] font-medium truncate">{v.channel}</span>
                          {v.isShort && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#00FF87] font-semibold">Short</span>
                            </>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-white line-clamp-2 leading-snug">
                          {v.title}
                        </h3>
                      </div>
                    </div>

                    <div className="px-4 pb-4 flex items-center justify-between text-xs text-zinc-400">
                      <span className="font-mono-tabular">
                        {formatTime(v.publishedAt)}
                        {v.views ? ` · ${(v.views / 1000).toFixed(1)}K views` : ''}
                      </span>
                      <a
                        href={v.watchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#00C2FF] hover:underline flex items-center gap-1"
                      >
                        <span>YouTube</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. TOURNAMENT INFORMATION (OFFICIAL PORTALS + LIVE ESPORTS WIRE) */}
      {subTab === 'tournaments' && (
        <div className="space-y-6">
          {/* Official Tournament Portals */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {OFFICIAL_TOURNAMENT_PORTALS.map((portal) => (
              <a
                key={portal.id}
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-2xl bg-[#0D1117] border border-zinc-800 hover:border-[#00FF87]/70 p-4 flex items-start justify-between gap-3 transition-colors"
              >
                <div className="space-y-1">
                  <div className="text-xs font-medium text-[#00FF87]">{portal.game}</div>
                  <h3 className="text-sm font-bold text-white">{portal.name}</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">{portal.desc}</p>
                </div>
                <ExternalLink className="w-4 h-4 text-[#00C2FF] shrink-0 mt-1" />
              </a>
            ))}
          </div>

          {/* Live Tournament Feed */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Live Esports & Tournament Wire</h2>
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                {tournamentsFetchedAt && (
                  <span className="font-mono-tabular">{formatTime(tournamentsFetchedAt)}</span>
                )}
                <button
                  type="button"
                  onClick={onRefreshTournaments}
                  disabled={tournamentsLoading}
                  className="min-h-[40px] px-3 rounded-xl bg-[#0D1117] border border-zinc-800 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${tournamentsLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {tournamentsError && tournaments.length === 0 ? (
              <div className="rounded-2xl bg-[#0D1117] border border-zinc-800 p-5 text-xs text-zinc-400">
                {tournamentsError}
              </div>
            ) : (
              <div className="divide-y divide-zinc-800/80 rounded-2xl bg-[#0D1117] border border-zinc-800 overflow-hidden">
                {filteredTournaments.map((t) => (
                  <a
                    key={t.id}
                    href={t.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#111722] transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs text-zinc-400">
                        <span className="text-[#00C2FF] font-semibold">{t.game}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{t.source}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono-tabular">{formatTime(t.publishedAt)}</span>
                      </div>
                      <div className="text-sm font-bold text-white leading-snug">{t.title}</div>
                    </div>
                    <ExternalLink className="w-4 h-4 text-zinc-400 shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. GAMING WALLPAPERS (SAVE TO ANDROID GALLERY / DOWNLOAD) */}
      {subTab === 'wallpapers' && (
        <div className="space-y-4">
          {wpStatus && (
            <div className="px-4 py-2.5 rounded-xl bg-[#0A1813] border border-[#00FF87]/50 text-xs font-medium text-[#00FF87] flex items-center gap-2">
              <Check className="w-4 h-4" />
              <span>{wpStatus}</span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {filteredWallpapers.map((wp) => {
              const isFav = favorites.wallpaperIds.includes(wp.id);
              const busy = savingWpId === wp.id;
              return (
                <div
                  key={wp.id}
                  className="rounded-2xl bg-[#0D1117] border border-zinc-800/90 overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-[9/14] bg-[#080B10] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setActiveWallpaper(wp)}
                      className="block w-full h-full cursor-pointer"
                    >
                      <img
                        src={wp.imageUrl}
                        alt={wp.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavoriteWallpaper(wp.id)}
                      aria-label="Favorite wallpaper"
                      className="absolute top-2 right-2 min-w-[36px] min-h-[36px] rounded-xl bg-black/60 backdrop-blur-sm flex items-center justify-center cursor-pointer"
                    >
                      <Bookmark
                        className={`w-4 h-4 ${
                          isFav ? 'text-[#00FF87] fill-[#00FF87]' : 'text-zinc-200'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="p-3 space-y-2.5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-xs font-bold text-white truncate">{wp.title}</div>
                      <div className="text-[11px] text-zinc-400 font-mono-tabular">
                        {wp.category} · {wp.resolution}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSaveWallpaper(wp)}
                      className="min-h-[40px] w-full rounded-xl bg-[#131A24] border border-zinc-800 hover:border-[#00FF87] text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5 text-[#00FF87]" />
                      <span>{busy ? 'Saving...' : 'Save Wallpaper'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Video Player Modal */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-[#0D1117] border border-zinc-800 overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-[#00C2FF] font-medium truncate">
                  {activeVideo.channel}
                </div>
                <div className="text-sm font-bold text-white truncate">{activeVideo.title}</div>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label="Close video player"
                className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`${activeVideo.embedUrl}?autoplay=1`}
                title={activeVideo.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <div className="px-4 py-3 border-t border-zinc-800 flex items-center justify-between text-xs">
              <span className="text-zinc-400">Official YouTube stream</span>
              <a
                href={activeVideo.watchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 rounded-xl bg-[#00FF87] text-[#05070A] font-bold flex items-center gap-1.5"
              >
                <span>Open in YouTube</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Wallpaper Modal */}
      {activeWallpaper && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0D1117] border border-zinc-800 overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-white">{activeWallpaper.title}</div>
                <div className="text-xs text-zinc-400 font-mono-tabular">
                  {activeWallpaper.resolution}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveWallpaper(null)}
                className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[65vh] bg-[#05070A] flex items-center justify-center overflow-hidden">
              <img
                src={activeWallpaper.imageUrl}
                alt={activeWallpaper.title}
                referrerPolicy="no-referrer"
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
            <div className="p-4 flex gap-2">
              <button
                type="button"
                onClick={() => handleSaveWallpaper(activeWallpaper)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#00FF87] text-[#05070A] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Save to Gallery</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleFavoriteWallpaper(activeWallpaper.id)}
                className="min-h-[44px] px-4 rounded-xl bg-[#131A24] border border-zinc-800 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Bookmark
                  className={`w-4 h-4 ${
                    favorites.wallpaperIds.includes(activeWallpaper.id)
                      ? 'text-[#00FF87] fill-[#00FF87]'
                      : ''
                  }`}
                />
                <span>Favorite</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
