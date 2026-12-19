import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Gamepad2,
  Home,
  Palette,
  Play,
  Settings,
  Wrench,
} from 'lucide-react';
import { CustomizeView } from './components/gamespace/CustomizeView';
import { DashboardView } from './components/gamespace/DashboardView';
import { GamesLibraryView } from './components/gamespace/GamesLibraryView';
import { LaunchSplashModal } from './components/gamespace/LaunchSplashModal';
import { SettingsView } from './components/gamespace/SettingsView';
import { ToolsView } from './components/gamespace/ToolsView';
import {
  ACCENT_THEMES,
  DEFAULT_GAMES,
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILE,
  WALLPAPER_OPTIONS,
} from './data/gamespaceDefaults';
import {
  applyKeepScreenOnNative,
  applyMediaVolumeNative,
  applyOrientationNative,
  applyWindowBrightnessNative,
  isNativeAndroid,
  launchGameNative,
  scanInstalledGamesNative,
  toggleDndNative,
} from './services/gameSpaceNative';
import {
  clearAllLauncherData,
  loadGames,
  loadPreferences,
  loadProfile,
  loadSessions,
  saveGames,
  savePreferences,
  saveProfile,
  saveSessions,
} from './services/gameStorage';
import {
  collectDeviceTelemetry,
  startFpsSampler,
} from './services/telemetryService';
import {
  AppPreferences,
  DetectedGameEntry,
  DeviceTelemetry,
  GameSessionRecord,
  GameSettingsProfile,
  GameSpaceTab,
  ManagedGame,
  OrientationPreference,
  PlayerProfile,
} from './types/gamespace';

const INITIAL_TELEMETRY: DeviceTelemetry = {
  source: 'browser-runtime',
  ramTotalMb: null,
  ramUsedMb: null,
  ramFreeMb: null,
  ramPercent: null,
  lowMemory: false,
  cpuCores: 4,
  cpuAbi: 'arm64-v8a',
  hardware: 'Detecting...',
  deviceModel: 'ALFAJ Device',
  androidVersion: 'Android',
  gpuRenderer: 'OpenGL ES Compatible',
  openglSupported: true,
  vulkanRequired: false,
  batteryPercent: null,
  batteryCharging: false,
  temperatureC: null,
  networkType: 'Online',
  downlinkMbps: null,
  fps: 60,
  volumePercent: 70,
  dndAccessGranted: false,
  dndActive: false,
};

