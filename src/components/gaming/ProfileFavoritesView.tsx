import React, { useState } from 'react';
import {
  Bookmark,
  Check,
  CloudUpload,
  LogIn,
  LogOut,
  Shield,
  Smartphone,
  User,
} from 'lucide-react';
import {
  GAME_LIBRARY,
  GAMING_GUIDES,
  GAMING_WALLPAPERS,
  DEFAULT_HUD_PRESETS,
} from '../../data/gamingData';
import { syncProfileToCloud } from '../../services/gamingApi';
import {
  CustomHudLayout,
  GamerProfile,
  GamingFavorites,
  LiveNewsItem,
  LiveVideoItem,
  SensitivityPreset,
} from '../../types/gaming';

interface ProfileFavoritesViewProps {
  profile: GamerProfile;
  favorites: GamingFavorites;
  savedSensitivities: SensitivityPreset[];
  savedHuds: CustomHudLayout[];
  liveNews: LiveNewsItem[];
  liveVideos: LiveVideoItem[];
  onSaveProfile: (next: GamerProfile) => Promise<void>;
  onNavigateToGuide: () => void;
  onNavigateToSensitivity: () => void;
  onNavigateToHud: () => void;
  onNavigateToArena: (sub: 'games' | 'news' | 'videos' | 'wallpapers') => void;
  onToggleFavoriteGuide: (id: string) => void;
  onToggleFavoriteGame: (id: string) => void;
  onToggleFavoriteWallpaper: (id: string) => void;
}

