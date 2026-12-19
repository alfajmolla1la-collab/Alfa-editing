import React from 'react';
import { Check, Image, Palette, Sparkles, User } from 'lucide-react';
import { ACCENT_THEMES, WALLPAPER_OPTIONS } from '../../data/gamespaceDefaults';
import {
  AppPreferences,
  PlayerProfile,
} from '../../types/gamespace';

interface CustomizeViewProps {
  profile: PlayerProfile;
  preferences: AppPreferences;
  onUpdateProfile: (patch: Partial<PlayerProfile>) => void;
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
}

const BALL_OPTIONS: Array<{ id: PlayerProfile['avatarBall']; label: string; bg: string; fg: string }> = [
  { id: '8', label: '8', bg: '#0A0A0C', fg: '#FFFFFF' },
  { id: '1', label: '1', bg: '#EAB308', fg: '#09090B' },
  { id: '9', label: '9', bg: '#10B981', fg: '#04120A' },
  { id: 'cue', label: 'C', bg: '#F4F4F5', fg: '#09090B' },
];

export const CustomizeView: React.FC<CustomizeViewProps> = ({
  profile,
  preferences,
  onUpdateProfile,
  onUpdatePreferences,
}) => {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-emerald-400">Visual Studio</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
          Customize Your Space
        </h1>
      </div>

      {/* Custom Player Profile */}
      <section className="rounded-2xl bg-[#0D1511]/95 border border-white/10 p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <User className="w-4 h-4 text-emerald-400" />
          <span>Custom Player Profile</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-4 flex items-center gap-2">
            {BALL_OPTIONS.map((b) => {
              const selected = profile.avatarBall === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onUpdateProfile({ avatarBall: b.id })}
                  className={`w-12 h-12 rounded-full font-display font-extrabold text-lg flex items-center justify-center border-2 cursor-pointer transition-transform ${
                    selected ? 'border-emerald-400 scale-105' : 'border-white/15 opacity-75'
                  }`}
                  style={{ backgroundColor: b.bg, color: b.fg }}
                  aria-label={`Select ball ${b.label}`}
                >
                  {b.label}
                </button>
              );
            })}
          </div>

          <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={profile.displayName}
              onChange={(e) => onUpdateProfile({ displayName: e.target.value })}
              placeholder="Player name"
              className="h-11 px-3.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:border-emerald-400 focus:outline-none"
            />
            <input
              type="text"
              value={profile.playerTitle}
              onChange={(e) => onUpdateProfile({ playerTitle: e.target.value })}
              placeholder="Title (e.g. 8 Ball Pool Contender)"
              className="h-11 px-3.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Gaming Themes & RGB Lighting */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#0D1511]/95 border border-white/10 p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Palette className="w-4 h-4 text-emerald-400" />
            <span>Custom Gaming Theme</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {ACCENT_THEMES.map((theme) => {
              const active = preferences.themeAccent === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => onUpdatePreferences({ themeAccent: theme.id })}
                  className={`min-h-[52px] px-3.5 rounded-xl border flex items-center justify-between text-left cursor-pointer ${
                    active
                      ? 'bg-white/10 border-emerald-400 text-white'
                      : 'bg-black/40 border-white/10 text-zinc-300'
                  }`}
                >
                  <span className="flex items-center gap-2.5 text-xs font-semibold">
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-white/20"
                      style={{ backgroundColor: theme.accentHex }}
                    />
                    <span>{theme.label}</span>
                  </span>
                  {active && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl bg-[#0D1511]/95 border border-white/10 p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span>Visual Effects</span>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-white/10">
            <div>
              <div className="text-xs font-bold text-white">Animated Background</div>
              <div className="text-[11px] text-zinc-400">
                Subtle GPU-friendly felt lighting drift
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdatePreferences({ animatedBackground: !preferences.animatedBackground })
              }
              className={`min-h-[38px] px-4 rounded-xl text-xs font-bold cursor-pointer ${
                preferences.animatedBackground
                  ? 'bg-emerald-500 text-[#031209]'
                  : 'bg-white/10 text-zinc-300'
              }`}
            >
              {preferences.animatedBackground ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between py-2">
            <div>
              <div className="text-xs font-bold text-white">RGB Edge Lighting</div>
              <div className="text-[11px] text-zinc-400">
                Soft color shift on primary launcher frame
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdatePreferences({ rgbLighting: !preferences.rgbLighting })}
              className={`min-h-[38px] px-4 rounded-xl text-xs font-bold cursor-pointer ${
                preferences.rgbLighting
                  ? 'bg-emerald-500 text-[#031209]'
                  : 'bg-white/10 text-zinc-300'
              }`}
            >
              {preferences.rgbLighting ? 'On' : 'Off'}
            </button>
          </div>
        </div>
      </section>

      {/* 8 Ball Pool Wallpapers */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Image className="w-4 h-4 text-emerald-400" />
          <span>8 Ball Pool Wallpapers</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {WALLPAPER_OPTIONS.map((wp) => {
            const active = preferences.wallpaperId === wp.id;
            return (
              <button
                key={wp.id}
                type="button"
                onClick={() => onUpdatePreferences({ wallpaperId: wp.id })}
                className={`rounded-2xl overflow-hidden border text-left cursor-pointer transition-colors ${
                  active
                    ? 'border-emerald-400 bg-emerald-500/10'
                    : 'border-white/10 bg-[#0D1511]/95 hover:border-white/25'
                }`}
              >
                <div className="relative aspect-video bg-[#040705]">
                  {wp.imageUrl ? (
                    <img
                      src={wp.imageUrl}
                      alt={wp.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
                      OLED Black Canvas
                    </div>
                  )}
                  {active && (
                    <div className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-emerald-500 text-[#031209] flex items-center justify-center">
                      <Check className="w-4 h-4" />
                    </div>
                  )}
                </div>
                <div className="p-3.5">
                  <div className="text-sm font-bold text-white">{wp.label}</div>
                  <div className="text-xs text-zinc-400">{wp.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
