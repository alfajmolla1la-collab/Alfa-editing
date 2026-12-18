import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Compass,
  Crosshair,
  ExternalLink,
  Gamepad2,
  Home,
  Search,
  User,
  X,
} from 'lucide-react';
import { ArenaLibraryView } from './components/gaming/ArenaLibraryView';
import { GamingDashboardView } from './components/gaming/GamingDashboardView';
import { GamingGuidesView } from './components/gaming/GamingGuidesView';
import { ProfileFavoritesView } from './components/gaming/ProfileFavoritesView';
import { StudiosView } from './components/gaming/StudiosView';
import {
  fetchLiveGamingNews,
  fetchLiveGamingVideos,
  fetchLiveTournaments,
} from './services/gamingApi';
import {
  deleteHudLayout,
  deleteSensitivityPreset,
  getGamingFavorites,
  getGamingProfile,
  getSavedHudLayouts,
  getSavedSensitivities,
  saveGamingFavorites,
  saveGamingProfile,
  saveHudLayout,
  saveSensitivityPreset,
} from './services/storage';
import {
  ArenaSubTabId,
  CustomHudLayout,
  GamerProfile,
  GamingFavorites,
  GamingTabId,
  GuidesSubTabId,
  LiveNewsItem,
  LiveVideoItem,
  SensitivityPreset,
  StudioSubTabId,
  TournamentItem,
} from './types/gaming';

const INITIAL_PROFILE: GamerProfile = {
  uid: 'FF-ALFA-001',
  ign: 'ALFA_PLAYER',
  email: '',
  favoriteGame: 'Free Fire MAX',
  region: 'Global',
  deviceModel: 'Android Gaming Device',
  ramGb: 8,
  refreshRateHz: 120,
  tierRank: 'Heroic',
  signedIn: false,
  updatedAt: Date.now(),
};

const INITIAL_FAVORITES: GamingFavorites = {
  guideIds: ['guide-one-tap-m1887'],
  gameIds: ['game-freefire-max'],
  sensitivityIds: [],
  hudIds: ['hud-4-finger-pro'],
  wallpaperIds: ['wp-cyber-striker'],
  newsIds: [],
  videoIds: [],
};

