import React, { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Cpu,
  Crosshair,
  Gauge,
  LayoutGrid,
  Move,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_HUD_PRESETS,
  DEVICE_OPTIMIZATION_PROFILES,
} from '../../data/gamingData';
import {
  calculateProSensitivity,
  detectDeviceHardware,
} from '../../services/gamingApi';
import { uid } from '../../services/mediaProcessor';
import {
  CustomHudLayout,
  GamingFavorites,
  HudButtonNode,
  SensitivityPreset,
  StudioSubTabId,
} from '../../types/gaming';

interface StudiosViewProps {
  initialSubTab?: StudioSubTabId;
  savedSensitivities: SensitivityPreset[];
  savedHuds: CustomHudLayout[];
  favorites: GamingFavorites;
  onSaveSensitivity: (preset: SensitivityPreset) => void;
  onDeleteSensitivity: (id: string) => void;
  onToggleFavoriteSensitivity: (id: string) => void;
  onSaveHud: (layout: CustomHudLayout) => void;
  onDeleteHud: (id: string) => void;
  onToggleFavoriteHud: (id: string) => void;
}

export const StudiosView: React.FC<StudiosViewProps> = ({
  initialSubTab = 'sensitivity',
  savedSensitivities,
  savedHuds,
  favorites,
  onSaveSensitivity,
  onDeleteSensitivity,
  onToggleFavoriteSensitivity,
  onSaveHud,
  onDeleteHud,
  onToggleFavoriteHud,
}) => {
  const [subTab, setSubTab] = useState<StudioSubTabId>(initialSubTab);
  const [notice, setNotice] = useState<string | null>(null);

  // Sensitivity Calculator State
  const [game, setGame] = useState<SensitivityPreset['game']>('Free Fire MAX');
  const [playstyle, setPlaystyle] = useState<SensitivityPreset['playstyle']>('one-tap');
  const [scaleMode, setScaleMode] = useState<100 | 200>(200);
  const [ramGb, setRamGb] = useState<number>(8);
  const [screenInches, setScreenInches] = useState<number>(6.6);
  const [refreshRateHz, setRefreshRateHz] = useState<60 | 90 | 120 | 144>(120);
  const [dpi, setDpi] = useState<number>(540);
  const [presetName, setPresetName] = useState<string>('FF MAX Headshot Setup');

  // HUD Studio State
  const [activeHud, setActiveHud] = useState<CustomHudLayout>(
    () => savedHuds[0] || DEFAULT_HUD_PRESETS[2]
  );
  const [selectedButtonId, setSelectedButtonId] = useState<string>('fire');
  const [hudNameInput, setHudNameInput] = useState<string>(activeHud.name);
  const [showZones, setShowZones] = useState<boolean>(true);
  const hudCanvasRef = useRef<HTMLDivElement>(null);
  const dragButtonIdRef = useRef<string | null>(null);

  // GFX / FPS Optimizer State
  const hardware = useMemo(() => detectDeviceHardware(), []);
  const [selectedTierId, setSelectedTierId] = useState<string>(() => {
    const detectedRam = hardware.ramGb ?? 8;
    if (detectedRam <= 3) return 'dev-budget-2-3gb';
    if (detectedRam <= 6) return 'dev-mid-4-6gb';
    if (detectedRam <= 8) return 'dev-upper-8gb';
    return 'dev-flagship-12gb';
  });
  const [prepChecks, setPrepChecks] = useState<Record<string, boolean>>({});

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 2400);
  };

  const calculated = useMemo(
    () =>
      calculateProSensitivity({
        game,
        playstyle,
        scaleMode,
        ramGb,
        screenInches,
        refreshRateHz,
        dpi,
      }),
    [game, playstyle, scaleMode, ramGb, screenInches, refreshRateHz, dpi]
  );

  const handleCopySensitivity = async () => {
    const summary = [
      `ALFA GAMING HUB — ${game} (${playstyle.toUpperCase()})`,
      `DPI: ${calculated.dpi} dp | Refresh: ${refreshRateHz}Hz | Scale: 0-${scaleMode}`,
      `General: ${calculated.general}`,
      `Red Dot: ${calculated.redDot}`,
      `2x Scope: ${calculated.scope2x}`,
      `4x Scope: ${calculated.scope4x}`,
      `Sniper Scope: ${calculated.sniperScope}`,
      `Free Look: ${calculated.freeLook}`,
      `Fire Button Size: ${calculated.fireButtonSize}%`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      showToast('Copied sensitivity numbers to clipboard');
    } catch {
      showToast('Clipboard unavailable on this browser');
    }
  };

  const handleSaveSensitivity = () => {
    const item: SensitivityPreset = {
      id: uid('sens'),
      name: presetName.trim() || `${game} ${dpi} DPI`,
      createdAt: Date.now(),
      ...calculated,
    };
    onSaveSensitivity(item);
    showToast(`Saved "${item.name}" to Profile`);
  };

  const loadSensitivityPreset = (p: SensitivityPreset) => {
    setGame(p.game);
    setPlaystyle(p.playstyle);
    setScaleMode(p.scaleMode);
    setRamGb(p.ramGb);
    setScreenInches(p.screenInches);
    setRefreshRateHz(p.refreshRateHz);
    setDpi(p.dpi);
    setPresetName(p.name);
    showToast(`Loaded "${p.name}"`);
  };

  // Interactive HUD pointer dragging
  const updateHudFromPointer = (clientX: number, clientY: number) => {
    const rect = hudCanvasRef.current?.getBoundingClientRect();
    const btnId = dragButtonIdRef.current;
    if (!rect || !btnId) return;
    const x = Math.max(5, Math.min(95, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(8, Math.min(92, ((clientY - rect.top) / rect.height) * 100));
    setActiveHud((prev) => ({
      ...prev,
      buttons: prev.buttons.map((b) =>
        b.id === btnId ? { ...b, x: Math.round(x), y: Math.round(y) } : b
      ),
    }));
  };

  const selectedBtn: HudButtonNode | undefined = activeHud.buttons.find(
    (b) => b.id === selectedButtonId
  );

  const updateSelectedBtn = (patch: Partial<HudButtonNode>) => {
    if (!selectedBtn) return;
    setActiveHud((prev) => ({
      ...prev,
      buttons: prev.buttons.map((b) =>
        b.id === selectedBtn.id ? { ...b, ...patch } : b
      ),
    }));
  };

  const handleSaveCurrentHud = () => {
    const next: CustomHudLayout = {
      ...activeHud,
      id: activeHud.id.startsWith('hud-custom-') ? activeHud.id : uid('hud-custom'),
      name: hudNameInput.trim() || `${activeHud.fingers} Custom HUD`,
      updatedAt: Date.now(),
    };
    setActiveHud(next);
    onSaveHud(next);
    showToast(`Saved HUD "${next.name}"`);
  };

  const handleCopyHudConfig = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(activeHud, null, 2));
      showToast('Copied HUD layout coordinates');
    } catch {
      showToast('Clipboard unavailable');
    }
  };

  const activeOptTier =
    DEVICE_OPTIMIZATION_PROFILES.find((d) => d.id === selectedTierId) ??
    DEVICE_OPTIMIZATION_PROFILES[1];

  const sensRows = [
    { label: 'General', val: calculated.general, max: scaleMode, tone: 'from-[#00FF87] to-[#00C2FF]' },
    { label: 'Red Dot', val: calculated.redDot, max: scaleMode, tone: 'from-[#00FF87] to-[#10B981]' },
    { label: '2x Scope', val: calculated.scope2x, max: scaleMode, tone: 'from-[#00C2FF] to-[#3B82F6]' },
    { label: '4x Scope', val: calculated.scope4x, max: scaleMode, tone: 'from-[#00C2FF] to-[#2563EB]' },
    { label: 'Sniper Scope', val: calculated.sniperScope, max: scaleMode, tone: 'from-zinc-200 to-[#00C2FF]' },
    { label: 'Free Look', val: calculated.freeLook, max: scaleMode, tone: 'from-zinc-300 to-[#00FF87]' },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Notice */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#00FF87]">
            Pro Calibration Tools
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
            Sensitivity, HUD & FPS Studios
          </h1>
        </div>
        {notice && (
          <div className="px-3.5 py-2 rounded-xl bg-[#0A1813] border border-[#00FF87]/50 text-xs font-medium text-[#00FF87]">
            {notice}
          </div>
        )}
      </div>

      {/* Studio Mode Switcher */}
      <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-[#0D1117] border border-zinc-800 max-w-xl">
        {(
          [
            { id: 'sensitivity', label: 'Sensitivity Studio', icon: Crosshair },
            { id: 'hud', label: 'HUD Studio', icon: LayoutGrid },
            { id: 'optimizer', label: 'GFX & FPS', icon: Gauge },
          ] as Array<{
            id: StudioSubTabId;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
          }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? 'bg-[#00FF87] text-[#05070A] font-bold'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. SENSITIVITY CALCULATOR STUDIO */}
      {subTab === 'sensitivity' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Calibration Controls */}
          <div className="lg:col-span-6 rounded-2xl bg-[#0D1117] border border-zinc-800 p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-400">Game</label>
                <div className="grid grid-cols-1 gap-1.5">
                  {(['Free Fire MAX', 'Free Fire', 'BGMI / PUBG'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGame(g)}
                      className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold text-left cursor-pointer ${
                        game === g
                          ? 'bg-[#0C1D18] border-[#00FF87] text-white'
                          : 'bg-[#080B10] border-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-400">Playstyle Focus</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'one-tap', label: 'One-Tap' },
                      { id: 'rush', label: 'CS Rush' },
                      { id: 'all-rounder', label: 'Balanced' },
                      { id: 'sniper', label: 'AWM Sniper' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPlaystyle(p.id)}
                      className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                        playstyle === p.id
                          ? 'bg-[#091822] border-[#00C2FF] text-white'
                          : 'bg-[#080B10] border-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Scale Mode + Refresh Rate */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-zinc-400">Sensitivity Scale</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {([200, 100] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setScaleMode(sc)}
                      className={`min-h-[40px] rounded-xl border text-xs font-mono-tabular font-semibold cursor-pointer ${
                        scaleMode === sc
                          ? 'bg-[#00FF87]/15 border-[#00FF87] text-[#00FF87]'
                          : 'bg-[#080B10] border-zinc-800 text-zinc-400'
                      }`}
                    >
                      0 – {sc}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-zinc-400">Display Refresh Rate</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {([60, 90, 120, 144] as const).map((hz) => (
                    <button
                      key={hz}
                      type="button"
                      onClick={() => setRefreshRateHz(hz)}
                      className={`min-h-[40px] rounded-xl border text-xs font-mono-tabular font-semibold cursor-pointer ${
                        refreshRateHz === hz
                          ? 'bg-[#00C2FF]/15 border-[#00C2FF] text-[#00C2FF]'
                          : 'bg-[#080B10] border-zinc-800 text-zinc-400'
                      }`}
                    >
                      {hz}Hz
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Sliders: DPI, RAM, Screen */}
            <div className="space-y-4 pt-2 border-t border-zinc-800/80">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300 font-medium">Android Smallest Width (DPI)</span>
                  <span className="font-mono-tabular font-bold text-[#00FF87]">{dpi} dp</span>
                </div>
                <input
                  type="range"
                  min={320}
                  max={720}
                  step={10}
                  value={dpi}
                  onChange={(e) => setDpi(Number(e.target.value))}
                  className="w-full studio-slider"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300 font-medium">Device RAM</span>
                  <span className="font-mono-tabular font-bold text-[#00C2FF]">{ramGb} GB</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={16}
                  step={2}
                  value={ramGb}
                  onChange={(e) => setRamGb(Number(e.target.value))}
                  className="w-full studio-slider"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300 font-medium">Screen Diagonal</span>
                  <span className="font-mono-tabular font-bold text-white">
                    {screenInches.toFixed(1)}&quot;
                  </span>
                </div>
                <input
                  type="range"
                  min={5.5}
                  max={7.0}
                  step={0.1}
                  value={screenInches}
                  onChange={(e) => setScreenInches(Number(e.target.value))}
                  className="w-full studio-slider"
                />
              </div>
            </div>
          </div>

          {/* Calculated Output + Save Panel */}
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-2xl bg-[#0D1117] border border-zinc-800 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">Calibrated Sensitivity</h2>
                  <p className="text-xs text-zinc-400">
                    {game} · {ramGb}GB RAM · {dpi} DPI · {refreshRateHz}Hz
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-zinc-400">Fire Button</div>
                  <div className="text-lg font-bold font-mono-tabular text-[#00FF87]">
                    {calculated.fireButtonSize}%
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {sensRows.map((row) => {
                  const pct = Math.round((row.val / row.max) * 100);
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300 font-medium">{row.label}</span>
                        <span className="font-mono-tabular font-bold text-white">
                          {row.val}
                          <span className="text-zinc-500 font-normal"> / {row.max}</span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#161D28] overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${row.tone}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Save & Copy Row */}
              <div className="pt-3 border-t border-zinc-800/80 space-y-2.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    placeholder="Preset name..."
                    className="flex-1 h-11 px-3.5 rounded-xl bg-[#080B10] border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:border-[#00C2FF] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveSensitivity}
                    className="min-h-[44px] px-4 rounded-xl bg-[#00FF87] hover:bg-[#24ff99] text-[#05070A] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Preset</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleCopySensitivity}
                  className="min-h-[44px] w-full rounded-xl bg-[#131A24] border border-zinc-800 hover:border-[#00C2FF] text-xs font-semibold text-zinc-200 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[#00C2FF]" />
                  <span>Copy All Values to Clipboard</span>
                </button>
              </div>
            </div>

            {/* Saved Presets List */}
            {savedSensitivities.length > 0 && (
              <div className="rounded-2xl bg-[#0D1117] border border-zinc-800 p-4 space-y-2.5">
                <div className="text-xs font-semibold text-zinc-300">
                  Saved Presets ({savedSensitivities.length})
                </div>
                <div className="space-y-2">
                  {savedSensitivities.map((p) => {
                    const isFav = favorites.sensitivityIds.includes(p.id);
                    return (
                      <div
                        key={p.id}
                        className="p-3 rounded-xl bg-[#080B10] border border-zinc-800/80 flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => loadSensitivityPreset(p)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="text-xs font-bold text-white truncate">{p.name}</div>
                          <div className="text-[11px] text-zinc-400 font-mono-tabular truncate">
                            {p.game} · Gen {p.general} · Red {p.redDot} · {p.dpi} DPI
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleFavoriteSensitivity(p.id)}
                          aria-label="Favorite preset"
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-[#00FF87] cursor-pointer"
                        >
                          <Bookmark
                            className={`w-4 h-4 ${
                              isFav ? 'text-[#00FF87] fill-[#00FF87]' : ''
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSensitivity(p.id)}
                          aria-label="Delete preset"
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. INTERACTIVE CUSTOM HUD STUDIO */}
      {subTab === 'hud' && (
        <div className="space-y-5">
          {/* HUD Presets Bar */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {[...DEFAULT_HUD_PRESETS, ...savedHuds].map((preset) => {
              const active = activeHud.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setActiveHud(JSON.parse(JSON.stringify(preset)));
                    setHudNameInput(preset.name);
                    setSelectedButtonId(preset.buttons[0]?.id || 'fire');
                  }}
                  className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#091822] border-[#00C2FF] text-white'
                      : 'bg-[#0D1117] border-zinc-800 text-zinc-300 hover:text-white'
                  }`}
                >
                  {preset.name}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Interactive Touch HUD Canvas */}
            <div className="lg:col-span-8 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <Move className="w-3.5 h-3.5 text-[#00FF87]" />
                  <span>Drag any control button to test &amp; customize your claw layout</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowZones((z) => !z)}
                  className="text-[#00C2FF] hover:underline cursor-pointer"
                >
                  {showZones ? 'Hide Finger Zones' : 'Show Finger Zones'}
                </button>
              </div>

              <div
                ref={hudCanvasRef}
                onPointerMove={(e) => {
                  if (dragButtonIdRef.current) {
                    updateHudFromPointer(e.clientX, e.clientY);
                  }
                }}
                onPointerUp={() => {
                  dragButtonIdRef.current = null;
                }}
                onPointerLeave={() => {
                  dragButtonIdRef.current = null;
                }}
                className="relative w-full aspect-video rounded-2xl bg-[#070A0F] border border-zinc-800 overflow-hidden select-none touch-none"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 50% 45%, rgba(0, 194, 255, 0.08), rgba(5, 7, 10, 0.96)), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
                  backgroundSize: '100% 100%, 40px 40px, 40px 40px',
                }}
              >
                {/* Center Crosshair Reference */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
                  <div className="w-6 h-6 rounded-full border border-zinc-600/70 flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#00FF87]" />
                  </div>
                </div>

                {showZones && (
                  <>
                    <div className="absolute top-3 left-3 text-[10px] font-mono-tabular text-[#00FF87]/65 pointer-events-none">
                      L-INDEX CLAW ZONE
                    </div>
                    <div className="absolute top-3 right-3 text-[10px] font-mono-tabular text-[#00C2FF]/65 pointer-events-none">
                      R-INDEX CLAW ZONE
                    </div>
                    <div className="absolute bottom-3 left-3 text-[10px] font-mono-tabular text-zinc-500 pointer-events-none">
                      LEFT THUMB
                    </div>
                    <div className="absolute bottom-3 right-3 text-[10px] font-mono-tabular text-zinc-500 pointer-events-none">
                      RIGHT THUMB / DRAG
                    </div>
                  </>
                )}

                {activeHud.buttons.map((btn) => {
                  const isSel = selectedButtonId === btn.id;
                  const pxSize = Math.max(30, Math.round(btn.size * 0.56));
                  const borderTone =
                    btn.color === 'neon'
                      ? 'border-[#00FF87] text-[#00FF87] bg-[#00FF87]/12'
                      : btn.color === 'blue'
                      ? 'border-[#00C2FF] text-[#00C2FF] bg-[#00C2FF]/12'
                      : btn.color === 'amber'
                      ? 'border-amber-400 text-amber-300 bg-amber-400/12'
                      : 'border-zinc-300 text-white bg-white/10';
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
                        dragButtonIdRef.current = btn.id;
                        setSelectedButtonId(btn.id);
                      }}
                      style={{
                        left: `${btn.x}%`,
                        top: `${btn.y}%`,
                        width: `${pxSize}px`,
                        height: `${pxSize}px`,
                        opacity: btn.opacity / 100,
                      }}
                      className={`-translate-x-1/2 -translate-y-1/2 absolute rounded-full border-2 flex items-center justify-center text-[10px] font-bold font-mono-tabular cursor-grab active:cursor-grabbing transition-shadow ${borderTone} ${
                        isSel ? 'ring-2 ring-white shadow-[0_0_16px_rgba(0,255,135,0.5)] z-20' : 'z-10'
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Button Tuning & Save HUD Panel */}
            <div className="lg:col-span-4 rounded-2xl bg-[#0D1117] border border-zinc-800 p-4 space-y-4">
              {selectedBtn ? (
                <>
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                    <div>
                      <div className="text-[11px] text-[#00C2FF]">Selected Control</div>
                      <div className="text-base font-bold text-white">{selectedBtn.label}</div>
                    </div>
                    <span className="text-xs font-mono-tabular text-zinc-400">
                      {selectedBtn.x}%, {selectedBtn.y}%
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-zinc-300">Button Size</span>
                        <span className="font-mono-tabular text-[#00FF87]">{selectedBtn.size}%</span>
                      </div>
                      <input
                        type="range"
                        min={30}
                        max={130}
                        value={selectedBtn.size}
                        onChange={(e) => updateSelectedBtn({ size: Number(e.target.value) })}
                        className="w-full studio-slider"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-zinc-300">Opacity</span>
                        <span className="font-mono-tabular text-[#00C2FF]">{selectedBtn.opacity}%</span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={100}
                        value={selectedBtn.opacity}
                        onChange={(e) => updateSelectedBtn({ opacity: Number(e.target.value) })}
                        className="w-full studio-slider"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs text-zinc-400">Finger Assignment</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            ['left-thumb', 'L-Thumb'],
                            ['right-thumb', 'R-Thumb'],
                            ['left-index', 'L-Index'],
                            ['right-index', 'R-Index'],
                          ] as const
                        ).map(([fid, label]) => (
                          <button
                            key={fid}
                            type="button"
                            onClick={() => updateSelectedBtn({ finger: fid })}
                            className={`min-h-[36px] rounded-lg border text-xs font-medium cursor-pointer ${
                              selectedBtn.finger === fid
                                ? 'bg-[#00C2FF]/15 border-[#00C2FF] text-white'
                                : 'bg-[#080B10] border-zinc-800 text-zinc-400'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-xs text-zinc-400">Tap any HUD button to adjust its size &amp; opacity.</div>
              )}

              <div className="pt-3 border-t border-zinc-800 space-y-2.5">
                <input
                  type="text"
                  value={hudNameInput}
                  onChange={(e) => setHudNameInput(e.target.value)}
                  placeholder="Custom HUD name..."
                  className="w-full h-11 px-3 rounded-xl bg-[#080B10] border border-zinc-800 text-xs text-white focus:border-[#00FF87] focus:outline-none"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleSaveCurrentHud}
                    className="min-h-[44px] flex-1 rounded-xl bg-[#00FF87] text-[#05070A] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save HUD</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavoriteHud(activeHud.id)}
                    aria-label="Favorite HUD"
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-[#131A24] border border-zinc-800 flex items-center justify-center cursor-pointer"
                  >
                    <Bookmark
                      className={`w-4 h-4 ${
                        favorites.hudIds.includes(activeHud.id)
                          ? 'text-[#00FF87] fill-[#00FF87]'
                          : 'text-zinc-300'
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyHudConfig}
                    aria-label="Copy HUD coordinates"
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-[#131A24] border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>

                {savedHuds.some((h) => h.id === activeHud.id) && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteHud(activeHud.id);
                      setActiveHud(DEFAULT_HUD_PRESETS[2]);
                      setHudNameInput(DEFAULT_HUD_PRESETS[2].name);
                      showToast('Removed saved HUD');
                    }}
                    className="min-h-[38px] w-full rounded-xl border border-zinc-800 text-xs text-rose-400 hover:bg-rose-500/10 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Delete Saved HUD</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. GRAPHICS & FPS OPTIMIZER STUDIO */}
      {subTab === 'optimizer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Hardware Readout & Tier Picker */}
          <div className="lg:col-span-5 rounded-2xl bg-[#0D1117] border border-zinc-800 p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#00FF87]">
              <Cpu className="w-4 h-4" />
              <span>Detected Device Hardware</span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#080B10] border border-zinc-800/80">
                <div className="text-zinc-400">CPU Threads</div>
                <div className="text-base font-bold font-mono-tabular text-white mt-0.5">
                  {hardware.cores} Cores
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#080B10] border border-zinc-800/80">
                <div className="text-zinc-400">Display / DPR</div>
                <div className="text-base font-bold font-mono-tabular text-[#00C2FF] mt-0.5">
                  {hardware.screenWidth}×{hardware.screenHeight} ({hardware.dpr}x)
                </div>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#080B10] border border-zinc-800/80 text-xs">
              <div className="text-zinc-400">WebGL GPU Renderer</div>
              <div className="text-zinc-200 font-mono-tabular mt-0.5 break-words">
                {hardware.gpuRenderer}
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <span className="text-xs font-medium text-zinc-400">Select Device Tier</span>
              <div className="space-y-1.5">
                {DEVICE_OPTIMIZATION_PROFILES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTierId(t.id)}
                    className={`min-h-[44px] w-full px-3.5 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                      selectedTierId === t.id
                        ? 'bg-[#0C1D18] border-[#00FF87] text-white'
                        : 'bg-[#080B10] border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <span className="text-xs font-bold">{t.tierLabel}</span>
                    <span className="text-xs font-mono-tabular text-[#00C2FF]">{t.ffFps}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive Match-Prep Settings Card */}
          <div className="lg:col-span-7 rounded-2xl bg-[#0D1117] border border-zinc-800 p-5 sm:p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">{activeOptTier.tierLabel}</h2>
                <p className="text-xs text-zinc-400 mt-0.5">{activeOptTier.chipsets}</p>
              </div>
              <Sliders className="w-5 h-5 text-[#00C2FF] shrink-0" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {[
                { k: 'Graphics', v: activeOptTier.ffGraphics, hi: 'text-white' },
                { k: 'Frame Rate', v: activeOptTier.ffFps, hi: 'text-[#00FF87]' },
                { k: 'Shadow', v: activeOptTier.shadow, hi: 'text-white' },
                { k: 'Textures', v: activeOptTier.highResTexture, hi: 'text-white' },
                { k: 'Filter', v: activeOptTier.filterMode, hi: 'text-[#00C2FF]' },
              ].map((cell) => (
                <div
                  key={cell.k}
                  className="p-3 rounded-xl bg-[#080B10] border border-zinc-800/80 text-center"
                >
                  <div className="text-[11px] text-zinc-400">{cell.k}</div>
                  <div className={`text-xs font-bold mt-1 ${cell.hi}`}>{cell.v}</div>
                </div>
              ))}
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-zinc-300">
                Pre-Match Optimization Checklist
              </div>
              {activeOptTier.androidSteps.map((step, idx) => {
                const key = `${activeOptTier.id}-${idx}`;
                const checked = Boolean(prepChecks[key]);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPrepChecks((p) => ({ ...p, [key]: !p[key] }))}
                    className={`min-h-[44px] w-full p-3 rounded-xl border text-left flex items-start gap-3 cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[#0A1813] border-[#00FF87]/50 text-zinc-200'
                        : 'bg-[#080B10] border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                        checked
                          ? 'bg-[#00FF87] border-[#00FF87] text-[#05070A]'
                          : 'border-zinc-600'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" />}
                    </div>
                    <span className="text-xs leading-relaxed">{step}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
