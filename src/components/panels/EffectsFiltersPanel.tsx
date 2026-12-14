import React, { useEffect, useRef, useState } from 'react';
import { Columns2, Heart, Plus, Search, Trash2, Upload } from 'lucide-react';
import { BUILTIN_LUTS, DEFAULT_COLOR_GRADE, DEFAULT_GLOW, FILTER_PRESETS, GLOW_PRESETS } from '../../data/presets';
import {
  EFFECT_CATEGORIES,
  EFFECT_STUDIO_CATALOG,
  EffectCategory,
  FILTER_CATEGORIES,
  FILTER_STUDIO_MAP,
  FilterCategory,
  matchesStoreFilterCategory,
} from '../../data/storeCatalog';
import { parseCubeLut, uid } from '../../services/mediaProcessor';
import { getKV, saveCustomLutToDB, SavedCustomFilter, setKV } from '../../services/storage';
import { CustomLut, LightLeakId, Project, TimelineClip } from '../../types/editor';

interface EffectsFiltersPanelProps {
  mode: 'effects' | 'filters';
  project: Project;
  targetVisualClip: TimelineClip | null;
  beforeAfterSplit: number | null;
  onBeforeAfterChange: (val: number | null) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
  onAddCustomLut: (lut: CustomLut) => void;
}

