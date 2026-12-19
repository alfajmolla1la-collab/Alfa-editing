import React from 'react';
import {
  Activity,
  Battery,
  BatteryCharging,
  BellOff,
  Cpu,
  Gauge,
  MemoryStick,
  Play,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  Star,
  Sun,
  Thermometer,
  Timer,
  Wifi,
} from 'lucide-react';
import {
  AppPreferences,
  DeviceTelemetry,
  GameSessionRecord,
  GameSpaceTab,
  ManagedGame,
  PlayerProfile,
} from '../../types/gamespace';

interface DashboardViewProps {
  profile: PlayerProfile;
  preferences: AppPreferences;
  telemetry: DeviceTelemetry;
  primaryGame: ManagedGame;
  favoriteGames: ManagedGame[];
  recentSessions: GameSessionRecord[];
  scanning: boolean;
  timerRunning: boolean;
  timerSeconds: number;
  dndEnabled: boolean;
  onLaunchGame: (game: ManagedGame) => void;
  onScanGames: () => void;
  onToggleDnd: () => void;
  onCycleOrientation: () => void;
  onToggleTimer: () => void;
  onToggleKeepAwake: () => void;
  onNavigateTab: (tab: GameSpaceTab) => void;
}

function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${String(s).padStart(2, '0')}s`;
  return `${s}s`;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  preferences,
  telemetry,
  primaryGame,
  favoriteGames,
  recentSessions,
  scanning,
  timerRunning,
  timerSeconds,
  dndEnabled,
  onLaunchGame,
  onScanGames,
  onToggleDnd,
  onCycleOrientation,
  onToggleTimer,
  onToggleKeepAwake,
  onNavigateTab,
}) => {
  const totalPlaySec = recentSessions.reduce((sum, s) => sum + s.durationSeconds, 0);

  return (
    <div className="space-y-6">
      {/* Hero Anchor: Dedicated 8 Ball Pool Launcher Card */}
      <section className="rgb-frame relative rounded-3xl overflow-hidden border border-white/10 bg-[#0A130E]">
        <img
          src={primaryGame.coverUrl || '/assets/pool/hero-table.jpg'}
          alt="8 Ball Pool tournament table"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-70"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(100deg, rgba(6,10,8,0.94) 0%, rgba(6,10,8,0.78) 52%, rgba(6,10,8,0.38) 100%)',
          }}
        />

        <div className="relative z-10 p-5 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-xl space-y-3.5">
            <div className="flex items-center gap-3">
              <img
                src="/assets/pool/alfaj-logo.png"
                alt="ALFAJ GAME SPACE"
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border border-white/15 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-emerald-400">
                  ALFAJ GAME SPACE · Welcome back, {profile.displayName}
                </p>
                <p className="text-xs text-zinc-400 truncate">
                  {primaryGame.isInstalled
                    ? `Installed · ${primaryGame.versionLabel}`
                    : 'Not detected yet · Ready to launch or install'}
                </p>
              </div>
            </div>

            <div className="space-y-1">
              <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight leading-[1.06]">
                8 Ball Pool Space
              </h1>
              <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-lg">
                Your dedicated dark-table launcher, live hardware monitor, and quick gaming tools — tuned for smooth OpenGL ES play.
              </p>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onLaunchGame(primaryGame)}
                className="btn-neon-launch min-h-[48px] px-6 rounded-2xl text-sm font-bold flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play 8 Ball Pool</span>
              </button>

              <button
                type="button"
                onClick={onScanGames}
                disabled={scanning}
                className="min-h-[48px] px-4 rounded-2xl bg-black/50 hover:bg-black/70 border border-white/15 text-sm font-semibold text-white flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 text-emerald-400 ${scanning ? 'animate-spin' : ''}`} />
                <span>{scanning ? 'Scanning...' : 'Detect Game'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 sm:gap-6 pt-4 lg:pt-0 border-t lg:border-t-0 border-white/10 text-left lg:text-right">
            <div>
              <div className="text-xs text-zinc-400">Live FPS</div>
              <div className="text-xl sm:text-2xl font-bold font-mono-tabular text-white">
                {telemetry.fps}
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Sessions</div>
              <div className="text-xl sm:text-2xl font-bold font-mono-tabular text-emerald-400">
                {recentSessions.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Graphics</div>
              <div className="text-sm sm:text-base font-semibold text-zinc-100 capitalize mt-1">
                {preferences.graphicsMode}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Device Telemetry Dashboard */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg sm:text-xl font-bold text-white">Device Performance</h2>
          <p className="text-xs text-zinc-400">
            {telemetry.source === 'android-native'
              ? `${telemetry.deviceModel} · Android ${telemetry.androidVersion}`
              : 'Live browser runtime · Full sensor telemetry inside Android APK'}
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {/* RAM Usage */}
          <div className="rounded-2xl bg-[#0D1511]/90 border border-white/10 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>RAM Usage</span>
              <MemoryStick className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold font-mono-tabular text-white">
              {telemetry.ramPercent !== null ? `${telemetry.ramPercent}%` : telemetry.ramTotalMb ? `${Math.round(telemetry.ramTotalMb / 1024)} GB` : 'Auto'}
            </div>
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${telemetry.ramPercent ?? 28}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
            <div className="text-xs font-mono-tabular text-zinc-400 truncate">
              {telemetry.ramUsedMb !== null && telemetry.ramTotalMb !== null
                ? `${telemetry.ramUsedMb} / ${telemetry.ramTotalMb} MB`
                : telemetry.lowMemory
                ? 'Low RAM device mode'
                : 'Lightweight launcher'}
            </div>
          </div>

          {/* CPU Info */}
          <div className="rounded-2xl bg-[#0D1511]/90 border border-white/10 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>CPU Processor</span>
              <Cpu className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold font-mono-tabular text-white">
              {telemetry.cpuCores} Cores
            </div>
            <div className="text-xs text-zinc-300 truncate">{telemetry.hardware}</div>
            <div className="text-xs font-mono-tabular text-zinc-400 truncate">
              {telemetry.cpuAbi}
            </div>
          </div>

          {/* GPU Info */}
          <div className="rounded-2xl bg-[#0D1511]/90 border border-white/10 p-4 space-y-2.5 col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>GPU &amp; Rendering</span>
              <Gauge className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-base sm:text-lg font-bold text-white leading-snug truncate">
              {telemetry.gpuRenderer}
            </div>
            <div className="text-xs text-emerald-400">
              OpenGL ES compatible · No Vulkan 1.3 required
            </div>
            <div className="text-xs text-zinc-400">
              {preferences.graphicsMode === 'fallback'
                ? 'Fallback Graphics Mode active'
                : 'Mali-G57 MC2 ready'}
            </div>
          </div>

          {/* Battery & Temperature */}
          <div className="rounded-2xl bg-[#0D1511]/90 border border-white/10 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Battery</span>
              {telemetry.batteryCharging ? (
                <BatteryCharging className="w-4 h-4 text-emerald-400" />
              ) : (
                <Battery className="w-4 h-4 text-emerald-400" />
              )}
            </div>
            <div className="text-2xl font-bold font-mono-tabular text-white">
              {telemetry.batteryPercent !== null ? `${telemetry.batteryPercent}%` : 'N/A'}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Thermometer className="w-3.5 h-3.5 text-zinc-400" />
              <span className="font-mono-tabular">
                {telemetry.temperatureC !== null
                  ? `${telemetry.temperatureC.toFixed(1)} °C`
                  : telemetry.batteryCharging
                  ? 'Charging'
                  : 'Temp on APK'}
              </span>
            </div>
          </div>

          {/* Network Monitor */}
          <div className="rounded-2xl bg-[#0D1511]/90 border border-white/10 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Network</span>
              <Wifi className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-white truncate">{telemetry.networkType}</div>
            <div className="text-xs font-mono-tabular text-zinc-400">
              {telemetry.downlinkMbps !== null && telemetry.downlinkMbps > 0
                ? `${telemetry.downlinkMbps} Mbps est.`
                : navigator.onLine
                ? 'Connection active'
                : 'No internet'}
            </div>
          </div>

          {/* FPS & Session Monitor */}
          <div className="rounded-2xl bg-[#0D1511]/90 border border-white/10 p-4 space-y-2.5 col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Frame Rate &amp; Timer</span>
              <Activity className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono-tabular text-white">
                {telemetry.fps} FPS
              </span>
              <span className="text-xs text-zinc-400 font-mono-tabular">
                · {formatDuration(timerSeconds)}
              </span>
            </div>
            <div className="text-xs text-zinc-400">
              {timerRunning ? 'Gaming timer running' : 'Total logged: ' + formatDuration(totalPlaySec)}
            </div>
          </div>
        </div>
      </section>

      {/* Quick Gaming Tools Bar */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Quick Gaming Tools</h2>
          <button
            type="button"
            onClick={() => onNavigateTab('tools')}
            className="text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
          >
            All Tools
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={onToggleDnd}
            className={`min-h-[60px] px-4 rounded-2xl border flex items-center gap-3 text-left cursor-pointer transition-colors ${
              dndEnabled
                ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                : 'bg-[#0D1511]/90 border-white/10 text-zinc-200 hover:border-white/25'
            }`}
          >
            <BellOff className={`w-4 h-4 shrink-0 ${dndEnabled ? 'text-emerald-400' : 'text-zinc-400'}`} />
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">Do Not Disturb</div>
              <div className="text-[11px] text-zinc-400">{dndEnabled ? 'Active' : 'Off'}</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onToggleKeepAwake}
            className={`min-h-[60px] px-4 rounded-2xl border flex items-center gap-3 text-left cursor-pointer transition-colors ${
              preferences.keepScreenOn
                ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                : 'bg-[#0D1511]/90 border-white/10 text-zinc-200 hover:border-white/25'
            }`}
          >
            <Sun className={`w-4 h-4 shrink-0 ${preferences.keepScreenOn ? 'text-emerald-400' : 'text-zinc-400'}`} />
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">Screen Awake</div>
              <div className="text-[11px] text-zinc-400">
                {preferences.keepScreenOn ? 'Enabled' : 'System Default'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onCycleOrientation}
            className="min-h-[60px] px-4 rounded-2xl bg-[#0D1511]/90 border border-white/10 hover:border-white/25 text-zinc-200 flex items-center gap-3 text-left cursor-pointer transition-colors"
          >
            <RotateCw className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">Orientation</div>
              <div className="text-[11px] text-zinc-400 capitalize">{preferences.orientationMode}</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onToggleTimer}
            className={`min-h-[60px] px-4 rounded-2xl border flex items-center gap-3 text-left cursor-pointer transition-colors ${
              timerRunning
                ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                : 'bg-[#0D1511]/90 border-white/10 text-zinc-200 hover:border-white/25'
            }`}
          >
            <Timer className={`w-4 h-4 shrink-0 ${timerRunning ? 'text-emerald-400' : 'text-zinc-400'}`} />
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">Session Timer</div>
              <div className="text-[11px] font-mono-tabular text-zinc-400">
                {timerRunning ? formatDuration(timerSeconds) : 'Start'}
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Favorites & Fair Play Note */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 rounded-2xl bg-[#0D1511]/90 border border-white/10 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Star className="w-4 h-4 text-emerald-400" />
              <span>Favorite Games</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('games')}
              className="text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
            >
              Manage Library
            </button>
          </div>
          <div className="space-y-2.5">
            {favoriteGames.map((game) => (
              <div
                key={game.id}
                className="flex items-center justify-between gap-3 py-2.5 border-b border-white/5 last:border-b-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={game.iconUrl || '/assets/pool/alfaj-logo.png'}
                    alt={game.name}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-xl object-cover border border-white/10 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">{game.name}</div>
                    <div className="text-xs text-zinc-400 truncate">
                      {game.category} · {game.totalLaunches} launches
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onLaunchGame(game)}
                  className="min-h-[40px] px-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-bold text-emerald-300 cursor-pointer shrink-0"
                >
                  Launch
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-[#0D1511]/90 border border-white/10 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Official Game Launcher</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              ALFAJ GAME SPACE launches the original installed 8 Ball Pool app and surfaces real device metrics and Android shortcuts. It never modifies game files, adds aiming guides, or alters gameplay.
            </p>
          </div>
          <div className="text-xs text-zinc-400 font-mono-tabular pt-3 border-t border-white/10">
            Package: com.miniclip.eightballpool · OpenGL ES Safe
          </div>
        </div>
      </div>
    </div>
  );
};
