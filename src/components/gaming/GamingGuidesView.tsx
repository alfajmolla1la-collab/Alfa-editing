import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronRight,
  Copy,
  Cpu,
  Crosshair,
  Flame,
  Gauge,
  Smartphone,
} from 'lucide-react';
import {
  DEVICE_OPTIMIZATION_PROFILES,
  GAMING_GUIDES,
} from '../../data/gamingData';
import { detectDeviceHardware } from '../../services/gamingApi';
import {
  GamingFavorites,
  GamingGuide,
  GuidesSubTabId,
} from '../../types/gaming';

interface GamingGuidesViewProps {
  initialSubTab?: GuidesSubTabId;
  searchQuery: string;
  favorites: GamingFavorites;
  onToggleFavoriteGuide: (guideId: string) => void;
  onOpenSensitivityStudio: () => void;
}

const GUIDE_TABS: Array<{ id: GuidesSubTabId; label: string }> = [
  { id: 'all', label: 'All Guides' },
  { id: 'freefire', label: 'Free Fire / MAX' },
  { id: 'headshot', label: 'One-Tap Headshot' },
  { id: 'dpi', label: 'DPI Tuning' },
  { id: 'devices', label: 'Device Optimization' },
];

export const GamingGuidesView: React.FC<GamingGuidesViewProps> = ({
  initialSubTab = 'all',
  searchQuery,
  favorites,
  onToggleFavoriteGuide,
  onOpenSensitivityStudio,
}) => {
  const [subTab, setSubTab] = useState<GuidesSubTabId>(initialSubTab);
  const [selectedGuide, setSelectedGuide] = useState<GamingGuide>(GAMING_GUIDES[0]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const hardware = useMemo(() => detectDeviceHardware(), []);

  const filteredGuides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GAMING_GUIDES.filter((g) => {
      const catMatch =
        subTab === 'all' ||
        subTab === 'devices' ||
        g.category === subTab ||
        (subTab === 'freefire' && (g.gameTag.includes('Free Fire') || g.category === 'fps'));
      const qMatch =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q) ||
        g.gameTag.toLowerCase().includes(q) ||
        g.steps.some((s) => s.heading.toLowerCase().includes(q) || s.detail.toLowerCase().includes(q));
      return catMatch && qMatch;
    });
  }, [subTab, searchQuery]);

  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return DEVICE_OPTIMIZATION_PROFILES;
    return DEVICE_OPTIMIZATION_PROFILES.filter(
      (d) =>
        d.tierLabel.toLowerCase().includes(q) ||
        d.chipsets.toLowerCase().includes(q) ||
        d.examples.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const copySteps = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      // clipboard fallback unavailable
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#00FF87] tracking-wide">
            Tactical Playbooks & Device Tuning
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
            Free Fire & Pro Optimization Guides
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenSensitivityStudio}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#00FF87] hover:bg-[#1bff95] text-[#05070A] text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Crosshair className="w-4 h-4" />
          <span>Open Sensitivity Calculator</span>
        </button>
      </div>

      {/* Interactive Category Switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {GUIDE_TABS.map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#00C2FF] text-[#05070A] font-bold'
                  : 'bg-[#0D1117] border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Guides Split Layout (when not exclusively on devices tab) */}
      {subTab !== 'devices' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Guide List */}
          <div className="lg:col-span-5 space-y-2.5">
            {filteredGuides.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#0D1117] border border-zinc-800 text-sm text-zinc-400">
                No guides matched your search query. Clear search or switch category tabs.
              </div>
            ) : (
              filteredGuides.map((guide) => {
                const isActive = selectedGuide.id === guide.id;
                const isFav = favorites.guideIds.includes(guide.id);
                return (
                  <div
                    key={guide.id}
                    className={`rounded-2xl border p-4 transition-colors ${
                      isActive
                        ? 'bg-[#101822] border-[#00FF87]/70'
                        : 'bg-[#0D1117] border-zinc-800/90 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedGuide(guide)}
                        className="flex-1 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2 text-xs text-zinc-400">
                          <span className="text-[#00C2FF] font-medium">{guide.gameTag}</span>
                          <span aria-hidden="true">·</span>
                          <span>{guide.difficulty}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{guide.readMinutes} min</span>
                        </div>
                        <h3 className="text-sm sm:text-base font-bold text-white mt-1 leading-snug">
                          {guide.title}
                        </h3>
                        <p className="text-xs text-zinc-400 mt-1 line-clamp-2">{guide.summary}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteGuide(guide.id)}
                        aria-label={isFav ? 'Remove guide from favorites' : 'Save guide to favorites'}
                        className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-[#00FF87] cursor-pointer shrink-0"
                      >
                        <Bookmark
                          className={`w-4 h-4 ${
                            isFav ? 'text-[#00FF87] fill-[#00FF87]' : ''
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Active Guide Reader */}
          <div className="lg:col-span-7 rounded-2xl bg-[#0D1117] border border-zinc-800/90 p-5 sm:p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-zinc-800/80 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <span className="text-[#00FF87] font-semibold">{selectedGuide.gameTag}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedGuide.difficulty}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{selectedGuide.steps.length} steps</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">
                  {selectedGuide.title}
                </h2>
                <p className="text-sm text-zinc-300 mt-1.5 leading-relaxed">
                  {selectedGuide.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  copySteps(
                    selectedGuide.id,
                    `${selectedGuide.title}\n\n` +
                      selectedGuide.steps
                        .map((s, i) => `${i + 1}. ${s.heading}: ${s.detail}`)
                        .join('\n') +
                      `\n\nPro Tip: ${selectedGuide.proTip}`
                  )
                }
                className="min-h-[44px] px-3.5 rounded-xl bg-[#131A24] border border-zinc-800 hover:border-[#00C2FF] text-xs font-semibold text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedId === selectedGuide.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#00FF87]" />
                    <span className="text-[#00FF87]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#00C2FF]" />
                    <span>Copy Guide</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-4">
              {selectedGuide.steps.map((step, index) => (
                <div
                  key={step.heading}
                  className="pb-4 border-b border-zinc-800/60 last:border-b-0 last:pb-0 flex gap-3.5"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#141D29] text-[#00FF87] font-mono-tabular text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    0{index + 1}
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-white">{step.heading}</h3>
                      {step.metric && (
                        <span className="text-xs font-mono-tabular text-[#00C2FF]">
                          {step.metric}
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                      {step.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-[#0A1412] border border-[#00FF87]/35 p-4 flex items-start gap-3">
              <Flame className="w-4 h-4 text-[#00FF87] shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
                <span className="font-bold text-[#00FF87]">Tournament Tip: </span>
                {selectedGuide.proTip}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Device-Wise Optimization Section (always visible in All or Devices tab) */}
      {(subTab === 'all' || subTab === 'devices') && (
        <section className="space-y-4 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                Device-Wise FPS & Graphics Optimization
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Detected Device: <span className="text-zinc-200 font-mono-tabular">{hardware.cores} CPU Cores</span>
                <span aria-hidden="true"> · </span>
                <span className="text-zinc-200 font-mono-tabular">
                  {hardware.ramGb ? `${hardware.ramGb} GB RAM` : 'Android / Web'}
                </span>
                <span aria-hidden="true"> · </span>
                <span className="text-[#00C2FF] truncate">{hardware.gpuRenderer}</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredDevices.map((tier) => (
              <div
                key={tier.id}
                className="rounded-2xl bg-[#0D1117] border border-zinc-800/90 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#00C2FF] font-mono-tabular font-semibold">
                      <Cpu className="w-3.5 h-3.5" />
                      <span>{tier.ramRange}</span>
                    </div>
                    <h3 className="text-base font-bold text-white mt-1">{tier.tierLabel}</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">{tier.chipsets}</p>
                    <p className="text-xs text-zinc-500 mt-0.5">Examples: {tier.examples}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      copySteps(
                        tier.id,
                        `${tier.tierLabel}\nGraphics: ${tier.ffGraphics} | FPS: ${tier.ffFps} | DPI: ${tier.recommendedDpi}\n` +
                          tier.androidSteps.map((s) => `- ${s}`).join('\n')
                      )
                    }
                    className="min-h-[40px] px-3 rounded-xl bg-[#131A24] border border-zinc-800 text-xs font-medium text-zinc-300 hover:text-white flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {copiedId === tier.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#00FF87]" />
                        <span className="text-[#00FF87]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Settings Summary Strip (clean unboxed grid with hairline divider) */}
                <div className="grid grid-cols-4 gap-2 py-3 border-t border-b border-zinc-800/80 text-center">
                  <div>
                    <div className="text-[11px] text-zinc-400">Graphics</div>
                    <div className="text-xs font-bold text-white mt-0.5">{tier.ffGraphics}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400">FPS</div>
                    <div className="text-xs font-bold text-[#00FF87] font-mono-tabular mt-0.5">
                      {tier.ffFps}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400">Shadow</div>
                    <div className="text-xs font-bold text-white mt-0.5">{tier.shadow}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400">DPI</div>
                    <div className="text-xs font-bold text-[#00C2FF] font-mono-tabular mt-0.5">
                      {tier.recommendedDpi} dp
                    </div>
                  </div>
                </div>

                <ul className="space-y-2">
                  {tier.androidSteps.map((step) => (
                    <li key={step} className="flex items-start gap-2 text-xs text-zinc-300 leading-relaxed">
                      <ChevronRight className="w-3.5 h-3.5 text-[#00FF87] shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-[#0D1117] border border-zinc-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Smartphone className="w-5 h-5 text-[#00C2FF] shrink-0" />
              <div className="text-xs text-zinc-300">
                Want exact Sensitivity & Fire Button numbers matched to your phone&apos;s DPI and Hz?
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenSensitivityStudio}
              className="min-h-[44px] px-4 rounded-xl bg-[#131A24] border border-[#00FF87]/50 text-[#00FF87] text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Gauge className="w-4 h-4" />
              <span>Calculate for My Phone</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
