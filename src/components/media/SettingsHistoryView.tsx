import React from 'react';
import {
  Clock,
  Globe,
  History,
  Info,
  Moon,
  Play,
  Search,
  Shield,
  Sun,
  Trash2,
} from 'lucide-react';
import { LANGUAGE_OPTIONS, TranslationStrings } from '../../data/i18n';
import {
  AppSettings,
  SearchHistoryItem,
  WatchHistoryItem,
} from '../../types/media';

interface SettingsHistoryViewProps {
  t: TranslationStrings;
  settings: AppSettings;
  searchHistory: SearchHistoryItem[];
  watchHistory: WatchHistoryItem[];
  offlineCount: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onReplaySearch: (query: string) => void;
  onClearSearchHistory: () => void;
  onReplayWatchItem: (item: WatchHistoryItem) => void;
  onClearWatchHistory: () => void;
}

export const SettingsHistoryView: React.FC<SettingsHistoryViewProps> = ({
  t,
  settings,
  searchHistory,
  watchHistory,
  offlineCount,
  onUpdateSettings,
  onReplaySearch,
  onClearSearchHistory,
  onReplayWatchItem,
  onClearWatchHistory,
}) => {
  const formatTime = (ms: number) =>
    new Date(ms).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
          Preferences, Multi-Language &amp; Activity
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white tracking-tight mt-0.5">
          {t.settingsTitle}
        </h1>
      </div>

      {/* Appearance, Language & Download Settings */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Theme Mode */}
        <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-white">
            {settings.theme === 'dark' ? (
              <Moon className="w-4 h-4 text-rose-500" />
            ) : (
              <Sun className="w-4 h-4 text-amber-500" />
            )}
            <span>{t.appearance}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'dark' })}
              className={`min-h-[42px] rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                settings.theme === 'dark'
                  ? 'bg-rose-600 border-rose-600 text-white'
                  : 'bg-zinc-50 dark:bg-[#0C0D12] border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>{t.darkMode}</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'light' })}
              className={`min-h-[42px] rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                settings.theme === 'light'
                  ? 'bg-rose-600 border-rose-600 text-white'
                  : 'bg-zinc-50 dark:bg-[#0C0D12] border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>{t.lightMode}</span>
            </button>
          </div>
        </div>

        {/* Language */}
        <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-white">
            <Globe className="w-4 h-4 text-rose-500" />
            <span>{t.languageLabel}</span>
          </div>
          <select
            aria-label={t.languageLabel}
            value={settings.language}
            onChange={(e) =>
              onUpdateSettings({
                language: e.target.value as AppSettings['language'],
              })
            }
            className="w-full h-11 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0D12] border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-900 dark:text-white focus:border-rose-500 focus:outline-none cursor-pointer"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Download Preferences */}
        <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-5 space-y-3">
          <div className="text-sm font-bold text-zinc-900 dark:text-white">
            {t.downloadPrefs}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              Auto-save to Android Gallery
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ saveToDeviceGallery: !settings.saveToDeviceGallery })
              }
              className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                settings.saveToDeviceGallery
                  ? 'bg-emerald-600 text-white'
                  : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              {settings.saveToDeviceGallery ? 'Enabled' : 'App Vault Only'}
            </button>
          </div>
          <div className="text-xs font-mono-tabular text-zinc-500 dark:text-zinc-400">
            Offline Library: {offlineCount} saved items
          </div>
        </div>
      </div>

      {/* Search & Browsing/Watch History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Search History */}
        <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-white">
              <Search className="w-4 h-4 text-rose-500" />
              <span>
                {t.searchHistory} ({searchHistory.length})
              </span>
            </div>
            {searchHistory.length > 0 && (
              <button
                type="button"
                onClick={onClearSearchHistory}
                className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.clearAll}</span>
              </button>
            )}
          </div>

          {searchHistory.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Your recent video and music searches appear here.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {searchHistory.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onReplaySearch(item.query)}
                  className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-[#0C0D12] border border-zinc-200 dark:border-zinc-800 hover:border-rose-500 flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                    {item.query}
                  </span>
                  <span className="text-[11px] font-mono-tabular text-zinc-500 shrink-0">
                    {formatTime(item.timestamp)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Watch & Browsing History */}
        <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-white">
              <History className="w-4 h-4 text-rose-500" />
              <span>
                {t.watchHistory} ({watchHistory.length})
              </span>
            </div>
            {watchHistory.length > 0 && (
              <button
                type="button"
                onClick={onClearWatchHistory}
                className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.clearAll}</span>
              </button>
            )}
          </div>

          {watchHistory.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Videos and audio tracks you open appear here for instant resume.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {watchHistory.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onReplayWatchItem(item)}
                  className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-[#0C0D12] border border-zinc-200 dark:border-zinc-800 hover:border-rose-500 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5 mt-0.5">
                      <Clock className="w-3 h-3" />
                      <span>{formatTime(item.watchedAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.subtitle}</span>
                    </div>
                  </div>
                  <Play className="w-4 h-4 text-rose-500 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Privacy Policy & About Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-white">
            <Shield className="w-4 h-4 text-emerald-500" />
            <span>{t.privacyPolicy}</span>
          </div>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            ALFA VIDEO PRO stores your playlists, offline media vault, search history, watch history, and display settings strictly on your device using IndexedDB and Android MediaStore. We do not sell personal data or upload browsing logs.
          </p>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            YouTube content is browsed exclusively via authorized YouTube Data API v3 / official channel feeds and played through the official embedded YouTube player. Downloading YouTube or DRM-protected streams is disabled by design to honor creator copyrights and platform Terms of Service.
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-5 flex items-start gap-4">
          <img
            src="/assets/media/alfa-logo.png"
            alt="ALFA VIDEO PRO"
            className="w-14 h-14 rounded-2xl object-cover shrink-0 border border-zinc-200 dark:border-zinc-800"
          />
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-white">
              <Info className="w-4 h-4 text-rose-500" />
              <span>{t.aboutSection}</span>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Version 3.0 · Package ID <span className="font-mono-tabular">com.alfa.editorpro</span>. Built with Capacitor Android native MediaStore &amp; Picture-in-Picture support, HTTP Range resumable legal media downloads, and background playlist playback.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
