import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ClipboardPaste,
  Copy,
  Diamond,
  Download,
  Heart,
  ImagePlus,
  Layers,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  SplitSquareHorizontal,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  ALL_STUDIO_EFFECTS,
  EffectStudioCategory,
  matchesStudioEffectCategory,
  matchesStudioFilterCategory,
  STUDIO_EFFECT_CATEGORIES,
  STUDIO_FILTER_CATEGORIES,
  StudioEffectPreset,
  StudioFilterCategory,
} from '../../data/effectsCatalog';
import {
  BUILTIN_LUTS,
  DEFAULT_COLOR_GRADE,
  DEFAULT_GLOW,
  FILTER_PRESETS,
} from '../../data/presets';
import {
  evaluateEffectIntensityAtTime,
  findEffectPreset,
  gpuEffectsEngine,
} from '../../services/gpuEffects';
import { inspectAndImportFile, uid } from '../../services/mediaProcessor';
import { formatTimecode, getProjectDuration } from '../../services/renderEngine';
import { getKV, SavedCustomFilter, saveCustomLutToDB, setKV } from '../../services/storage';
import {
  BlendModeId,
  ColorGrade,
  CustomLut,
  MediaAsset,
  Project,
  StackedEffectItem,
  TimelineClip,
} from '../../types/editor';
import { PreviewCanvas } from '../PreviewCanvas';

type StudioBottomTab = 'effects' | 'filters' | 'adjust' | 'favorites';
type ApplyTargetMode = 'clip' | 'layer' | 'stack';

interface EffectsFiltersStudioProps {
  initialTab: 'effects' | 'filters';
  project: Project;
  selectedClip: TimelineClip | null;
  currentTime: number;
  isPlaying: boolean;
  beforeAfterSplit: number | null;
  onBeforeAfterChange: (val: number | null) => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onSelectClip: (clipId: string) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
  onAddEffectLayerClip: (preset: StudioEffectPreset, intensity: number, duration: number) => string;
  onAddFilterLayerClip?: (filterId: string, name: string, intensity: number, grade?: ColorGrade) => string;
  onAddAssetToProject?: (asset: MediaAsset) => void;
  onDuplicateClip: (clipId: string) => void;
  onDeleteClip: (clipId: string) => void;
  onAddCustomLut: (lut: CustomLut) => void;
  onClose: () => void;
}

const EffectThumbImg: React.FC<{ preset: StudioEffectPreset }> = React.memo(({ preset }) => {
  const src = useMemo(() => gpuEffectsEngine.generateLiveThumbnail(preset), [preset]);
  return (
    <img
      src={src}
      alt={preset.name}
      loading="lazy"
      className="w-full h-full object-cover"
    />
  );
});

const AdjustSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step = 1, unit = '', onChange }) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-xs">
      <span className="text-zinc-300 font-medium">{label}</span>
      <span className="font-mono-tabular text-blue-300">
        {Number.isInteger(step) ? Math.round(value) : value.toFixed(2)}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full studio-slider"
    />
  </div>
);