export const EffectsFiltersPanel: React.FC<EffectsFiltersPanelProps> = ({
  mode,
  project,
  targetVisualClip,
  beforeAfterSplit,
  onBeforeAfterChange,
  onUpdateClip,
  onAddCustomLut,
}) => {
  const [fxCategory, setFxCategory] = useState<EffectCategory>('All');
  const [fxSearch, setFxSearch] = useState('');
  const [fxFavorites, setFxFavorites] = useState<string[]>([]);

  const [filterCat, setFilterCat] = useState<FilterCategory>('All');
  const [savedFilters, setSavedFilters] = useState<SavedCustomFilter[]>([]);
  const [customFilterName, setCustomFilterName] = useState('');
  const [savedLuts, setSavedLuts] = useState<CustomLut[]>([]);

  const lutFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getKV<string[]>('fx_favorites', []).then(setFxFavorites);
    getKV<SavedCustomFilter[]>('custom_filters', []).then(setSavedFilters);
    getKV<CustomLut[]>('custom_luts', []).then(setSavedLuts);
  }, []);

  if (!targetVisualClip) {
    return (
      <p className="text-xs text-zinc-400">
        Import or select a video or image clip first to customize {mode}.
      </p>
    );
  }

  const toggleFxFavorite = async (id: string) => {
    const next = fxFavorites.includes(id) ? fxFavorites.filter((x) => x !== id) : [id, ...fxFavorites];
    setFxFavorites(next);
    await setKV('fx_favorites', next);
  };

  if (mode === 'effects') {
    const q = fxSearch.trim().toLowerCase();
    const visibleEffects = EFFECT_STUDIO_CATALOG.filter((fx) => {
      const catOk = fxCategory === 'All' || fx.category === fxCategory;
      const qOk = !q || fx.name.toLowerCase().includes(q) || fx.category.toLowerCase().includes(q);
      return catOk && qOk;
    });

    const isItemApplied = (fxId: string) => {
      const item = EFFECT_STUDIO_CATALOG.find((e) => e.id === fxId);
      if (!item) return false;
      const p = item.applyPatch;
      if (p.effectId && targetVisualClip.effectId === p.effectId) return true;
      if (p.hdrBoost && (targetVisualClip.hdrBoost ?? 0) > 0) return true;
      if (p.motionBlur && (targetVisualClip.motionBlur ?? 0) > 0) return true;
      if (p.lightLeakId && targetVisualClip.lightLeakId === p.lightLeakId) return true;
      if (p.aiEnhance && (targetVisualClip.aiEnhance ?? 0) > 0) return true;
      if (p.glowPreset && targetVisualClip.glow?.enabled && targetVisualClip.glow.presetId === p.glowPreset) return true;
      return false;
    };

    const applyFxPatch = (fxId: string) => {
      const item = EFFECT_STUDIO_CATALOG.find((e) => e.id === fxId);
      if (!item) return;
      const p = item.applyPatch;
      onUpdateClip(
        targetVisualClip.id,
        (c) => {
          let nextGlow = c.glow ?? { ...DEFAULT_GLOW };
          if (p.glowPreset) {
            const gDef = GLOW_PRESETS.find((g) => g.id === p.glowPreset);
            if (gDef) {
              nextGlow = {
                ...nextGlow,
                enabled: true,
                presetId: gDef.id,
                color: gDef.color,
                intensity: gDef.intensity,
                radius: gDef.radius,
                blurAmount: gDef.blurAmount,
                brightness: gDef.brightness,
              };
            }
          }
          return {
            ...c,
            effectId: p.effectId ?? c.effectId,
            hdrBoost: p.hdrBoost ?? c.hdrBoost,
            motionBlur: p.motionBlur ?? c.motionBlur,
            lightLeakId: p.lightLeakId ?? c.lightLeakId,
            aiEnhance: p.aiEnhance ?? c.aiEnhance,
            glow: nextGlow,
          };
        },
        true
      );
    };

    const clearAllEffects = () => {
      onUpdateClip(
        targetVisualClip.id,
        (c) => ({
          ...c,
          effectId: 'none',
          hdrBoost: 0,
          motionBlur: 0,
          lightLeakId: 'none',
          aiEnhance: 0,
          glow: { ...(c.glow ?? DEFAULT_GLOW), enabled: false },
        }),
        true
      );
    };

    return (
      <div className="space-y-4">
        {/* Search + Remove All + Compare */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={fxSearch}
              onChange={(e) => setFxSearch(e.target.value)}
              placeholder="Search effects..."
              className="w-full h-9 pl-8 pr-2.5 rounded-xl bg-[#161822] border border-zinc-800 text-xs text-white focus:outline-none focus:border-purple-500"
            />
          </div>
          <button
            type="button"
            onClick={() => onBeforeAfterChange(beforeAfterSplit === null ? 0.5 : null)}
            className={`h-9 px-2.5 rounded-xl border text-xs flex items-center gap-1 cursor-pointer ${
              beforeAfterSplit !== null
                ? 'bg-blue-500/20 border-blue-500 text-blue-200'
                : 'bg-[#161822] border-zinc-800 text-zinc-300'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Horizontal Category Menu */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {EFFECT_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFxCategory(cat)}
              className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 border cursor-pointer ${
                fxCategory === cat
                  ? 'bg-gradient-to-r from-purple-600 to-blue-600 border-transparent text-white'
                  : 'bg-[#161822] border-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Thumbnail Cards Grid */}
        <div className="grid grid-cols-2 gap-2">
          {visibleEffects.map((fx) => {
            const active = isItemApplied(fx.id);
            const isFav = fxFavorites.includes(fx.id);
            return (
              <div
                key={fx.id}
                className={`rounded-xl border overflow-hidden flex flex-col bg-[#161822] transition-colors ${
                  active ? 'border-purple-500 ring-1 ring-purple-500/50' : 'border-zinc-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => applyFxPatch(fx.id)}
                  className="text-left w-full cursor-pointer"
                >
                  <div className="h-14 relative" style={{ background: fx.gradient }}>
                    <span className="absolute bottom-1.5 left-2 px-1.5 py-0.5 rounded bg-black/65 text-[9px] font-semibold text-white uppercase">
                      {fx.category}
                    </span>
                  </div>
                  <div className="p-2">
                    <div className="text-xs font-semibold text-white truncate">{fx.name}</div>
                    <div className="text-[10px] text-zinc-400 truncate">{fx.description}</div>
                  </div>
                </button>
                <div className="px-2 pb-2 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => toggleFxFavorite(fx.id)}
                    className="p-1 text-zinc-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => (active ? clearAllEffects() : applyFxPatch(fx.id))}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                      active ? 'bg-rose-500/20 text-rose-300' : 'bg-purple-600/80 text-white'
                    }`}
                  >
                    {active ? 'Remove' : 'Apply'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Intensity & Light Leaks & Timeline Controls */}
        <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-zinc-300">Effect Intensity</span>
              <span className="font-mono-tabular text-zinc-400">{targetVisualClip.effectIntensity}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={targetVisualClip.effectIntensity}
              onChange={(e) =>
                onUpdateClip(targetVisualClip.id, (c) => ({ ...c, effectIntensity: Number(e.target.value) }))
              }
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-zinc-300">Effect Clip Duration</span>
              <span className="font-mono-tabular text-zinc-400">{targetVisualClip.duration.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={Math.max(15, targetVisualClip.sourceDuration)}
              step={0.1}
              value={targetVisualClip.duration}
              onChange={(e) =>
                onUpdateClip(targetVisualClip.id, (c) => ({ ...c, duration: Number(e.target.value) }))
              }
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] text-zinc-400">Light Leaks</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['none', 'warm-amber', 'prism-rgb', 'anamorphic-blue'] as LightLeakId[]).map((ll) => (
                <button
                  key={ll}
                  type="button"
                  onClick={() => onUpdateClip(targetVisualClip.id, (c) => ({ ...c, lightLeakId: ll }), true)}
                  className={`py-1.5 px-2 rounded-lg border text-[10px] capitalize cursor-pointer ${
                    (targetVisualClip.lightLeakId || 'none') === ll
                      ? 'bg-purple-500/20 border-purple-500 text-white'
                      : 'bg-[#0D0E14] border-zinc-800 text-zinc-400'
                  }`}
                >
                  {ll.replace('-', ' ')}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={clearAllEffects}
            className="min-h-[36px] w-full rounded-xl bg-rose-500/12 border border-rose-500/30 text-xs font-medium text-rose-300 cursor-pointer"
          >
            Remove Active Effects
          </button>
        </div>
      </div>
    );
  }

  // FILTERS INTERFACE
  const visibleFilters = FILTER_PRESETS.filter((f) => matchesStoreFilterCategory(f, filterCat));

  const handleSaveCustomFilter = async () => {
    const name = customFilterName.trim() || `Custom Look ${savedFilters.length + 1}`;
    const item: SavedCustomFilter = {
      id: uid('flt'),
      name,
      filterId: targetVisualClip.filterId,
      filterIntensity: targetVisualClip.filterIntensity,
      hdrBoost: targetVisualClip.hdrBoost ?? 0,
      colorGrade: { ...targetVisualClip.colorGrade },
    };
    const next = [item, ...savedFilters];
    setSavedFilters(next);
    setCustomFilterName('');
    await setKV('custom_filters', next);
  };

  return (
    <div className="space-y-4">
      <input
        ref={lutFileRef}
        type="file"
        accept=".cube"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const txt = await f.text();
          const parsed = parseCubeLut(txt, f.name);
          await saveCustomLutToDB(parsed);
          setSavedLuts((prev) => [parsed, ...prev]);
          onAddCustomLut(parsed);
          onUpdateClip(targetVisualClip.id, (c) => ({ ...c, lutId: parsed.id }), true);
          e.target.value = '';
        }}
      />

      {/* Compare Before/After Banner */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-zinc-300">Filter Gallery</span>
        <button
          type="button"
          onClick={() => onBeforeAfterChange(beforeAfterSplit === null ? 0.5 : null)}
          className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
            beforeAfterSplit !== null
              ? 'bg-blue-500/20 border-blue-500 text-blue-200'
              : 'bg-[#161822] border-zinc-800 text-zinc-300'
          }`}
        >
          <Columns2 className="w-3.5 h-3.5" />
          <span>Before / After</span>
        </button>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {FILTER_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCat(cat)}
            className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 border cursor-pointer ${
              filterCat === cat
                ? 'bg-gradient-to-r from-purple-600 to-blue-600 border-transparent text-white'
                : 'bg-[#161822] border-zinc-800 text-zinc-400 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filterCat !== 'Custom' && (
        <div className="grid grid-cols-2 gap-2">
          {visibleFilters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() =>
                onUpdateClip(
                  targetVisualClip.id,
                  (c) => ({
                    ...c,
                    filterId: f.id,
                    hdrBoost: filterCat === 'HDR' ? 65 : c.hdrBoost,
                  }),
                  true
                )
              }
              className={`p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                targetVisualClip.filterId === f.id
                  ? 'bg-purple-500/15 border-purple-500'
                  : 'bg-[#161822] border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <div className="h-9 rounded-lg mb-1.5" style={{ background: f.previewGradient }} />
              <div className="text-xs font-medium text-white truncate">{f.name}</div>
              <div className="text-[10px] text-zinc-400">{FILTER_STUDIO_MAP[f.id] || f.category}</div>
            </button>
          ))}
        </div>
      )}

      {/* Intensity & HDR */}
      <div className="space-y-3 p-3 rounded-xl bg-[#161822] border border-zinc-800">
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="text-zinc-300">Filter Intensity</span>
            <span className="font-mono-tabular text-zinc-400">{targetVisualClip.filterIntensity}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={targetVisualClip.filterIntensity}
            onChange={(e) =>
              onUpdateClip(targetVisualClip.id, (c) => ({ ...c, filterIntensity: Number(e.target.value) }))
            }
            className="w-full studio-slider"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="text-zinc-300">HDR Boost</span>
            <span className="font-mono-tabular text-zinc-400">{targetVisualClip.hdrBoost ?? 0}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={targetVisualClip.hdrBoost ?? 0}
            onChange={(e) =>
              onUpdateClip(targetVisualClip.id, (c) => ({ ...c, hdrBoost: Number(e.target.value) }))
            }
            className="w-full studio-slider"
          />
        </div>
      </div>

      {/* Save Custom Filter Preset */}
      <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
        <div className="text-xs font-semibold text-white">Save Custom Filter Preset</div>
        <div className="flex gap-2">
          <input
            type="text"
            value={customFilterName}
            onChange={(e) => setCustomFilterName(e.target.value)}
            placeholder="Preset name..."
            className="flex-1 h-9 px-2.5 rounded-lg bg-[#0D0E14] border border-zinc-800 text-xs text-white"
          />
          <button
            type="button"
            onClick={handleSaveCustomFilter}
            className="h-9 px-3 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>
        </div>

        {savedFilters.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {savedFilters.map((sf) => (
              <div
                key={sf.id}
                className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#0D0E14] border border-zinc-800 text-xs"
              >
                <button
                  type="button"
                  onClick={() =>
                    onUpdateClip(
                      targetVisualClip.id,
                      (c) => ({
                        ...c,
                        filterId: sf.filterId,
                        filterIntensity: sf.filterIntensity,
                        hdrBoost: sf.hdrBoost,
                        colorGrade: { ...DEFAULT_COLOR_GRADE, ...sf.colorGrade },
                      }),
                      true
                    )
                  }
                  className="text-left flex-1 text-zinc-200 hover:text-purple-300 truncate cursor-pointer"
                >
                  {sf.name}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const next = savedFilters.filter((x) => x.id !== sf.id);
                    setSavedFilters(next);
                    await setKV('custom_filters', next);
                  }}
                  className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* LUT Support (.cube) */}
      <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white">Cinema 3D LUTs (.cube)</span>
          <button
            type="button"
            onClick={() => lutFileRef.current?.click()}
            className="px-2.5 py-1 rounded-lg bg-purple-600/25 border border-purple-500/40 text-[11px] font-semibold text-purple-200 flex items-center gap-1 cursor-pointer"
          >
            <Upload className="w-3 h-3" />
            <span>Import .cube</span>
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {[...BUILTIN_LUTS, ...savedLuts, ...Object.values(project.customLuts || {})]
            .filter((v, i, arr) => arr.findIndex((x) => x.id === v.id) === i)
            .map((lut) => (
              <button
                key={lut.id}
                type="button"
                onClick={() => {
                  if ('table' in lut) onAddCustomLut(lut as CustomLut);
                  onUpdateClip(targetVisualClip.id, (c) => ({ ...c, lutId: lut.id }), true);
                }}
                className={`py-1.5 px-2.5 rounded-lg border text-[11px] truncate text-left cursor-pointer ${
                  (targetVisualClip.lutId || 'none') === lut.id
                    ? 'bg-blue-500/20 border-blue-500 text-white'
                    : 'bg-[#0D0E14] border-zinc-800 text-zinc-400'
                }`}
              >
                {lut.name}
              </button>
            ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() =>
          onUpdateClip(
            targetVisualClip.id,
            (c) => ({
              ...c,
              filterId: 'none',
              lutId: 'none',
              hdrBoost: 0,
              colorGrade: { ...DEFAULT_COLOR_GRADE },
            }),
            true
          )
        }
        className="w-full py-2 rounded-xl bg-[#161822] border border-zinc-800 text-xs text-zinc-400 hover:text-white cursor-pointer"
      >
        Reset Filters & LUT
      </button>
    </div>
  );
};
