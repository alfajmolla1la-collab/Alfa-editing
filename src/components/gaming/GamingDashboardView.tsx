import React, { useMemo } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Crosshair,
  Download,
  ExternalLink,
  Flame,
  Gamepad2,
  Gauge,
  LayoutGrid,
  Newspaper,
  Play,
  RefreshCw,
  Search,
  Trophy,
  Video,
} from 'lucide-react';
import {
  DEFAULT_HUD_PRESETS,
  GAME_LIBRARY,
  GAMING_GUIDES,
} from '../../data/gamingData';
import {
  ArenaSubTabId,
  CustomHudLayout,
  GamerProfile,
  GuidesSubTabId,
  LiveNewsItem,
  LiveVideoItem,
  SensitivityPreset,
  StudioSubTabId,
  TournamentItem,
} from '../../types/gaming';

interface GamingDashboardViewProps {
  profile: GamerProfile;
  searchQuery: string;
  savedSensitivities: SensitivityPreset[];
  savedHuds: CustomHudLayout[];
  news: LiveNewsItem[];
  newsLoading: boolean;
  newsError: string | null;
  onRefreshNews: () => void;
  videos: LiveVideoItem[];
  videosLoading: boolean;
  videosError: string | null;
  onRefreshVideos: () => void;
  tournaments: TournamentItem[];
  onOpenGuides: (subTab?: GuidesSubTabId) => void;
  onOpenStudio: (subTab: StudioSubTabId) => void;
  onOpenArena: (subTab: ArenaSubTabId) => void;
  onPlayVideo: (video: LiveVideoItem) => void;
}