const NAV_ITEMS: Array<{
  id: GamingTabId;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'guides', label: 'Guides', icon: BookOpen },
  { id: 'studios', label: 'Studios', icon: Crosshair },
  { id: 'arena', label: 'Arena', icon: Compass },
  { id: 'profile', label: 'Profile', icon: User },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<GamingTabId>('dashboard');
  const [guidesSubTab, setGuidesSubTab] = useState<GuidesSubTabId>('all');
  const [studioSubTab, setStudioSubTab] = useState<StudioSubTabId>('sensitivity');
  const [arenaSubTab, setArenaSubTab] = useState<ArenaSubTabId>('games');
  const [navVersion, setNavVersion] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const [profile, setProfile] = useState<GamerProfile>(INITIAL_PROFILE);
  const [favorites, setFavorites] = useState<GamingFavorites>(INITIAL_FAVORITES);
  const [savedSensitivities, setSavedSensitivities] = useState<SensitivityPreset[]>([]);
  const [savedHuds, setSavedHuds] = useState<CustomHudLayout[]>([]);

  const [news, setNews] = useState<LiveNewsItem[]>([]);
  const [newsFetchedAt, setNewsFetchedAt] = useState<number | null>(null);
  const [newsLoading, setNewsLoading] = useState(true);
  const [newsError, setNewsError] = useState<string | null>(null);

  const [videos, setVideos] = useState<LiveVideoItem[]>([]);
  const [videosFetchedAt, setVideosFetchedAt] = useState<number | null>(null);
  const [videosLoading, setVideosLoading] = useState(true);
  const [videosError, setVideosError] = useState<string | null>(null);

  const [tournaments, setTournaments] = useState<TournamentItem[]>([]);
  const [tournamentsFetchedAt, setTournamentsFetchedAt] = useState<number | null>(null);
  const [tournamentsLoading, setTournamentsLoading] = useState(true);
  const [tournamentsError, setTournamentsError] = useState<string | null>(null);

  const [dashboardModalVideo, setDashboardModalVideo] = useState<LiveVideoItem | null>(null);

  const loadNews = useCallback(
    async (category: 'all' | 'freefire' | 'mobile' | 'esports' = 'all', force = false) => {
      setNewsLoading(true);
      const res = await fetchLiveGamingNews(category, force);
      setNews(res.items);
      setNewsFetchedAt(res.fetchedAt);
      setNewsError(res.error);
      setNewsLoading(false);
    },
    []
  );

  const loadVideos = useCallback(
    async (channel: 'all' | 'freefire' | 'esports' | 'pubg' | 'codm' = 'all', force = false) => {
      setVideosLoading(true);
      const res = await fetchLiveGamingVideos(channel, force);
      setVideos(res.items);
      setVideosFetchedAt(res.fetchedAt);
      setVideosError(res.error);
      setVideosLoading(false);
    },
    []
  );

  const loadTournaments = useCallback(async (force = false) => {
    setTournamentsLoading(true);
    const res = await fetchLiveTournaments(force);
    setTournaments(res.items);
    setTournamentsFetchedAt(res.fetchedAt);
    setTournamentsError(res.error);
    setTournamentsLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [p, favs, sens, huds] = await Promise.all([
          getGamingProfile(),
          getGamingFavorites(),
          getSavedSensitivities(),
          getSavedHudLayouts(),
        ]);
        if (!active) return;
        setProfile(p);
        setFavorites(favs);
        setSavedSensitivities(sens);
        setSavedHuds(huds);
      } catch (e) {
        console.error('Failed to hydrate gaming profile data:', e);
      }
    })();

    loadNews('all');
    loadVideos('all');
    loadTournaments();

    return () => {
      active = false;
    };
  }, [loadNews, loadVideos, loadTournaments]);

  const toggleFavoriteKey = useCallback(
    async (key: keyof GamingFavorites, id: string) => {
      setFavorites((prev) => {
        const list = prev[key];
        const exists = list.includes(id);
        const next: GamingFavorites = {
          ...prev,
          [key]: exists ? list.filter((x) => x !== id) : [id, ...list],
        };
        saveGamingFavorites(next).catch(() => {});
        return next;
      });
    },
    []
  );

  const handleSaveProfile = useCallback(async (next: GamerProfile) => {
    setProfile(next);
    await saveGamingProfile(next);
  }, []);

  const handleSaveSensitivity = useCallback(async (preset: SensitivityPreset) => {
    const updated = await saveSensitivityPreset(preset);
    setSavedSensitivities(updated);
  }, []);

  const handleDeleteSensitivity = useCallback(async (id: string) => {
    const updated = await deleteSensitivityPreset(id);
    setSavedSensitivities(updated);
  }, []);

  const handleSaveHud = useCallback(async (layout: CustomHudLayout) => {
    const updated = await saveHudLayout(layout);
    setSavedHuds(updated);
  }, []);

  const handleDeleteHud = useCallback(async (id: string) => {
    const updated = await deleteHudLayout(id);
    setSavedHuds(updated);
  }, []);

  const openGuides = useCallback((sub: GuidesSubTabId = 'all') => {
    setGuidesSubTab(sub);
    setNavVersion((v) => v + 1);
    setActiveTab('guides');
  }, []);

  const openStudio = useCallback((sub: StudioSubTabId) => {
    setStudioSubTab(sub);
    setNavVersion((v) => v + 1);
    setActiveTab('studios');
  }, []);

  const openArena = useCallback((sub: ArenaSubTabId) => {
    setArenaSubTab(sub);
    setNavVersion((v) => v + 1);
    setActiveTab('arena');
  }, []);

  return (
    <div className="min-h-screen bg-[#05070A] text-zinc-100 flex flex-col">
      {/* 3-Zone Top Header */}
      <header className="sticky top-0 z-40 h-14 bg-[#05070A]/92 backdrop-blur-md border-b border-zinc-800/80 px-3 sm:px-6 flex items-center justify-between gap-3">
        {/* Zone 1: Brand Logo & Title */}
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className="flex items-center gap-2.5 shrink-0 cursor-pointer"
        >
          <img
            src="/assets/gaming/alfa-logo.png"
            alt="ALFA GAMING HUB"
            className="w-8 h-8 rounded-lg object-cover border border-[#00FF87]/40"
          />
          <div className="text-left leading-tight">
            <div className="text-sm font-bold text-white tracking-tight">ALFA GAMING HUB</div>
            <div className="hidden sm:block text-[11px] text-[#00FF87] font-medium">
              Tactical Companion
            </div>
          </div>
        </button>

        {/* Zone 2: Desktop Search Input */}
        <div className="hidden md:flex flex-1 max-w-md relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search guides, DPI, games, news, videos..."
            className="w-full h-10 pl-10 pr-8 rounded-xl bg-[#0D1117] border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:border-[#00FF87] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Zone 3: Mobile Search Trigger + Gamer Profile CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileSearchOpen((s) => !s)}
            aria-label="Search gaming hub"
            className="md:hidden min-w-[40px] min-h-[40px] rounded-xl bg-[#0D1117] border border-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer"
          >
            {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0D1117] border border-zinc-800 hover:border-[#00FF87] text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
          >
            <Gamepad2 className="w-3.5 h-3.5 text-[#00FF87]" />
            <span className="max-w-[110px] truncate">{profile.ign}</span>
          </button>
        </div>
      </header>

      {/* Collapsible Mobile Search Drawer */}
      {mobileSearchOpen && (
        <div className="md:hidden bg-[#080B10] border-b border-zinc-800 px-3 py-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search guides, DPI, games, news..."
              className="w-full h-10 pl-9 pr-8 rounded-xl bg-[#0D1117] border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:border-[#00FF87] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear mobile search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Body Layout: Desktop Left Rail + Main Viewport */}
      <div className="flex-1 flex max-w-[1440px] w-full mx-auto">
        <aside className="hidden lg:flex flex-col justify-between w-56 shrink-0 border-r border-zinc-800/80 p-4 sticky top-14 h-[calc(100vh-3.5rem)]">
          <nav className="space-y-1" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm font-semibold flex items-center gap-3 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#00FF87]/12 text-[#00FF87] border border-[#00FF87]/40'
                      : 'text-zinc-400 hover:text-white hover:bg-[#0D1117]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="rounded-2xl bg-[#0D1117] border border-zinc-800/90 p-3.5 space-y-2">
            <div className="text-xs font-bold text-white truncate">{profile.favoriteGame}</div>
            <div className="text-[11px] font-mono-tabular text-zinc-400">
              {profile.ramGb} GB · {profile.refreshRateHz}Hz · {profile.tierRank}
            </div>
            <button
              type="button"
              onClick={() => openStudio('optimizer')}
              className="w-full min-h-[36px] rounded-lg bg-[#131A24] border border-zinc-800 hover:border-[#00C2FF] text-xs font-semibold text-[#00C2FF] cursor-pointer"
            >
              FPS Optimizer
            </button>
          </div>
        </aside>

        {/* Main Scrolling Content */}
        <main className="flex-1 min-w-0 px-3.5 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-10">
          {activeTab === 'dashboard' && (
            <GamingDashboardView
              profile={profile}
              searchQuery={searchQuery}
              savedSensitivities={savedSensitivities}
              savedHuds={savedHuds}
              news={news}
              newsLoading={newsLoading}
              newsError={newsError}
              onRefreshNews={() => loadNews('all', true)}
              videos={videos}
              videosLoading={videosLoading}
              videosError={videosError}
              onRefreshVideos={() => loadVideos('all', true)}
              tournaments={tournaments}
              onOpenGuides={openGuides}
              onOpenStudio={openStudio}
              onOpenArena={openArena}
              onPlayVideo={(video) => setDashboardModalVideo(video)}
            />
          )}

          {activeTab === 'guides' && (
            <GamingGuidesView
              key={`guides-${guidesSubTab}-${navVersion}`}
              initialSubTab={guidesSubTab}
              searchQuery={searchQuery}
              favorites={favorites}
              onToggleFavoriteGuide={(id) => toggleFavoriteKey('guideIds', id)}
              onOpenSensitivityStudio={() => openStudio('sensitivity')}
            />
          )}

          {activeTab === 'studios' && (
            <StudiosView
              key={`studios-${studioSubTab}-${navVersion}`}
              initialSubTab={studioSubTab}
              savedSensitivities={savedSensitivities}
              savedHuds={savedHuds}
              favorites={favorites}
              onSaveSensitivity={handleSaveSensitivity}
              onDeleteSensitivity={handleDeleteSensitivity}
              onToggleFavoriteSensitivity={(id) => toggleFavoriteKey('sensitivityIds', id)}
              onSaveHud={handleSaveHud}
              onDeleteHud={handleDeleteHud}
              onToggleFavoriteHud={(id) => toggleFavoriteKey('hudIds', id)}
            />
          )}

          {activeTab === 'arena' && (
            <ArenaLibraryView
              key={`arena-${arenaSubTab}-${navVersion}`}
              initialSubTab={arenaSubTab}
              searchQuery={searchQuery}
              favorites={favorites}
              news={news}
              newsFetchedAt={newsFetchedAt}
              newsLoading={newsLoading}
              newsError={newsError}
              onRefreshNews={(cat = 'all') => loadNews(cat, true)}
              videos={videos}
              videosFetchedAt={videosFetchedAt}
              videosLoading={videosLoading}
              videosError={videosError}
              onRefreshVideos={(ch = 'all') => loadVideos(ch, true)}
              tournaments={tournaments}
              tournamentsFetchedAt={tournamentsFetchedAt}
              tournamentsLoading={tournamentsLoading}
              tournamentsError={tournamentsError}
              onRefreshTournaments={() => loadTournaments(true)}
              onToggleFavoriteGame={(id) => toggleFavoriteKey('gameIds', id)}
              onToggleFavoriteWallpaper={(id) => toggleFavoriteKey('wallpaperIds', id)}
              onToggleFavoriteNews={(id) => toggleFavoriteKey('newsIds', id)}
              onToggleFavoriteVideo={(id) => toggleFavoriteKey('videoIds', id)}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileFavoritesView
              profile={profile}
              favorites={favorites}
              savedSensitivities={savedSensitivities}
              savedHuds={savedHuds}
              liveNews={news}
              liveVideos={videos}
              onSaveProfile={handleSaveProfile}
              onNavigateToGuide={() => openGuides('all')}
              onNavigateToSensitivity={() => openStudio('sensitivity')}
              onNavigateToHud={() => openStudio('hud')}
              onNavigateToArena={(sub) => openArena(sub)}
              onToggleFavoriteGuide={(id) => toggleFavoriteKey('guideIds', id)}
              onToggleFavoriteGame={(id) => toggleFavoriteKey('gameIds', id)}
              onToggleFavoriteWallpaper={(id) => toggleFavoriteKey('wallpaperIds', id)}
            />
          )}
        </main>
      </div>

      {/* Compact Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-15 pb-safe bg-[#05070A]/95 backdrop-blur-md border-t border-zinc-800/90 grid grid-cols-5"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                active ? 'text-[#00FF87]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Dashboard Video Player Modal */}
      {dashboardModalVideo && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-[#0D1117] border border-zinc-800 overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-[#00C2FF] font-medium truncate">
                  {dashboardModalVideo.channel}
                </div>
                <div className="text-sm font-bold text-white truncate">
                  {dashboardModalVideo.title}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDashboardModalVideo(null)}
                aria-label="Close video"
                className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`${dashboardModalVideo.embedUrl}?autoplay=1`}
                title={dashboardModalVideo.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <div className="px-4 py-3 border-t border-zinc-800 flex items-center justify-between text-xs">
              <span className="text-zinc-400">Official YouTube channel stream</span>
              <a
                href={dashboardModalVideo.watchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3.5 rounded-xl bg-[#00FF87] text-[#05070A] font-bold flex items-center gap-1.5"
              >
                <span>Open in YouTube</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