export const EffectsFiltersStudio: React.FC<EffectsFiltersStudioProps> = ({
  initialTab,
  project,
  selectedClip,
  currentTime,
  isPlaying,
  beforeAfterSplit,
  onBeforeAfterChange,
  onTogglePlay,
  onSeek,
  onSelectClip,
  onUpdateClip,
  onAddEffectLayerClip,
  onAddFilterLayerClip,
  onAddAssetToProject,
  onDuplicateClip,
  onDeleteClip,
  onAddCustomLut,
  onClose,
}) => {
  const [bottomTab, setBottomTab] = useState<StudioBottomTab>(initialTab);
  const [targetMode, setTargetMode] = useState<ApplyTargetMode>(
    selectedClip?.type === 'effect' ? 'layer' : initialTab === 'effects' ? 'layer' : 'clip'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSearch, setFilterSearch] = useState('');
  const [effectCategory, setEffectCategory] = useState<EffectStudioCategory>('All');
  const [filterCategory, setFilterCategory] = useState<StudioFilterCategory>('All');
  const [effectsLimit, setEffectsLimit] = useState(48);
  const [filtersLimit, setFiltersLimit] = useState(48);

  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [favoriteFilterIds, setFavoriteFilterIds] = useState<string[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [downloadedIds, setDownloadedIds] = useState<string[]>([]);
  const [downloadingMap, setDownloadingMap] = useState<Record<string, number>>({});
  const [customFilters, setCustomFilters] = useState<SavedCustomFilter[]>([]);
  const [savedLuts, setSavedLuts] = useState<CustomLut[]>([]);
  const [customFilterName, setCustomFilterName] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedEffectClip, setCopiedEffectClip] = useState<TimelineClip | null>(null);

  const [pendingDuration, setPendingDuration] = useState(3.5);
  const lutFileRef = useRef<HTMLInputElement>(null);
  const effectPhotoRef = useRef<HTMLInputElement>(null);

  const totalDuration = getProjectDuration(project);

  // Sync bottomTab if user clicks Filters vs Effects from main toolbar
  useEffect(() => {
    setBottomTab(initialTab);
  }, [initialTab]);

  // Reset pagination window when category or search changes for crisp 6GB RAM performance
  useEffect(() => {
    setEffectsLimit(48);
  }, [effectCategory, searchQuery]);

  useEffect(() => {
    setFiltersLimit(48);
  }, [filterCategory, filterSearch]);

  // Load persisted favorites, recent effects, offline-downloaded effects, custom filters & LUTs
  useEffect(() => {
    getKV<string[]>('fx_favorites', ['fx-neon-glow', 'fx-glitch', 'fx-cinematic']).then(setFavoriteIds);
    getKV<string[]>('flt_favorites', ['teal-orange', 'hdr-pro']).then(setFavoriteFilterIds);
    getKV<string[]>('fx_recent', []).then(setRecentIds);
    getKV<string[]>('fx_downloaded', ['fx-neon-glow', 'fx-rgb-split', 'fx-glitch', 'fx-vhs', 'fx-cinematic']).then(
      setDownloadedIds
    );
    getKV<SavedCustomFilter[]>('custom_filters', []).then(setCustomFilters);
    getKV<CustomLut[]>('custom_luts', []).then(setSavedLuts);
  }, []);

  const targetVisualClip = useMemo(
    () =>
      selectedClip && (selectedClip.type === 'video' || selectedClip.type === 'image')
        ? selectedClip
        : project.clips.find((c) => c.type === 'video' || c.type === 'image') ?? null,
    [project.clips, selectedClip]
  );

  const activeEffectLayerClip = useMemo(
    () =>
      selectedClip?.type === 'effect'
        ? selectedClip
        : project.clips.find(
            (c) => c.type === 'effect' && currentTime >= c.startTime && currentTime <= c.startTime + c.duration
          ) ??
          project.clips.find((c) => c.type === 'effect') ??
          null,
    [project.clips, selectedClip, currentTime]
  );

  const effectTargetClip =
    targetMode === 'layer' && activeEffectLayerClip
      ? activeEffectLayerClip
      : targetVisualClip ?? activeEffectLayerClip;

  const effectLayerClips = useMemo(
    () => project.clips.filter((c) => c.type === 'effect').sort((a, b) => a.startTime - b.startTime),
    [project.clips]
  );

  const activeClipPresetId =
    effectTargetClip?.type === 'effect'
      ? effectTargetClip.effectLayer?.presetId ?? effectTargetClip.effectId
      : targetVisualClip?.effectId ?? 'none';

  const activePreset = findEffectPreset(activeClipPresetId);

  const currentIntensity =
    effectTargetClip?.type === 'effect'
      ? evaluateEffectIntensityAtTime(
          effectTargetClip.effectLayer?.intensity ?? effectTargetClip.effectIntensity ?? 75,
          effectTargetClip.effectLayer?.intensityKeyframes,
          Math.max(0, currentTime - effectTargetClip.startTime)
        )
      : targetVisualClip
      ? evaluateEffectIntensityAtTime(
          targetVisualClip.effectIntensity ?? 65,
          targetVisualClip.effectIntensityKeyframes,
          Math.max(0, currentTime - targetVisualClip.startTime)
        )
      : 75;

  const currentSpeed =
    effectTargetClip?.type === 'effect'
      ? effectTargetClip.effectLayer?.speed ?? 1
      : targetVisualClip?.effectSpeed ?? 1;

  const currentBlurRadius =
    effectTargetClip?.type === 'effect'
      ? effectTargetClip.effectLayer?.blurRadius ?? 0
      : targetVisualClip?.effectBlurRadius ?? 0;

  const currentGlowIntensity =
    effectTargetClip?.type === 'effect'
      ? effectTargetClip.effectLayer?.glowIntensity ?? 0
      : targetVisualClip?.glow?.enabled
      ? targetVisualClip.glow.intensity
      : 0;

  const currentDuration = effectTargetClip ? effectTargetClip.duration : pendingDuration;

  const currentOpacity =
    effectTargetClip?.type === 'effect'
      ? effectTargetClip.effectLayer?.opacity ?? effectTargetClip.effectOpacity ?? 100
      : targetVisualClip?.effectOpacity ?? 100;

  const currentSize =
    effectTargetClip?.type === 'effect'
      ? effectTargetClip.effectLayer?.size ?? effectTargetClip.effectSize ?? 100
      : targetVisualClip?.effectSize ?? 100;

  const notify = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg((cur) => (cur === msg ? null : cur)), 2400);
  };

  const recordRecent = async (id: string) => {
    const next = [id, ...recentIds.filter((x) => x !== id)].slice(0, 12);
    setRecentIds(next);
    await setKV('fx_recent', next).catch(() => {});
  };

  const toggleFavorite = async (id: string) => {
    const next = favoriteIds.includes(id)
      ? favoriteIds.filter((x) => x !== id)
      : [id, ...favoriteIds];
    setFavoriteIds(next);
    await setKV('fx_favorites', next).catch(() => {});
  };

  const toggleFilterFavorite = async (id: string) => {
    const next = favoriteFilterIds.includes(id)
      ? favoriteFilterIds.filter((x) => x !== id)
      : [id, ...favoriteFilterIds];
    setFavoriteFilterIds(next);
    await setKV('flt_favorites', next).catch(() => {});
  };

  const handleDownloadEffect = (preset: StudioEffectPreset) => {
    if (downloadedIds.includes(preset.id) || downloadingMap[preset.id] !== undefined) return;
    setDownloadingMap((m) => ({ ...m, [preset.id]: 15 }));
    // Pre-warm live preview shader cache during offline caching step
    gpuEffectsEngine.generateLiveThumbnail(preset);
    let pct = 20;
    const timer = window.setInterval(async () => {
      pct += 25;
      if (pct >= 100) {
        window.clearInterval(timer);
        setDownloadingMap((m) => {
          const copy = { ...m };
          delete copy[preset.id];
          return copy;
        });
        const next = [...new Set([preset.id, ...downloadedIds])];
        setDownloadedIds(next);
        await setKV('fx_downloaded', next).catch(() => {});
        notify(`${preset.name} saved offline`);
      } else {
        setDownloadingMap((m) => ({ ...m, [preset.id]: pct }));
      }
    }, 90);
  };

  const handleApplyEffect = (preset: StudioEffectPreset, modeOverride?: ApplyTargetMode) => {
    const mode = modeOverride ?? targetMode;
    recordRecent(preset.id);
    if (!downloadedIds.includes(preset.id)) {
      const next = [...new Set([preset.id, ...downloadedIds])];
      setDownloadedIds(next);
      setKV('fx_downloaded', next).catch(() => {});
    }

    if (mode === 'layer') {
      const newId = onAddEffectLayerClip(preset, 80, Math.max(0.5, pendingDuration));
      onSelectClip(newId);
      notify(`Added "${preset.name}" to Effect Layer`);
      return;
    }

    if (!targetVisualClip) {
      const newId = onAddEffectLayerClip(preset, 80, Math.max(0.5, pendingDuration));
      onSelectClip(newId);
      notify(`Added "${preset.name}" as Effect Layer`);
      return;
    }

    if (mode === 'stack') {
      const item: StackedEffectItem = {
        id: uid('sfx_item'),
        presetId: preset.id,
        intensity: 75,
        speed: preset.speedDefault,
        blurRadius: 0,
        glowIntensity: preset.glowPreset ? 85 : 0,
      };
      onUpdateClip(
        targetVisualClip.id,
        (c) => ({
          ...c,
          stackedEffects: [...(c.stackedEffects ?? []), item],
        }),
        true
      );
      notify(`Stacked "${preset.name}" onto ${targetVisualClip.name}`);
      return;
    }

    // Standard apply to clip
    onUpdateClip(
      targetVisualClip.id,
      (c) => ({
        ...c,
        effectId: preset.id,
        effectIntensity: c.effectIntensity || 75,
        effectSpeed: preset.speedDefault,
      }),
      true
    );
    notify(`Applied "${preset.name}" to ${targetVisualClip.name}`);
  };

  const handleIntensityChange = (val: number, commit = false) => {
    if (effectTargetClip?.type === 'effect') {
      onUpdateClip(
        effectTargetClip.id,
        (c) => ({
          ...c,
          effectIntensity: val,
          effectLayer: c.effectLayer
            ? { ...c.effectLayer, intensity: val }
            : { presetId: c.effectId, intensity: val, speed: 1, blurRadius: 0, glowIntensity: 0, intensityKeyframes: [] },
        }),
        commit
      );
    } else if (targetVisualClip) {
      onUpdateClip(targetVisualClip.id, (c) => ({ ...c, effectIntensity: val }), commit);
    }
  };

  const handleAddIntensityKeyframe = () => {
    const target = effectTargetClip;
    if (!target) {
      notify('Select a clip or Effect Layer first');
      return;
    }
    const localT = Number(Math.max(0, Math.min(target.duration, currentTime - target.startTime)).toFixed(2));
    const val = Math.round(currentIntensity);

    if (target.type === 'effect') {
      onUpdateClip(
        target.id,
        (c) => {
          const cfg = c.effectLayer ?? {
            presetId: c.effectId,
            intensity: val,
            speed: 1,
            blurRadius: 0,
            glowIntensity: 0,
            intensityKeyframes: [],
          };
          const existing = cfg.intensityKeyframes.find((k) => Math.abs(k.time - localT) < 0.08);
          const nextKfs = existing
            ? cfg.intensityKeyframes.map((k) => (k.id === existing.id ? { ...k, intensity: val } : k))
            : [...cfg.intensityKeyframes, { id: uid('ekf'), time: localT, intensity: val }];
          return { ...c, effectLayer: { ...cfg, intensityKeyframes: nextKfs } };
        },
        true
      );
    } else {
      onUpdateClip(
        target.id,
        (c) => {
          const cur = c.effectIntensityKeyframes ?? [];
          const existing = cur.find((k) => Math.abs(k.time - localT) < 0.08);
          const nextKfs = existing
            ? cur.map((k) => (k.id === existing.id ? { ...k, intensity: val } : k))
            : [...cur, { id: uid('ekf'), time: localT, intensity: val }];
          return { ...c, effectIntensityKeyframes: nextKfs };
        },
        true
      );
    }
    notify(`Keyframed ${val}% intensity at ${localT}s`);
  };

  const updateGrade = (field: keyof ColorGrade, value: number) => {
    if (!targetVisualClip) return;
    onUpdateClip(targetVisualClip.id, (c) => ({
      ...c,
      colorGrade: { ...c.colorGrade, [field]: value },
    }));
  };

  const handleLutUpload = async (file: File) => {
    const txt = await file.text();
    const lines = txt.split(/\r?\n/);
    let size = 33;
    const table: number[] = [];
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      if (line.startsWith('LUT_3D_SIZE')) {
        size = Math.max(2, parseInt(line.split(/\s+/)[1], 10) || 33);
        continue;
      }
      const parts = line.split(/\s+/).map(Number);
      if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
        table.push(parts[0], parts[1], parts[2]);
      }
    }
    if (table.length < 24) {
      notify('Invalid .cube LUT file');
      return;
    }
    const lut: CustomLut = {
      id: uid('lut'),
      name: file.name.replace(/\.cube$/i, ''),
      size,
      table,
    };
    await saveCustomLutToDB(lut);
    setSavedLuts((s) => [lut, ...s]);
    onAddCustomLut(lut);
    if (targetVisualClip) {
      onUpdateClip(targetVisualClip.id, (c) => ({ ...c, lutId: lut.id }), true);
    }
    notify(`Loaded 3D LUT "${lut.name}"`);
  };

  const handleSaveCustomFilter = async () => {
    if (!targetVisualClip) return;
    const name = customFilterName.trim() || `Custom Look ${customFilters.length + 1}`;
    const entry: SavedCustomFilter = {
      id: uid('cflt'),
      name,
      filterId: targetVisualClip.filterId,
      filterIntensity: targetVisualClip.filterIntensity ?? 100,
      hdrBoost: targetVisualClip.hdrBoost ?? 0,
      colorGrade: { ...targetVisualClip.colorGrade },
    };
    const next = [entry, ...customFilters];
    setCustomFilters(next);
    setCustomFilterName('');
    await setKV('custom_filters', next);
    notify(`Saved "${name}"`);
  };

  // Filtered effects list
  const visibleEffects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_STUDIO_EFFECTS.filter((fx) => {
      const catOk = matchesStudioEffectCategory(fx, effectCategory);
      const searchOk =
        !q ||
        fx.name.toLowerCase().includes(q) ||
        fx.description.toLowerCase().includes(q) ||
        fx.category.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [effectCategory, searchQuery]);

  // Filtered filters list (all 520+ presets mapped cleanly)
  const visibleFilters = useMemo(() => {
    if (filterCategory === 'Color LUTs' || filterCategory === 'Custom') return [];
    const q = filterSearch.trim().toLowerCase();
    return FILTER_PRESETS.filter((f) => {
      const catOk = filterCategory === 'All' || matchesStudioFilterCategory(f, filterCategory);
      const qOk =
        !q || f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [filterCategory, filterSearch]);

  const pagedEffects = useMemo(
    () => visibleEffects.slice(0, effectsLimit),
    [visibleEffects, effectsLimit]
  );

  const pagedFilters = useMemo(
    () => visibleFilters.slice(0, filtersLimit),
    [visibleFilters, filtersLimit]
  );

  const grade = targetVisualClip?.colorGrade ?? DEFAULT_COLOR_GRADE;

  return (
    <div className="fixed inset-0 z-40 bg-[#050507] text-zinc-100 flex flex-col overflow-hidden">
      <input
        ref={lutFileRef}
        type="file"
        accept=".cube,.txt"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            handleLutUpload(f);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={effectPhotoRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            const asset = await inspectAndImportFile(f);
            onAddAssetToProject?.(asset);
            let targetLayer = activeEffectLayerClip;
            if (!targetLayer) {
              const glowFx = findEffectPreset('fx-neon-glow') ?? ALL_STUDIO_EFFECTS[0];
              const newId = onAddEffectLayerClip(glowFx, 75, Math.max(0.5, pendingDuration));
              onSelectClip(newId);
              onUpdateClip(
                newId,
                (c) => ({
                  ...c,
                  effectLayer: {
                    ...(c.effectLayer ?? {
                      presetId: glowFx.id,
                      intensity: 75,
                      speed: 1,
                      blurRadius: 0,
                      glowIntensity: 0,
                      intensityKeyframes: [],
                    }),
                    effectPhotoAssetId: asset.id,
                    effectPhotoOpacity: 80,
                    effectPhotoScale: 0.72,
                    effectPhotoBlend: 'screen',
                    effectPhotoMaskShape: 'circle',
                  },
                }),
                true
              );
            } else {
              onUpdateClip(
                targetLayer.id,
                (c) => ({
                  ...c,
                  effectLayer: {
                    ...(c.effectLayer ?? {
                      presetId: c.effectId || 'fx-neon-glow',
                      intensity: 75,
                      speed: 1,
                      blurRadius: 0,
                      glowIntensity: 0,
                      intensityKeyframes: [],
                    }),
                    effectPhotoAssetId: asset.id,
                    effectPhotoOpacity: c.effectLayer?.effectPhotoOpacity ?? 80,
                    effectPhotoScale: c.effectLayer?.effectPhotoScale ?? 0.72,
                    effectPhotoBlend: c.effectLayer?.effectPhotoBlend ?? 'screen',
                    effectPhotoMaskShape: c.effectLayer?.effectPhotoMaskShape ?? 'circle',
                  },
                }),
                true
              );
            }
            setTargetMode('layer');
            notify(`Added photo "${asset.name}" inside Effect Layer`);
          } catch {
            notify('Could not load photo into effect');
          }
          e.target.value = '';
        }}
      />

      {/* Top Studio Header */}
      <header className="h-12 shrink-0 px-3 sm:px-5 bg-[#0E0F14] border-b border-zinc-800/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-2.5 rounded-xl hover:bg-zinc-800 text-zinc-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <div className="min-w-0">
            <div className="font-display font-bold text-xs sm:text-sm text-white truncate flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <span>Effects & Filters Studio</span>
            </div>
            <div className="text-[10px] text-zinc-400 truncate">
              {targetMode === 'layer'
                ? activeEffectLayerClip
                  ? `Layer · ${activeEffectLayerClip.name}`
                  : 'New Effect Layer'
                : targetVisualClip
                ? `Clip · ${targetVisualClip.name}`
                : 'No clip selected'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onBeforeAfterChange(beforeAfterSplit === null ? 0.5 : null)}
            className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              beforeAfterSplit !== null
                ? 'bg-gradient-to-r from-purple-600/30 to-blue-600/30 border-purple-500 text-white'
                : 'bg-[#161822] border-zinc-800 text-zinc-300 hover:text-white'
            }`}
          >
            <SplitSquareHorizontal className="w-3.5 h-3.5 text-blue-400" />
            <span>Compare</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-3.5 rounded-xl bg-white hover:bg-zinc-100 text-zinc-950 text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Done</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace: Top Large Video Preview + Scrollable Studio Controls */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* Large Real-Time Video Preview Stage */}
        <div className="h-[31vh] sm:h-[36vh] lg:h-[40vh] shrink-0 bg-[#050507] relative flex flex-col border-b border-zinc-800/80">
          <div className="flex-1 min-h-0 relative">
            <PreviewCanvas
              project={project}
              currentTime={currentTime}
              isPlaying={isPlaying}
              selectedClipId={selectedClip?.id ?? null}
              beforeAfterSplit={beforeAfterSplit}
              onBeforeAfterChange={onBeforeAfterChange}
            />
            {statusMsg && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-xl bg-[#0E0F14]/95 border border-purple-500/60 text-xs font-medium text-purple-200 shadow-xl whitespace-nowrap">
                {statusMsg}
              </div>
            )}
          </div>

          {/* Compact Scrub & Playhead Controls under Preview */}
          <div className="h-10 shrink-0 px-3 sm:px-5 bg-[#0A0B10] border-t border-zinc-800/70 flex items-center gap-3">
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-8 h-8 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
            </button>
            <span className="font-mono-tabular text-[11px] text-zinc-300 shrink-0">
              {formatTimecode(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(0.5, totalDuration)}
              step={0.02}
              value={Math.min(currentTime, totalDuration)}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="flex-1 studio-slider"
              aria-label="Preview Scrubber"
            />
            <span className="font-mono-tabular text-[11px] text-zinc-500 shrink-0">
              {formatTimecode(totalDuration)}
            </span>
          </div>
        </div>

        {/* Target Switcher + Active Stacked / Layer Strip */}
        <div className="shrink-0 bg-[#0B0C11] border-b border-zinc-800/80 px-3 sm:px-5 py-2 space-y-2">
          <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1.5 shrink-0">
              {(
                [
                  { id: 'clip', label: 'Apply to Clip' },
                  { id: 'layer', label: '+ Effect Layer' },
                  { id: 'stack', label: '+ Stack FX' },
                ] as Array<{ id: ApplyTargetMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTargetMode(m.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    targetMode === m.id
                      ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-[0_0_12px_rgba(139,92,246,0.35)]'
                      : 'bg-[#161822] text-zinc-400 hover:text-white border border-zinc-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {effectTargetClip && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleAddIntensityKeyframe}
                  title="Keyframe Effect Intensity at Playhead"
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#161822] border border-blue-500/40 text-blue-300 text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Diamond className="w-3 h-3" />
                  <span>Keyframe ({Math.round(currentIntensity)}%)</span>
                </button>
                {targetVisualClip && targetVisualClip.effectId !== 'none' && targetMode === 'clip' && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateClip(
                        targetVisualClip.id,
                        (c) => ({ ...c, effectId: 'none', stackedEffects: [] }),
                        true
                      )
                    }
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#161822] border border-zinc-800 text-rose-400 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Clear Clip FX
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Timeline Effect Layers & Stacked FX Quick Manager + Copy/Paste + Photo inside Effect */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => effectPhotoRef.current?.click()}
              className="min-h-[30px] px-2.5 rounded-lg bg-gradient-to-r from-purple-600/25 to-blue-600/25 border border-purple-500/45 text-[11px] font-semibold text-purple-100 flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5 text-purple-300" />
              <span>+ Photo in Effect</span>
            </button>

            {copiedEffectClip && (
              <button
                type="button"
                onClick={() => {
                  const p = findEffectPreset(copiedEffectClip.effectLayer?.presetId || copiedEffectClip.effectId);
                  if (!p) return;
                  const newId = onAddEffectLayerClip(
                    p,
                    copiedEffectClip.effectLayer?.intensity ?? 80,
                    copiedEffectClip.duration
                  );
                  onUpdateClip(
                    newId,
                    (c) => ({
                      ...c,
                      effectLayer: copiedEffectClip.effectLayer
                        ? JSON.parse(JSON.stringify(copiedEffectClip.effectLayer))
                        : c.effectLayer,
                      glow: copiedEffectClip.glow ? { ...copiedEffectClip.glow } : c.glow,
                      laser: copiedEffectClip.laser ? { ...copiedEffectClip.laser } : c.laser,
                    }),
                    true
                  );
                  onSelectClip(newId);
                  notify(`Pasted "${copiedEffectClip.name}" at playhead`);
                }}
                className="min-h-[30px] px-2.5 rounded-lg bg-blue-600/25 border border-blue-500/45 text-[11px] font-semibold text-blue-200 flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <ClipboardPaste className="w-3 h-3" />
                <span>Paste FX</span>
              </button>
            )}

            {effectLayerClips.map((fxClip) => {
              const isSel = selectedClip?.id === fxClip.id;
              return (
                <div
                  key={fxClip.id}
                  className={`flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-lg border text-[11px] shrink-0 ${
                    isSel
                      ? 'bg-purple-600/20 border-purple-500 text-white'
                      : 'bg-[#141620] border-zinc-800 text-zinc-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectClip(fxClip.id);
                      setTargetMode('layer');
                      onSeek(fxClip.startTime);
                    }}
                    className="flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Layers className="w-3 h-3 text-blue-400" />
                    <span className="font-medium max-w-[100px] truncate">{fxClip.name}</span>
                    <span className="font-mono-tabular text-zinc-400">{fxClip.duration.toFixed(1)}s</span>
                  </button>
                  <button
                    type="button"
                    title="Copy Effect Layer"
                    onClick={() => {
                      setCopiedEffectClip(fxClip);
                      notify(`Copied "${fxClip.name}"`);
                    }}
                    className="p-1 rounded hover:bg-zinc-700 text-zinc-400 hover:text-blue-300 cursor-pointer"
                  >
                    <Wand2 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Duplicate Effect Layer"
                    onClick={() => onDuplicateClip(fxClip.id)}
                    className="p-1 rounded hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Delete Effect Layer"
                    onClick={() => onDeleteClip(fxClip.id)}
                    className="p-1 rounded hover:bg-rose-500/25 text-zinc-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}

            {targetVisualClip?.stackedEffects?.map((st) => {
              const p = findEffectPreset(st.presetId);
              return (
                <div
                  key={st.id}
                  className="flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg bg-blue-600/15 border border-blue-500/40 text-[11px] text-blue-100 shrink-0"
                >
                  <span className="font-medium whitespace-nowrap">
                    Stack · {p?.name || st.presetId}
                  </span>
                  <button
                    type="button"
                    title="Remove Stacked Effect"
                    onClick={() =>
                      onUpdateClip(
                        targetVisualClip.id,
                        (c) => ({
                          ...c,
                          stackedEffects: (c.stackedEffects ?? []).filter((x) => x.id !== st.id),
                        }),
                        true
                      )
                    }
                    className="p-1 rounded hover:bg-rose-500/25 text-blue-200 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Photo Inside Selected Effect Layer Settings */}
          {activeEffectLayerClip?.effectLayer?.effectPhotoAssetId && (
            <div className="p-2.5 rounded-xl bg-[#141620] border border-purple-500/35 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-semibold text-purple-200">Photo inside Effect:</span>
              <select
                value={activeEffectLayerClip.effectLayer.effectPhotoMaskShape || 'circle'}
                onChange={(e) =>
                  onUpdateClip(
                    activeEffectLayerClip.id,
                    (c) => ({
                      ...c,
                      effectLayer: {
                        ...c.effectLayer!,
                        effectPhotoMaskShape: e.target.value as 'full' | 'circle' | 'vignette' | 'split',
                      },
                    }),
                    true
                  )
                }
                className="px-2 py-1 rounded-lg bg-[#0B0C11] border border-zinc-700 text-zinc-200"
              >
                <option value="circle">Circle Cut</option>
                <option value="vignette">Rounded Frame</option>
                <option value="split">Split Half</option>
                <option value="full">Full Frame</option>
              </select>
              <select
                value={activeEffectLayerClip.effectLayer.effectPhotoBlend || 'screen'}
                onChange={(e) =>
                  onUpdateClip(
                    activeEffectLayerClip.id,
                    (c) => ({
                      ...c,
                      effectLayer: {
                        ...c.effectLayer!,
                        effectPhotoBlend: e.target.value as BlendModeId,
                      },
                    }),
                    true
                  )
                }
                className="px-2 py-1 rounded-lg bg-[#0B0C11] border border-zinc-700 text-zinc-200"
              >
                <option value="screen">Screen</option>
                <option value="source-over">Normal</option>
                <option value="overlay">Overlay</option>
                <option value="lighten">Lighten</option>
              </select>
              <label className="flex items-center gap-1.5 text-zinc-300">
                <span>Opacity</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={activeEffectLayerClip.effectLayer.effectPhotoOpacity ?? 80}
                  onChange={(e) =>
                    onUpdateClip(activeEffectLayerClip.id, (c) => ({
                      ...c,
                      effectLayer: { ...c.effectLayer!, effectPhotoOpacity: Number(e.target.value) },
                    }))
                  }
                  className="w-16 studio-slider"
                />
              </label>
              <label className="flex items-center gap-1.5 text-zinc-300">
                <span>Size</span>
                <input
                  type="range"
                  min={25}
                  max={160}
                  value={Math.round((activeEffectLayerClip.effectLayer.effectPhotoScale ?? 0.72) * 100)}
                  onChange={(e) =>
                    onUpdateClip(activeEffectLayerClip.id, (c) => ({
                      ...c,
                      effectLayer: { ...c.effectLayer!, effectPhotoScale: Number(e.target.value) / 100 },
                    }))
                  }
                  className="w-16 studio-slider"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  onUpdateClip(
                    activeEffectLayerClip.id,
                    (c) => ({
                      ...c,
                      effectLayer: { ...c.effectLayer!, effectPhotoAssetId: undefined },
                    }),
                    true
                  )
                }
                className="ml-auto px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 cursor-pointer"
              >
                Remove Photo
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Studio Tab Content */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-3 space-y-4 bg-[#07080B]">
          {/* EFFECTS TAB (108+ Real Presets) */}
          {bottomTab === 'effects' && (
            <>
              {/* Search & Quick Intensity Bar */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search 1,000+ effects (Free Fire, Body Glow, Laser, HDR, Shake...)"
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#12131A] border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div className="px-3 py-2 rounded-xl bg-[#12131A] border border-zinc-800 flex items-center gap-3">
                  <span className="text-xs font-medium text-zinc-300 whitespace-nowrap shrink-0">
                    Intensity
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(currentIntensity)}
                    onChange={(e) => handleIntensityChange(Number(e.target.value), false)}
                    className="flex-1 studio-slider"
                    aria-label="Effect Intensity"
                  />
                  <span className="font-mono-tabular text-xs text-cyan-300 w-9 text-right shrink-0">
                    {Math.round(currentIntensity)}%
                  </span>
                </div>
              </div>

              {/* Recently Used Horizontal Strip */}
              {recentIds.length > 0 && !searchQuery && effectCategory === 'All' && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Recently Used
                  </div>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    {recentIds.map((rid) => {
                      const fx = findEffectPreset(rid);
                      if (!fx) return null;
                      const isSel = activeClipPresetId === fx.id;
                      return (
                        <button
                          key={fx.id}
                          type="button"
                          onClick={() => handleApplyEffect(fx)}
                          className={`w-24 shrink-0 rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                            isSel
                              ? 'border-purple-500 ring-2 ring-purple-500/40'
                              : 'border-zinc-800 hover:border-zinc-600'
                          } bg-[#12131A]`}
                        >
                          <div className="h-12 w-full overflow-hidden">
                            <EffectThumbImg preset={fx} />
                          </div>
                          <div className="p-1.5 text-[10px] font-medium text-white truncate">
                            {fx.name}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Horizontal Scrollable Categories */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {STUDIO_EFFECT_CATEGORIES.map((cat) => {
                  const active = effectCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setEffectCategory(cat)}
                      className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                        active
                          ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-[0_0_12px_rgba(59,130,246,0.3)]'
                          : 'bg-[#12131A] border border-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {/* Effect Thumbnail Cards Grid */}
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>
                  {visibleEffects.length.toLocaleString()} Effects · Showing {pagedEffects.length}
                </span>
                {activePreset && (
                  <span className="text-cyan-300 font-medium truncate max-w-[180px]">
                    Active · {activePreset.name}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 pb-2">
                {pagedEffects.map((fx) => {
                  const isActive = activeClipPresetId === fx.id;
                  const isFav = favoriteIds.includes(fx.id);
                  const isDl = downloadedIds.includes(fx.id);
                  const dlPct = downloadingMap[fx.id];

                  return (
                    <div
                      key={fx.id}
                      className={`rounded-2xl overflow-hidden border transition-all flex flex-col bg-[#111219] ${
                        isActive
                          ? 'border-purple-500 ring-2 ring-purple-500/40 shadow-[0_0_18px_rgba(139,92,246,0.28)]'
                          : 'border-zinc-800/90 hover:border-zinc-700'
                      }`}
                    >
                      <div className="relative h-24 w-full overflow-hidden group">
                        <button
                          type="button"
                          onClick={() => handleApplyEffect(fx)}
                          className="block w-full h-full cursor-pointer"
                        >
                          <EffectThumbImg preset={fx} />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(fx.id)}
                          aria-label="Favorite Effect"
                          className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-black/55 backdrop-blur-sm flex items-center justify-center cursor-pointer z-10"
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              isFav ? 'text-rose-500 fill-rose-500' : 'text-zinc-300'
                            }`}
                          />
                        </button>
                        {isActive && (
                          <div className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-purple-600/90 text-[9px] font-bold text-white uppercase pointer-events-none">
                            Active
                          </div>
                        )}
                      </div>

                      <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-white truncate">{fx.name}</div>
                          <div className="text-[10px] text-zinc-400 truncate">
                            {fx.category} · {fx.description}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDownloadEffect(fx)}
                            title={isDl ? 'Saved Offline' : 'Download for Offline Use'}
                            className={`min-h-[34px] px-2 rounded-lg border text-[11px] font-medium flex items-center justify-center shrink-0 cursor-pointer ${
                              isDl
                                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                : 'bg-[#181A24] border-zinc-800 text-zinc-300 hover:border-blue-500/50'
                            }`}
                          >
                            {dlPct !== undefined ? (
                              <span className="font-mono-tabular text-[10px]">{dlPct}%</span>
                            ) : isDl ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleApplyEffect(fx)}
                            className="min-h-[34px] flex-1 px-2.5 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 hover:brightness-110 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                          >
                            {targetMode === 'layer'
                              ? '+ Layer'
                              : targetMode === 'stack'
                              ? '+ Stack'
                              : 'Apply'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {pagedEffects.length < visibleEffects.length && (
                <div className="flex justify-center pb-4">
                  <button
                    type="button"
                    onClick={() => setEffectsLimit((n) => n + 48)}
                    className="min-h-[42px] px-5 rounded-xl bg-[#14161D] hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-white cursor-pointer"
                  >
                    Load More Effects ({visibleEffects.length - pagedEffects.length} remaining)
                  </button>
                </div>
              )}
            </>
          )}

          {/* FILTER STUDIO TAB */}
          {bottomTab === 'filters' && (
            <div className="space-y-4 pb-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={filterSearch}
                    onChange={(e) => setFilterSearch(e.target.value)}
                    placeholder="Search 500+ filters (Cinema, HDR, Vintage, Neon, Portrait...)"
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#12131A] border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div className="text-xs text-zinc-400 font-mono-tabular shrink-0">
                  {visibleFilters.length} Filters
                </div>
              </div>

              {/* Filter Categories Horizontal Scroller */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {STUDIO_FILTER_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCategory(cat)}
                    className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                      filterCategory === cat
                        ? 'bg-cyan-500 text-zinc-950 font-bold'
                        : 'bg-[#12131A] border border-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {(targetVisualClip || activeEffectLayerClip) && (
                <div className="p-3 rounded-xl bg-[#12131A] border border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-zinc-400 font-medium">
                      {targetMode === 'layer' && activeEffectLayerClip
                        ? `Layer Filter: ${activeEffectLayerClip.name}`
                        : `Clip Filter: ${targetVisualClip?.name ?? 'Active'}`}
                    </span>
                    {onAddFilterLayerClip && (
                      <button
                        type="button"
                        onClick={() => {
                          const fId =
                            (targetMode === 'layer' && activeEffectLayerClip?.effectLayer?.filterId) ||
                            targetVisualClip?.filterId ||
                            'teal-orange';
                          const fDef = FILTER_PRESETS.find((x) => x.id === fId) ?? FILTER_PRESETS[1];
                          const newId = onAddFilterLayerClip(
                            fDef.id,
                            fDef.name,
                            targetVisualClip?.filterIntensity ?? 100
                          );
                          onSelectClip(newId);
                          setTargetMode('layer');
                          notify(`Added "${fDef.name}" Filter Layer to Timeline`);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/40 text-purple-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Layers className="w-3 h-3" />
                        <span>+ Timeline Filter Layer</span>
                      </button>
                    )}
                  </div>
                  <AdjustSlider
                    label="Filter Intensity"
                    value={
                      targetMode === 'layer' && activeEffectLayerClip
                        ? activeEffectLayerClip.effectLayer?.filterIntensity ?? 100
                        : targetVisualClip?.filterIntensity ?? 100
                    }
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) => {
                      if (targetMode === 'layer' && activeEffectLayerClip) {
                        onUpdateClip(activeEffectLayerClip.id, (c) => ({
                          ...c,
                          filterIntensity: v,
                          effectLayer: {
                            ...(c.effectLayer ?? {
                              presetId: c.effectId || 'none',
                              intensity: 80,
                              speed: 1,
                              blurRadius: 0,
                              glowIntensity: 0,
                              intensityKeyframes: [],
                            }),
                            filterIntensity: v,
                          },
                        }));
                      } else if (targetVisualClip) {
                        onUpdateClip(targetVisualClip.id, (c) => ({ ...c, filterIntensity: v }));
                      }
                    }}
                  />
                </div>
              )}

              {filterCategory === 'Color LUTs' ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => lutFileRef.current?.click()}
                    className="min-h-[44px] w-full rounded-xl border border-dashed border-purple-500/60 bg-purple-500/10 text-xs font-semibold text-purple-200 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Import 3D Color LUT (.cube)</span>
                  </button>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {BUILTIN_LUTS.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() =>
                          targetVisualClip &&
                          onUpdateClip(targetVisualClip.id, (c) => ({ ...c, lutId: l.id }), true)
                        }
                        className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold text-left cursor-pointer ${
                          (targetVisualClip?.lutId || 'none') === l.id
                            ? 'bg-gradient-to-r from-purple-600/25 to-blue-600/25 border-purple-500 text-white'
                            : 'bg-[#12131A] border-zinc-800 text-zinc-300'
                        }`}
                      >
                        {l.name}
                      </button>
                    ))}
                    {savedLuts.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => {
                          onAddCustomLut(l);
                          if (targetVisualClip) {
                            onUpdateClip(targetVisualClip.id, (c) => ({ ...c, lutId: l.id }), true);
                          }
                        }}
                        className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold text-left cursor-pointer ${
                          targetVisualClip?.lutId === l.id
                            ? 'bg-purple-600/25 border-purple-500 text-white'
                            : 'bg-[#12131A] border-zinc-800 text-blue-300'
                        }`}
                      >
                        {l.name} (.cube)
                      </button>
                    ))}
                  </div>
                </div>
              ) : filterCategory === 'Custom' ? (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customFilterName}
                      onChange={(e) => setCustomFilterName(e.target.value)}
                      placeholder="Custom preset name..."
                      className="flex-1 h-10 rounded-xl bg-[#12131A] border border-zinc-800 px-3 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={handleSaveCustomFilter}
                      className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Save Grade
                    </button>
                  </div>
                  {customFilters.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-[#12131A] border border-zinc-800 text-center text-xs text-zinc-400">
                      Adjust color sliders and save custom reusable filters here.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {customFilters.map((cf) => (
                        <button
                          key={cf.id}
                          type="button"
                          onClick={() =>
                            targetVisualClip &&
                            onUpdateClip(
                              targetVisualClip.id,
                              (c) => ({
                                ...c,
                                filterId: cf.filterId,
                                filterIntensity: cf.filterIntensity,
                                hdrBoost: cf.hdrBoost,
                                colorGrade: { ...DEFAULT_COLOR_GRADE, ...cf.colorGrade },
                              }),
                              true
                            )
                          }
                          className="min-h-[44px] px-3 rounded-xl bg-[#12131A] border border-zinc-800 hover:border-purple-500 text-xs font-semibold text-white text-left cursor-pointer"
                        >
                          {cf.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                    {pagedFilters.map((f) => {
                      const active =
                        targetMode === 'layer' && activeEffectLayerClip
                          ? activeEffectLayerClip.effectLayer?.filterId === f.id
                          : targetVisualClip?.filterId === f.id;
                      const isFav = favoriteFilterIds.includes(f.id);
                      const applyFilter = () => {
                        if (targetMode === 'layer' && activeEffectLayerClip) {
                          onUpdateClip(
                            activeEffectLayerClip.id,
                            (c) => ({
                              ...c,
                              name: `Filter · ${f.name}`,
                              filterId: f.id,
                              effectLayer: {
                                ...(c.effectLayer ?? {
                                  presetId: 'none',
                                  intensity: 80,
                                  speed: 1,
                                  blurRadius: 0,
                                  glowIntensity: 0,
                                  intensityKeyframes: [],
                                }),
                                filterId: f.id,
                                filterIntensity: c.effectLayer?.filterIntensity ?? 100,
                              },
                            }),
                            true
                          );
                          notify(`Updated layer filter to ${f.name}`);
                        } else if (targetMode === 'layer' && onAddFilterLayerClip) {
                          const newId = onAddFilterLayerClip(f.id, f.name, 100);
                          onSelectClip(newId);
                          notify(`Added "${f.name}" Filter Layer`);
                        } else if (targetVisualClip) {
                          onUpdateClip(targetVisualClip.id, (c) => ({ ...c, filterId: f.id }), true);
                        }
                      };
                      return (
                        <div
                          key={f.id}
                          className={`rounded-2xl overflow-hidden border text-left transition-all ${
                            active
                              ? 'border-cyan-400 ring-2 ring-cyan-500/35'
                              : 'border-zinc-800 hover:border-zinc-600'
                          } bg-[#111219]`}
                        >
                          <div className="relative h-16 w-full">
                            <button
                              type="button"
                              onClick={applyFilter}
                              aria-label={`Apply filter ${f.name}`}
                              className="block w-full h-full cursor-pointer"
                              style={{ background: f.previewGradient }}
                            />
                            {f.id !== 'none' && (
                              <button
                                type="button"
                                onClick={() => toggleFilterFavorite(f.id)}
                                aria-label="Favorite Filter"
                                className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-black/55 backdrop-blur-sm flex items-center justify-center cursor-pointer z-10"
                              >
                                <Heart
                                  className={`w-3.5 h-3.5 ${
                                    isFav ? 'text-rose-500 fill-rose-500' : 'text-zinc-200'
                                  }`}
                                />
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={applyFilter}
                            className="w-full p-2.5 text-left cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-white truncate">{f.name}</div>
                            <div className="text-[10px] text-zinc-400">{f.category}</div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  {pagedFilters.length < visibleFilters.length && (
                    <div className="flex justify-center pt-2">
                      <button
                        type="button"
                        onClick={() => setFiltersLimit((n) => n + 48)}
                        className="min-h-[42px] px-5 rounded-xl bg-[#14161D] hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-white cursor-pointer"
                      >
                        Load More Filters ({visibleFilters.length - pagedFilters.length} remaining)
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ADJUST TAB (ALL 17 REAL-TIME EFFECT & COLOR CONTROLS) */}
          {bottomTab === 'adjust' && (
            <div className="space-y-4 pb-6">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-white">
                  Pro Effect & Color Grade Controls (17 Parameters)
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (effectTargetClip?.type === 'effect') {
                      onUpdateClip(
                        effectTargetClip.id,
                        (c) => ({
                          ...c,
                          effectIntensity: 75,
                          effectSpeed: 1,
                          effectBlurRadius: 0,
                          effectOpacity: 100,
                          effectSize: 100,
                          effectLayer: c.effectLayer
                            ? {
                                ...c.effectLayer,
                                intensity: 75,
                                speed: 1,
                                blurRadius: 0,
                                glowIntensity: 0,
                                opacity: 100,
                                size: 100,
                                colorGrade: { ...DEFAULT_COLOR_GRADE },
                              }
                            : undefined,
                        }),
                        true
                      );
                    }
                    if (targetVisualClip) {
                      onUpdateClip(
                        targetVisualClip.id,
                        (c) => ({
                          ...c,
                          effectIntensity: 65,
                          effectSpeed: 1,
                          effectBlurRadius: 0,
                          effectOpacity: 100,
                          effectSize: 100,
                          colorGrade: { ...DEFAULT_COLOR_GRADE },
                          glow: { ...(c.glow ?? DEFAULT_GLOW), enabled: false, intensity: 85 },
                        }),
                        true
                      );
                    }
                    notify('Reset adjustments to default');
                  }}
                  className="min-h-[34px] px-3 rounded-lg bg-[#161822] border border-zinc-800 text-xs text-zinc-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {/* Effect Parameters */}
                <div className="p-3.5 rounded-2xl bg-[#111219] border border-zinc-800 space-y-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-purple-300">
                    Effect Timing & Optics
                  </div>
                  <AdjustSlider
                    label="Effect Intensity"
                    value={currentIntensity}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) => handleIntensityChange(v, false)}
                  />
                  <AdjustSlider
                    label="Glow Intensity"
                    value={currentGlowIntensity}
                    min={0}
                    max={150}
                    unit="%"
                    onChange={(v) => {
                      if (effectTargetClip?.type === 'effect') {
                        onUpdateClip(effectTargetClip.id, (c) => ({
                          ...c,
                          effectLayer: {
                            ...(c.effectLayer ?? {
                              presetId: c.effectId,
                              intensity: 75,
                              speed: 1,
                              blurRadius: 0,
                              glowIntensity: v,
                              intensityKeyframes: [],
                            }),
                            glowIntensity: v,
                          },
                        }));
                      } else if (targetVisualClip) {
                        onUpdateClip(targetVisualClip.id, (c) => ({
                          ...c,
                          glow: {
                            ...(c.glow ?? DEFAULT_GLOW),
                            enabled: v > 2,
                            intensity: v,
                          },
                        }));
                      }
                    }}
                  />
                  <AdjustSlider
                    label="Blur Radius"
                    value={currentBlurRadius}
                    min={0}
                    max={40}
                    step={0.5}
                    unit="px"
                    onChange={(v) => {
                      if (effectTargetClip?.type === 'effect') {
                        onUpdateClip(effectTargetClip.id, (c) => ({
                          ...c,
                          effectBlurRadius: v,
                          effectLayer: c.effectLayer ? { ...c.effectLayer, blurRadius: v } : undefined,
                        }));
                      } else if (targetVisualClip) {
                        onUpdateClip(targetVisualClip.id, (c) => ({ ...c, effectBlurRadius: v }));
                      }
                    }}
                  />
                  <AdjustSlider
                    label="Effect Duration"
                    value={currentDuration}
                    min={0.4}
                    max={25}
                    step={0.1}
                    unit="s"
                    onChange={(v) => {
                      setPendingDuration(v);
                      if (effectTargetClip?.type === 'effect') {
                        onUpdateClip(effectTargetClip.id, (c) => ({
                          ...c,
                          duration: v,
                          outPoint: v,
                        }));
                      } else if (targetVisualClip && targetVisualClip.type === 'image') {
                        onUpdateClip(targetVisualClip.id, (c) => ({ ...c, duration: v }));
                      }
                    }}
                  />
                  <AdjustSlider
                    label="Effect Speed"
                    value={currentSpeed}
                    min={0.2}
                    max={3.0}
                    step={0.1}
                    unit="x"
                    onChange={(v) => {
                      if (effectTargetClip?.type === 'effect') {
                        onUpdateClip(effectTargetClip.id, (c) => ({
                          ...c,
                          effectSpeed: v,
                          effectLayer: c.effectLayer ? { ...c.effectLayer, speed: v } : undefined,
                        }));
                      } else if (targetVisualClip) {
                        onUpdateClip(targetVisualClip.id, (c) => ({ ...c, effectSpeed: v }));
                      }
                    }}
                  />
                  <AdjustSlider
                    label="Effect Opacity"
                    value={currentOpacity}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) => {
                      if (effectTargetClip?.type === 'effect') {
                        onUpdateClip(effectTargetClip.id, (c) => ({
                          ...c,
                          effectOpacity: v,
                          effectLayer: c.effectLayer
                            ? { ...c.effectLayer, opacity: v }
                            : {
                                presetId: c.effectId || 'none',
                                intensity: 75,
                                speed: 1,
                                blurRadius: 0,
                                glowIntensity: 0,
                                opacity: v,
                                intensityKeyframes: [],
                              },
                        }));
                      } else if (targetVisualClip) {
                        onUpdateClip(targetVisualClip.id, (c) => ({ ...c, effectOpacity: v }));
                      }
                    }}
                  />
                  <AdjustSlider
                    label="Effect Size"
                    value={currentSize}
                    min={20}
                    max={200}
                    unit="%"
                    onChange={(v) => {
                      if (effectTargetClip?.type === 'effect') {
                        onUpdateClip(effectTargetClip.id, (c) => ({
                          ...c,
                          effectSize: v,
                          effectLayer: c.effectLayer
                            ? { ...c.effectLayer, size: v }
                            : {
                                presetId: c.effectId || 'none',
                                intensity: 75,
                                speed: 1,
                                blurRadius: 0,
                                glowIntensity: 0,
                                size: v,
                                intensityKeyframes: [],
                              },
                        }));
                      } else if (targetVisualClip) {
                        onUpdateClip(targetVisualClip.id, (c) => ({ ...c, effectSize: v }));
                      }
                    }}
                  />
                </div>

                {/* Light & Exposure */}
                <div className="p-3.5 rounded-2xl bg-[#111219] border border-zinc-800 space-y-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">
                    Exposure & Tone
                  </div>
                  <AdjustSlider
                    label="Brightness"
                    value={grade.brightness}
                    min={-100}
                    max={100}
                    onChange={(v) => updateGrade('brightness', v)}
                  />
                  <AdjustSlider
                    label="Contrast"
                    value={grade.contrast}
                    min={-100}
                    max={100}
                    onChange={(v) => updateGrade('contrast', v)}
                  />
                  <AdjustSlider
                    label="Exposure"
                    value={grade.exposure}
                    min={-100}
                    max={100}
                    onChange={(v) => updateGrade('exposure', v)}
                  />
                  <AdjustSlider
                    label="Highlights"
                    value={grade.highlights ?? 0}
                    min={-100}
                    max={100}
                    onChange={(v) => updateGrade('highlights', v)}
                  />
                  <AdjustSlider
                    label="Shadows"
                    value={grade.shadows ?? 0}
                    min={-100}
                    max={100}
                    onChange={(v) => updateGrade('shadows', v)}
                  />
                  <AdjustSlider
                    label="Fade"
                    value={grade.fade ?? 0}
                    min={0}
                    max={100}
                    onChange={(v) => updateGrade('fade', v)}
                  />
                </div>

                {/* Color & Clarity */}
                <div className="p-3.5 rounded-2xl bg-[#111219] border border-zinc-800 space-y-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-purple-300">
                    Color & Clarity
                  </div>
                  <AdjustSlider
                    label="Saturation"
                    value={grade.saturation}
                    min={-100}
                    max={100}
                    onChange={(v) => updateGrade('saturation', v)}
                  />
                  <AdjustSlider
                    label="Vibrance"
                    value={grade.vibrance ?? 0}
                    min={-100}
                    max={100}
                    onChange={(v) => updateGrade('vibrance', v)}
                  />
                  <AdjustSlider
                    label="Temperature"
                    value={grade.temperature}
                    min={-100}
                    max={100}
                    onChange={(v) => updateGrade('temperature', v)}
                  />
                  <AdjustSlider
                    label="Tint"
                    value={grade.tint}
                    min={-100}
                    max={100}
                    onChange={(v) => updateGrade('tint', v)}
                  />
                  <AdjustSlider
                    label="Clarity"
                    value={grade.clarity ?? 0}
                    min={-100}
                    max={100}
                    onChange={(v) => updateGrade('clarity', v)}
                  />
                  <AdjustSlider
                    label="Sharpness"
                    value={grade.sharpen}
                    min={0}
                    max={100}
                    onChange={(v) => updateGrade('sharpen', v)}
                  />
                  <AdjustSlider
                    label="Vignette"
                    value={grade.vignette}
                    min={0}
                    max={100}
                    onChange={(v) => updateGrade('vignette', v)}
                  />
                </div>
              </div>
            </div>
          )}

          {/* FAVORITES & OFFLINE LIBRARY TAB */}
          {bottomTab === 'favorites' && (
            <div className="space-y-4 pb-6">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-white">
                  Favorited Effects ({favoriteIds.length})
                </div>
                {favoriteIds.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#12131A] border border-zinc-800 text-xs text-zinc-400">
                    Tap the heart icon on any effect card to bookmark it here.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {favoriteIds.map((fid) => {
                      const fx = findEffectPreset(fid);
                      if (!fx) return null;
                      return (
                        <div
                          key={fx.id}
                          className="rounded-xl overflow-hidden bg-[#111219] border border-zinc-800 flex flex-col"
                        >
                          <div className="h-20 w-full relative">
                            <EffectThumbImg preset={fx} />
                            <button
                              type="button"
                              onClick={() => toggleFavorite(fx.id)}
                              className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-black/60 flex items-center justify-center cursor-pointer"
                            >
                              <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                            </button>
                          </div>
                          <div className="p-2 flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-white truncate">{fx.name}</span>
                            <button
                              type="button"
                              onClick={() => handleApplyEffect(fx)}
                              className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-[11px] font-semibold text-white shrink-0 cursor-pointer"
                            >
                              Apply
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-white">
                  Favorited Filters ({favoriteFilterIds.length})
                </div>
                {favoriteFilterIds.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#12131A] border border-zinc-800 text-xs text-zinc-400">
                    Tap the heart icon on any filter card to bookmark it here.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {favoriteFilterIds.map((fid) => {
                      const flt = FILTER_PRESETS.find((x) => x.id === fid);
                      if (!flt) return null;
                      return (
                        <div
                          key={flt.id}
                          className="rounded-xl overflow-hidden bg-[#111219] border border-zinc-800 flex flex-col"
                        >
                          <div
                            className="h-16 w-full relative"
                            style={{ background: flt.previewGradient }}
                          >
                            <button
                              type="button"
                              onClick={() => toggleFilterFavorite(flt.id)}
                              className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-black/60 flex items-center justify-center cursor-pointer"
                            >
                              <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                            </button>
                          </div>
                          <div className="p-2 flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-white truncate">{flt.name}</span>
                            <button
                              type="button"
                              onClick={() => {
                                if (targetVisualClip) {
                                  onUpdateClip(targetVisualClip.id, (c) => ({ ...c, filterId: flt.id }), true);
                                  notify(`Applied "${flt.name}" filter`);
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-cyan-500 text-zinc-950 text-[11px] font-bold shrink-0 cursor-pointer"
                            >
                              Apply
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-white">
                  Downloaded Offline Effects ({downloadedIds.length})
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {downloadedIds.slice(0, 16).map((did) => {
                    const fx = findEffectPreset(did);
                    if (!fx) return null;
                    return (
                      <button
                        key={fx.id}
                        type="button"
                        onClick={() => handleApplyEffect(fx)}
                        className="p-2.5 rounded-xl bg-[#12131A] border border-zinc-800 hover:border-purple-500 text-left flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{fx.name}</div>
                          <div className="text-[10px] text-emerald-400">Offline Ready</div>
                        </div>
                        <Plus className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Studio Bottom Navigation: Effects, Filters, Adjust, Favorites */}
      <nav className="h-15 pb-safe shrink-0 bg-[#0E0F14] border-t border-zinc-800/90 px-2 flex items-center justify-around">
        {(
          [
            { id: 'effects', label: 'Effects', icon: Wand2 },
            { id: 'filters', label: 'Filters', icon: Palette },
            { id: 'adjust', label: 'Adjust', icon: Sliders },
            { id: 'favorites', label: 'Favorites', icon: Heart },
          ] as Array<{
            id: StudioBottomTab;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
          }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = bottomTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setBottomTab(tab.id)}
              className={`min-h-[48px] flex-1 max-w-[140px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                active
                  ? 'text-white bg-gradient-to-br from-purple-600/25 to-blue-600/25 border border-purple-500/40'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-purple-400' : ''}`} />
              <span className="text-[11px] font-semibold">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
