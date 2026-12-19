import React, { useState } from 'react';
import {
  Cpu,
  Info,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { AppPreferences, GraphicsMode } from '../../types/gamespace';

interface SettingsViewProps {
  preferences: AppPreferences;
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
  onResetAllData: () => void;
}

const GRAPHICS_MODES: Array<{
  id: GraphicsMode;
  title: string;
  desc: string;
}> = [
  {
    id: 'balanced',
    title: 'Balanced (Default)',
    desc: 'Smooth emerald glow effects and crisp wallpapers tuned for modern Android & Mali-G57 MC2.',
  },
  {
    id: 'performance',
    title: 'Performance (Low RAM)',
    desc: 'Minimizes backdrop blur and reduces animation overhead for cooler, battery-friendly sessions.',
  },
  {
    id: 'fallback',
    title: 'Fallback Graphics Mode',
    desc: 'Zero shadows, zero RGB loops, pure OpenGL ES 2.0 compatible flat UI for low-end devices. No Vulkan 1.3 required.',
  },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  preferences,
  onUpdatePreferences,
  onResetAllData,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-emerald-400">Performance &amp; Compatibility</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
          Settings
        </h1>
      </div>

      {/* Graphics & Compatibility */}
      <section className="rounded-2xl bg-[#0D1511]/95 border border-white/10 p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Cpu className="w-4 h-4 text-emerald-400" />
          <span>Graphics Mode &amp; Mali-G57 MC2 Compatibility</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {GRAPHICS_MODES.map((m) => {
            const active = preferences.graphicsMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onUpdatePreferences({ graphicsMode: m.id })}
                className={`p-4 rounded-2xl border text-left space-y-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-400 text-white'
                    : 'bg-black/35 border-white/10 text-zinc-300 hover:border-white/25'
                }`}
              >
                <div className="text-sm font-bold text-white">{m.title}</div>
                <p className="text-xs text-zinc-400 leading-relaxed">{m.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Launcher Behavior */}
      <section className="rounded-2xl bg-[#0D1511]/95 border border-white/10 p-5 divide-y divide-white/10">
        <div className="py-3 first:pt-0 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-white">Show Game Launch Screen</div>
            <div className="text-xs text-zinc-400">
              Brief 8 Ball Pool prep overlay before opening the installed app
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdatePreferences({ showLaunchSplash: !preferences.showLaunchSplash })
            }
            className={`min-h-[38px] px-4 rounded-xl text-xs font-bold cursor-pointer ${
              preferences.showLaunchSplash
                ? 'bg-emerald-500 text-[#031209]'
                : 'bg-white/10 text-zinc-300'
            }`}
          >
            {preferences.showLaunchSplash ? 'On' : 'Off'}
          </button>
        </div>

        <div className="py-3 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-white">Auto-Start Gaming Timer</div>
            <div className="text-xs text-zinc-400">
              Automatically tracks playtime when you tap Launch
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdatePreferences({
                autoStartTimerOnLaunch: !preferences.autoStartTimerOnLaunch,
              })
            }
            className={`min-h-[38px] px-4 rounded-xl text-xs font-bold cursor-pointer ${
              preferences.autoStartTimerOnLaunch
                ? 'bg-emerald-500 text-[#031209]'
                : 'bg-white/10 text-zinc-300'
            }`}
          >
            {preferences.autoStartTimerOnLaunch ? 'On' : 'Off'}
          </button>
        </div>

        <div className="py-3 last:pb-0 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-white">Keep Screen Awake</div>
            <div className="text-xs text-zinc-400">
              Uses Android FLAG_KEEP_SCREEN_ON while dashboard is open
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdatePreferences({ keepScreenOn: !preferences.keepScreenOn })
            }
            className={`min-h-[38px] px-4 rounded-xl text-xs font-bold cursor-pointer ${
              preferences.keepScreenOn
                ? 'bg-emerald-500 text-[#031209]'
                : 'bg-white/10 text-zinc-300'
            }`}
          >
            {preferences.keepScreenOn ? 'On' : 'Off'}
          </button>
        </div>
      </section>

      {/* Compliance & About */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#0D1511]/95 border border-white/10 p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Fair Play &amp; Privacy</span>
          </div>
          <p className="text-xs text-zinc-400 leading-relaxed">
            ALFAJ GAME SPACE is a standalone game launcher and system shortcut hub. It does not inject overlays into 8 Ball Pool, modify game memory, provide auto-aim or shot-assistance lines, or bypass game rules. All settings, profiles, and session logs stay strictly on your device.
          </p>
        </div>

        <div className="rounded-2xl bg-[#0D1511]/95 border border-white/10 p-5 flex items-start gap-4">
          <img
            src="/assets/pool/alfaj-logo.png"
            alt="ALFAJ GAME SPACE"
            className="w-14 h-14 rounded-2xl object-cover border border-white/15 shrink-0"
          />
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Info className="w-4 h-4 text-emerald-400" />
              <span>ALFAJ GAME SPACE</span>
            </div>
            <p className="text-xs text-zinc-300 font-medium">YOUR GAMING WORLD</p>
            <p className="text-xs text-zinc-400 font-mono-tabular">
              v4.0 · Package: com.alfa.editorpro · OpenGL ES 2.0/3.2
            </p>
          </div>
        </div>
      </div>

      {/* Reset Local Data */}
      <section className="rounded-2xl bg-[#0D1511]/95 border border-white/10 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-white">Reset Launcher Data</div>
          <div className="text-xs text-zinc-400">
            Clears manual games, session history, custom profile, and theme preferences.
          </div>
        </div>
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="min-h-[42px] px-4 rounded-xl bg-white/5 hover:bg-rose-500/15 border border-white/15 text-xs font-bold text-rose-300 flex items-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Reset Data</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[42px] px-4 rounded-xl bg-white/10 text-xs font-bold text-zinc-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onResetAllData();
                setConfirmReset(false);
              }}
              className="min-h-[42px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
            >
              Confirm Reset
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
