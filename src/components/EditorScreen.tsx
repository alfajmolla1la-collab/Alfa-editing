import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Blend,
  Captions,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  ChevronsUp,
  ClipboardPaste,
  CloudUpload,
  Copy,
  Crop,
  Crosshair,
  Diamond,
  Download,
  Film,
  Gauge,
  ImagePlus,
  Keyboard,
  Layers,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Move,
  Music,
  Palette,
  Pause,
  Play,
  Redo2,
  RotateCw,
  Scissors,
  Shapes,
  ShoppingBag,
  Sliders,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sticker,
  Sun,
  Trash2,
  Type,
  Undo2,
  UserCheck,
  Volume2,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DEFAULT_LASER_CONFIG, LaserPresetDef } from '../data/laserPresets';
import { createBaseClip, ensureStudioTracks } from '../data/presets';
import { StudioEffectPreset } from '../data/effectsCatalog';
import {
  AspectRatio,
  ClipAnimationDirection,
  ClipAnimationPresetId,
  ColorGrade,
  CropTransformConfig,
  CustomLut,
  MediaAsset,
  Project,
  TextStyleConfig,
  TimelineClip,
  ToolId,
  TrackKind,
  TrackingKeyframe,
  TransitionTypeId,
} from '../types/editor';
import {
  captureFreezeFrameBlob,
  computeWaveformFromBlob,
  extractSpeechWavBase64,
  generateBuiltInMusicAsset,
  inspectAndImportFile,
  uid,
} from '../services/mediaProcessor';
import { createClipFromAsset } from '../services/projectFactory';
import {
  evaluateClipSourceTime,
  formatTimecode,
  getProjectDuration,
} from '../services/renderEngine';
import { mediaPool } from '../services/storage';
import { ExportModal } from './ExportModal';
import { PreviewCanvas } from './PreviewCanvas';
import { Timeline } from './Timeline';
import { TOOL_ITEMS, ToolInspector } from './ToolInspector';
import { AnimationSlotTab } from './panels/AnimationStudioPanel';
import { EffectsFiltersStudio } from './panels/EffectsFiltersStudio';

interface EditorScreenProps {
  initialProject: Project;
  initialTool?: ToolId | null;
  onSaveProject: (project: Project) => void;
  onBackHome: () => void;
  onOpenStore: () => void;
}

const TOOLBAR_STORAGE_KEY = 'alfa_custom_toolbar_ids_v5';

function cloneProject(p: Project): Project {
  return JSON.parse(JSON.stringify(p)) as Project;
}

const CAPCUT_PRIMARY_TOOLS: Array<{ id: ToolId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'media', label: 'Media', icon: Film },
  { id: 'audio', label: 'Audio', icon: Music },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'stickers', label: 'Stickers', icon: Sticker },
  { id: 'pip', label: 'Overlay', icon: ImagePlus },
  { id: 'effects', label: 'Effects', icon: Wand2 },
  { id: 'filters', label: 'Filters', icon: Palette },
  { id: 'adjust', label: 'Adjust', icon: Sliders },
  { id: 'canvas', label: 'Canvas', icon: Crop },
  { id: 'captions', label: 'Captions', icon: Captions },
];