export function App() {
  const [activeTab, setActiveTab] = useState<GameSpaceTab>('dashboard');
  const [games, setGames] = useState<ManagedGame[]>(() => loadGames());
  const [sessions, setSessions] = useState<GameSessionRecord[]>(() => loadSessions());
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [preferences, setPreferences] = useState<AppPreferences>(() => loadPreferences());
  const [telemetry, setTelemetry] = useState<DeviceTelemetry>(INITIAL_TELEMETRY);
  const [detectedAndroidApps, setDetectedAndroidApps] = useState<DetectedGameEntry[]>([]);
  const [scanning, setScanning] = useState(false);

  // Shortcuts & Timer state
  const [dndEnabled, setDndEnabled] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [activeSessionGame, setActiveSessionGame] = useState<ManagedGame | null>(null);

  // Launch splash overlay & subtle toast banner
  const [launchingGame, setLaunchingGame] = useState<ManagedGame | null>(null);
  const [launchStatusMsg, setLaunchStatusMsg] = useState<string | null>(null);
  const [launchOpenedStore, setLaunchOpenedStore] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const fpsRef = useRef(60);
  const prefVolumeRef = useRef(preferences.volumeLevel);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    prefVolumeRef.current = preferences.volumeLevel;
  }, [preferences.volumeLevel]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3200);
  }, []);

  // Apply Accent Theme, RGB frame & Fallback Graphics Mode classes on <html>
  useEffect(() => {
    const theme =
      ACCENT_THEMES.find((th) => th.id === preferences.themeAccent) || ACCENT_THEMES[0];
    const root = document.documentElement;
    root.style.setProperty('--accent', theme.accentHex);
    root.style.setProperty('--accent-dim', theme.dimRgba);
    root.style.setProperty('--accent-glow', theme.glowRgba);
    root.style.setProperty('--canvas-bg', theme.canvasBg);
    root.classList.toggle('fallback-gfx', preferences.graphicsMode === 'fallback');
    root.classList.toggle(
      'rgb-active',
      preferences.rgbLighting && preferences.graphicsMode !== 'fallback'
    );

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme.canvasBg);
  }, [preferences.themeAccent, preferences.graphicsMode, preferences.rgbLighting]);

  // Keep screen awake on native Android when toggled
  useEffect(() => {
    applyKeepScreenOnNative(preferences.keepScreenOn);
  }, [preferences.keepScreenOn]);

  // Lightweight live FPS sampler & 4s telemetry refresh
  useEffect(() => {
    const stopFps = startFpsSampler((fps) => {
      fpsRef.current = fps;
    });

    let active = true;
    const poll = async () => {
      const snap = await collectDeviceTelemetry(fpsRef.current, prefVolumeRef.current);
      if (!active) return;
      setTelemetry(snap);
      if (snap.source === 'android-native') {
        setDndEnabled(snap.dndActive);
      }
    };

    poll();
    const id = window.setInterval(poll, 4000);
    return () => {
      active = false;
      stopFps();
      window.clearInterval(id);
    };
  }, []);

  // Gaming Timer interval
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Auto-detect installed 8 Ball Pool on Android startup
  const handleScanGames = useCallback(
    async (silent = false) => {
      setScanning(true);
      try {
        const res = await scanInstalledGamesNative();
        if (res) {
          setDetectedAndroidApps(res.detectedGames || []);
          setGames((prev) => {
            const next = prev.map((g) => {
              if (g.packageName === res.eightBallPackage) {
                return {
                  ...g,
                  isInstalled: res.eightBallInstalled,
                  versionLabel: res.eightBallInstalled
                    ? `v${res.eightBallVersion}`
                    : 'Not installed yet',
                };
              }
              const matched = res.detectedGames.find((d) => d.packageName === g.packageName);
              return matched ? { ...g, isInstalled: true, versionLabel: 'Installed' } : g;
            });
            saveGames(next);
            return next;
          });
          if (!silent) {
            showNotice(
              res.eightBallInstalled
                ? `8 Ball Pool detected (v${res.eightBallVersion})`
                : '8 Ball Pool not found on device. Tap Play to install from Play Store.'
            );
          }
        } else if (!silent) {
          showNotice('Automatic app detection runs inside the Android APK build.');
        }
      } finally {
        setScanning(false);
      }
    },
    [showNotice]
  );

  useEffect(() => {
    if (isNativeAndroid()) {
      handleScanGames(true);
    }
  }, [handleScanGames]);

  // Update helpers
  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next);
      return next;
    });
  }, []);

  const updateProfile = useCallback((patch: Partial<PlayerProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      saveProfile(next);
      return next;
    });
  }, []);

  const primaryGame = useMemo(
    () => games.find((g) => g.isPrimary) || games[0] || DEFAULT_GAMES[0],
    [games]
  );

  const favoriteGames = useMemo(
    () => games.filter((g) => g.isFavorite || g.isPrimary),
    [games]
  );

  const activeWallpaper = useMemo(
    () => WALLPAPER_OPTIONS.find((w) => w.id === preferences.wallpaperId) || WALLPAPER_OPTIONS[0],
    [preferences.wallpaperId]
  );

  // Trigger native game launch after optional launch splash
  const executeGameLaunch = useCallback(
    async (game: ManagedGame) => {
      // Apply per-game brightness & orientation safely
      applyWindowBrightnessNative(game.customProfile.brightnessLevel);
      applyOrientationNative(game.customProfile.targetOrientation);

      const result = await launchGameNative(game.packageName);

      // Update launch count & start timer if enabled
      setGames((prev) => {
        const next = prev.map((g) =>
          g.id === game.id
            ? { ...g, totalLaunches: g.totalLaunches + 1, lastPlayedAt: Date.now() }
            : g
        );
        saveGames(next);
        return next;
      });

      if (preferences.autoStartTimerOnLaunch) {
        setActiveSessionGame(game);
        setTimerRunning(true);
      }

      if (result.launched) {
        setLaunchStatusMsg(`Opening ${game.name}...`);
        setLaunchOpenedStore(false);
        window.setTimeout(() => setLaunchingGame(null), 900);
      } else if (result.openedStore) {
        setLaunchStatusMsg(
          `${game.name} is not installed yet — opening Google Play Store.`
        );
        setLaunchOpenedStore(true);
      } else {
        setLaunchStatusMsg(
          `Preview mode ready for ${game.name} (${game.packageName}). Install the Android APK to launch directly.`
        );
        setLaunchOpenedStore(true);
      }
    },
    [preferences.autoStartTimerOnLaunch]
  );

  const handleLaunchGame = useCallback(
    (game: ManagedGame) => {
      setLaunchStatusMsg(null);
      setLaunchOpenedStore(false);
      if (preferences.showLaunchSplash) {
        setLaunchingGame(game);
      } else {
        executeGameLaunch(game);
        showNotice(`Launching ${game.name}...`);
      }
    },
    [executeGameLaunch, preferences.showLaunchSplash, showNotice]
  );

  // Quick tools actions
  const handleToggleDnd = useCallback(async () => {
    if (isNativeAndroid()) {
      const res = await toggleDndNative();
      if (res.needsPermission) {
        showNotice('Allow Do Not Disturb access in Android Settings to toggle directly.');
      } else {
        setDndEnabled(res.dndActive);
        showNotice(res.dndActive ? 'Do Not Disturb enabled' : 'Do Not Disturb disabled');
      }
    } else {
      setDndEnabled((prev) => {
        const next = !prev;
        showNotice(
          next
            ? 'Do Not Disturb mode toggled (links to Android system DND in APK)'
            : 'Do Not Disturb turned off'
        );
        return next;
      });
    }
  }, [showNotice]);

  const handleChangeBrightness = useCallback(
    (level: number) => {
      updatePreferences({ brightnessLevel: level });
      applyWindowBrightnessNative(level);
    },
    [updatePreferences]
  );

  const handleChangeVolume = useCallback(
    (level: number) => {
      updatePreferences({ volumeLevel: level });
      applyMediaVolumeNative(level);
    },
    [updatePreferences]
  );

  const handleChangeOrientation = useCallback(
    (mode: OrientationPreference) => {
      updatePreferences({ orientationMode: mode });
      applyOrientationNative(mode);
      showNotice(`Orientation set to ${mode}`);
    },
    [updatePreferences, showNotice]
  );

  const handleCycleOrientation = useCallback(() => {
    const order: OrientationPreference[] = ['auto', 'landscape', 'portrait'];
    const idx = order.indexOf(preferences.orientationMode);
    handleChangeOrientation(order[(idx + 1) % order.length]);
  }, [handleChangeOrientation, preferences.orientationMode]);

  const handleLogTimerSession = useCallback(() => {
    if (timerSeconds < 5) return;
    const game = activeSessionGame || primaryGame;
    const record: GameSessionRecord = {
      id: `sess-${Date.now()}`,
      gameId: game.id,
      gameName: game.name,
      packageName: game.packageName,
      startedAt: Date.now() - timerSeconds * 1000,
      durationSeconds: timerSeconds,
      avgFps: telemetry.fps,
      ramPercentAtLaunch: telemetry.ramPercent ?? 0,
      graphicsMode: preferences.graphicsMode,
    };

    setSessions((prev) => {
      const next = [record, ...prev].slice(0, 60);
      saveSessions(next);
      return next;
    });

    setGames((prev) => {
      const next = prev.map((g) =>
        g.id === game.id ? { ...g, totalPlaySeconds: g.totalPlaySeconds + timerSeconds } : g
      );
      saveGames(next);
      return next;
    });

    setTimerRunning(false);
    setTimerSeconds(0);
    showNotice(`Saved ${game.name} session to history`);
  }, [activeSessionGame, preferences.graphicsMode, primaryGame, showNotice, telemetry.fps, telemetry.ramPercent, timerSeconds]);

  const handleAddManualGame = useCallback(
    (input: { name: string; packageName: string; category: string; coverUrl?: string }) => {
      if (games.some((g) => g.packageName.toLowerCase() === input.packageName.toLowerCase())) {
        showNotice(`${input.name} is already in your library`);
        return;
      }
      const nextGame: ManagedGame = {
        id: `game-${Date.now()}`,
        name: input.name,
        packageName: input.packageName,
        category: input.category,
        coverUrl: input.coverUrl || '/assets/pool/cover-rack.jpg',
        iconUrl: '/assets/pool/alfaj-logo.png',
        isFavorite: false,
        isInstalled: detectedAndroidApps.some((d) => d.packageName === input.packageName),
        versionLabel: 'Manual entry',
        totalLaunches: 0,
        totalPlaySeconds: 0,
        isManual: true,
        customProfile: {
          targetOrientation: 'landscape',
          autoDndOnLaunch: true,
          keepScreenAwake: true,
          graphicsProfile: preferences.graphicsMode,
          brightnessLevel: preferences.brightnessLevel,
          volumeLevel: preferences.volumeLevel,
        },
      };
      setGames((prev) => {
        const next = [...prev, nextGame];
        saveGames(next);
        return next;
      });
      showNotice(`Added ${input.name}`);
    },
    [detectedAndroidApps, games, preferences.brightnessLevel, preferences.graphicsMode, preferences.volumeLevel, showNotice]
  );

  const handleToggleFavorite = useCallback((gameId: string) => {
    setGames((prev) => {
      const next = prev.map((g) => (g.id === gameId ? { ...g, isFavorite: !g.isFavorite } : g));
      saveGames(next);
      return next;
    });
  }, []);

  const handleRemoveGame = useCallback(
    (gameId: string) => {
      setGames((prev) => {
        const next = prev.filter((g) => g.id !== gameId || g.isPrimary);
        saveGames(next);
        return next;
      });
      showNotice('Removed from launcher library');
    },
    [showNotice]
  );

  const handleUpdateGameProfile = useCallback((gameId: string, nextProfile: GameSettingsProfile) => {
    setGames((prev) => {
      const next = prev.map((g) =>
        g.id === gameId ? { ...g, customProfile: nextProfile } : g
      );
      saveGames(next);
      return next;
    });
  }, []);

  const handleResetAllData = useCallback(() => {
    clearAllLauncherData();
    setGames(DEFAULT_GAMES);
    setSessions([]);
    setProfile(DEFAULT_PROFILE);
    setPreferences(DEFAULT_PREFERENCES);
    setTimerRunning(false);
    setTimerSeconds(0);
    showNotice('Launcher data reset to defaults');
  }, [showNotice]);

  const navItems: Array<{
    id: GameSpaceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: 'Home', icon: Home },
    { id: 'games', label: 'Games', icon: Gamepad2 },
    { id: 'tools', label: 'Tools', icon: Wrench },
    { id: 'customize', label: 'Style', icon: Palette },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  // Subtle brightness dim overlay inside web preview (Android uses native WindowManager brightness)
  const webDimOpacity = !isNativeAndroid()
    ? Math.max(0, (100 - preferences.brightnessLevel) / 140)
    : 0;

  return (
    <div
      className="min-h-screen text-zinc-100 relative overflow-x-hidden flex flex-col"
      style={{ backgroundColor: 'var(--canvas-bg)' }}
    >
      {/* Dynamic Billiards Table Wallpaper Backdrop */}
      {activeWallpaper.imageUrl && (
        <div className="fixed inset-0 z-0 pointer-events-none">
          <img
            src={activeWallpaper.imageUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-22"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(6,10,8,0.82) 0%, rgba(6,10,8,0.92) 55%, rgba(6,10,8,0.97) 100%)',
            }}
          />
        </div>
      )}

      {/* Lightweight Animated Emerald Glow (Disabled in Fallback & Performance Modes) */}
      {preferences.animatedBackground &&
        preferences.graphicsMode === 'balanced' &&
        activeWallpaper.imageUrl !== null && (
          <div
            aria-hidden="true"
            className="ambient-felt-glow fixed -top-24 left-1/4 w-[60vw] h-[50vh] rounded-full pointer-events-none z-0"
            style={{
              background:
                'radial-gradient(circle, var(--accent-dim) 0%, rgba(0,0,0,0) 70%)',
            }}
          />
        )}

      {/* Clean 3-Zone Top Navigation Header */}
      <header className="sticky top-0 z-30 h-15 bg-[#060A08]/90 backdrop-blur-md border-b border-white/10 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className="font-display font-extrabold text-sm sm:text-base tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2.5"
        >
          <img
            src="/assets/pool/alfaj-logo.png"
            alt="ALFAJ GAME SPACE"
            className="w-8 h-8 rounded-lg object-cover border border-white/15 shrink-0"
          />
          <span>ALFAJ GAME SPACE</span>
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-400"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors ${
                  active
                    ? 'text-white font-semibold underline decoration-2 underline-offset-8 decoration-emerald-400'
                    : 'hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => handleLaunchGame(primaryGame)}
          className="btn-neon-launch min-h-[38px] px-4 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Play 8 Ball Pool</span>
        </button>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-12">
        {notice && (
          <div className="mb-4 px-4 py-3 rounded-2xl bg-[#0E1A13] border border-emerald-500/40 text-xs font-medium text-emerald-200">
            {notice}
          </div>
        )}

        {activeTab === 'dashboard' && (
          <DashboardView
            profile={profile}
            preferences={preferences}
            telemetry={telemetry}
            primaryGame={primaryGame}
            favoriteGames={favoriteGames}
            recentSessions={sessions}
            scanning={scanning}
            timerRunning={timerRunning}
            timerSeconds={timerSeconds}
            dndEnabled={dndEnabled}
            onLaunchGame={handleLaunchGame}
            onScanGames={() => handleScanGames(false)}
            onToggleDnd={handleToggleDnd}
            onCycleOrientation={handleCycleOrientation}
            onToggleTimer={() => setTimerRunning((r) => !r)}
            onToggleKeepAwake={() =>
              updatePreferences({ keepScreenOn: !preferences.keepScreenOn })
            }
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'games' && (
          <GamesLibraryView
            games={games}
            detectedAndroidApps={detectedAndroidApps}
            scanning={scanning}
            onScanDevice={() => handleScanGames(false)}
            onLaunchGame={handleLaunchGame}
            onToggleFavorite={handleToggleFavorite}
            onAddManualGame={handleAddManualGame}
            onRemoveGame={handleRemoveGame}
            onUpdateGameProfile={handleUpdateGameProfile}
          />
        )}

        {activeTab === 'tools' && (
          <ToolsView
            preferences={preferences}
            telemetry={telemetry}
            dndEnabled={dndEnabled}
            timerRunning={timerRunning}
            timerSeconds={timerSeconds}
            sessions={sessions}
            onToggleDnd={handleToggleDnd}
            onChangeBrightness={handleChangeBrightness}
            onChangeVolume={handleChangeVolume}
            onChangeOrientation={handleChangeOrientation}
            onToggleKeepAwake={() =>
              updatePreferences({ keepScreenOn: !preferences.keepScreenOn })
            }
            onToggleTimer={() => setTimerRunning((r) => !r)}
            onResetTimer={() => {
              setTimerRunning(false);
              setTimerSeconds(0);
            }}
            onLogTimerSession={handleLogTimerSession}
            onDeleteSession={(id) => {
              setSessions((prev) => {
                const next = prev.filter((s) => s.id !== id);
                saveSessions(next);
                return next;
              });
            }}
            onClearSessions={() => {
              setSessions([]);
              saveSessions([]);
              showNotice('Cleared session history');
            }}
          />
        )}

        {activeTab === 'customize' && (
          <CustomizeView
            profile={profile}
            preferences={preferences}
            onUpdateProfile={updateProfile}
            onUpdatePreferences={updatePreferences}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            preferences={preferences}
            onUpdatePreferences={updatePreferences}
            onResetAllData={handleResetAllData}
          />
        )}

        <footer className="mt-10 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
          <span>ALFAJ GAME SPACE · YOUR GAMING WORLD</span>
          <span>OpenGL ES Compatible · Lightweight Launcher</span>
        </footer>
      </main>

      {/* Mobile Bottom 5-Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-15 pb-safe bg-[#060A08]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer ${
                active ? 'text-emerald-400' : 'text-zinc-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Game Launch Splash Screen */}
      {launchingGame && (
        <LaunchSplashModal
          game={launchingGame}
          statusMessage={launchStatusMsg}
          openedPlayStore={launchOpenedStore}
          onComplete={() => executeGameLaunch(launchingGame)}
          onCancel={() => {
            setLaunchingGame(null);
            setLaunchStatusMsg(null);
            setLaunchOpenedStore(false);
          }}
        />
      )}

      {/* Web Preview Screen Dim Overlay */}
      {webDimOpacity > 0 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-50 bg-black pointer-events-none"
          style={{ opacity: webDimOpacity }}
        />
      )}
    </div>
  );
}

export default App;