export const GamingDashboardView: React.FC<GamingDashboardViewProps> = ({
  profile,
  searchQuery,
  savedSensitivities,
  savedHuds,
  news,
  newsLoading,
  newsError,
  onRefreshNews,
  videos,
  videosLoading,
  videosError,
  onRefreshVideos,
  tournaments,
  onOpenGuides,
  onOpenStudio,
  onOpenArena,
  onPlayVideo,
}) => {
  const q = searchQuery.trim().toLowerCase();

  const featuredGames = useMemo(
    () => GAME_LIBRARY.filter((g) => g.featured).slice(0, 4),
    []
  );

  const popularGames = useMemo(() => GAME_LIBRARY.slice(0, 6), []);

  const searchResults = useMemo(() => {
    if (!q) return null;
    return {
      guides: GAMING_GUIDES.filter(
        (g) =>
          g.title.toLowerCase().includes(q) ||
          g.summary.toLowerCase().includes(q) ||
          g.gameTag.toLowerCase().includes(q)
      ),
      games: GAME_LIBRARY.filter(
        (g) =>
          g.title.toLowerCase().includes(q) ||
          g.genre.toLowerCase().includes(q) ||
          g.developer.toLowerCase().includes(q)
      ),
      news: news.filter(
        (n) =>
          n.title.toLowerCase().includes(q) || n.source.toLowerCase().includes(q)
      ),
      videos: videos.filter(
        (v) =>
          v.title.toLowerCase().includes(q) || v.channel.toLowerCase().includes(q)
      ),
    };
  }, [q, news, videos]);

  const activeSens = savedSensitivities[0];
  const activeHud = savedHuds[0] || DEFAULT_HUD_PRESETS[2];

  const formatShortDate = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  return (
    <div className="space-y-8">
      {/* Live Search Overlay Strip when Search has text */}
      {searchResults && (
        <section className="rounded-2xl bg-[#0D1117] border border-[#00C2FF]/45 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Search className="w-4 h-4 text-[#00C2FF]" />
              <span>Results for &ldquo;{searchQuery.trim()}&rdquo;</span>
            </div>
            <span className="text-xs font-mono-tabular text-zinc-400">
              {searchResults.guides.length +
                searchResults.games.length +
                searchResults.news.length +
                searchResults.videos.length}{' '}
              matches
            </span>
          </div>

          {searchResults.guides.length === 0 &&
          searchResults.games.length === 0 &&
          searchResults.news.length === 0 &&
          searchResults.videos.length === 0 ? (
            <p className="text-xs text-zinc-400">
              No matching guides, games, videos, or news updates found. Try &ldquo;Free Fire&rdquo;, &ldquo;DPI&rdquo;, &ldquo;Headshot&rdquo;, or &ldquo;BGMI&rdquo;.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {searchResults.guides.slice(0, 3).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onOpenGuides(g.category === 'fps' ? 'freefire' : g.category)}
                  className="p-3.5 rounded-xl bg-[#080B10] border border-zinc-800 hover:border-[#00FF87] text-left cursor-pointer"
                >
                  <div className="text-[11px] font-semibold text-[#00FF87]">
                    Guide · {g.gameTag}
                  </div>
                  <div className="text-sm font-bold text-white mt-0.5">{g.title}</div>
                </button>
              ))}
              {searchResults.games.slice(0, 3).map((gm) => (
                <button
                  key={gm.id}
                  type="button"
                  onClick={() => onOpenArena('games')}
                  className="p-3.5 rounded-xl bg-[#080B10] border border-zinc-800 hover:border-[#00C2FF] text-left cursor-pointer"
                >
                  <div className="text-[11px] font-semibold text-[#00C2FF]">
                    Game · {gm.minRam} · {gm.maxFps}
                  </div>
                  <div className="text-sm font-bold text-white mt-0.5">{gm.title}</div>
                </button>
              ))}
              {searchResults.news.slice(0, 2).map((n) => (
                <a
                  key={n.id}
                  href={n.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3.5 rounded-xl bg-[#080B10] border border-zinc-800 hover:border-[#00FF87] text-left"
                >
                  <div className="text-[11px] font-semibold text-zinc-400">
                    News · {n.source}
                  </div>
                  <div className="text-sm font-bold text-white mt-0.5 line-clamp-1">{n.title}</div>
                </a>
              ))}
              {searchResults.videos.slice(0, 2).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onPlayVideo(v)}
                  className="p-3.5 rounded-xl bg-[#080B10] border border-zinc-800 hover:border-[#00C2FF] text-left cursor-pointer"
                >
                  <div className="text-[11px] font-semibold text-[#00C2FF]">
                    Video · {v.channel}
                  </div>
                  <div className="text-sm font-bold text-white mt-0.5 line-clamp-1">{v.title}</div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Hero Focal Arena Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-zinc-800/90 bg-[#0D1117]">
        <img
          src="/assets/gaming/hero-arena.jpg"
          alt="ALFA Gaming Hub Competitive Arena"
          className="absolute inset-0 w-full h-full object-cover opacity-50"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(5,7,10,0.96) 0%, rgba(5,7,10,0.82) 52%, rgba(5,7,10,0.35) 100%)',
          }}
        />
        <div className="relative z-10 p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-xl space-y-3">
            <p className="text-xs font-semibold text-[#00FF87] tracking-wide">
              Welcome back, {profile.ign} · {profile.favoriteGame}
            </p>
            <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight leading-[1.12]">
              Calibrate One-Tap Aim, Custom HUDs &amp; 120 FPS Stability
            </h1>
            <p className="text-sm text-zinc-300 leading-relaxed max-w-lg">
              Dial in Free Fire MAX sensitivity curves, safe Android DPI targets, 4-finger claw layouts, and live esports coverage in one tactical workspace.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenStudio('sensitivity')}
                className="min-h-[46px] px-5 rounded-xl bg-[#00FF87] hover:bg-[#24ff99] text-[#05070A] text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Crosshair className="w-4 h-4" />
                <span>Launch Sensitivity Studio</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenStudio('hud')}
                className="min-h-[46px] px-4 rounded-xl bg-[#0D1117]/90 border border-zinc-700 hover:border-[#00C2FF] text-sm font-semibold text-white flex items-center gap-2 cursor-pointer transition-colors"
              >
                <LayoutGrid className="w-4 h-4 text-[#00C2FF]" />
                <span>HUD Studio</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 sm:gap-6 pt-4 lg:pt-0 border-t lg:border-t-0 border-zinc-800/80 text-left lg:text-right">
            <div>
              <div className="text-xs text-zinc-400">Guides</div>
              <div className="text-lg sm:text-xl font-bold font-mono-tabular text-white">
                {GAMING_GUIDES.length} Playbooks
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Live Wire</div>
              <div className="text-lg sm:text-xl font-bold font-mono-tabular text-[#00FF87]">
                {news.length + videos.length} Feeds
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Saved</div>
              <div className="text-lg sm:text-xl font-bold font-mono-tabular text-[#00C2FF]">
                {savedSensitivities.length + savedHuds.length} Setups
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sensitivity Studio & HUD Studio Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#0D1117] border border-zinc-800/90 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#00FF87]">
                <Crosshair className="w-4 h-4" />
                <span>Sensitivity Studio</span>
              </div>
              <h2 className="text-lg font-bold text-white">
                {activeSens ? activeSens.name : 'One-Tap Headshot & DPI Calculator'}
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {activeSens
                  ? `${activeSens.game} · General ${activeSens.general} · Red Dot ${activeSens.redDot} · ${activeSens.dpi} DPI`
                  : 'Compute exact General, Red Dot, 2x/4x Scope, Sniper, and Fire Button percentages for your RAM, Hz, and DPI.'}
              </p>
            </div>
            <div className="text-right font-mono-tabular shrink-0">
              <div className="text-[11px] text-zinc-400">Scale</div>
              <div className="text-base font-bold text-[#00FF87]">
                0–{activeSens?.scaleMode ?? 200}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-zinc-800/80">
            <span className="text-xs text-zinc-400 font-mono-tabular">
              {savedSensitivities.length} saved presets
            </span>
            <button
              type="button"
              onClick={() => onOpenStudio('sensitivity')}
              className="min-h-[40px] px-4 rounded-xl bg-[#131A24] border border-zinc-800 hover:border-[#00FF87] text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <span>Open Calculator</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#00FF87]" />
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0D1117] border border-zinc-800/90 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#00C2FF]">
                <LayoutGrid className="w-4 h-4" />
                <span>HUD Studio</span>
              </div>
              <h2 className="text-lg font-bold text-white">{activeHud.name}</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Interactive drag-and-drop claw layout editor for 2-finger, 3-finger fast gloo, and 4-finger tournament setups.
              </p>
            </div>
            <div className="text-right font-mono-tabular shrink-0">
              <div className="text-[11px] text-zinc-400">Layout</div>
              <div className="text-base font-bold text-[#00C2FF]">{activeHud.fingers}</div>
            </div>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-zinc-800/80">
            <span className="text-xs text-zinc-400 font-mono-tabular">
              {activeHud.buttons.length} mapped controls
            </span>
            <button
              type="button"
              onClick={() => onOpenStudio('hud')}
              className="min-h-[40px] px-4 rounded-xl bg-[#131A24] border border-zinc-800 hover:border-[#00C2FF] text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <span>Customize HUD</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#00C2FF]" />
            </button>
          </div>
        </div>
      </section>

      {/* Featured Games */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white">Featured Games</h2>
            <p className="text-xs text-zinc-400">Official store links &amp; competitive frame targets</p>
          </div>
          <button
            type="button"
            onClick={() => onOpenArena('games')}
            className="text-xs font-semibold text-[#00C2FF] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>All Games</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {featuredGames.map((game) => (
            <div
              key={game.id}
              className="rounded-2xl bg-[#0D1117] border border-zinc-800/90 p-4 flex flex-col justify-between gap-3"
              style={{
                backgroundImage: `linear-gradient(155deg, ${game.accentFrom}16 0%, #0D1117 55%)`,
              }}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono-tabular text-zinc-400">
                  <span>{game.minRam}</span>
                  <span className="text-[#00FF87] font-semibold">{game.maxFps}</span>
                </div>
                <h3 className="text-base font-bold text-white">{game.title}</h3>
                <p className="text-xs text-zinc-400 line-clamp-2">{game.summary}</p>
              </div>
              <a
                href={game.playStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3 rounded-xl bg-[#131A24] border border-zinc-800 hover:border-[#00FF87] text-xs font-bold text-white flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#00FF87]" />
                <span>Official Play Store</span>
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* Trending Gaming Guides */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white">Trending Gaming Guides</h2>
            <p className="text-xs text-zinc-400">One-tap headshots, safe DPI tuning, and device FPS checklists</p>
          </div>
          <button
            type="button"
            onClick={() => onOpenGuides('all')}
            className="text-xs font-semibold text-[#00FF87] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Explore Guides</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {GAMING_GUIDES.slice(0, 3).map((guide) => (
            <button
              key={guide.id}
              type="button"
              onClick={() =>
                onOpenGuides(guide.category === 'fps' ? 'freefire' : guide.category)
              }
              className="rounded-2xl bg-[#0D1117] border border-zinc-800/90 hover:border-[#00FF87]/65 p-4 text-left space-y-2 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Flame className="w-3.5 h-3.5 text-[#00FF87]" />
                <span className="text-[#00C2FF] font-semibold">{guide.gameTag}</span>
                <span aria-hidden="true">·</span>
                <span>{guide.difficulty}</span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white leading-snug">
                {guide.title}
              </h3>
              <p className="text-xs text-zinc-400 line-clamp-2">{guide.summary}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Gaming News + Tournaments Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Newspaper className="w-4 h-4 text-[#00FF87]" />
              <h2 className="text-lg font-bold text-white">Gaming News</h2>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onRefreshNews}
                disabled={newsLoading}
                className="text-xs text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${newsLoading ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenArena('news')}
                className="text-xs font-semibold text-[#00C2FF] hover:underline cursor-pointer"
              >
                View All
              </button>
            </div>
          </div>

          {newsError && news.length === 0 ? (
            <div className="rounded-2xl bg-[#0D1117] border border-zinc-800 p-5 text-xs text-zinc-400 space-y-2">
              <div>{newsError}</div>
              <button
                type="button"
                onClick={onRefreshNews}
                className="min-h-[38px] px-4 rounded-xl bg-[#00FF87] text-[#05070A] font-bold cursor-pointer"
              >
                Retry Live News
              </button>
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/80 rounded-2xl bg-[#0D1117] border border-zinc-800 overflow-hidden">
              {news.slice(0, 4).map((item) => (
                <a
                  key={item.id}
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-4 flex items-start justify-between gap-3 hover:bg-[#111722] transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs text-zinc-400">
                      <span className="text-[#00FF87] font-medium">{item.source}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-tabular">{formatShortDate(item.publishedAt)}</span>
                    </div>
                    <div className="text-sm font-bold text-white leading-snug line-clamp-2">
                      {item.title}
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-zinc-500 shrink-0 mt-1" />
                </a>
              ))}
              {news.length === 0 && (
                <div className="p-5 text-xs text-zinc-400">Loading latest Free Fire &amp; mobile gaming updates...</div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#00C2FF]" />
              <h2 className="text-lg font-bold text-white">Esports &amp; GFX Tools</h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenArena('tournaments')}
              className="text-xs font-semibold text-[#00C2FF] hover:underline cursor-pointer"
            >
              Tournaments
            </button>
          </div>

          <div className="rounded-2xl bg-[#0D1117] border border-zinc-800 p-4 space-y-3">
            <button
              type="button"
              onClick={() => onOpenStudio('optimizer')}
              className="w-full p-3.5 rounded-xl bg-[#080B10] border border-zinc-800 hover:border-[#00FF87] flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 text-left">
                <Gauge className="w-5 h-5 text-[#00FF87] shrink-0" />
                <div>
                  <div className="text-sm font-bold text-white">Graphics &amp; FPS Optimizer</div>
                  <div className="text-xs text-zinc-400">Hardware scan &amp; 2GB–16GB presets</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </button>

            <button
              type="button"
              onClick={() => onOpenArena('wallpapers')}
              className="w-full p-3.5 rounded-xl bg-[#080B10] border border-zinc-800 hover:border-[#00C2FF] flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 text-left">
                <Gamepad2 className="w-5 h-5 text-[#00C2FF] shrink-0" />
                <div>
                  <div className="text-sm font-bold text-white">AMOLED Gaming Wallpapers</div>
                  <div className="text-xs text-zinc-400">Save directly to Android Gallery</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </button>

            {tournaments.slice(0, 2).map((t) => (
              <a
                key={t.id}
                href={t.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-3.5 rounded-xl bg-[#080B10] border border-zinc-800 hover:border-zinc-700"
              >
                <div className="text-[11px] font-semibold text-[#00C2FF]">{t.game}</div>
                <div className="text-xs font-bold text-white mt-0.5 line-clamp-2">{t.title}</div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Gaming Videos */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Video className="w-4 h-4 text-[#00FF87]" />
            <h2 className="text-lg sm:text-xl font-bold text-white">Official Gaming Videos &amp; Shorts</h2>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onRefreshVideos}
              disabled={videosLoading}
              className="text-xs text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${videosLoading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenArena('videos')}
              className="text-xs font-semibold text-[#00FF87] hover:underline cursor-pointer"
            >
              All Videos
            </button>
          </div>
        </div>

        {videosError && videos.length === 0 ? (
          <div className="rounded-2xl bg-[#0D1117] border border-zinc-800 p-5 text-xs text-zinc-400 flex items-center justify-between gap-3">
            <span>{videosError}</span>
            <button
              type="button"
              onClick={onRefreshVideos}
              className="min-h-[38px] px-4 rounded-xl bg-[#00FF87] text-[#05070A] font-bold cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {videos.slice(0, 4).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onPlayVideo(v)}
                className="rounded-2xl bg-[#0D1117] border border-zinc-800/90 hover:border-[#00C2FF] overflow-hidden text-left cursor-pointer group transition-colors"
              >
                <div className="relative aspect-video bg-[#080B10] overflow-hidden">
                  <img
                    src={v.thumbnail}
                    alt={v.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  />
                  <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                    <div className="w-10 h-10 rounded-full bg-[#00FF87] text-[#05070A] flex items-center justify-center">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  </div>
                </div>
                <div className="p-3.5 space-y-1">
                  <div className="text-[11px] font-medium text-[#00C2FF] truncate">
                    {v.channel}
                    {v.isShort ? ' · Short' : ''}
                  </div>
                  <div className="text-xs font-bold text-white line-clamp-2 leading-snug">
                    {v.title}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Popular Games Row */}
      <section className="space-y-3.5 pb-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Popular Games Directory</h2>
          <button
            type="button"
            onClick={() => onOpenArena('games')}
            className="text-xs font-semibold text-[#00C2FF] hover:underline cursor-pointer"
          >
            Browse Library
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {popularGames.map((g) => (
            <div
              key={g.id}
              className="p-4 rounded-2xl bg-[#0D1117] border border-zinc-800/90 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">{g.title}</div>
                <div className="text-xs text-zinc-400 font-mono-tabular truncate">
                  {g.minRam} · {g.downloadSize} · <span className="text-[#00FF87]">{g.maxFps}</span>
                </div>
              </div>
              <a
                href={g.playStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 rounded-xl bg-[#131A24] border border-zinc-800 hover:border-[#00FF87] text-xs font-semibold text-white flex items-center gap-1 shrink-0"
              >
                <span>Get</span>
                <ExternalLink className="w-3 h-3 text-[#00C2FF]" />
              </a>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
