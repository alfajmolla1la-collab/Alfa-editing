import React, { useState } from 'react';
import {
  BellOff,
  Clock,
  ExternalLink,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Save,
  Sun,
  Trash2,
  Volume2,
  Wifi,
} from 'lucide-react';
import { openAndroidSettingsNative } from '../../services/gameSpaceNative';
import {
  AppPreferences,
  DeviceTelemetry,
  GameSessionRecord,
  OrientationPreference,
} from '../../types/gamespace';

interface ToolsViewProps {
  preferences: AppPreferences;
  telemetry: DeviceTelemetry;
  dndEnabled: boolean;
  timerRunning: boolean;
  timerSeconds: number;
  sessions: GameSessionRecord[];
  onToggleDnd: () => void;
  onChangeBrightness: (level: number) => void;
  onChangeVolume: (level: number) => void;
  onChangeOrientation: (mode: OrientationPreference) => void;
  onToggleKeepAwake: () => void;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  onLogTimerSession: () => void;
  onDeleteSession: (id: string) => void;
  onClearSessions: () => void;
}

function fmtClock(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ToolsView: React.FC<ToolsViewProps> = ({
  preferences,
  telemetry,
  dndEnabled,
  timerRunning,
  timerSeconds,
  sessions,
  onToggleDnd,
  onChangeBrightness,
  onChangeVolume,
  onChangeOrientation,
  onToggleKeepAwake,
  onToggleTimer,
  onResetTimer,
  onLogTimerSession,
  onDeleteSession,
  onClearSessions,
}) => {
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [testingNet, setTestingNet] = useState(false);

  const runNetworkCheck = async () => {
    setTestingNet(true);
    const start = performance.now();
    try {
      await fetch('/api/health', { cache: 'no-store' });
      setPingMs(Math.max(1, Math.round(performance.now() - start)));
    } catch {
      setPingMs(-1);
    } finally {
      setTestingNet(false);
    }
  };

  const totalPlaySec = sessions.reduce((acc, s) => acc + s.durationSeconds, 0);
  const avgFps =
    sessions.length > 0
      ? Math.round(sessions.reduce((acc, s) => acc + s.avgFps, 0) / sessions.length)
      : telemetry.fps;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-emerald-400">Shortcuts &amp; Activity</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
          Gaming Tools &amp; Stats
        </h1>
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Do Not Disturb & Orientation */}
        <div className="rounded-2xl bg-[#0D1511]/95 border border-white/10 p-5 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <BellOff className="w-5 h-5 text-emerald-400" />
              <div>
                <div className="text-sm font-bold text-white">Do Not Disturb</div>
                <div className="text-xs text-zinc-400">Silence calls &amp; alerts while playing</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleDnd}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-bold cursor-pointer ${
                dndEnabled
                  ? 'bg-emerald-500 text-[#031209]'
                  : 'bg-white/10 text-zinc-200 hover:bg-white/15'
              }`}
            >
              {dndEnabled ? 'Active' : 'Enable'}
            </button>
          </div>

          <div className="pt-4 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <RotateCw className="w-4 h-4 text-emerald-400" />
                <span>Screen Orientation</span>
              </div>
              <button
                type="button"
                onClick={() => openAndroidSettingsNative('display')}
                className="text-xs text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Display Settings</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['auto', 'landscape', 'portrait'] as OrientationPreference[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeOrientation(mode)}
                  className={`min-h-[42px] rounded-xl text-xs font-semibold capitalize cursor-pointer ${
                    preferences.orientationMode === mode
                      ? 'bg-emerald-500 text-[#031209] font-bold'
                      : 'bg-white/5 border border-white/10 text-zinc-300'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex items-center justify-between">
            <div>
              <div className="text-sm font-bold text-white">Keep Screen Awake</div>
              <div className="text-xs text-zinc-400">Prevent screen dimming on launcher</div>
            </div>
            <button
              type="button"
              onClick={onToggleKeepAwake}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-bold cursor-pointer ${
                preferences.keepScreenOn
                  ? 'bg-emerald-500 text-[#031209]'
                  : 'bg-white/10 text-zinc-300'
              }`}
            >
              {preferences.keepScreenOn ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        {/* Brightness & Volume */}
        <div className="rounded-2xl bg-[#0D1511]/95 border border-white/10 p-5 space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-bold text-white flex items-center gap-2">
                <Sun className="w-4 h-4 text-emerald-400" />
                Brightness Shortcut
              </span>
              <span className="font-mono-tabular text-xs text-emerald-400">
                {preferences.brightnessLevel}%
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={100}
              value={preferences.brightnessLevel}
              onChange={(e) => onChangeBrightness(Number(e.target.value))}
              className="w-full gs-slider"
            />
          </div>

          <div className="space-y-2.5 pt-4 border-t border-white/10">
            <div className="flex items-center justify-between text-sm">
              <span className="font-bold text-white flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-emerald-400" />
                Media Volume
              </span>
              <span className="font-mono-tabular text-xs text-emerald-400">
                {preferences.volumeLevel}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={preferences.volumeLevel}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
              className="w-full gs-slider"
            />
            <button
              type="button"
              onClick={() => openAndroidSettingsNative('sound')}
              className="text-xs text-zinc-400 hover:text-emerald-400 flex items-center gap-1 cursor-pointer"
            >
              <span>Open Android Sound Settings</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">
                  {telemetry.networkType}
                </div>
                <div className="text-xs font-mono-tabular text-zinc-400">
                  {pingMs === null
                    ? 'Tap check to measure latency'
                    : pingMs < 0
                    ? 'Offline / unreachable'
                    : `${pingMs} ms response`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={runNetworkCheck}
              disabled={testingNet}
              className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer shrink-0"
            >
              {testingNet ? 'Checking...' : 'Check Ping'}
            </button>
          </div>
        </div>
      </div>

      {/* Gaming Session Timer */}
      <section className="rounded-2xl bg-[#0D1511]/95 border border-white/10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-1">
          <div className="text-xs text-emerald-400 font-medium flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>Gaming Timer</span>
          </div>
          <div className="text-4xl sm:text-5xl font-bold font-mono-tabular text-white tracking-tight">
            {fmtClock(timerSeconds)}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleTimer}
            className="btn-neon-launch min-h-[46px] px-5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
            <span>{timerRunning ? 'Pause' : 'Start Timer'}</span>
          </button>
          <button
            type="button"
            disabled={timerSeconds < 5}
            onClick={onLogTimerSession}
            className="min-h-[46px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Save className="w-4 h-4 text-emerald-400" />
            <span>Save Session</span>
          </button>
          <button
            type="button"
            onClick={onResetTimer}
            aria-label="Reset timer"
            className="min-w-[46px] min-h-[46px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Gaming Statistics & Session History */}
      <section className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#0D1511]/90 border border-white/10 p-4">
            <div className="text-xs text-zinc-400">Total Sessions</div>
            <div className="text-2xl font-bold font-mono-tabular text-white mt-1">
              {sessions.length}
            </div>
          </div>
          <div className="rounded-2xl bg-[#0D1511]/90 border border-white/10 p-4">
            <div className="text-xs text-zinc-400">Total Playtime</div>
            <div className="text-2xl font-bold font-mono-tabular text-emerald-400 mt-1">
              {Math.round(totalPlaySec / 60)}m
            </div>
          </div>
          <div className="rounded-2xl bg-[#0D1511]/90 border border-white/10 p-4">
            <div className="text-xs text-zinc-400">Average FPS</div>
            <div className="text-2xl font-bold font-mono-tabular text-white mt-1">
              {avgFps}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0D1511]/95 border border-white/10 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Game Session History</h2>
            {sessions.length > 0 && (
              <button
                type="button"
                onClick={onClearSessions}
                className="text-xs font-semibold text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            )}
          </div>

          {sessions.length === 0 ? (
            <p className="text-xs text-zinc-400 py-4 text-center">
              No sessions recorded yet. Launch 8 Ball Pool or use the Gaming Timer to log playtime.
            </p>
          ) : (
            <div className="divide-y divide-white/5">
              {sessions.slice(0, 20).map((s) => (
                <div
                  key={s.id}
                  className="py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">{s.gameName}</div>
                    <div className="text-zinc-400 font-mono-tabular mt-0.5">
                      {new Date(s.startedAt).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · {Math.max(1, Math.round(s.durationSeconds / 60))}m · {s.avgFps} FPS ·{' '}
                      {s.graphicsMode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteSession(s.id)}
                    aria-label="Delete session"
                    className="w-9 h-9 rounded-lg text-zinc-500 hover:text-rose-400 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
