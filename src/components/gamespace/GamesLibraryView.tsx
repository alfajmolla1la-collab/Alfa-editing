import React, { useState } from 'react';
import {
  CheckCircle2,
  Play,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { QUICK_ADD_SUGGESTIONS } from '../../data/gamespaceDefaults';
import {
  DetectedGameEntry,
  GameSettingsProfile,
  GraphicsMode,
  ManagedGame,
  OrientationPreference,
} from '../../types/gamespace';

interface GamesLibraryViewProps {
  games: ManagedGame[];
  detectedAndroidApps: DetectedGameEntry[];
  scanning: boolean;
  onScanDevice: () => void;
  onLaunchGame: (game: ManagedGame) => void;
  onToggleFavorite: (gameId: string) => void;
  onAddManualGame: (input: {
    name: string;
    packageName: string;
    category: string;
    coverUrl?: string;
  }) => void;
  onRemoveGame: (gameId: string) => void;
  onUpdateGameProfile: (gameId: string, profile: GameSettingsProfile) => void;
}

export const GamesLibraryView: React.FC<GamesLibraryViewProps> = ({
  games,
  detectedAndroidApps,
  scanning,
  onScanDevice,
  onLaunchGame,
  onToggleFavorite,
  onAddManualGame,
  onRemoveGame,
  onUpdateGameProfile,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [packageName, setPackageName] = useState('');
  const [category, setCategory] = useState('Billiards · Sports');
  const [editingGameId, setEditingGameId] = useState<string | null>(null);
  const [filterFavOnly, setFilterFavOnly] = useState(false);

  const displayedGames = filterFavOnly ? games.filter((g) => g.isFavorite) : games;
  const editingGame = games.find((g) => g.id === editingGameId) || null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !packageName.trim()) return;
    onAddManualGame({
      name: name.trim(),
      packageName: packageName.trim(),
      category: category.trim() || 'Game',
      coverUrl: '/assets/pool/cover-rack.jpg',
    });
    setName('');
    setPackageName('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-400">Launcher Library</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
            Your Games
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onScanDevice}
            disabled={scanning}
            className="min-h-[44px] px-4 rounded-xl bg-[#0D1511] border border-white/15 hover:border-emerald-500/50 text-xs font-bold text-white flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 text-emerald-400 ${scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? 'Scanning...' : 'Scan Installed'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="btn-neon-launch min-h-[44px] px-4 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Game</span>
          </button>
        </div>
      </div>

      {/* Interactive Filter Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setFilterFavOnly(false)}
          className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
            !filterFavOnly
              ? 'bg-emerald-500 text-[#041309] font-bold'
              : 'bg-[#0D1511] border border-white/10 text-zinc-300'
          }`}
        >
          All Games ({games.length})
        </button>
        <button
          type="button"
          onClick={() => setFilterFavOnly(true)}
          className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
            filterFavOnly
              ? 'bg-emerald-500 text-[#041309] font-bold'
              : 'bg-[#0D1511] border border-white/10 text-zinc-300'
          }`}
        >
          Favorites ({games.filter((g) => g.isFavorite).length})
        </button>
      </div>

      {/* Add Game Manually Drawer */}
      {showAddForm && (
        <div className="rounded-2xl bg-[#0D1511] border border-emerald-500/35 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Add Game Manually</h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label="Close add form"
              className="w-9 h-9 rounded-lg hover:bg-white/10 text-zinc-400 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Game name (e.g. Snooker Stars)"
              className="h-11 px-3.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white placeholder-zinc-500 focus:border-emerald-400 focus:outline-none"
            />
            <input
              type="text"
              required
              value={packageName}
              onChange={(e) => setPackageName(e.target.value)}
              placeholder="Package ID (e.g. com.miniclip.carrom)"
              className="h-11 px-3.5 rounded-xl bg-black/50 border border-white/15 text-xs font-mono-tabular text-white placeholder-zinc-500 focus:border-emerald-400 focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Category"
                className="h-11 flex-1 px-3.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white placeholder-zinc-500 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="submit"
                className="btn-neon-launch h-11 px-4 rounded-xl text-xs font-bold cursor-pointer shrink-0"
              >
                Save
              </button>
            </div>
          </form>

          {/* Quick Add Presets */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="text-xs text-zinc-400">Quick add popular billiards &amp; board games:</div>
            <div className="flex flex-wrap gap-2">
              {QUICK_ADD_SUGGESTIONS.map((s) => {
                const exists = games.some((g) => g.packageName === s.packageName);
                return (
                  <button
                    key={s.packageName}
                    type="button"
                    disabled={exists}
                    onClick={() =>
                      onAddManualGame({
                        name: s.name,
                        packageName: s.packageName,
                        category: s.category,
                        coverUrl: s.coverUrl,
                      })
                    }
                    className="min-h-[38px] px-3 rounded-xl bg-white/5 hover:bg-emerald-500/20 border border-white/10 text-xs font-medium text-zinc-200 cursor-pointer disabled:opacity-40"
                  >
                    {exists ? `Added: ${s.name}` : `+ ${s.name}`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Native Android Detected Games */}
          {detectedAndroidApps.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="text-xs text-emerald-400 font-medium">
                Detected on this Android device:
              </div>
              <div className="flex flex-wrap gap-2">
                {detectedAndroidApps.map((app) => {
                  const exists = games.some((g) => g.packageName === app.packageName);
                  return (
                    <button
                      key={app.packageName}
                      type="button"
                      disabled={exists}
                      onClick={() =>
                        onAddManualGame({
                          name: app.name,
                          packageName: app.packageName,
                          category: 'Installed Game',
                          coverUrl: '/assets/pool/wallpaper-obsidian.jpg',
                        })
                      }
                      className="min-h-[38px] px-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 cursor-pointer disabled:opacity-40"
                    >
                      {exists ? `In Library: ${app.name}` : `+ ${app.name}`}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Game Cards Grid */}
      {displayedGames.length === 0 ? (
        <div className="rounded-2xl bg-[#0D1511]/90 border border-white/10 p-8 text-center text-sm text-zinc-400">
          No favorite games yet. Tap the star icon on any game to pin it here.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedGames.map((game) => (
            <div
              key={game.id}
              className="rounded-2xl bg-[#0D1511]/95 border border-white/10 overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="relative aspect-[16/9] bg-black overflow-hidden">
                  <img
                    src={game.coverUrl}
                    alt={game.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0D1511] via-black/25 to-transparent" />
                  <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(game.id)}
                      aria-label="Toggle favorite"
                      className="w-10 h-10 rounded-xl bg-black/65 border border-white/15 flex items-center justify-center cursor-pointer"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          game.isFavorite ? 'text-amber-400 fill-amber-400' : 'text-zinc-300'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-white truncate">{game.name}</h3>
                    {game.isInstalled && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-zinc-400 truncate">
                    {game.category} · {game.versionLabel}
                  </p>
                  <p className="text-[11px] font-mono-tabular text-zinc-500 truncate">
                    {game.packageName}
                  </p>
                  <p className="text-xs text-zinc-300 font-mono-tabular pt-1">
                    {game.totalLaunches} launches · {Math.round(game.totalPlaySeconds / 60)} min logged
                  </p>
                </div>
              </div>

              <div className="p-4 pt-0 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onLaunchGame(game)}
                  className="btn-neon-launch min-h-[44px] flex-1 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Launch</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingGameId(game.id)}
                  aria-label="Custom game settings"
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-zinc-200 flex items-center justify-center cursor-pointer"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </button>
                {!game.isPrimary && (
                  <button
                    type="button"
                    onClick={() => onRemoveGame(game.id)}
                    aria-label="Remove game"
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/15 text-zinc-400 hover:text-rose-300 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Per-Game Custom Settings Modal */}
      {editingGame && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#0E1612] border border-white/15 p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-emerald-400 font-medium">Custom Launch Profile</p>
                <h2 className="text-lg font-bold text-white">{editingGame.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingGameId(null)}
                aria-label="Close settings"
                className="w-10 h-10 rounded-xl bg-white/5 text-zinc-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-300">Target Orientation</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['auto', 'landscape', 'portrait'] as OrientationPreference[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        onUpdateGameProfile(editingGame.id, {
                          ...editingGame.customProfile,
                          targetOrientation: mode,
                        })
                      }
                      className={`min-h-[40px] rounded-xl text-xs font-semibold capitalize cursor-pointer ${
                        editingGame.customProfile.targetOrientation === mode
                          ? 'bg-emerald-500 text-[#031209] font-bold'
                          : 'bg-white/5 border border-white/10 text-zinc-300'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-300">Graphics Mode</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['balanced', 'performance', 'fallback'] as GraphicsMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        onUpdateGameProfile(editingGame.id, {
                          ...editingGame.customProfile,
                          graphicsProfile: mode,
                        })
                      }
                      className={`min-h-[40px] rounded-xl text-xs font-semibold capitalize cursor-pointer ${
                        editingGame.customProfile.graphicsProfile === mode
                          ? 'bg-emerald-500 text-[#031209] font-bold'
                          : 'bg-white/5 border border-white/10 text-zinc-300'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs text-zinc-300">
                  <span>Preferred Brightness</span>
                  <span className="font-mono-tabular">{editingGame.customProfile.brightnessLevel}%</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={editingGame.customProfile.brightnessLevel}
                  onChange={(e) =>
                    onUpdateGameProfile(editingGame.id, {
                      ...editingGame.customProfile,
                      brightnessLevel: Number(e.target.value),
                    })
                  }
                  className="w-full gs-slider"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs text-zinc-300">
                  <span>Preferred Volume</span>
                  <span className="font-mono-tabular">{editingGame.customProfile.volumeLevel}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={editingGame.customProfile.volumeLevel}
                  onChange={(e) =>
                    onUpdateGameProfile(editingGame.id, {
                      ...editingGame.customProfile,
                      volumeLevel: Number(e.target.value),
                    })
                  }
                  className="w-full gs-slider"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-medium text-zinc-300">Suggest DND on Launch</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateGameProfile(editingGame.id, {
                      ...editingGame.customProfile,
                      autoDndOnLaunch: !editingGame.customProfile.autoDndOnLaunch,
                    })
                  }
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold cursor-pointer ${
                    editingGame.customProfile.autoDndOnLaunch
                      ? 'bg-emerald-500 text-[#031209]'
                      : 'bg-white/10 text-zinc-300'
                  }`}
                >
                  {editingGame.customProfile.autoDndOnLaunch ? 'On' : 'Off'}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setEditingGameId(null)}
              className="btn-neon-launch w-full min-h-[46px] rounded-xl text-sm font-bold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