export const ProfileFavoritesView: React.FC<ProfileFavoritesViewProps> = ({
  profile,
  favorites,
  savedSensitivities,
  savedHuds,
  liveNews,
  liveVideos,
  onSaveProfile,
  onNavigateToGuide,
  onNavigateToSensitivity,
  onNavigateToHud,
  onNavigateToArena,
  onToggleFavoriteGuide,
  onToggleFavoriteGame,
  onToggleFavoriteWallpaper,
}) => {
  const [draft, setDraft] = useState<GamerProfile>(profile);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async (signedInOverride?: boolean) => {
    setSaving(true);
    try {
      const next: GamerProfile = {
        ...draft,
        signedIn: signedInOverride ?? draft.signedIn,
        updatedAt: Date.now(),
      };
      setDraft(next);
      await onSaveProfile(next);
      const synced = await syncProfileToCloud(next);
      setStatus(
        synced
          ? 'Profile saved to device database & synced to server'
          : 'Profile saved to local device database'
      );
      window.setTimeout(() => setStatus(null), 2600);
    } finally {
      setSaving(false);
    }
  };

  const favGuides = GAMING_GUIDES.filter((g) => favorites.guideIds.includes(g.id));
  const favGames = GAME_LIBRARY.filter((g) => favorites.gameIds.includes(g.id));
  const favSens = savedSensitivities.filter((s) => favorites.sensitivityIds.includes(s.id));
  const favHuds = [...DEFAULT_HUD_PRESETS, ...savedHuds].filter((h) =>
    favorites.hudIds.includes(h.id)
  );
  const favWallpapers = GAMING_WALLPAPERS.filter((w) =>
    favorites.wallpaperIds.includes(w.id)
  );
  const favNews = liveNews.filter((n) => favorites.newsIds.includes(n.id));
  const favVideos = liveVideos.filter((v) => favorites.videoIds.includes(v.id));

  const totalFavorites =
    favGuides.length +
    favGames.length +
    favSens.length +
    favHuds.length +
    favWallpapers.length +
    favNews.length +
    favVideos.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#00FF87]">
            Gamer Account & Saved Loadouts
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
            Profile & Favorites
          </h1>
        </div>

        {status && (
          <div className="px-3.5 py-2 rounded-xl bg-[#0A1813] border border-[#00FF87]/50 text-xs font-medium text-[#00FF87] flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5" />
            <span>{status}</span>
          </div>
        )}
      </div>

      {/* Gamer Identity & Auth Card */}
      <div className="rounded-2xl bg-[#0D1117] border border-zinc-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-800/80">
          <div className="flex items-center gap-3.5">
            <img
              src="/assets/gaming/alfa-logo.png"
              alt="Gamer Avatar"
              className="w-14 h-14 rounded-2xl object-cover border border-[#00FF87]/40 shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white">{draft.ign || 'ALFA_PLAYER'}</h2>
                <span className="text-xs font-mono-tabular text-[#00FF87]">
                  {draft.signedIn ? 'Signed In' : 'Guest Session'}
                </span>
              </div>
              <div className="text-xs text-zinc-400 font-mono-tabular mt-0.5">
                UID: {draft.uid} · {draft.favoriteGame} · {draft.tierRank}
              </div>
            </div>
          </div>

          {draft.signedIn ? (
            <button
              type="button"
              onClick={() => handleSave(false)}
              className="min-h-[44px] px-4 rounded-xl bg-[#131A24] border border-zinc-800 hover:border-rose-500/60 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-2 cursor-pointer self-start sm:self-auto"
            >
              <LogOut className="w-4 h-4 text-rose-400" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSave(true)}
              className="min-h-[44px] px-4 rounded-xl bg-[#00FF87] text-[#05070A] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer self-start sm:self-auto"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In Profile</span>
            </button>
          )}
        </div>

        {/* Account & Hardware Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="space-y-1.5 text-xs">
            <span className="text-zinc-400 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#00FF87]" />
              <span>In-Game Name (IGN)</span>
            </span>
            <input
              type="text"
              value={draft.ign}
              onChange={(e) => setDraft({ ...draft, ign: e.target.value })}
              className="w-full h-11 px-3 rounded-xl bg-[#080B10] border border-zinc-800 text-white focus:border-[#00FF87] focus:outline-none"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-zinc-400 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[#00C2FF]" />
              <span>Game UID</span>
            </span>
            <input
              type="text"
              value={draft.uid}
              onChange={(e) => setDraft({ ...draft, uid: e.target.value })}
              className="w-full h-11 px-3 rounded-xl bg-[#080B10] border border-zinc-800 font-mono-tabular text-white focus:border-[#00C2FF] focus:outline-none"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-zinc-400">Account Email</span>
            <input
              type="email"
              value={draft.email}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              placeholder="player@example.com"
              className="w-full h-11 px-3 rounded-xl bg-[#080B10] border border-zinc-800 text-white focus:border-[#00C2FF] focus:outline-none"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-zinc-400">Primary Game</span>
            <select
              value={draft.favoriteGame}
              onChange={(e) => setDraft({ ...draft, favoriteGame: e.target.value })}
              className="w-full h-11 px-3 rounded-xl bg-[#080B10] border border-zinc-800 text-white focus:border-[#00FF87] focus:outline-none"
            >
              <option value="Free Fire MAX">Free Fire MAX</option>
              <option value="Free Fire">Free Fire</option>
              <option value="BGMI">BGMI</option>
              <option value="PUBG Mobile">PUBG Mobile</option>
              <option value="Call of Duty: Mobile">Call of Duty: Mobile</option>
            </select>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-zinc-400 flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-[#00FF87]" />
              <span>Device Model</span>
            </span>
            <input
              type="text"
              value={draft.deviceModel}
              onChange={(e) => setDraft({ ...draft, deviceModel: e.target.value })}
              className="w-full h-11 px-3 rounded-xl bg-[#080B10] border border-zinc-800 text-white focus:border-[#00FF87] focus:outline-none"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-zinc-400">Current Rank Tier</span>
            <input
              type="text"
              value={draft.tierRank}
              onChange={(e) => setDraft({ ...draft, tierRank: e.target.value })}
              className="w-full h-11 px-3 rounded-xl bg-[#080B10] border border-zinc-800 text-white focus:border-[#00C2FF] focus:outline-none"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="text-xs text-zinc-400 font-mono-tabular">
            {totalFavorites} Favorites · {savedSensitivities.length} Saved Sensitivities ·{' '}
            {savedHuds.length} Custom HUDs
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave()}
            className="min-h-[44px] px-5 rounded-xl bg-[#00FF87] hover:bg-[#24ff99] text-[#05070A] text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <CloudUpload className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Profile & Sync'}</span>
          </button>
        </div>
      </div>

      {/* Saved Favorites Hub */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Favorite Guides */}
        <div className="rounded-2xl bg-[#0D1117] border border-zinc-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              Saved Guides ({favGuides.length})
            </h3>
            <button
              type="button"
              onClick={onNavigateToGuide}
              className="text-xs text-[#00C2FF] hover:underline cursor-pointer"
            >
              Browse Guides
            </button>
          </div>
          {favGuides.length === 0 ? (
            <p className="text-xs text-zinc-500">Bookmark any guide to pin it here for quick pre-match reference.</p>
          ) : (
            <div className="space-y-2">
              {favGuides.map((g) => (
                <div
                  key={g.id}
                  className="p-3 rounded-xl bg-[#080B10] border border-zinc-800 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={onNavigateToGuide}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="text-xs font-bold text-white truncate">{g.title}</div>
                    <div className="text-[11px] text-[#00FF87]">{g.gameTag}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavoriteGuide(g.id)}
                    aria-label="Unbookmark guide"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer"
                  >
                    <Bookmark className="w-4 h-4 text-[#00FF87] fill-[#00FF87]" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Favorite Games */}
        <div className="rounded-2xl bg-[#0D1117] border border-zinc-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              Favorite Games ({favGames.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigateToArena('games')}
              className="text-xs text-[#00C2FF] hover:underline cursor-pointer"
            >
              Game Library
            </button>
          </div>
          {favGames.length === 0 ? (
            <p className="text-xs text-zinc-500">Save games from the Library to access official download links fast.</p>
          ) : (
            <div className="space-y-2">
              {favGames.map((g) => (
                <div
                  key={g.id}
                  className="p-3 rounded-xl bg-[#080B10] border border-zinc-800 flex items-center justify-between gap-2"
                >
                  <a
                    href={g.playStoreUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-0 flex-1"
                  >
                    <div className="text-xs font-bold text-white truncate">{g.title}</div>
                    <div className="text-[11px] text-[#00C2FF] font-mono-tabular">
                      {g.minRam} · {g.maxFps}
                    </div>
                  </a>
                  <button
                    type="button"
                    onClick={() => onToggleFavoriteGame(g.id)}
                    aria-label="Unbookmark game"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer"
                  >
                    <Bookmark className="w-4 h-4 text-[#00FF87] fill-[#00FF87]" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Saved Sensitivity & HUD Presets */}
        <div className="rounded-2xl bg-[#0D1117] border border-zinc-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              Saved Sensitivities & HUDs ({savedSensitivities.length + favHuds.length})
            </h3>
            <div className="flex gap-3 text-xs">
              <button
                type="button"
                onClick={onNavigateToSensitivity}
                className="text-[#00FF87] hover:underline cursor-pointer"
              >
                Sensitivity
              </button>
              <button
                type="button"
                onClick={onNavigateToHud}
                className="text-[#00C2FF] hover:underline cursor-pointer"
              >
                HUD Studio
              </button>
            </div>
          </div>
          {savedSensitivities.length === 0 && favHuds.length === 0 ? (
            <p className="text-xs text-zinc-500">Save calibrated sensitivity presets or HUD layouts to access them here.</p>
          ) : (
            <div className="space-y-2">
              {savedSensitivities.slice(0, 4).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={onNavigateToSensitivity}
                  className="w-full p-3 rounded-xl bg-[#080B10] border border-zinc-800 text-left hover:border-[#00FF87]/50 cursor-pointer"
                >
                  <div className="text-xs font-bold text-white">{s.name}</div>
                  <div className="text-[11px] text-zinc-400 font-mono-tabular">
                    Gen {s.general} · Red {s.redDot} · {s.dpi} DPI
                  </div>
                </button>
              ))}
              {favHuds.slice(0, 3).map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={onNavigateToHud}
                  className="w-full p-3 rounded-xl bg-[#080B10] border border-zinc-800 text-left hover:border-[#00C2FF]/50 cursor-pointer"
                >
                  <div className="text-xs font-bold text-white">{h.name}</div>
                  <div className="text-[11px] text-[#00C2FF] font-mono-tabular">
                    {h.fingers} · {h.buttons.length} controls
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Saved Wallpapers & Bookmarked Media */}
        <div className="rounded-2xl bg-[#0D1117] border border-zinc-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              Saved Wallpapers & Media ({favWallpapers.length + favNews.length + favVideos.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigateToArena('wallpapers')}
              className="text-xs text-[#00C2FF] hover:underline cursor-pointer"
            >
              Open Wallpapers
            </button>
          </div>
          {favWallpapers.length === 0 && favNews.length === 0 && favVideos.length === 0 ? (
            <p className="text-xs text-zinc-500">Bookmark wallpapers, news articles, or videos from Arena to find them fast.</p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {favWallpapers.map((wp) => (
                <div key={wp.id} className="relative rounded-xl overflow-hidden aspect-[9/14] border border-zinc-800">
                  <button
                    type="button"
                    onClick={() => onNavigateToArena('wallpapers')}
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
                    aria-label="Remove wallpaper favorite"
                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-black/60 flex items-center justify-center cursor-pointer"
                  >
                    <Bookmark className="w-3.5 h-3.5 text-[#00FF87] fill-[#00FF87]" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