export const EditorScreen: React.FC<EditorScreenProps> = ({
  initialProject,
  initialTool = null,
  onSaveProject,
  onBackHome,
  onOpenStore,
}) => {
  const [project, setProject] = useState<Project>(() => ({
    ...initialProject,
    tracks: ensureStudioTracks(initialProject.tracks),
  }));
  const [past, setPast] = useState<Project[]>([]);
  const [future, setFuture] = useState<Project[]>([]);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(
    initialProject.clips[0]?.id ?? null
  );
  const [activeTool, setActiveTool] = useState<ToolId | null>(initialTool);
  const [zoom, setZoom] = useState(72);
  const [showExport, setShowExport] = useState(false);
  const [importingStatus, setImportingStatus] = useState<string | null>(null);
  const [previewScaleRatio, setPreviewScaleRatio] = useState<number>(0.62);
  const [isResizingPreview, setIsResizingPreview] = useState(false);
  const [previewZoom, setPreviewZoom] = useState<number>(1);
  const [previewPan, setPreviewPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [fullScreenMode, setFullScreenMode] = useState<'off' | 'fullscreen' | 'landscape'>('off');
  const [winSize, setWinSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));
  const [beforeAfterSplit, setBeforeAfterSplit] = useState<number | null>(null);
  const [showSafeZones, setShowSafeZones] = useState<boolean>(
    initialProject.platformPreset === 'reels' || initialProject.platformPreset === 'shorts'
  );
  const [showToolbarModal, setShowToolbarModal] = useState(false);
  const [showMoreToolsSheet, setShowMoreToolsSheet] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [clipToConfirmDelete, setClipToConfirmDelete] = useState<TimelineClip | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [animationTab, setAnimationTab] = useState<AnimationSlotTab>('in');
  const [justSplitClipId, setJustSplitClipId] = useState<string | null>(null);
  const [copiedFxBundle, setCopiedFxBundle] = useState<Partial<TimelineClip> | null>(null);
  const [copiedClip, setCopiedClip] = useState<TimelineClip | null>(null);
  const [visibleToolIds, setVisibleToolIds] = useState<ToolId[]>(() => {
    try {
      const raw = localStorage.getItem(TOOLBAR_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ToolId[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return TOOL_ITEMS.map((t) => t.id);
  });

  const workspaceColRef = useRef<HTMLDivElement>(null);
  const previewStageRef = useRef<HTMLDivElement>(null);
  const addMediaInputRef = useRef<HTMLInputElement>(null);
  const projectRef = useRef(project);
  projectRef.current = project;

  const totalDuration = getProjectDuration(project);

  // Sync external updates (e.g. applying a Store template or adding Store audio to active project)
  useEffect(() => {
    setProject({
      ...initialProject,
      tracks: ensureStudioTracks(initialProject.tracks),
    });
    setHasUnsavedChanges(false);
  }, [initialProject]);

  // Auto-save draft to IndexedDB whenever project updates
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onSaveProject({ ...project, updatedAt: Date.now() });
      setHasUnsavedChanges(false);
    }, 1200);
    return () => clearTimeout(timer);
  }, [project, onSaveProject]);

  // Playback animation loop paced to project FPS (30/60 FPS) for smooth A/V sync & 6GB RAM battery efficiency
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const targetFps = Math.max(24, Math.min(60, projectRef.current.fps || 30));
      const minFrameMs = 1000 / targetFps;
      const elapsedMs = now - lastTs;
      if (elapsedMs >= minFrameMs * 0.85) {
        const dt = elapsedMs / 1000;
        lastTs = now;
        setCurrentTime((prev) => {
          const next = prev + dt;
          const maxDur = getProjectDuration(projectRef.current);
          if (next >= maxDur) {
            setIsPlaying(false);
            return 0;
          }
          return next;
        });
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const commitChange = useCallback((updater: (prev: Project) => Project) => {
    setHasUnsavedChanges(true);
    setProject((prev) => {
      const next = updater(prev);
      setPast((p) => [...p.slice(-39), cloneProject(prev)]);
      setFuture([]);
      return { ...next, updatedAt: Date.now() };
    });
  }, []);

  const handleUndo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setFuture((f) => [cloneProject(projectRef.current), ...f]);
      setProject(previous);
      return p.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const nextProj = f[0];
      setPast((p) => [...p, cloneProject(projectRef.current)]);
      setProject(nextProj);
      return f.slice(1);
    });
  }, []);

  const showToast = (msg: string, ms = 2800) => {
    setImportingStatus(msg);
    window.setTimeout(() => {
      setImportingStatus((cur) => (cur === msg ? null : cur));
    }, ms);
  };

  const handleImportFiles = async (files: FileList, targetMode: 'main' | 'audio' | 'pip' = 'main') => {
    setImportingStatus('Importing media...');
    try {
      const list = Array.from(files);
      const importedAssets = await Promise.all(list.map((f) => inspectAndImportFile(f)));

      commitChange((prev) => {
        const nextAssets = { ...prev.assets };
        const nextClips = [...prev.clips];
        let firstThumb = prev.thumbnail;

        for (const asset of importedAssets) {
          nextAssets[asset.id] = asset;
          if (!firstThumb && asset.thumbnails?.[0]) {
            firstThumb = asset.thumbnails[0];
          }

          let trackId = prev.tracks.find((t) => t.kind === 'video')?.id || 'track-video';
          if (targetMode === 'audio' || asset.type === 'audio') {
            trackId = prev.tracks.find((t) => t.kind === 'audio')?.id || 'track-audio';
          } else if (targetMode === 'pip') {
            trackId = prev.tracks.find((t) => t.kind === 'overlay')?.id || 'track-overlay';
          }

          const trackClips = nextClips.filter((c) => c.trackId === trackId);
          const endOfTrack = trackClips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
          const startAt = targetMode === 'pip' || targetMode === 'audio' ? currentTime : endOfTrack;
          const newClip = createClipFromAsset(asset, trackId, startAt);
          nextClips.push(newClip);
          setSelectedClipId(newClip.id);
        }

        return {
          ...prev,
          thumbnail: firstThumb,
          assets: nextAssets,
          clips: nextClips,
        };
      });
    } catch (err) {
      console.error('Import failed:', err);
      showToast('Failed to import one or more files.');
    } finally {
      setImportingStatus(null);
    }
  };

  const handleUpdateClip = useCallback(
    (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit = false) => {
      setHasUnsavedChanges(true);
      if (commit) {
        commitChange((prev) => ({
          ...prev,
          clips: prev.clips.map((c) => (c.id === clipId ? updater(c) : c)),
        }));
      } else {
        setProject((prev) => ({
          ...prev,
          clips: prev.clips.map((c) => (c.id === clipId ? updater(c) : c)),
        }));
      }
    },
    [commitChange]
  );

  const handleUpdateClipTransform = useCallback(
    (clipId: string, patch: Partial<CropTransformConfig>, commit = false) => {
      handleUpdateClip(
        clipId,
        (c) => {
          if (c.transform.locked && patch.locked === undefined) return c;
          const nextTransform: CropTransformConfig = { ...c.transform, ...patch };
          let nextKeyframes = c.keyframes;
          if (c.keyframes.length > 0 && patch.locked === undefined) {
            const localT = Math.max(0, Math.min(c.duration, currentTime - c.startTime));
            const nearIdx = c.keyframes.findIndex((k) => Math.abs(k.time - localT) < 0.14);
            if (nearIdx >= 0) {
              nextKeyframes = c.keyframes.map((k, idx) =>
                idx === nearIdx
                  ? {
                      ...k,
                      x: nextTransform.x,
                      y: nextTransform.y,
                      scale: nextTransform.scale,
                      rotation: nextTransform.rotation,
                    }
                  : k
              );
            }
          }
          return { ...c, transform: nextTransform, keyframes: nextKeyframes };
        },
        commit
      );
    },
    [handleUpdateClip, currentTime]
  );

  const handleMoveClip = (clipId: string, newStartTime: number, commit: boolean) => {
    handleUpdateClip(
      clipId,
      (c) => ({ ...c, startTime: Math.max(0, Number(newStartTime.toFixed(3))) }),
      commit
    );
  };

  const handleTrimClip = (clipId: string, edge: 'left' | 'right', delta: number, commit: boolean) => {
    handleUpdateClip(
      clipId,
      (c) => {
        if (edge === 'left') {
          const maxShift = c.duration - 0.25;
          const shift = Math.max(-c.startTime, Math.min(maxShift, delta));
          const newStart = Math.max(0, c.startTime + shift);
          const newDur = Math.max(0.25, c.duration - shift);
          const newIn =
            c.type === 'image' ||
            c.type === 'text' ||
            c.type === 'sticker' ||
            c.type === 'effect' ||
            c.type === 'animation'
              ? c.inPoint
              : Math.max(0, Math.min(c.outPoint - 0.2, c.inPoint + shift * c.speed));
          return { ...c, startTime: newStart, duration: newDur, inPoint: newIn };
        } else {
          const maxDur =
            c.type === 'video' || c.type === 'audio'
              ? Math.max(0.25, (c.sourceDuration - c.inPoint) / Math.max(0.1, c.speed))
              : 60;
          const newDur = Math.max(0.25, Math.min(maxDur, c.duration + delta));
          const newOut = Math.min(c.sourceDuration, c.inPoint + newDur * c.speed);
          return { ...c, duration: newDur, outPoint: newOut };
        }
      },
      commit
    );
  };

  const handleSplitClip = useCallback(
    (clipId: string) => {
      const clip = projectRef.current.clips.find((c) => c.id === clipId);
      if (!clip) return;
      const splitOffset = currentTime - clip.startTime;
      if (splitOffset <= 0.15 || splitOffset >= clip.duration - 0.15) return;

      commitChange((prev) => {
        const target = prev.clips.find((c) => c.id === clipId);
        if (!target) return prev;
        const firstHalf: TimelineClip = {
          ...target,
          duration: splitOffset,
          outPoint: target.inPoint + splitOffset * target.speed,
        };
        const secondHalf: TimelineClip = {
          ...cloneProject({ ...prev, clips: [target] }).clips[0],
          id: uid('clip'),
          startTime: target.startTime + splitOffset,
          duration: target.duration - splitOffset,
          inPoint: target.inPoint + splitOffset * target.speed,
          keyframes: target.keyframes
            .filter((k) => k.time >= splitOffset)
            .map((k) => ({ ...k, id: uid('kf'), time: k.time - splitOffset })),
        };
        setSelectedClipId(secondHalf.id);
        setJustSplitClipId(secondHalf.id);
        return {
          ...prev,
          clips: prev.clips.flatMap((c) => (c.id === clipId ? [firstHalf, secondHalf] : [c])),
        };
      });
      showToast('Clip split — tap Animation to animate cut!', 3200);
    },
    [commitChange, currentTime]
  );

  const handleCopyEffects = useCallback((clipId: string) => {
    const clip = projectRef.current.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const bundle: Partial<TimelineClip> = JSON.parse(
      JSON.stringify({
        filterId: clip.filterId,
        filterIntensity: clip.filterIntensity,
        effectId: clip.effectId,
        effectIntensity: clip.effectIntensity,
        effectSpeed: clip.effectSpeed,
        effectBlurRadius: clip.effectBlurRadius,
        stackedEffects: clip.stackedEffects,
        colorGrade: clip.colorGrade,
        glow: clip.glow,
        clipAnimation: clip.clipAnimation,
        transitionIn: clip.transitionIn,
        bgRemover: clip.bgRemover,
        chromaKey: clip.chromaKey,
      })
    );
    setCopiedFxBundle(bundle);
    showToast('Effects, Glow & Animation copied');
  }, []);

  const handlePasteEffects = useCallback(
    (clipId: string) => {
      if (!copiedFxBundle) return;
      const cloned: Partial<TimelineClip> = JSON.parse(JSON.stringify(copiedFxBundle));
      commitChange((prev) => ({
        ...prev,
        clips: prev.clips.map((c) => (c.id === clipId ? { ...c, ...cloned } : c)),
      }));
      showToast('Copied FX & Animation pasted onto clip');
    },
    [commitChange, copiedFxBundle]
  );

  const handleApplyTransitionToAll = useCallback(
    (type: TransitionTypeId, duration: number, direction?: 'left' | 'right' | 'up' | 'down') => {
      commitChange((prev) => ({
        ...prev,
        clips: prev.clips.map((c) =>
          c.type === 'video' || c.type === 'image'
            ? { ...c, transitionIn: { type, duration, direction } }
            : c
        ),
      }));
      showToast(`Applied ${type} transition to all clips`);
    },
    [commitChange]
  );

  const handleDuplicateClip = (clipId: string) => {
    const clip = project.clips.find((c) => c.id === clipId);
    if (!clip) return;
    commitChange((prev) => {
      const copy: TimelineClip = {
        ...JSON.parse(JSON.stringify(clip)),
        id: uid('clip'),
        startTime: clip.startTime + clip.duration,
      };
      setSelectedClipId(copy.id);
      return { ...prev, clips: [...prev.clips, copy] };
    });
  };

  const handleDeleteClipImmediate = useCallback(
    (clipId: string) => {
      const target = projectRef.current.clips.find((c) => c.id === clipId);
      commitChange((prev) => ({
        ...prev,
        clips: prev.clips.filter((c) => c.id !== clipId),
      }));
      if (selectedClipId === clipId) setSelectedClipId(null);
      if (target) {
        showToast(`Deleted "${target.name}" · Ctrl+Z or Undo to restore`, 3000);
      }
    },
    [commitChange, selectedClipId]
  );

  const handleDeleteClip = useCallback(
    (clipId: string) => {
      const target = projectRef.current.clips.find((c) => c.id === clipId);
      if (!target) return;
      setClipToConfirmDelete(target);
    },
    []
  );

  const handleCopyClip = useCallback((clipId: string) => {
    const target = projectRef.current.clips.find((c) => c.id === clipId);
    if (!target) return;
    setCopiedClip(JSON.parse(JSON.stringify(target)) as TimelineClip);
    showToast(`Copied "${target.name}" — tap Paste at playhead`);
  }, []);

  const handlePasteClip = useCallback(() => {
    if (!copiedClip) return;
    commitChange((prev) => {
      const targetTrack =
        prev.tracks.find((t) => t.id === copiedClip.trackId) ??
        prev.tracks.find((t) =>
          copiedClip.type === 'video'
            ? t.kind === 'video'
            : copiedClip.type === 'audio'
            ? t.kind === 'audio'
            : copiedClip.type === 'text'
            ? t.kind === 'text'
            : copiedClip.type === 'sticker'
            ? t.kind === 'sticker'
            : copiedClip.type === 'animation'
            ? t.kind === 'animation'
            : copiedClip.type === 'effect'
            ? t.kind === 'effect'
            : t.kind === 'overlay'
        ) ??
        prev.tracks[0];
      if (!targetTrack) return prev;
      const cloned: TimelineClip = {
        ...(JSON.parse(JSON.stringify(copiedClip)) as TimelineClip),
        id: uid('clip'),
        trackId: targetTrack.id,
        startTime: Number(currentTime.toFixed(2)),
      };
      setSelectedClipId(cloned.id);
      return { ...prev, clips: [...prev.clips, cloned] };
    });
    showToast('Pasted clip at playhead');
  }, [commitChange, copiedClip, currentTime]);

  const handleMergeNextClip = (clipId: string) => {
    const clip = project.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const sameTrack = project.clips
      .filter((c) => c.trackId === clip.trackId && c.startTime > clip.startTime)
      .sort((a, b) => a.startTime - b.startTime);
    const nextClip = sameTrack[0];
    if (!nextClip) return;

    commitChange((prev) => ({
      ...prev,
      clips: prev.clips
        .filter((c) => c.id !== nextClip.id)
        .map((c) =>
          c.id === clip.id
            ? {
                ...c,
                name: `${c.name} + ${nextClip.name}`,
                duration: c.duration + nextClip.duration,
                outPoint: Math.min(c.sourceDuration, c.outPoint + nextClip.duration),
              }
            : c
        ),
    }));
  };

  const handleExtractAudio = (clipId: string) => {
    const clip = project.clips.find((c) => c.id === clipId);
    if (!clip || clip.type !== 'video' || !clip.assetId) return;
    commitChange((prev) => {
      const audioTrackId = prev.tracks.find((t) => t.kind === 'audio')?.id || 'track-audio';
      const extracted = createBaseClip({
        id: uid('clip'),
        trackId: audioTrackId,
        assetId: clip.assetId,
        type: 'audio',
        name: `${clip.name} (Audio)`,
        startTime: clip.startTime,
        duration: clip.duration,
        inPoint: clip.inPoint,
        outPoint: clip.outPoint,
        sourceDuration: clip.sourceDuration,
        volume: clip.volume,
        speed: clip.speed,
      });
      setSelectedClipId(extracted.id);
      return {
        ...prev,
        clips: [
          ...prev.clips.map((c) => (c.id === clip.id ? { ...c, muted: true } : c)),
          extracted,
        ],
      };
    });
  };

  const handleFreezeFrame = useCallback(
    async (clipId: string) => {
      const clip = projectRef.current.clips.find((c) => c.id === clipId);
      if (!clip || clip.type !== 'video' || !clip.assetId) return;
      const asset = projectRef.current.assets[clip.assetId];
      const url = await mediaPool.resolveAssetUrl(clip.assetId, asset?.staticUrl);
      if (!url) return;

      setImportingStatus('Capturing freeze frame...');
      try {
        const srcTime = evaluateClipSourceTime(clip, currentTime);
        const pngBlob = await captureFreezeFrameBlob(url, srcTime);
        const frameAsset = await inspectAndImportFile(pngBlob, `${clip.name} Freeze.png`);
        commitChange((prev) => {
          const overlayTrackId = prev.tracks.find((t) => t.kind === 'overlay')?.id || 'track-overlay';
          const frozenClip = createClipFromAsset(frameAsset, overlayTrackId, currentTime);
          frozenClip.duration = 3;
          frozenClip.sourceDuration = 3;
          frozenClip.outPoint = 3;
          setSelectedClipId(frozenClip.id);
          return {
            ...prev,
            assets: { ...prev.assets, [frameAsset.id]: frameAsset },
            clips: [...prev.clips, frozenClip],
          };
        });
        showToast('Freeze frame added on Overlay track');
      } catch {
        showToast('Could not capture freeze frame');
      }
    },
    [commitChange, currentTime]
  );

  const handleToggleReverse = (clipId: string) => {
    commitChange((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === clipId ? { ...c, reversed: !c.reversed } : c)),
    }));
  };

  const handleAddTrack = (kind: TrackKind) => {
    commitChange((prev) => {
      const sameCount = prev.tracks.filter((t) => t.kind === kind).length + 1;
      const labelMap: Record<TrackKind, string> = {
        video: `Main Video ${sameCount}`,
        overlay: `Overlay / PIP ${sameCount}`,
        effect: `Effects ${sameCount}`,
        filter: `Filters ${sameCount}`,
        text: `Text ${sameCount}`,
        sticker: `Stickers ${sameCount}`,
        audio: `Audio ${sameCount}`,
        music: `Music ${sameCount}`,
        animation: `Animation ${sameCount}`,
      };
      return {
        ...prev,
        tracks: [
          ...prev.tracks,
          {
            id: uid(`track-${kind}`),
            kind,
            label: labelMap[kind],
            muted: false,
            locked: false,
            hidden: false,
            solo: false,
          },
        ],
      };
    });
  };

  const handleDeleteTrack = useCallback(
    (trackId: string) => {
      commitChange((prev) => {
        const target = prev.tracks.find((t) => t.id === trackId);
        if (!target) return prev;
        if (target.kind === 'video' && prev.tracks.filter((t) => t.kind === 'video').length <= 1) {
          return prev;
        }
        return {
          ...prev,
          tracks: prev.tracks.filter((t) => t.id !== trackId),
          clips: prev.clips.filter((c) => c.trackId !== trackId),
        };
      });
      showToast('Track deleted · Undo to restore');
    },
    [commitChange]
  );

  const handleReorderTrack = useCallback(
    (trackId: string, dir: 'up' | 'down') => {
      commitChange((prev) => {
        const idx = prev.tracks.findIndex((t) => t.id === trackId);
        if (idx === -1) return prev;
        const swapWith = dir === 'up' ? idx - 1 : idx + 1;
        if (swapWith < 0 || swapWith >= prev.tracks.length) return prev;
        const nextTracks = [...prev.tracks];
        const tmp = nextTracks[idx];
        nextTracks[idx] = nextTracks[swapWith];
        nextTracks[swapWith] = tmp;
        return { ...prev, tracks: nextTracks };
      });
    },
    [commitChange]
  );

  const handleSceneSplitClip = (clipId: string, cutOffsets: number[]) => {
    const clip = project.clips.find((c) => c.id === clipId);
    if (!clip || cutOffsets.length === 0) return;

    const timelineCuts = cutOffsets
      .map((t) => (t - clip.inPoint) / Math.max(0.1, clip.speed))
      .filter((t) => t > 0.25 && t < clip.duration - 0.25)
      .sort((a, b) => a - b);

    if (timelineCuts.length === 0) return;

    commitChange((prev) => {
      const target = prev.clips.find((c) => c.id === clipId);
      if (!target) return prev;
      const boundaries = [0, ...timelineCuts, target.duration];
      const segments: TimelineClip[] = [];
      for (let i = 0; i < boundaries.length - 1; i++) {
        const s = boundaries[i];
        const e = boundaries[i + 1];
        const segDur = e - s;
        if (segDur < 0.2) continue;
        segments.push({
          ...cloneProject({ ...prev, clips: [target] }).clips[0],
          id: i === 0 ? target.id : uid('clip'),
          name: `${target.name} #${i + 1}`,
          startTime: target.startTime + s,
          duration: segDur,
          inPoint: target.inPoint + s * target.speed,
          outPoint: target.inPoint + e * target.speed,
        });
      }
      return {
        ...prev,
        clips: prev.clips.flatMap((c) => (c.id === clipId ? segments : [c])),
      };
    });
  };

  const handleBeatSyncProject = (): number => {
    const audioClip = project.clips.find((c) => c.type === 'audio' && c.assetId);
    if (!audioClip?.assetId) return 0;
    const asset = project.assets[audioClip.assetId];
    let beats = asset?.beats ?? [];
    if (beats.length === 0) {
      // Fallback 120 BPM rhythmic beat markers if silent/synthetic track has no precomputed array
      for (let t = 0.5; t < audioClip.duration; t += 0.5) {
        beats.push(Number(t.toFixed(2)));
      }
    }

    const visualClips = project.clips.filter((c) => c.type === 'video' || c.type === 'image');
    if (visualClips.length === 0) return 0;

    let count = 0;
    commitChange((prev) => {
      const updated = prev.clips.map((c) => {
        if (c.type !== 'video' && c.type !== 'image') return c;
        const localKfs = [...c.keyframes];
        for (const b of beats) {
          const tlTime = audioClip.startTime + (b - audioClip.inPoint) / Math.max(0.1, audioClip.speed);
          if (tlTime >= c.startTime && tlTime <= c.startTime + c.duration) {
            const rel = Number((tlTime - c.startTime).toFixed(2));
            localKfs.push(
              {
                id: uid('kf'),
                time: Math.max(0, rel - 0.06),
                x: c.transform.x,
                y: c.transform.y,
                scale: c.transform.scale,
                rotation: c.transform.rotation,
                opacity: c.opacity,
                easing: 'linear',
              },
              {
                id: uid('kf'),
                time: rel,
                x: c.transform.x,
                y: c.transform.y,
                scale: Number((c.transform.scale * 1.12).toFixed(2)),
                rotation: c.transform.rotation,
                opacity: c.opacity,
                easing: 'spring',
              },
              {
                id: uid('kf'),
                time: Math.min(c.duration, rel + 0.14),
                x: c.transform.x,
                y: c.transform.y,
                scale: c.transform.scale,
                rotation: c.transform.rotation,
                opacity: c.opacity,
                easing: 'easeInOut',
              }
            );
            count++;
          }
        }
        return { ...c, keyframes: localKfs };
      });
      return { ...prev, clips: updated };
    });

    return count;
  };

  const handleAddCustomLut = (lut: CustomLut) => {
    commitChange((prev) => ({
      ...prev,
      customLuts: { ...(prev.customLuts ?? {}), [lut.id]: lut },
    }));
  };

  const handleAddVideoAsset = (asset: MediaAsset) => {
    commitChange((prev) => {
      const videoTrackId = prev.tracks.find((t) => t.kind === 'video')?.id || 'track-video';
      const endOfTrack = prev.clips
        .filter((c) => c.trackId === videoTrackId)
        .reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
      const clip = createClipFromAsset(asset, videoTrackId, endOfTrack);
      setSelectedClipId(clip.id);
      return {
        ...prev,
        thumbnail: prev.thumbnail || asset.thumbnails?.[0],
        assets: { ...prev.assets, [asset.id]: asset },
        clips: [...prev.clips, clip],
      };
    });
  };

  const handleAddAudioAsset = (asset: MediaAsset) => {
    commitChange((prev) => {
      const audioTrackId = prev.tracks.find((t) => t.kind === 'audio')?.id || 'track-audio';
      const clip = createClipFromAsset(asset, audioTrackId, currentTime);
      setSelectedClipId(clip.id);
      return {
        ...prev,
        assets: { ...prev.assets, [asset.id]: asset },
        clips: [...prev.clips, clip],
      };
    });
  };

  const handleInsertExistingAsset = (asset: MediaAsset) => {
    commitChange((prev) => {
      const trackId =
        asset.type === 'audio'
          ? prev.tracks.find((t) => t.kind === 'audio')?.id || 'track-audio'
          : prev.tracks.find((t) => t.kind === 'video')?.id || 'track-video';
      const clip = createClipFromAsset(asset, trackId, currentTime);
      setSelectedClipId(clip.id);
      return {
        ...prev,
        clips: [...prev.clips, clip],
      };
    });
  };

  const handleAddTextClip = (
    text: string,
    isCaption = false,
    overrideStyle?: Partial<TextStyleConfig>
  ) => {
    commitChange((prev) => {
      const textTrackId = prev.tracks.find((t) => t.kind === 'text')?.id || 'track-text';
      const clip = createBaseClip({
        id: uid('clip'),
        trackId: textTrackId,
        type: 'text',
        name: text.slice(0, 22) || 'Text',
        startTime: currentTime,
        duration: isCaption ? 2.5 : 4,
        sourceDuration: 4,
        transform: {
          aspectCrop: 'free',
          scale: 1,
          x: 0,
          y: isCaption ? 0.34 : 0,
          rotation: 0,
          flipH: false,
          flipV: false,
        },
        textStyle: {
          text,
          fontFamily: isCaption ? 'Plus Jakarta Sans' : 'Outfit',
          fontSize: isCaption ? 46 : 68,
          color: '#FFFFFF',
          strokeColor: '#000000',
          strokeWidth: isCaption ? 4 : 0,
          backgroundColor: '#09090B',
          backgroundOpacity: isCaption ? 0.72 : 0,
          align: 'center',
          bold: true,
          italic: false,
          letterSpacing: 1,
          animation: isCaption ? 'pop' : 'fade',
          isCaption,
          captionPreset: 'boldPop',
          ...overrideStyle,
        },
      });
      setSelectedClipId(clip.id);
      return { ...prev, clips: [...prev.clips, clip] };
    });
  };

  const handleAddStickerClip = (stickerId: string, emoji?: string) => {
    commitChange((prev) => {
      let tracks = prev.tracks;
      let stickerTrack = tracks.find((t) => t.kind === 'sticker');
      if (!stickerTrack) {
        stickerTrack = {
          id: 'track-sticker',
          kind: 'sticker',
          label: 'Stickers',
          muted: false,
          locked: false,
          hidden: false,
        };
        tracks = [...tracks, stickerTrack];
      }
      const clip = createBaseClip({
        id: uid('clip'),
        trackId: stickerTrack.id,
        type: 'sticker',
        name: emoji ? `Emoji ${emoji}` : stickerId,
        stickerId,
        stickerEmoji: emoji,
        startTime: currentTime,
        duration: 3.5,
        sourceDuration: 3.5,
      });
      setSelectedClipId(clip.id);
      return { ...prev, tracks, clips: [...prev.clips, clip] };
    });
  };

  const handleAddTrackedText = (
    text: string,
    points: TrackingKeyframe[],
    startTime: number,
    duration: number
  ) => {
    commitChange((prev) => {
      const textTrackId = prev.tracks.find((t) => t.kind === 'text')?.id || 'track-text';
      const firstPt = points[0];
      const clip = createBaseClip({
        id: uid('clip'),
        trackId: textTrackId,
        type: 'text',
        name: text.slice(0, 22) || 'Tracked Text',
        startTime,
        duration: Math.max(1, duration),
        sourceDuration: Math.max(1, duration),
        transform: {
          aspectCrop: 'free',
          scale: firstPt?.scale ?? 1,
          x: firstPt?.x ?? 0,
          y: firstPt?.y ?? 0,
          rotation: firstPt?.rotation ?? 0,
          flipH: false,
          flipV: false,
        },
        keyframes: points.map((pt) => ({
          id: uid('kf'),
          time: pt.time,
          x: pt.x,
          y: pt.y,
          scale: pt.scale,
          rotation: pt.rotation,
          opacity: 1,
          easing: 'linear' as const,
        })),
        textStyle: {
          text,
          fontFamily: 'Outfit',
          fontSize: 56,
          color: '#FFFFFF',
          strokeColor: '#000000',
          strokeWidth: 4,
          backgroundColor: '#09090B',
          backgroundOpacity: 0.45,
          align: 'center',
          bold: true,
          italic: false,
          letterSpacing: 1,
          animation: 'none',
        },
      });
      setSelectedClipId(clip.id);
      return { ...prev, clips: [...prev.clips, clip] };
    });
  };

  const handleAddTrackedSticker = (
    stickerId: string,
    emoji: string | undefined,
    points: TrackingKeyframe[],
    startTime: number,
    duration: number
  ) => {
    commitChange((prev) => {
      let tracks = prev.tracks;
      let stickerTrack = tracks.find((t) => t.kind === 'sticker');
      if (!stickerTrack) {
        stickerTrack = {
          id: 'track-sticker',
          kind: 'sticker',
          label: 'Stickers',
          muted: false,
          locked: false,
          hidden: false,
        };
        tracks = [...tracks, stickerTrack];
      }
      const firstPt = points[0];
      const clip = createBaseClip({
        id: uid('clip'),
        trackId: stickerTrack.id,
        type: 'sticker',
        name: emoji ? `Track ${emoji}` : `Track ${stickerId}`,
        stickerId,
        stickerEmoji: emoji,
        startTime,
        duration: Math.max(1, duration),
        sourceDuration: Math.max(1, duration),
        transform: {
          aspectCrop: 'free',
          scale: firstPt?.scale ?? 1,
          x: firstPt?.x ?? 0,
          y: firstPt?.y ?? 0,
          rotation: firstPt?.rotation ?? 0,
          flipH: false,
          flipV: false,
        },
        keyframes: points.map((pt) => ({
          id: uid('kf'),
          time: pt.time,
          x: pt.x,
          y: pt.y,
          scale: pt.scale,
          rotation: pt.rotation,
          opacity: 1,
          easing: 'linear' as const,
        })),
      });
      setSelectedClipId(clip.id);
      return { ...prev, tracks, clips: [...prev.clips, clip] };
    });
  };

  const handleAddEffectLayerClip = (
    preset: StudioEffectPreset,
    intensity: number,
    duration: number
  ): string => {
    const newId = uid('fx');
    commitChange((prev) => {
      let tracks = prev.tracks;
      let effectTrack = tracks.find((t) => t.kind === 'effect');
      if (!effectTrack) {
        effectTrack = {
          id: 'track-effect',
          kind: 'effect',
          label: 'Effects FX',
          muted: false,
          locked: false,
          hidden: false,
        };
        const overlayIdx = tracks.findIndex((t) => t.kind === 'overlay');
        if (overlayIdx >= 0) {
          tracks = [...tracks.slice(0, overlayIdx), effectTrack, ...tracks.slice(overlayIdx)];
        } else {
          tracks = [effectTrack, ...tracks];
        }
      }
      const clip = createBaseClip({
        id: newId,
        trackId: effectTrack.id,
        type: 'effect',
        name: preset.name,
        startTime: Number(currentTime.toFixed(2)),
        duration,
        sourceDuration: duration,
        effectId: preset.id,
        effectIntensity: intensity,
        effectSpeed: preset.speedDefault,
        effectLayer: {
          presetId: preset.id,
          intensity,
          speed: preset.speedDefault,
          blurRadius: 0,
          glowIntensity: preset.glowPreset ? 85 : 0,
          intensityKeyframes: [],
        },
      });
      setSelectedClipId(newId);
      return { ...prev, tracks, clips: [...prev.clips, clip] };
    });
    return newId;
  };

  const handleAddFilterLayerClip = (
    filterId: string,
    name: string,
    intensity: number,
    grade?: ColorGrade
  ): string => {
    const newId = uid('flt_layer');
    commitChange((prev) => {
      let tracks = prev.tracks;
      let filterTrack = tracks.find((t) => t.kind === 'filter');
      if (!filterTrack) {
        filterTrack = {
          id: 'track-filter',
          kind: 'filter',
          label: 'Filters',
          muted: false,
          locked: false,
          hidden: false,
        };
        const effectIdx = tracks.findIndex((t) => t.kind === 'effect');
        if (effectIdx >= 0) {
          tracks = [...tracks.slice(0, effectIdx + 1), filterTrack, ...tracks.slice(effectIdx + 1)];
        } else {
          tracks = [...tracks, filterTrack];
        }
      }
      const clip = createBaseClip({
        id: newId,
        trackId: filterTrack.id,
        type: 'effect',
        name: `Filter · ${name}`,
        startTime: Number(currentTime.toFixed(2)),
        duration: 4,
        sourceDuration: 4,
        filterId,
        filterIntensity: intensity,
        effectId: 'none',
        effectLayer: {
          presetId: 'none',
          intensity: 80,
          speed: 1,
          blurRadius: 0,
          glowIntensity: 0,
          opacity: 100,
          size: 100,
          filterId,
          filterIntensity: intensity,
          colorGrade: grade ? { ...grade } : undefined,
          intensityKeyframes: [],
        },
      });
      setSelectedClipId(newId);
      return { ...prev, tracks, clips: [...prev.clips, clip] };
    });
    return newId;
  };

  const handleAddAnimationLayerClip = (
    presetId: ClipAnimationPresetId,
    speed: number,
    intensity: number,
    direction: ClipAnimationDirection
  ) => {
    commitChange((prev) => {
      let tracks = prev.tracks;
      let animTrack = tracks.find((t) => t.kind === 'animation');
      if (!animTrack) {
        animTrack = {
          id: 'track-animation',
          kind: 'animation',
          label: 'Animation',
          muted: false,
          locked: false,
          hidden: false,
        };
        tracks = [...tracks, animTrack];
      }
      const clip = createBaseClip({
        id: uid('anim_layer'),
        trackId: animTrack.id,
        type: 'animation',
        name: `Anim · ${presetId}`,
        startTime: Number(currentTime.toFixed(2)),
        duration: 2.5,
        sourceDuration: 2.5,
        animationLayerPreset: presetId,
        animationLayerSpeed: speed,
        animationLayerIntensity: intensity,
        animationLayerDirection: direction,
      });
      setSelectedClipId(clip.id);
      return { ...prev, tracks, clips: [...prev.clips, clip] };
    });
    showToast('Animation added as timeline layer');
  };

  const handleAddAssetToProject = useCallback(
    (asset: MediaAsset) => {
      commitChange((prev) => ({
        ...prev,
        assets: { ...prev.assets, [asset.id]: asset },
      }));
    },
    [commitChange]
  );

  const handleAddLaserLayerClip = (preset: LaserPresetDef): string => {
    const newId = uid('laser_fx');
    commitChange((prev) => {
      let tracks = prev.tracks;
      let effectTrack = tracks.find((t) => t.kind === 'effect');
      if (!effectTrack) {
        effectTrack = {
          id: 'track-effect',
          kind: 'effect',
          label: 'Effects FX',
          muted: false,
          locked: false,
          hidden: false,
        };
        const overlayIdx = tracks.findIndex((t) => t.kind === 'overlay');
        if (overlayIdx >= 0) {
          tracks = [...tracks.slice(0, overlayIdx), effectTrack, ...tracks.slice(overlayIdx)];
        } else {
          tracks = [effectTrack, ...tracks];
        }
      }
      const clip = createBaseClip({
        id: newId,
        trackId: effectTrack.id,
        type: 'effect',
        name: preset.name,
        startTime: Number(currentTime.toFixed(2)),
        duration: 3.5,
        sourceDuration: 3.5,
        effectId: 'none',
        laser: {
          ...DEFAULT_LASER_CONFIG,
          enabled: true,
          presetId: preset.id,
          color: preset.defaultColor,
          secondaryColor: preset.secondaryColor,
          thickness: preset.defaultThickness,
          glowIntensity: preset.defaultGlow,
          brightness: preset.defaultBrightness,
          length: preset.defaultLength,
          speed: preset.defaultSpeed,
          angle: preset.defaultAngle,
          cutMode: preset.id === 'laser-cutting',
        },
      });
      setSelectedClipId(newId);
      return { ...prev, tracks, clips: [...prev.clips, clip] };
    });
    return newId;
  };

  const handleClearCaptions = () => {
    commitChange((prev) => ({
      ...prev,
      clips: prev.clips.filter((c) => !(c.type === 'text' && c.textStyle?.isCaption)),
    }));
    showToast('Cleared caption cues');
  };

  const handleMatchVideoAspectRatio = () => {
    const visual =
      project.clips.find((c) => c.id === selectedClipId && (c.type === 'video' || c.type === 'image')) ??
      project.clips.find((c) => c.type === 'video' || c.type === 'image');
    const asset = visual?.assetId ? project.assets[visual.assetId] : undefined;
    if (!asset || !asset.width || !asset.height) {
      showToast('Import a video or photo first');
      return;
    }
    const r = asset.width / asset.height;
    const candidates: Array<{ ar: AspectRatio; val: number }> = [
      { ar: '9:16', val: 9 / 16 },
      { ar: '4:5', val: 4 / 5 },
      { ar: '1:1', val: 1 },
      { ar: '16:9', val: 16 / 9 },
    ];
    candidates.sort((a, b) => Math.abs(a.val - r) - Math.abs(b.val - r));
    const best = candidates[0].ar;
    commitChange((prev) => ({
      ...prev,
      aspectRatio: best,
      clips: visual
        ? prev.clips.map((c) =>
            c.id === visual.id
              ? { ...c, transform: { ...c.transform, fitMode: 'original', scale: 1, x: 0, y: 0 } }
              : c
          )
        : prev.clips,
    }));
    showToast(`Matched canvas to original ratio (${best})`);
  };

  const handleSetTrackAnchor = useCallback(
    (nx: number, ny: number) => {
      const target =
        projectRef.current.clips.find((c) => c.id === selectedClipId && c.type === 'video') ??
        projectRef.current.clips.find((c) => c.type === 'video');
      if (!target) return;
      handleUpdateClip(target.id, (c) => {
        const w = c.trackSubjectBox?.w ?? 0.22;
        const h = c.trackSubjectBox?.h ?? 0.22;
        const curTracks = c.trackingTracks ?? [];
        const curId = c.activeTrackId ?? curTracks[0]?.id;
        return {
          ...c,
          trackSubjectBox: { x: nx, y: ny, w, h },
          trackingTracks: curTracks.map((t) => (t.id === curId ? { ...t, anchorX: nx, anchorY: ny } : t)),
        };
      });
    },
    [selectedClipId, handleUpdateClip]
  );

  const handleSetLaserOrigin = useCallback(
    (nx: number, ny: number) => {
      const target =
        projectRef.current.clips.find((c) => c.id === selectedClipId && c.laser?.enabled) ??
        projectRef.current.clips.find((c) => c.laser?.enabled) ??
        projectRef.current.clips.find((c) => c.id === selectedClipId) ??
        projectRef.current.clips.find((c) => c.type === 'video' || c.type === 'image');
      if (!target) return;
      handleUpdateClip(target.id, (c) => ({
        ...c,
        laser: { ...(c.laser ?? DEFAULT_LASER_CONFIG), enabled: true, x: nx, y: ny },
      }));
    },
    [selectedClipId, handleUpdateClip]
  );

  const handleAddBuiltInMusic = async (musicId: string) => {
    const asset = await generateBuiltInMusicAsset(musicId);
    commitChange((prev) => {
      const musicTrackId =
        prev.tracks.find((t) => t.kind === 'music')?.id ||
        prev.tracks.find((t) => t.kind === 'audio')?.id ||
        'track-music';
      const clip = createClipFromAsset(asset, musicTrackId, currentTime);
      clip.volume = 0.8;
      clip.fadeIn = 0.5;
      clip.fadeOut = 0.8;
      setSelectedClipId(clip.id);
      return {
        ...prev,
        assets: { ...prev.assets, [asset.id]: asset },
        clips: [...prev.clips, clip],
      };
    });
  };

  const handleAddVoiceRecording = async (blob: Blob, duration: number) => {
    const id = uid('voice');
    await mediaPool.registerBlob(id, blob, true);
    const wave = await computeWaveformFromBlob(blob, 70);
    const assetDuration = Math.max(0.5, wave.duration ?? duration);
    const asset: MediaAsset = {
      id,
      name: `Voiceover ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      type: 'audio',
      mimeType: blob.type || 'audio/webm',
      size: blob.size,
      duration: assetDuration,
      width: 0,
      height: 0,
      waveform: wave.waveform,
      beats: wave.beats,
    };

    commitChange((prev) => {
      const audioTrackId = prev.tracks.find((t) => t.kind === 'audio')?.id || 'track-audio';
      const clip = createClipFromAsset(asset, audioTrackId, currentTime);
      setSelectedClipId(clip.id);
      return {
        ...prev,
        assets: { ...prev.assets, [asset.id]: asset },
        clips: [...prev.clips, clip],
      };
    });
  };

  const handleRunAutoCaptions = async (
    language: string,
    preset: 'classic' | 'boldPop' | 'minimal' | 'cinema'
  ): Promise<{ count: number; error?: string }> => {
    const candidateClip =
      project.clips.find(
        (c) => (c.type === 'audio' || c.type === 'video') && !c.muted && Boolean(c.assetId)
      ) ?? project.clips.find((c) => Boolean(c.assetId) && (c.type === 'video' || c.type === 'audio'));

    if (!candidateClip?.assetId) {
      return { count: 0, error: 'Add a video or audio clip with speech first.' };
    }

    const asset = project.assets[candidateClip.assetId];
    const blob = await mediaPool.resolveBlob(candidateClip.assetId, asset?.staticUrl);
    if (!blob) {
      return { count: 0, error: 'Could not read audio data from clip.' };
    }

    try {
      const extracted = await extractSpeechWavBase64(blob);
      const resp = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: extracted.base64,
          mimeType: extracted.mimeType,
          language,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        return { count: 0, error: data?.message || 'Transcription service unavailable.' };
      }

      const rawText: string = (data.transcript || '').trim();
      if (!rawText) {
        return { count: 0, error: 'No spoken dialogue detected in this audio track.' };
      }

      const lines = rawText
        .split(/\n+/)
        .map((l) => l.trim())
        .filter(Boolean);

      const windows = extracted.speechWindows;
      const totalClipDur = candidateClip.duration;
      const textTrackId = project.tracks.find((t) => t.kind === 'text')?.id || 'track-text';

      const captionClips: TimelineClip[] = lines.map((line, idx) => {
        let startOffset = (idx / lines.length) * totalClipDur;
        let dur = Math.max(1.2, totalClipDur / lines.length - 0.1);
        if (windows.length >= lines.length) {
          const w = windows[idx];
          startOffset = Math.max(0, w.start - candidateClip.inPoint);
          dur = Math.max(0.9, w.end - w.start);
        }

        const styleMap = {
          boldPop: { font: 'Outfit', size: 52, color: '#FACC15', stroke: 5, bgOp: 0 },
          classic: { font: 'Plus Jakarta Sans', size: 42, color: '#FFFFFF', stroke: 0, bgOp: 0.78 },
          minimal: { font: 'Plus Jakarta Sans', size: 38, color: '#FFFFFF', stroke: 2, bgOp: 0 },
          cinema: { font: 'Playfair Display', size: 44, color: '#F4F4F5', stroke: 0, bgOp: 0.45 },
        }[preset];

        return createBaseClip({
          id: uid('cap'),
          trackId: textTrackId,
          type: 'text',
          name: line.slice(0, 24),
          startTime: candidateClip.startTime + startOffset,
          duration: dur,
          sourceDuration: dur,
          transform: {
            aspectCrop: 'free',
            scale: 1,
            x: 0,
            y: 0.34,
            rotation: 0,
            flipH: false,
            flipV: false,
          },
          textStyle: {
            text: line,
            fontFamily: styleMap.font,
            fontSize: styleMap.size,
            color: styleMap.color,
            strokeColor: '#000000',
            strokeWidth: styleMap.stroke,
            backgroundColor: '#09090B',
            backgroundOpacity: styleMap.bgOp,
            align: 'center',
            bold: true,
            italic: false,
            letterSpacing: 0.5,
            animation: 'pop',
            isCaption: true,
            captionPreset: preset,
          },
        });
      });

      commitChange((prev) => ({
        ...prev,
        clips: [...prev.clips, ...captionClips],
      }));

      return { count: captionClips.length };
    } catch {
      return { count: 0, error: 'Audio track could not be decoded for transcription.' };
    }
  };

  const handleTranslateCaptions = async (
    targetLang: string,
    generateVoiceDub: boolean,
    voiceName: string
  ): Promise<string> => {
    const textClips = projectRef.current.clips
      .filter((c) => c.type === 'text' && c.textStyle?.text.trim())
      .sort((a, b) => a.startTime - b.startTime);

    if (textClips.length === 0) {
      return 'Add text overlays or generate Auto Captions first before translating.';
    }

    const lines = textClips.map((c) => c.textStyle!.text);
    const resp = await fetch('/api/ai/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lines, targetLanguage: targetLang }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      return data?.message || 'AI Translation failed.';
    }

    const translated: string[] = Array.isArray(data.translatedLines) ? data.translatedLines : lines;
    commitChange((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => {
        const idx = textClips.findIndex((t) => t.id === c.id);
        if (idx === -1 || !c.textStyle) return c;
        const nextTxt = translated[idx] ?? c.textStyle.text;
        return {
          ...c,
          name: nextTxt.slice(0, 24),
          textStyle: { ...c.textStyle, text: nextTxt },
        };
      }),
    }));

    if (generateVoiceDub && translated.length > 0) {
      const ttsResp = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: translated.join('. ').slice(0, 1200),
          voiceName,
          style: `Natural ${targetLang} video dubbing`,
        }),
      });
      const ttsData = await ttsResp.json();
      if (ttsResp.ok && ttsData.audioBase64) {
        const bin = atob(ttsData.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const wavBlob = new Blob([bytes], { type: ttsData.mimeType || 'audio/wav' });
        const dubAsset = await inspectAndImportFile(wavBlob, `AI Dub (${targetLang}).wav`);
        handleAddAudioAsset(dubAsset);
        return `Translated ${translated.length} caption(s) to ${targetLang} + added ${voiceName} AI Dub audio.`;
      }
    }

    return `Translated ${translated.length} caption(s) to ${targetLang}.`;
  };

  const handleImportSrtText = (srt: string) => {
    const blocks = srt.trim().split(/\r?\n\r?\n/);
    const parseSec = (ts: string) => {
      const m = ts.replace(',', '.').match(/(\d+):(\d+):(\d+(?:\.\d+)?)/);
      if (!m) return 0;
      return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
    };
    const textTrackId = project.tracks.find((t) => t.kind === 'text')?.id || 'track-text';
    const cues: TimelineClip[] = [];
    for (const block of blocks) {
      const lines = block.split(/\r?\n/).filter(Boolean);
      const timeLine = lines.find((l) => l.includes('-->'));
      if (!timeLine) continue;
      const [s, e] = timeLine.split('-->').map((p) => parseSec(p.trim()));
      const textLines = lines.slice(lines.indexOf(timeLine) + 1).join(' ').trim();
      if (!textLines) continue;
      cues.push(
        createBaseClip({
          id: uid('cap'),
          trackId: textTrackId,
          type: 'text',
          name: textLines.slice(0, 22),
          startTime: s,
          duration: Math.max(0.6, e - s),
          sourceDuration: Math.max(0.6, e - s),
          transform: { aspectCrop: 'free', scale: 1, x: 0, y: 0.34, rotation: 0, flipH: false, flipV: false },
          textStyle: {
            text: textLines,
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 44,
            color: '#FFFFFF',
            strokeColor: '#000000',
            strokeWidth: 4,
            backgroundColor: '#09090B',
            backgroundOpacity: 0.7,
            align: 'center',
            bold: true,
            italic: false,
            letterSpacing: 0.5,
            animation: 'fade',
            isCaption: true,
            captionPreset: 'classic',
          },
        })
      );
    }
    if (cues.length > 0) {
      commitChange((prev) => ({ ...prev, clips: [...prev.clips, ...cues] }));
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Escape') {
        setFullScreenMode('off');
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((v) => !v);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentTime((t) => Math.max(0, t - 1 / projectRef.current.fps));
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentTime((t) => Math.min(getProjectDuration(projectRef.current), t + 1 / projectRef.current.fps));
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.key.toLowerCase() === 's' && selectedClipId) {
        e.preventDefault();
        handleSplitClip(selectedClipId);
      } else if (e.key.toLowerCase() === 'f' && selectedClipId) {
        e.preventDefault();
        handleFreezeFrame(selectedClipId);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedClipId) {
        e.preventDefault();
        handleDeleteClip(selectedClipId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, selectedClipId, handleSplitClip, handleFreezeFrame, handleDeleteClip]);

  // Track viewport size for responsive landscape full-screen rotation
  useEffect(() => {
    const updateSize = () => {
      setWinSize({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', updateSize);
    window.addEventListener('orientationchange', updateSize);
    return () => {
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('orientationchange', updateSize);
    };
  }, []);

  const handleCloudSync = async () => {
    try {
      const resp = await fetch('/api/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: project.id, name: project.name, project }),
      });
      if (!resp.ok) throw new Error();
      showToast('Cloud backup saved');
    } catch {
      showToast('Cloud backup unavailable');
    }
  };

  const toggleToolbarTool = (id: ToolId) => {
    setVisibleToolIds((prev) => {
      const next = prev.includes(id)
        ? prev.length > 3
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev, id];
      try {
        localStorage.setItem(TOOLBAR_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handlePreviewZoomChange = useCallback((nextZoom: number) => {
    const clamped = Math.max(0.5, Math.min(3, Number(nextZoom.toFixed(2))));
    setPreviewZoom(clamped);
    if (clamped <= 1.02) {
      setPreviewPan({ x: 0, y: 0 });
    }
  }, []);

  const enterFullScreen = useCallback(async (mode: 'fullscreen' | 'landscape') => {
    setFullScreenMode(mode);
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen().catch(() => {});
      }
      if (mode === 'landscape') {
        const orientation = screen.orientation as { lock?: (o: string) => Promise<void> } | undefined;
        await orientation?.lock?.('landscape').catch(() => {});
      }
    } catch {
      // ignore if fullscreen or orientation lock is blocked inside iframe/browser
    }
  }, []);

  const exitFullScreen = useCallback(async () => {
    setFullScreenMode('off');
    try {
      const orientation = screen.orientation as { unlock?: () => void } | undefined;
      orientation?.unlock?.();
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }
    } catch {
      // ignore
    }
  }, []);

  const startResizePreview = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      const target = e.currentTarget;
      target.setPointerCapture(e.pointerId);
      const startY = e.clientY;
      const startRatio = previewScaleRatio;
      const containerHeight = workspaceColRef.current?.getBoundingClientRect().height || 640;
      setIsResizingPreview(true);

      const onMove = (ev: PointerEvent) => {
        const deltaY = ev.clientY - startY;
        const nextRatio = Math.max(0.34, Math.min(0.74, startRatio + deltaY / containerHeight));
        setPreviewScaleRatio(nextRatio);
      };

      const onUp = () => {
        setIsResizingPreview(false);
        target.removeEventListener('pointermove', onMove);
        target.removeEventListener('pointerup', onUp);
        target.removeEventListener('pointercancel', onUp);
      };

      target.addEventListener('pointermove', onMove);
      target.addEventListener('pointerup', onUp);
      target.addEventListener('pointercancel', onUp);
    },
    [previewScaleRatio]
  );

  const isLargePreviewMode = previewScaleRatio >= 0.64;
  const isCompactTimeline = previewScaleRatio >= 0.64;
  const selectedClip = project.clips.find((c) => c.id === selectedClipId) ?? null;
  const displayedTools = TOOL_ITEMS.filter((item) => visibleToolIds.includes(item.id));

  return (
    <div className="h-screen w-full bg-[#050507] text-zinc-100 flex flex-col overflow-hidden">
      <input
        ref={addMediaInputRef}
        type="file"
        accept="video/*,image/*,audio/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            handleImportFiles(e.target.files, 'main');
            e.target.value = '';
          }
        }}
      />

      {/* Top CapCut-Style Obsidian Header */}
      <header className="h-14 shrink-0 px-2.5 sm:px-4 border-b border-zinc-800/80 bg-[#0A0B0F] flex items-center justify-between gap-1.5 sm:gap-2 overflow-hidden">
        <div className="flex items-center gap-1.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              if (hasUnsavedChanges) {
                setShowExitConfirm(true);
              } else {
                onSaveProject({ ...project, updatedAt: Date.now() });
                onBackHome();
              }
            }}
            aria-label="Exit to Home"
            className="min-h-[36px] min-w-[36px] px-2 rounded-lg bg-[#14161D] hover:bg-zinc-800 border border-zinc-800/90 text-zinc-200 text-xs font-medium flex items-center justify-center gap-1 shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <img
            src="/assets/aistudio/file_000000006ee882088149a0db7aa7d7e2_3b0ccf7e.png"
            alt="ALFA"
            className="w-6 h-6 rounded-md object-cover shrink-0 hidden sm:block"
          />

          <input
            type="text"
            value={project.name}
            onChange={(e) => {
              setHasUnsavedChanges(true);
              setProject((p) => ({ ...p, name: e.target.value }));
            }}
            className="bg-transparent font-display font-semibold text-xs sm:text-sm text-white truncate max-w-[92px] sm:max-w-[180px] px-1.5 py-1 rounded-lg hover:bg-zinc-800/60 focus:bg-zinc-900 focus:outline-none"
          />
        </div>

        {/* Center Undo/Redo + Aspect + Studio Utilities */}
        <div className="flex-1 min-w-0 flex items-center justify-start sm:justify-center gap-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            disabled={past.length === 0}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-zinc-800 disabled:opacity-35 text-zinc-200 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={future.length === 0}
            onClick={handleRedo}
            title="Redo (Ctrl+Shift+Z)"
            className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-zinc-800 disabled:opacity-35 text-zinc-200 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <select
            value={project.aspectRatio}
            onChange={(e) => {
              const ar = e.target.value as AspectRatio;
              commitChange((p) => ({ ...p, aspectRatio: ar }));
              if (ar === 'custom') setActiveTool('canvas');
            }}
            aria-label="Aspect Ratio"
            className="h-8 rounded-lg bg-[#14161D] border border-zinc-800 px-2 text-xs font-mono-tabular text-zinc-100 shrink-0 cursor-pointer"
          >
            <option value="9:16">9:16</option>
            <option value="16:9">16:9</option>
            <option value="1:1">1:1</option>
            <option value="4:5">4:5</option>
            <option value="custom">Custom</option>
          </select>

          <button
            type="button"
            onClick={() => setShowSafeZones((v) => !v)}
            title="Toggle Reels/Shorts Safe Zones"
            className={`min-h-[34px] px-2 rounded-lg border text-xs hidden sm:flex items-center gap-1 shrink-0 cursor-pointer ${
              showSafeZones
                ? 'bg-cyan-500/20 border-cyan-500 text-cyan-200'
                : 'bg-[#14161D] border-zinc-800 text-zinc-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              onOpenStore();
            }}
            title="Templates, Music & SFX Store"
            className="min-h-[34px] px-2.5 rounded-lg bg-[#14161D] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden md:inline">Store</span>
          </button>

          <button
            type="button"
            onClick={handleCloudSync}
            title="Cloud Backup Snapshot"
            className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-zinc-800 text-zinc-300 hidden sm:flex items-center justify-center shrink-0 cursor-pointer"
          >
            <CloudUpload className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowToolbarModal(true)}
            title="Customize Toolbar"
            className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white hidden sm:flex items-center justify-center shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowShortcutsModal(true)}
            title="Keyboard Shortcuts"
            className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white hidden md:flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Keyboard className="w-4 h-4" />
          </button>
        </div>

        {/* CapCut Crisp White Export CTA */}
        <button
          type="button"
          onClick={() => {
            setIsPlaying(false);
            setShowExport(true);
          }}
          className="min-h-[38px] min-w-[88px] sm:min-w-[106px] px-3.5 sm:px-4 rounded-xl bg-white hover:bg-zinc-100 active:scale-[0.98] text-zinc-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 shadow-[0_4px_18px_rgba(255,255,255,0.16)] cursor-pointer transition-transform"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export</span>
        </button>
      </header>

      {/* Main Editor Workspace: Preview + Desktop Inspector */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <div ref={workspaceColRef} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Resizable Large Video Preview Canvas Stage */}
          <div
            ref={previewStageRef}
            style={{
              height: `${Math.round(previewScaleRatio * 100)}%`,
              minHeight: '165px',
              maxHeight: 'calc(100% - 172px)',
            }}
            className={`shrink-0 bg-[#050507] relative flex flex-col overflow-hidden ${
              isResizingPreview ? '' : 'transition-[height] duration-150 ease-out'
            }`}
          >
            {activeTool !== 'effects' && activeTool !== 'filters' && fullScreenMode === 'off' && (
              <PreviewCanvas
                project={project}
                currentTime={currentTime}
                isPlaying={isPlaying}
                selectedClipId={selectedClipId}
                beforeAfterSplit={beforeAfterSplit}
                onBeforeAfterChange={setBeforeAfterSplit}
                showSafeZones={showSafeZones}
                previewZoom={previewZoom}
                onPreviewZoomChange={handlePreviewZoomChange}
                panOffset={previewPan}
                onPanOffsetChange={setPreviewPan}
                compactPadding={previewScaleRatio >= 0.54}
                activeTool={activeTool}
                onSetTrackAnchor={handleSetTrackAnchor}
                onSetLaserOrigin={handleSetLaserOrigin}
                onUpdateClipPosition={(clipId, x, y) =>
                  handleUpdateClipTransform(clipId, { x, y }, false)
                }
                onUpdateClipTransform={handleUpdateClipTransform}
              />
            )}

            {/* Floating Preview Controls: Zoom, Expand/Collapse, Landscape & Fullscreen */}
            <div className="absolute top-2 right-2 z-20 flex items-center gap-1 bg-[#0E0F14]/80 backdrop-blur-md border border-zinc-800/90 rounded-xl p-1 shadow-lg">
              <button
                type="button"
                title="Zoom Out Preview"
                onClick={() => handlePreviewZoomChange(previewZoom - 0.2)}
                className="w-7 h-7 rounded-lg hover:bg-zinc-800 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Reset Preview Zoom (100%)"
                onClick={() => handlePreviewZoomChange(1)}
                className="h-7 px-1.5 rounded-lg hover:bg-zinc-800 font-mono-tabular text-[10px] font-semibold text-zinc-200 cursor-pointer"
              >
                {Math.round(previewZoom * 100)}%
              </button>
              <button
                type="button"
                title="Zoom In Preview"
                onClick={() => handlePreviewZoomChange(previewZoom + 0.2)}
                className="w-7 h-7 rounded-lg hover:bg-zinc-800 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>

              <div className="w-px h-4 bg-zinc-800 mx-0.5" />

              <button
                type="button"
                title={isLargePreviewMode ? 'Collapse Preview (Expand Timeline)' : 'Expand Preview (Compact Timeline)'}
                onClick={() => setPreviewScaleRatio(isLargePreviewMode ? 0.42 : 0.72)}
                className="h-7 px-2 rounded-lg hover:bg-zinc-800 text-zinc-200 text-[10px] font-medium flex items-center gap-1 cursor-pointer"
              >
                {isLargePreviewMode ? (
                  <>
                    <ChevronsUp className="w-3.5 h-3.5 text-purple-400" />
                    <span className="hidden sm:inline">Collapse</span>
                  </>
                ) : (
                  <>
                    <ChevronsDown className="w-3.5 h-3.5 text-purple-400" />
                    <span className="hidden sm:inline">Expand</span>
                  </>
                )}
              </button>

              <button
                type="button"
                title="Landscape Full Screen Preview"
                onClick={() => enterFullScreen('landscape')}
                className="h-7 px-2 rounded-lg hover:bg-purple-600/30 text-zinc-200 hover:text-white text-[10px] font-medium flex items-center gap-1 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5 text-blue-400" />
                <span className="hidden md:inline">Landscape</span>
              </button>

              <button
                type="button"
                title="Full Screen Preview"
                onClick={() => enterFullScreen('fullscreen')}
                className="w-7 h-7 rounded-lg bg-purple-600/25 hover:bg-purple-600/45 border border-purple-500/40 text-purple-100 flex items-center justify-center cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {importingStatus && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl bg-[#0E0F14]/95 border border-purple-500/50 text-xs text-purple-200 shadow-lg">
                {importingStatus}
              </div>
            )}
          </div>

          {/* Draggable Preview / Timeline Split Divider */}
          <div
            onPointerDown={startResizePreview}
            title="Drag up or down to resize preview panel"
            className={`h-5 shrink-0 touch-none cursor-ns-resize bg-[#0A0B10] hover:bg-[#141622] border-t border-zinc-800/80 flex items-center justify-center gap-2 select-none transition-colors ${
              isResizingPreview ? 'bg-purple-950/40 border-purple-500/50' : ''
            }`}
          >
            <div className="w-10 h-1 rounded-full bg-zinc-600/90" />
            {isResizingPreview && (
              <span className="text-[10px] font-mono-tabular text-purple-300">
                Preview {Math.round(previewScaleRatio * 100)}%
              </span>
            )}
          </div>

          {/* Transport, Frame-by-Frame & View Mode Switcher */}
          <div className="h-11 shrink-0 px-2 sm:px-4 bg-[#0E0F14] border-t border-zinc-800/80 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-2 shrink-0">
              <div className="font-mono-tabular text-[11px] sm:text-xs text-zinc-300 whitespace-nowrap">
                <span className="text-white font-semibold">{formatTimecode(currentTime, project.fps)}</span>
                <span className="text-zinc-600 mx-1">/</span>
                <span className="text-zinc-400">{formatTimecode(totalDuration, project.fps)}</span>
              </div>

              <button
                type="button"
                title="Switch timeline & preview frame rate between 30 FPS and 60 FPS"
                onClick={() =>
                  commitChange((p) => ({ ...p, fps: p.fps === 60 ? 30 : 60 }))
                }
                className={`px-1.5 py-0.5 rounded-md border font-mono-tabular text-[10px] font-semibold cursor-pointer ${
                  project.fps === 60
                    ? 'bg-purple-600/25 border-purple-500 text-purple-200'
                    : 'bg-[#161822] border-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                {project.fps} FPS
              </button>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                title="Previous Frame (-1f)"
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentTime((t) => Math.max(0, t - 1 / project.fps));
                }}
                className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-label={isPlaying ? 'Pause' : 'Play'}
                onClick={() => setIsPlaying((v) => !v)}
                className="min-h-[34px] min-w-[44px] rounded-xl bg-white hover:bg-zinc-100 text-zinc-950 flex items-center justify-center shadow-[0_2px_12px_rgba(255,255,255,0.2)] cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
              </button>

              <button
                type="button"
                title="Next Frame (+1f)"
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentTime((t) => Math.min(totalDuration, t + 1 / project.fps));
                }}
                className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Large Preview vs Timeline Editing Mode Switch + Full Screen */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex items-center p-0.5 rounded-lg bg-[#14161D] border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setPreviewScaleRatio(0.72)}
                  className={`px-2 py-1 rounded-md text-[10px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    isLargePreviewMode
                      ? 'bg-cyan-500 text-zinc-950 font-bold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Large Preview
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewScaleRatio(0.42)}
                  className={`px-2 py-1 rounded-md text-[10px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    !isLargePreviewMode
                      ? 'bg-cyan-500 text-zinc-950 font-bold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Timeline Edit
                </button>
              </div>

              <button
                type="button"
                onClick={() => enterFullScreen('fullscreen')}
                title="Full Screen Preview"
                className="min-h-[32px] min-w-[32px] rounded-lg hover:bg-zinc-800 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* CapCut Selected-Clip Action Strip: Split | Speed | Animation | Volume | Crop | Mask | Blend | Keyframe | Delete */}
          {selectedClip && (
            <div className="h-11 shrink-0 px-2.5 sm:px-4 bg-[#0A0B0F] border-t border-zinc-800/70 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => handleSplitClip(selectedClip.id)}
                className="min-h-[32px] px-2.5 rounded-lg bg-[#14161D] hover:bg-zinc-800 border border-zinc-800 text-[11px] font-semibold text-zinc-100 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Scissors className="w-3.5 h-3.5 text-cyan-400" />
                <span>Split</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('speed')}
                className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTool === 'speed'
                    ? 'bg-cyan-500/20 border-cyan-400 text-white'
                    : 'bg-[#14161D] hover:bg-zinc-800 border-zinc-800 text-zinc-200'
                }`}
              >
                <Gauge className="w-3.5 h-3.5 text-cyan-400" />
                <span>Speed</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setJustSplitClipId(null);
                  setActiveTool('animation');
                }}
                className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTool === 'animation'
                    ? 'bg-cyan-500 text-zinc-950 border-transparent'
                    : justSplitClipId === selectedClip.id
                    ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                    : 'bg-[#14161D] hover:bg-zinc-800 border-zinc-800 text-zinc-200'
                }`}
              >
                <Play className="w-3.5 h-3.5 text-emerald-400" />
                <span>Animation</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('volume')}
                className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTool === 'volume'
                    ? 'bg-cyan-500/20 border-cyan-400 text-white'
                    : 'bg-[#14161D] hover:bg-zinc-800 border-zinc-800 text-zinc-200'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
                <span>Volume</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('crop')}
                className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTool === 'crop'
                    ? 'bg-cyan-500/20 border-cyan-400 text-white'
                    : 'bg-[#14161D] hover:bg-zinc-800 border-zinc-800 text-zinc-200'
                }`}
              >
                <Crop className="w-3.5 h-3.5 text-purple-400" />
                <span>Crop</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('mask')}
                className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTool === 'mask'
                    ? 'bg-cyan-500/20 border-cyan-400 text-white'
                    : 'bg-[#14161D] hover:bg-zinc-800 border-zinc-800 text-zinc-200'
                }`}
              >
                <Shapes className="w-3.5 h-3.5 text-purple-400" />
                <span>Mask</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('blend')}
                className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTool === 'blend'
                    ? 'bg-cyan-500/20 border-cyan-400 text-white'
                    : 'bg-[#14161D] hover:bg-zinc-800 border-zinc-800 text-zinc-200'
                }`}
              >
                <Blend className="w-3.5 h-3.5 text-blue-400" />
                <span>Blend</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('keyframes')}
                className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTool === 'keyframes'
                    ? 'bg-amber-500/25 border-amber-500 text-amber-200'
                    : 'bg-[#14161D] hover:bg-zinc-800 border-zinc-800 text-zinc-200'
                }`}
              >
                <Diamond className="w-3.5 h-3.5 text-amber-400" />
                <span>Keyframe</span>
              </button>

              <button
                type="button"
                onClick={() => handleDeleteClip(selectedClip.id)}
                className="min-h-[32px] px-2.5 rounded-lg bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/35 text-[11px] font-semibold text-rose-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Delete</span>
              </button>

              <div className="w-px h-5 bg-zinc-800 mx-0.5 shrink-0" />

              <button
                type="button"
                onClick={() => handleDuplicateClip(selectedClip.id)}
                className="min-h-[32px] px-2.5 rounded-lg bg-[#161822] hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Copy className="w-3 h-3 text-zinc-400" />
                <span>Duplicate</span>
              </button>

              <button
                type="button"
                onClick={() => handleCopyClip(selectedClip.id)}
                className="min-h-[32px] px-2.5 rounded-lg bg-[#161822] hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Copy className="w-3 h-3 text-purple-400" />
                <span>Copy</span>
              </button>

              {copiedClip && (
                <button
                  type="button"
                  onClick={handlePasteClip}
                  className="min-h-[32px] px-2.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/35 border border-purple-500/45 text-[11px] font-semibold text-purple-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ClipboardPaste className="w-3 h-3" />
                  <span>Paste</span>
                </button>
              )}

              {(selectedClip.type === 'video' || selectedClip.type === 'image') && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveTool('transitions')}
                    className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTool === 'transitions'
                        ? 'bg-blue-500/20 border-blue-500 text-blue-200'
                        : 'bg-[#161822] hover:bg-zinc-800 border-zinc-800 text-zinc-300'
                    }`}
                  >
                    <Layers className="w-3 h-3 text-blue-400" />
                    <span>Transition</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTool('enhance')}
                    className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTool === 'enhance'
                        ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                        : 'bg-[#161822] hover:bg-zinc-800 border-zinc-800 text-zinc-300'
                    }`}
                  >
                    <Sun className="w-3 h-3 text-amber-400" />
                    <span>Enhance</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTool('tracking')}
                    className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTool === 'tracking'
                        ? 'bg-cyan-500/20 border-cyan-500 text-cyan-200'
                        : 'bg-[#161822] hover:bg-zinc-800 border-zinc-800 text-zinc-300'
                    }`}
                  >
                    <Crosshair className="w-3 h-3 text-cyan-400" />
                    <span>Tracking</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTool('cutout')}
                    className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTool === 'cutout'
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200'
                        : 'bg-[#161822] hover:bg-zinc-800 border-zinc-800 text-zinc-300'
                    }`}
                  >
                    <UserCheck className="w-3 h-3 text-emerald-400" />
                    <span>Cutout</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTool('glow')}
                    className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTool === 'glow'
                        ? 'bg-purple-500/20 border-purple-500 text-purple-200'
                        : 'bg-[#161822] hover:bg-zinc-800 border-zinc-800 text-zinc-300'
                    }`}
                  >
                    <Sparkles className="w-3 h-3 text-purple-400" />
                    <span>Glow</span>
                  </button>
                  <div className="flex items-center p-0.5 rounded-lg bg-[#161822] border border-zinc-800 shrink-0">
                    {(
                      [
                        { id: 'fit', label: 'Fit' },
                        { id: 'fill', label: 'Fill' },
                        { id: 'original', label: 'Original' },
                      ] as const
                    ).map((fm) => {
                      const isFitActive = (selectedClip.transform.fitMode ?? 'fit') === fm.id;
                      return (
                        <button
                          key={fm.id}
                          type="button"
                          onClick={() =>
                            handleUpdateClipTransform(
                              selectedClip.id,
                              { fitMode: fm.id, aspectCrop: 'free', scale: 1, scaleX: 1, scaleY: 1, x: 0, y: 0 },
                              true
                            )
                          }
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                            isFitActive
                              ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {fm.label}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Multi-Track Timeline */}
          <Timeline
            project={project}
            currentTime={currentTime}
            selectedClipId={selectedClipId}
            zoom={zoom}
            onZoomChange={setZoom}
            onSeek={(t) => {
              setIsPlaying(false);
              setCurrentTime(t);
            }}
            onSelectClip={(id) => {
              setSelectedClipId(id);
              if (id !== justSplitClipId) setJustSplitClipId(null);
            }}
            onMoveClip={handleMoveClip}
            onTrimClip={handleTrimClip}
            onSplitClip={handleSplitClip}
            onDuplicateClip={handleDuplicateClip}
            onDeleteClip={handleDeleteClip}
            onMergeNextClip={handleMergeNextClip}
            onExtractAudio={handleExtractAudio}
            onFreezeFrame={handleFreezeFrame}
            onToggleReverse={handleToggleReverse}
            onToggleTrackMute={(trackId) =>
              commitChange((p) => ({
                ...p,
                tracks: p.tracks.map((t) => (t.id === trackId ? { ...t, muted: !t.muted } : t)),
              }))
            }
            onToggleTrackHidden={(trackId) =>
              commitChange((p) => ({
                ...p,
                tracks: p.tracks.map((t) => (t.id === trackId ? { ...t, hidden: !t.hidden } : t)),
              }))
            }
            onToggleTrackSolo={(trackId) =>
              commitChange((p) => ({
                ...p,
                tracks: p.tracks.map((t) => (t.id === trackId ? { ...t, solo: !t.solo } : t)),
              }))
            }
            onToggleTrackLock={(trackId) =>
              commitChange((p) => ({
                ...p,
                tracks: p.tracks.map((t) => (t.id === trackId ? { ...t, locked: !t.locked } : t)),
              }))
            }
            onReorderTrack={handleReorderTrack}
            onDeleteTrack={handleDeleteTrack}
            onAddTrack={handleAddTrack}
            onAddMediaClick={() => addMediaInputRef.current?.click()}
            onDropFiles={(files) => handleImportFiles(files, 'main')}
            justSplitClipId={justSplitClipId}
            hasCopiedEffects={Boolean(copiedFxBundle)}
            hasCopiedClip={Boolean(copiedClip)}
            onOpenAnimation={(cid) => {
              setSelectedClipId(cid);
              setJustSplitClipId(null);
              setActiveTool('animation');
            }}
            onCopyEffects={handleCopyEffects}
            onPasteEffects={handlePasteEffects}
            onCopyClip={handleCopyClip}
            onPasteClip={handlePasteClip}
            compact={isCompactTimeline}
          />
        </div>

        {/* Active Tool Inspector (Mobile Drawer / Desktop Side Panel) */}
        <ToolInspector
          activeTool={activeTool === 'effects' || activeTool === 'filters' ? null : activeTool}
          project={project}
          selectedClip={selectedClip}
          currentTime={currentTime}
          beforeAfterSplit={beforeAfterSplit}
          animationTab={animationTab}
          onAnimationTabChange={setAnimationTab}
          onApplyTransitionToAll={handleApplyTransitionToAll}
          onBeforeAfterChange={setBeforeAfterSplit}
          onSelectTool={setActiveTool}
          onSelectClip={setSelectedClipId}
          onUpdateProject={commitChange}
          onUpdateClip={handleUpdateClip}
          onSeek={(t) => {
            setIsPlaying(false);
            setCurrentTime(t);
          }}
          onAddTextClip={handleAddTextClip}
          onAddStickerClip={handleAddStickerClip}
          onAddTrackedText={handleAddTrackedText}
          onAddTrackedSticker={handleAddTrackedSticker}
          onAddLaserLayerClip={handleAddLaserLayerClip}
          onAddAnimationLayerClip={handleAddAnimationLayerClip}
          onAddBuiltInMusic={handleAddBuiltInMusic}
          onAddAudioAsset={handleAddAudioAsset}
          onAddVideoAsset={handleAddVideoAsset}
          onInsertExistingAsset={handleInsertExistingAsset}
          onImportAudioFiles={(files) => handleImportFiles(files, 'audio')}
          onImportPipFiles={(files) => handleImportFiles(files, 'pip')}
          onImportMediaFiles={(files) => handleImportFiles(files, 'main')}
          onAddVoiceRecording={handleAddVoiceRecording}
          onExtractAudio={handleExtractAudio}
          onFreezeFrame={handleFreezeFrame}
          onSceneSplitClip={handleSceneSplitClip}
          onBeatSyncProject={handleBeatSyncProject}
          onAddCustomLut={handleAddCustomLut}
          onRunAutoCaptions={handleRunAutoCaptions}
          onTranslateCaptions={handleTranslateCaptions}
          onImportSrtText={handleImportSrtText}
          onClearCaptions={handleClearCaptions}
          onMatchVideoAspectRatio={handleMatchVideoAspectRatio}
        />
      </div>

      {/* CapCut-Style Bottom Primary Toolbar: Media | Audio | Text | Stickers | Overlay | Effects | Filters | Adjust | Canvas | Captions + More */}
      <footer className="h-16 pb-safe shrink-0 bg-[#0A0B0F] border-t border-zinc-800/90 flex items-center overflow-x-auto no-scrollbar px-2 gap-1">
        {CAPCUT_PRIMARY_TOOLS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setShowMoreToolsSheet(false);
                setActiveTool(isActive ? null : item.id);
              }}
              className={`min-w-[60px] min-h-[48px] px-2 rounded-xl flex flex-col items-center justify-center gap-1 transition-all shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/45'
                  : 'text-zinc-300 hover:text-white hover:bg-zinc-800/60'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-semibold whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}

        <div className="w-px h-7 bg-zinc-800 mx-0.5 shrink-0" />

        <button
          type="button"
          onClick={() => setShowMoreToolsSheet((v) => !v)}
          className={`min-w-[60px] min-h-[48px] px-2 rounded-xl flex flex-col items-center justify-center gap-1 transition-all shrink-0 cursor-pointer ${
            showMoreToolsSheet
              ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/45'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span className="text-[10px] font-medium whitespace-nowrap">More</span>
        </button>
      </footer>

      {/* CapCut/InShot Effects & Filters Studio */}
      {(activeTool === 'effects' || activeTool === 'filters') && (
        <EffectsFiltersStudio
          initialTab={activeTool}
          project={project}
          selectedClip={selectedClip}
          currentTime={currentTime}
          isPlaying={isPlaying}
          beforeAfterSplit={beforeAfterSplit}
          onBeforeAfterChange={setBeforeAfterSplit}
          onTogglePlay={() => setIsPlaying((v) => !v)}
          onSeek={(t) => {
            setIsPlaying(false);
            setCurrentTime(t);
          }}
          onSelectClip={setSelectedClipId}
          onUpdateClip={handleUpdateClip}
          onAddEffectLayerClip={handleAddEffectLayerClip}
          onAddFilterLayerClip={handleAddFilterLayerClip}
          onAddAssetToProject={handleAddAssetToProject}
          onDuplicateClip={handleDuplicateClip}
          onDeleteClip={handleDeleteClip}
          onAddCustomLut={handleAddCustomLut}
          onClose={() => setActiveTool(null)}
        />
      )}

      {/* MP4 Export Modal */}
      {showExport && (
        <ExportModal
          project={project}
          onClose={() => setShowExport(false)}
          onExportComplete={() =>
            commitChange((p) => ({
              ...p,
              isDraft: false,
            }))
          }
        />
      )}

      {/* Customize Toolbar Modal */}
      {showToolbarModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0E0F15] border border-zinc-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">Customize Bottom Toolbar</h3>
              <button
                type="button"
                onClick={() => setShowToolbarModal(false)}
                className="w-8 h-8 rounded-lg hover:bg-zinc-800 text-zinc-400 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto">
              {TOOL_ITEMS.map((t) => {
                const enabled = visibleToolIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleToolbarTool(t.id)}
                    className={`px-3 py-2 rounded-xl border text-xs font-medium text-left flex items-center justify-between cursor-pointer ${
                      enabled
                        ? 'bg-purple-600/20 border-purple-500 text-white'
                        : 'bg-[#141620] border-zinc-800 text-zinc-400'
                    }`}
                  >
                    <span>{t.label}</span>
                    <span className="text-[10px]">{enabled ? 'ON' : 'OFF'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Modal */}
      {showShortcutsModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0E0F15] border border-zinc-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">Keyboard Shortcuts</h3>
              <button
                type="button"
                onClick={() => setShowShortcutsModal(false)}
                className="w-8 h-8 rounded-lg hover:bg-zinc-800 text-zinc-400 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {[
                { key: 'Space', desc: 'Play / Pause timeline' },
                { key: '← / →', desc: 'Step backward / forward 1 frame' },
                { key: 'S', desc: 'Split selected clip at playhead' },
                { key: 'F', desc: 'Insert Freeze Frame at playhead' },
                { key: 'Delete', desc: 'Remove selected clip' },
                { key: 'Ctrl + Z', desc: 'Undo last edit' },
                { key: 'Ctrl + Shift + Z', desc: 'Redo edit' },
              ].map((row) => (
                <div key={row.key} className="flex items-center justify-between py-1.5 border-b border-zinc-800/70">
                  <span className="text-zinc-300">{row.desc}</span>
                  <kbd className="px-2 py-0.5 rounded bg-[#161822] border border-zinc-700 font-mono-tabular text-purple-300">
                    {row.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* More Studio Tools Bottom Drawer */}
      {showMoreToolsSheet && (
        <div className="fixed inset-x-0 bottom-16 z-40 px-3 pb-2 pointer-events-none">
          <div className="max-w-2xl mx-auto rounded-2xl bg-[#10121A]/98 backdrop-blur-md border border-zinc-800 p-3 shadow-2xl pointer-events-auto">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-white">All Pro Studio Tools</span>
              <button
                type="button"
                onClick={() => setShowMoreToolsSheet(false)}
                className="w-7 h-7 rounded-lg hover:bg-zinc-800 text-zinc-400 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-56 overflow-y-auto">
              {TOOL_ITEMS.filter(
                (t) =>
                  visibleToolIds.includes(t.id) &&
                  !CAPCUT_PRIMARY_TOOLS.some((p) => p.id === t.id)
              ).map((item) => {
                const Icon = item.icon;
                const isActive = activeTool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setShowMoreToolsSheet(false);
                      setActiveTool(isActive ? null : item.id);
                    }}
                    className={`min-h-[48px] px-1.5 py-2 rounded-xl border flex flex-col items-center justify-center gap-1 cursor-pointer ${
                      isActive
                        ? 'bg-cyan-500/20 border-cyan-500 text-cyan-200'
                        : 'bg-[#161822] hover:bg-zinc-800 border-zinc-800 text-zinc-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[10px] font-medium truncate max-w-full">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Accidental Clip Deletion Confirmation Modal */}
      {clipToConfirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0E0F15] border border-zinc-800 p-5 space-y-4 shadow-2xl">
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-semibold text-white">Delete Clip?</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Remove <span className="text-zinc-200 font-medium">{clipToConfirmDelete.name}</span> from your timeline? You can still restore it with Undo.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setClipToConfirmDelete(null)}
                className="flex-1 min-h-[42px] rounded-xl bg-[#161822] hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 cursor-pointer"
              >
                Keep Clip
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = clipToConfirmDelete.id;
                  setClipToConfirmDelete(null);
                  handleDeleteClipImmediate(id);
                }}
                className="flex-1 min-h-[42px] rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
              >
                Delete Clip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Video Exit Confirmation Modal (Auto-saves draft safely) */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0E0F15] border border-zinc-800 p-5 space-y-4 shadow-2xl">
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-semibold text-white">Exit Video Editor?</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Your latest timeline edits on <span className="text-zinc-200 font-medium">{project.name}</span> will be saved automatically as a draft so you never lose progress.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="flex-1 min-h-[40px] rounded-xl bg-[#161822] hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 cursor-pointer"
              >
                Stay in Editor
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExitConfirm(false);
                  setHasUnsavedChanges(false);
                  onSaveProject({ ...project, updatedAt: Date.now() });
                  onBackHome();
                }}
                className="flex-1 min-h-[40px] rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:brightness-110 text-xs font-semibold text-white cursor-pointer"
              >
                Save &amp; Exit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Full Screen & Landscape Preview Mode */}
      {fullScreenMode !== 'off' && (() => {
        const rotateForLandscape = fullScreenMode === 'landscape' && winSize.h > winSize.w;
        return (
          <div className="fixed inset-0 z-50 bg-black flex items-center justify-center overflow-hidden">
            <div
              style={
                rotateForLandscape
                  ? {
                      width: `${winSize.h}px`,
                      height: `${winSize.w}px`,
                      transform: 'rotate(90deg)',
                      transformOrigin: 'center center',
                    }
                  : undefined
              }
              className={rotateForLandscape ? 'relative flex flex-col bg-black shrink-0' : 'relative w-full h-full flex flex-col bg-black'}
            >
              {/* Top Full Screen HUD */}
              <div className="h-12 shrink-0 px-3 sm:px-5 bg-black/75 backdrop-blur-md border-b border-zinc-800/80 flex items-center justify-between gap-2 z-20">
                <button
                  type="button"
                  onClick={exitFullScreen}
                  className="min-h-[34px] px-3 rounded-xl bg-gradient-to-r from-purple-600/90 to-blue-600/90 hover:brightness-110 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Timeline</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-0.5 bg-zinc-900/90 border border-zinc-800 rounded-xl p-0.5">
                    <button
                      type="button"
                      title="Zoom Out"
                      onClick={() => handlePreviewZoomChange(previewZoom - 0.25)}
                      className="w-7 h-7 rounded-lg hover:bg-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Reset Zoom"
                      onClick={() => handlePreviewZoomChange(1)}
                      className="px-1.5 h-7 rounded-lg hover:bg-zinc-800 font-mono-tabular text-[11px] text-zinc-200 cursor-pointer"
                    >
                      {Math.round(previewZoom * 100)}%
                    </button>
                    <button
                      type="button"
                      title="Zoom In"
                      onClick={() => handlePreviewZoomChange(previewZoom + 0.25)}
                      className="w-7 h-7 rounded-lg hover:bg-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      enterFullScreen(fullScreenMode === 'landscape' ? 'fullscreen' : 'landscape')
                    }
                    className={`min-h-[34px] px-2.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                      fullScreenMode === 'landscape'
                        ? 'bg-blue-600/30 border-blue-500 text-blue-200'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white'
                    }`}
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>{fullScreenMode === 'landscape' ? 'Landscape' : 'Rotate'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={exitFullScreen}
                    title="Exit Full Screen"
                    className="w-8 h-8 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer"
                  >
                    <Minimize2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Maximum Space Video Canvas */}
              <div className="flex-1 min-h-0 relative bg-black flex flex-col">
                <PreviewCanvas
                  project={project}
                  currentTime={currentTime}
                  isPlaying={isPlaying}
                  selectedClipId={selectedClipId}
                  beforeAfterSplit={beforeAfterSplit}
                  onBeforeAfterChange={setBeforeAfterSplit}
                  showSafeZones={showSafeZones}
                  previewZoom={previewZoom}
                  onPreviewZoomChange={handlePreviewZoomChange}
                  panOffset={previewPan}
                  onPanOffsetChange={setPreviewPan}
                  compactPadding={true}
                  onUpdateClipPosition={(clipId, x, y) =>
                    handleUpdateClipTransform(clipId, { x, y }, false)
                  }
                  onUpdateClipTransform={handleUpdateClipTransform}
                />
              </div>

              {/* Bottom Full Screen Scrub & Playback Bar */}
              <div className="shrink-0 px-3 sm:px-6 py-2.5 bg-black/80 backdrop-blur-md border-t border-zinc-800/80 flex flex-col gap-2 z-20">
                <div className="flex items-center gap-3">
                  <span className="font-mono-tabular text-[11px] text-white whitespace-nowrap">
                    {formatTimecode(currentTime, project.fps)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0.1, totalDuration)}
                    step={1 / Math.max(24, project.fps)}
                    value={Math.min(currentTime, Math.max(0.1, totalDuration))}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setCurrentTime(Number(e.target.value));
                    }}
                    className="flex-1 accent-purple-500 h-1.5 cursor-pointer"
                  />
                  <span className="font-mono-tabular text-[11px] text-zinc-400 whitespace-nowrap">
                    {formatTimecode(totalDuration, project.fps)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="text-[11px] text-zinc-400 truncate max-w-[140px]">
                    {project.name} · {project.aspectRatio}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      title="Previous Frame (-1f)"
                      onClick={() => {
                        setIsPlaying(false);
                        setCurrentTime((t) => Math.max(0, t - 1 / project.fps));
                      }}
                      className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={isPlaying ? 'Pause' : 'Play'}
                      onClick={() => setIsPlaying((v) => !v)}
                      className="w-12 h-9 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:brightness-110 text-white flex items-center justify-center shadow-[0_0_16px_rgba(139,92,246,0.45)] cursor-pointer"
                    >
                      {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                    </button>
                    <button
                      type="button"
                      title="Next Frame (+1f)"
                      onClick={() => {
                        setIsPlaying(false);
                        setCurrentTime((t) => Math.min(totalDuration, t + 1 / project.fps));
                      }}
                      className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={exitFullScreen}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-medium text-zinc-200 cursor-pointer"
                  >
                    Timeline
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
