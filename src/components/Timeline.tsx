import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  FileAudio,
  Headphones,
  Lock,
  Merge,
  Plus,
  RotateCcw,
  Scissors,
  Sparkles,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { MediaAsset, Project, TimelineClip, Track, TrackKind } from '../types/editor';
import { formatTimecode, getProjectDuration } from '../services/renderEngine';

interface TimelineProps {
  project: Project;
  currentTime: number;
  selectedClipId: string | null;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onSeek: (time: number) => void;
  onSelectClip: (clipId: string | null) => void;
  onMoveClip: (clipId: string, newStartTime: number, commit: boolean) => void;
  onTrimClip: (clipId: string, edge: 'left' | 'right', deltaSeconds: number, commit: boolean) => void;
  onSplitClip: (clipId: string) => void;
  onDuplicateClip: (clipId: string) => void;
  onDeleteClip: (clipId: string) => void;
  onMergeNextClip: (clipId: string) => void;
  onExtractAudio: (clipId: string) => void;
  onFreezeFrame: (clipId: string) => void;
  onToggleReverse: (clipId: string) => void;
  onToggleTrackMute: (trackId: string) => void;
  onToggleTrackHidden: (trackId: string) => void;
  onToggleTrackSolo: (trackId: string) => void;
  onToggleTrackLock: (trackId: string) => void;
  onReorderTrack?: (trackId: string, dir: 'up' | 'down') => void;
  onDeleteTrack?: (trackId: string) => void;
  onAddTrack: (kind: TrackKind) => void;
  onAddMediaClick: () => void;
  onDropFiles: (files: FileList) => void;
  justSplitClipId?: string | null;
  hasCopiedEffects?: boolean;
  hasCopiedClip?: boolean;
  compact?: boolean;
  onOpenAnimation?: (clipId: string) => void;
  onCopyEffects?: (clipId: string) => void;
  onPasteEffects?: (clipId: string) => void;
  onCopyClip?: (clipId: string) => void;
  onPasteClip?: () => void;
}

type DragMode =
  | { kind: 'pan'; startX: number; startScrollLeft: number; moved: boolean }
  | { kind: 'move'; clipId: string; startX: number; origStart: number }
  | { kind: 'trim-left'; clipId: string; startX: number }
  | { kind: 'trim-right'; clipId: string; startX: number };

function trackColorStyle(track: Track, clip?: TimelineClip): string {
  switch (track.kind) {
    case 'video':
      return 'bg-zinc-900/95 border-zinc-600/80';
    case 'overlay':
      return 'bg-sky-950/75 border-sky-500/75';
    case 'text':
      return 'bg-purple-950/75 border-purple-500/75';
    case 'sticker':
      return 'bg-pink-950/70 border-pink-500/75';
    case 'effect':
      return clip?.laser?.enabled
        ? 'bg-gradient-to-r from-cyan-950/90 to-blue-950/90 border-cyan-400/80'
        : 'bg-gradient-to-r from-purple-950/85 to-indigo-950/85 border-purple-400/80';
    case 'filter':
      return 'bg-gradient-to-r from-amber-950/75 to-orange-950/75 border-amber-400/75';
    case 'animation':
      return 'bg-gradient-to-r from-emerald-950/75 to-teal-950/75 border-emerald-400/75';
    case 'audio':
      return 'bg-indigo-950/80 border-indigo-500/75';
    case 'music':
      return 'bg-emerald-950/75 border-emerald-500/75';
  }
}

function trackBadgeColor(kind: TrackKind): string {
  switch (kind) {
    case 'video':
      return 'bg-zinc-400';
    case 'overlay':
      return 'bg-sky-400';
    case 'effect':
      return 'bg-purple-400';
    case 'filter':
      return 'bg-amber-400';
    case 'text':
      return 'bg-violet-400';
    case 'sticker':
      return 'bg-pink-400';
    case 'audio':
      return 'bg-indigo-400';
    case 'music':
      return 'bg-emerald-400';
    case 'animation':
      return 'bg-teal-400';
  }
}

interface ClipCardProps {
  clip: TimelineClip;
  track: Track;
  asset?: MediaAsset;
  zoom: number;
  isSelected: boolean;
  onClipPointerDown: (
    e: React.PointerEvent,
    clip: TimelineClip,
    track: Track,
    mode: 'move' | 'trim-left' | 'trim-right'
  ) => void;
  onClipPointerMove: (e: React.PointerEvent) => void;
  onClipPointerUp: (e: React.PointerEvent) => void;
  onSelectClip: (clipId: string | null) => void;
}

const TimelineClipCard = memo<ClipCardProps>(
  ({
    clip,
    track,
    asset,
    zoom,
    isSelected,
    onClipPointerDown,
    onClipPointerMove,
    onClipPointerUp,
    onSelectClip,
  }) => {
    const left = clip.startTime * zoom;
    const width = Math.max(26, clip.duration * zoom);

    // Build repeating filmstrip tiles proportional to clip width for InShot look
    const thumbTiles = useMemo(() => {
      if (!asset?.thumbnails || asset.thumbnails.length === 0) return [];
      const tileW = 42;
      const count = Math.min(28, Math.max(1, Math.ceil(width / tileW)));
      const list: string[] = [];
      for (let i = 0; i < count; i++) {
        const srcIdx = Math.min(
          asset.thumbnails.length - 1,
          Math.floor((i / Math.max(1, count)) * asset.thumbnails.length)
        );
        list.push(asset.thumbnails[srcIdx]);
      }
      return list;
    }, [asset?.thumbnails, width]);

    const waveformBars = useMemo(() => {
      if (clip.type !== 'audio' || !asset?.waveform?.length) return [];
      const count = Math.max(8, Math.min(90, Math.floor(width / 4)));
      const res: number[] = [];
      for (let i = 0; i < count; i++) {
        const idx = Math.floor((i / count) * asset.waveform.length);
        res.push(asset.waveform[idx] ?? 0.25);
      }
      return res;
    }, [clip.type, asset?.waveform, width]);

    const photoOverlayThumb =
      clip.type === 'effect' && clip.effectLayer?.effectPhotoAssetId
        ? asset?.thumbnails?.[0]
        : undefined;

    return (
      <div
        style={{ left, width }}
        onPointerDown={(e) => onClipPointerDown(e, clip, track, 'move')}
        onPointerMove={onClipPointerMove}
        onPointerUp={onClipPointerUp}
        onPointerCancel={onClipPointerUp}
        onClick={(e) => {
          e.stopPropagation();
          onSelectClip(clip.id);
        }}
        className={`absolute top-1 bottom-1 rounded-xl border overflow-hidden touch-none ${
          track.locked ? 'cursor-not-allowed opacity-70' : 'cursor-grab active:cursor-grabbing'
        } ${trackColorStyle(track, clip)} ${
          isSelected
            ? 'ring-2 ring-white shadow-[0_0_16px_rgba(255,255,255,0.28)] z-20'
            : 'hover:border-zinc-400/80 z-10'
        }`}
      >
        {/* InShot Filmstrip Thumbnails */}
        {thumbTiles.length > 0 && (
          <div className="absolute inset-0 flex opacity-75 pointer-events-none">
            {thumbTiles.map((thumb, i) => (
              <img
                key={i}
                src={thumb}
                alt=""
                draggable={false}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="h-full flex-1 object-cover min-w-0 border-r border-black/25 last:border-r-0"
              />
            ))}
          </div>
        )}

        {/* Audio Waveform Bars & Beat Dots */}
        {waveformBars.length > 0 && (
          <div className="absolute inset-0 flex items-center gap-[1px] px-1 opacity-80 pointer-events-none">
            {waveformBars.map((pk, idx) => (
              <div
                key={idx}
                style={{ height: `${Math.max(16, pk * 84)}%` }}
                className="flex-1 bg-gradient-to-t from-blue-500 to-purple-300 rounded-full"
              />
            ))}
          </div>
        )}

        {clip.type === 'audio' &&
          asset?.beats?.map((bSec, bIdx) => {
            const rel = (bSec - clip.inPoint) / Math.max(0.1, clip.speed);
            if (rel < 0 || rel > clip.duration) return null;
            return (
              <div
                key={bIdx}
                style={{ left: rel * zoom }}
                className="absolute top-0.5 w-1.5 h-1.5 rounded-full bg-amber-300 pointer-events-none z-20"
              />
            );
          })}

        {/* Scrim for crisp label readability over filmstrip */}
        {thumbTiles.length > 0 && (
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/45 pointer-events-none" />
        )}

        {/* Clip Label & Compact Indicators */}
        <div className="relative z-10 px-2.5 h-full flex items-center justify-between gap-1 pointer-events-none">
          <div className="flex items-center gap-1.5 min-w-0">
            {photoOverlayThumb && (
              <img
                src={photoOverlayThumb}
                alt=""
                draggable={false}
                className="w-4 h-4 rounded object-cover border border-white/60 shrink-0"
              />
            )}
            <span className="text-[11px] font-semibold text-white drop-shadow truncate">
              {clip.type === 'text'
                ? clip.textStyle?.text || clip.name
                : clip.type === 'sticker' && clip.stickerEmoji
                ? `${clip.stickerEmoji} ${clip.name}`
                : clip.name}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {clip.type === 'effect' && (
              <span className="text-[9px] font-mono-tabular px-1 rounded bg-black/55 text-purple-200">
                {clip.laser?.enabled
                  ? 'LASER'
                  : clip.effectLayer?.filterId && clip.effectLayer.filterId !== 'none'
                  ? 'FLT'
                  : clip.effectLayer?.effectPhotoAssetId
                  ? 'FX+IMG'
                  : 'FX'}
              </span>
            )}
            {clip.type === 'animation' && (
              <span className="text-[9px] font-mono-tabular px-1 rounded bg-black/55 text-emerald-200">
                ANIM
              </span>
            )}
            {clip.glow?.enabled && <Sparkles className="w-3 h-3 text-purple-200" />}
            {clip.speed !== 1 && (
              <span className="text-[9px] font-mono-tabular px-1 rounded bg-black/55 text-sky-200">
                {clip.speed}x
              </span>
            )}
          </div>
        </div>

        {/* Keyframe diamonds */}
        {clip.keyframes.map((kf) => (
          <div
            key={kf.id}
            style={{ left: Math.max(4, Math.min(width - 8, kf.time * zoom)) }}
            className="absolute bottom-0.5 w-2 h-2 bg-amber-400 rotate-45 pointer-events-none z-20"
          />
        ))}
        {(clip.effectLayer?.intensityKeyframes ?? clip.effectIntensityKeyframes ?? []).map((ekf) => (
          <div
            key={ekf.id}
            style={{ left: Math.max(4, Math.min(width - 8, ekf.time * zoom)) }}
            className="absolute bottom-0.5 w-2 h-2 bg-cyan-400 rotate-45 pointer-events-none z-20"
          />
        ))}

        {/* InShot Thick Tactile Left & Right Trim Handles */}
        {isSelected && !track.locked && (
          <>
            <div
              onPointerDown={(e) => onClipPointerDown(e, clip, track, 'trim-left')}
              onPointerMove={onClipPointerMove}
              onPointerUp={onClipPointerUp}
              onPointerCancel={onClipPointerUp}
              className="absolute left-0 top-0 bottom-0 w-4 bg-white flex items-center justify-center cursor-ew-resize z-30 touch-none shadow-md"
              title="Drag to trim start"
            >
              <div className="w-0.5 h-5 bg-zinc-900 rounded-full" />
            </div>
            <div
              onPointerDown={(e) => onClipPointerDown(e, clip, track, 'trim-right')}
              onPointerMove={onClipPointerMove}
              onPointerUp={onClipPointerUp}
              onPointerCancel={onClipPointerUp}
              className="absolute right-0 top-0 bottom-0 w-4 bg-white flex items-center justify-center cursor-ew-resize z-30 touch-none shadow-md"
              title="Drag to trim end"
            >
              <div className="w-0.5 h-5 bg-zinc-900 rounded-full" />
            </div>
          </>
        )}
      </div>
    );
  }
);

TimelineClipCard.displayName = 'TimelineClipCard';

export const Timeline: React.FC<TimelineProps> = ({
  project,
  currentTime,
  selectedClipId,
  zoom,
  onZoomChange,
  onSeek,
  onSelectClip,
  onMoveClip,
  onTrimClip,
  onSplitClip,
  onDuplicateClip,
  onDeleteClip,
  onMergeNextClip,
  onExtractAudio,
  onFreezeFrame,
  onToggleReverse,
  onToggleTrackMute,
  onToggleTrackHidden,
  onToggleTrackSolo,
  onToggleTrackLock,
  onReorderTrack,
  onDeleteTrack,
  onAddTrack,
  onAddMediaClick,
  onDropFiles,
  hasCopiedEffects,
  hasCopiedClip,
  compact = false,
  onOpenAnimation,
  onCopyEffects,
  onPasteEffects,
  onCopyClip,
  onPasteClip,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragMode | null>(null);
  const lastTrimDeltaRef = useRef(0);
  const programmaticScrollRef = useRef(false);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);

  const [isDragOver, setIsDragOver] = useState(false);
  const [showAddTrackMenu, setShowAddTrackMenu] = useState(false);
  const [trackToConfirmDelete, setTrackToConfirmDelete] = useState<Track | null>(null);

  const projectDuration = getProjectDuration(project);
  const totalDuration = Math.max(12, projectDuration + 4);
  const timelineWidth = Math.max(400, Math.ceil(totalDuration * zoom));

  const selectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) || null,
    [project.clips, selectedClipId]
  );

  // Synchronize scrollLeft with currentTime so fixed center white playhead points at exact time
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const targetLeft = Math.max(0, currentTime * zoom);
    if (Math.abs(el.scrollLeft - targetLeft) > 1.2) {
      programmaticScrollRef.current = true;
      el.scrollLeft = targetLeft;
    }
  }, [currentTime, zoom]);

  const handleViewportScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (programmaticScrollRef.current) {
      programmaticScrollRef.current = false;
      return;
    }
    const newTime = Math.max(0, Math.min(totalDuration, el.scrollLeft / zoom));
    onSeek(newTime);
  }, [onSeek, totalDuration, zoom]);

  const snapTime = useCallback(
    (rawTime: number, excludeClipId: string): number => {
      const threshold = 10 / zoom;
      const candidates = [0, currentTime];
      for (const c of project.clips) {
        if (c.id === excludeClipId) continue;
        candidates.push(c.startTime, c.startTime + c.duration);
      }
      for (const snap of candidates) {
        if (Math.abs(rawTime - snap) < threshold) {
          return Math.max(0, Number(snap.toFixed(3)));
        }
      }
      return Math.max(0, Number(rawTime.toFixed(3)));
    },
    [currentTime, project.clips, zoom]
  );

  // Two-finger pinch-to-zoom & smooth horizontal pan gestures on timeline pane
  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartRef.current = { dist: Math.max(10, dist), zoom };
      dragRef.current = null;
      return;
    }
    if (e.button === 0 && scrollRef.current) {
      dragRef.current = {
        kind: 'pan',
        startX: e.clientX,
        startScrollLeft: scrollRef.current.scrollLeft,
        moved: false,
      };
    }
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const scale = dist / pinchStartRef.current.dist;
      const nextZoom = Math.max(24, Math.min(200, Math.round(pinchStartRef.current.zoom * scale)));
      if (Math.abs(nextZoom - zoom) >= 2) {
        onZoomChange(nextZoom);
      }
      return;
    }

    const d = dragRef.current;
    if (d?.kind === 'pan' && scrollRef.current) {
      const dx = e.clientX - d.startX;
      if (Math.abs(dx) > 3) d.moved = true;
      if (d.moved) {
        scrollRef.current.scrollLeft = Math.max(0, d.startScrollLeft - dx);
      }
    }
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (dragRef.current?.kind === 'pan') {
      if (!dragRef.current.moved) {
        onSelectClip(null);
      }
      dragRef.current = null;
    }
  };

  // Support trackpad/mouse wheel zoom (Ctrl+Wheel) & horizontal scroll
  const handleViewportWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 12 : -12;
      onZoomChange(Math.max(24, Math.min(200, zoom + delta)));
      return;
    }
    if (scrollRef.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      scrollRef.current.scrollLeft += e.deltaY;
    }
  };

  const handleClipPointerDown = useCallback(
    (
      e: React.PointerEvent,
      clip: TimelineClip,
      track: Track,
      mode: 'move' | 'trim-left' | 'trim-right'
    ) => {
      if (activePointersRef.current.size >= 2) return;
      e.stopPropagation();
      onSelectClip(clip.id);
      if (track.locked) return;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      lastTrimDeltaRef.current = 0;

      if (mode === 'move') {
        dragRef.current = { kind: 'move', clipId: clip.id, startX: e.clientX, origStart: clip.startTime };
      } else if (mode === 'trim-left') {
        dragRef.current = { kind: 'trim-left', clipId: clip.id, startX: e.clientX };
      } else {
        dragRef.current = { kind: 'trim-right', clipId: clip.id, startX: e.clientX };
      }
    },
    [onSelectClip]
  );

  const handleClipPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const d = dragRef.current;
      if (!d || d.kind === 'pan') return;
      const dx = e.clientX - d.startX;
      const dt = dx / zoom;

      if (d.kind === 'move') {
        const snapped = snapTime(d.origStart + dt, d.clipId);
        onMoveClip(d.clipId, snapped, false);
      } else if (d.kind === 'trim-left') {
        const stepDelta = dt - lastTrimDeltaRef.current;
        if (Math.abs(stepDelta) >= 0.015) {
          lastTrimDeltaRef.current = dt;
          onTrimClip(d.clipId, 'left', stepDelta, false);
        }
      } else if (d.kind === 'trim-right') {
        const stepDelta = dt - lastTrimDeltaRef.current;
        if (Math.abs(stepDelta) >= 0.015) {
          lastTrimDeltaRef.current = dt;
          onTrimClip(d.clipId, 'right', stepDelta, false);
        }
      }
    },
    [onMoveClip, onTrimClip, snapTime, zoom]
  );

  const handleClipPointerUp = useCallback(
    (e: React.PointerEvent) => {
      const d = dragRef.current;
      if (!d || d.kind === 'pan') return;
      const dx = e.clientX - d.startX;
      const dt = dx / zoom;

      if (d.kind === 'move') {
        const snapped = snapTime(d.origStart + dt, d.clipId);
        onMoveClip(d.clipId, snapped, true);
      } else if (d.kind === 'trim-left') {
        onTrimClip(d.clipId, 'left', dt - lastTrimDeltaRef.current, true);
      } else if (d.kind === 'trim-right') {
        onTrimClip(d.clipId, 'right', dt - lastTrimDeltaRef.current, true);
      }
      dragRef.current = null;
    },
    [onMoveClip, onTrimClip, snapTime, zoom]
  );

  useEffect(() => {
    const onWinUp = () => {
      activePointersRef.current.clear();
      pinchStartRef.current = null;
    };
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinUp);
    return () => {
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
    };
  }, []);

  const tickInterval = zoom >= 90 ? 1 : zoom >= 45 ? 2 : 5;
  const ticks = useMemo(() => {
    const arr: number[] = [];
    for (let s = 0; s <= totalDuration; s += tickInterval) {
      arr.push(s);
    }
    return arr;
  }, [totalDuration, tickInterval]);

  const mainVideoTrack = project.tracks.find((t) => t.kind === 'video');
  const mainVideoCount = project.tracks.filter((t) => t.kind === 'video').length;
  const mainVideoEnd = useMemo(() => {
    if (!mainVideoTrack) return 0;
    return project.clips
      .filter((c) => c.trackId === mainVideoTrack.id)
      .reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
  }, [mainVideoTrack, project.clips]);

  return (
    <div
      className={`flex flex-col bg-[#08090C] border-t border-zinc-800/90 select-none ${
        isDragOver ? 'ring-2 ring-inset ring-purple-500' : ''
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Clean InShot Top Bar: Timecode/Duration + Quick Actions + Pinch/Slider Zoom */}
      <div
        className={`${
          compact ? 'h-9' : 'h-11'
        } px-2 sm:px-4 border-b border-zinc-800/80 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar bg-[#0E0F14]`}
      >
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onAddMediaClick}
            className="min-h-[34px] px-2.5 sm:px-3 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Add</span>
          </button>

          <div className="px-2 py-1 rounded-md bg-[#161822] border border-zinc-800 text-[11px] font-mono-tabular text-zinc-200 whitespace-nowrap shrink-0">
            <span className="text-white font-semibold">{formatTimecode(currentTime, project.fps)}</span>
            <span className="text-zinc-500 mx-1">/</span>
            <span className="text-zinc-400">{formatTimecode(projectDuration, project.fps)}</span>
          </div>

          {selectedClip && (
            <>
              <div className="w-px h-4 bg-zinc-800 mx-0.5" />
              <button
                type="button"
                onClick={() => onSplitClip(selectedClip.id)}
                title="Split at White Playhead"
                className="min-h-[34px] px-2 rounded-lg bg-[#161821] hover:bg-zinc-800 text-zinc-200 text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Scissors className="w-3.5 h-3.5 text-purple-400" />
                <span className="hidden sm:inline">Split</span>
              </button>
              <button
                type="button"
                onClick={() => onDuplicateClip(selectedClip.id)}
                title="Duplicate Selected Clip"
                className="min-h-[34px] px-2 rounded-lg bg-[#161821] hover:bg-zinc-800 text-zinc-200 text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden sm:inline">Duplicate</span>
              </button>
              {onCopyClip && (
                <button
                  type="button"
                  onClick={() => onCopyClip(selectedClip.id)}
                  title="Copy Clip / Effect"
                  className="min-h-[34px] px-2 rounded-lg bg-[#161821] hover:bg-zinc-800 text-zinc-200 text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5 text-purple-300" />
                  <span className="hidden sm:inline">Copy</span>
                </button>
              )}
              {(selectedClip.type === 'video' || selectedClip.type === 'image') && onOpenAnimation && (
                <button
                  type="button"
                  onClick={() => onOpenAnimation(selectedClip.id)}
                  title="Clip Animations"
                  className="min-h-[34px] px-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Anim</span>
                </button>
              )}
              {(selectedClip.type === 'video' || selectedClip.type === 'image') && onCopyEffects && (
                <button
                  type="button"
                  onClick={() => onCopyEffects(selectedClip.id)}
                  title="Copy Filter/FX Bundle"
                  className="min-h-[34px] px-2 rounded-lg bg-[#161821] hover:bg-zinc-800 text-zinc-200 text-xs font-medium hidden lg:flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Copy FX</span>
                </button>
              )}
              {(selectedClip.type === 'video' || selectedClip.type === 'image') &&
                hasCopiedEffects &&
                onPasteEffects && (
                  <button
                    type="button"
                    onClick={() => onPasteEffects(selectedClip.id)}
                    title="Paste Copied FX"
                    className="min-h-[34px] px-2 rounded-lg bg-blue-600/25 hover:bg-blue-600/40 border border-blue-500/45 text-blue-200 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>Paste FX</span>
                  </button>
                )}
              {(selectedClip.type === 'video' || selectedClip.type === 'image') && (
                <button
                  type="button"
                  onClick={() => onMergeNextClip(selectedClip.id)}
                  title="Merge with Next Clip"
                  className="min-h-[34px] px-2 rounded-lg bg-[#161821] hover:bg-zinc-800 text-zinc-200 text-xs font-medium hidden xl:flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Merge className="w-3.5 h-3.5" />
                  <span>Merge</span>
                </button>
              )}
              {selectedClip.type === 'video' && (
                <>
                  <button
                    type="button"
                    onClick={() => onFreezeFrame(selectedClip.id)}
                    title="Freeze Frame"
                    className="min-h-[34px] px-2 rounded-lg bg-[#161821] hover:bg-zinc-800 text-zinc-200 text-xs font-medium hidden lg:flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-blue-400" />
                    <span>Freeze</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleReverse(selectedClip.id)}
                    title="Reverse Clip"
                    className={`min-h-[34px] px-2 rounded-lg text-xs font-medium hidden lg:flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedClip.reversed
                        ? 'bg-purple-500/20 border border-purple-500/50 text-purple-300'
                        : 'bg-[#161821] hover:bg-zinc-800 text-zinc-200'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reverse</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onExtractAudio(selectedClip.id)}
                    title="Extract Audio"
                    className="min-h-[34px] px-2 rounded-lg bg-[#161821] hover:bg-zinc-800 text-zinc-200 text-xs font-medium hidden lg:flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileAudio className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Audio</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onDeleteClip(selectedClip.id)}
                title="Delete Selected Clip"
                className="min-h-[34px] px-2 rounded-lg bg-[#161821] hover:bg-rose-500/25 text-rose-400 text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Delete</span>
              </button>
            </>
          )}

          {hasCopiedClip && onPasteClip && (
            <button
              type="button"
              onClick={onPasteClip}
              title="Paste Copied Clip / Effect at Playhead"
              className="min-h-[34px] px-2.5 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/45 text-purple-200 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>Paste at Playhead</span>
            </button>
          )}
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <span className="hidden md:inline text-[10px] text-zinc-500 mr-1">Pinch to zoom</span>
          <button
            type="button"
            aria-label="Zoom Out"
            onClick={() => onZoomChange(Math.max(24, zoom - 16))}
            className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <input
            type="range"
            min={24}
            max={200}
            value={zoom}
            onChange={(e) => onZoomChange(Number(e.target.value))}
            className="w-16 sm:w-24 studio-slider"
            aria-label="Timeline Zoom"
          />
          <button
            type="button"
            aria-label="Zoom In"
            onClick={() => onZoomChange(Math.min(200, zoom + 16))}
            className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Multi-Track Timeline Grid */}
      <div
        className={`flex flex-1 overflow-y-auto overflow-x-hidden relative transition-all ${
          compact
            ? 'min-h-[96px] max-h-[140px]'
            : 'min-h-[210px] sm:min-h-[260px] max-h-[340px]'
        }`}
      >
        {/* Left Sticky Track Header Column */}
        <div
          className={`${
            compact ? 'w-28 sm:w-36' : 'w-32 sm:w-48'
          } shrink-0 bg-[#0E0F14] border-r border-zinc-800/80 flex flex-col z-30`}
        >
          <div
            className={`${
              compact ? 'h-5' : 'h-7'
            } border-b border-zinc-800/80 px-2 flex items-center justify-between relative sticky top-0 bg-[#0E0F14] z-20`}
          >
            <span className="text-[10px] font-mono-tabular text-zinc-400">
              TRACKS · {project.tracks.length}
            </span>
            <button
              type="button"
              onClick={() => setShowAddTrackMenu((v) => !v)}
              title="Add Track Layer"
              className="px-1.5 py-0.5 rounded bg-purple-500/20 hover:bg-purple-500/35 text-purple-300 text-[10px] font-semibold cursor-pointer"
            >
              + Track
            </button>

            {showAddTrackMenu && (
              <div className="absolute top-7 left-1 z-50 w-44 rounded-xl bg-[#161821] border border-zinc-700 p-1 shadow-2xl space-y-0.5">
                {(
                  [
                    { kind: 'video', label: '+ Main Video' },
                    { kind: 'overlay', label: '+ Overlay / PIP' },
                    { kind: 'effect', label: '+ Effects Layer' },
                    { kind: 'filter', label: '+ Filters Layer' },
                    { kind: 'text', label: '+ Text Layer' },
                    { kind: 'sticker', label: '+ Stickers Layer' },
                    { kind: 'audio', label: '+ Audio Track' },
                    { kind: 'music', label: '+ Music Track' },
                    { kind: 'animation', label: '+ Animation Layer' },
                  ] as Array<{ kind: TrackKind; label: string }>
                ).map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    onClick={() => {
                      onAddTrack(item.kind);
                      setShowAddTrackMenu(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] text-zinc-200 hover:bg-cyan-500/20 hover:text-white cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {project.tracks.map((track, trackIdx) => {
            const canDeleteTrack =
              onDeleteTrack && !(track.kind === 'video' && mainVideoCount <= 1);
            return (
              <div
                key={track.id}
                className={`${
                  compact ? 'h-8' : 'h-11 sm:h-12'
                } px-1.5 sm:px-2 border-b border-zinc-800/50 flex items-center justify-between gap-1 shrink-0 group`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={`w-1.5 h-3.5 rounded-full shrink-0 ${trackBadgeColor(track.kind)}`} />
                  <span className="text-[11px] font-medium text-zinc-200 truncate">{track.label}</span>
                </div>
                <div className="flex items-center shrink-0">
                  {onReorderTrack && (
                    <div className="flex items-center">
                      <button
                        type="button"
                        disabled={trackIdx === 0}
                        onClick={() => onReorderTrack(track.id, 'up')}
                        className="w-4 h-6 rounded hover:bg-zinc-800 disabled:opacity-20 flex items-center justify-center text-zinc-500 hover:text-zinc-200 cursor-pointer"
                        title="Move Track Up"
                      >
                        <ChevronUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={trackIdx === project.tracks.length - 1}
                        onClick={() => onReorderTrack(track.id, 'down')}
                        className="w-4 h-6 rounded hover:bg-zinc-800 disabled:opacity-20 flex items-center justify-center text-zinc-500 hover:text-zinc-200 cursor-pointer"
                        title="Move Track Down"
                      >
                        <ChevronDown className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleTrackLock(track.id)}
                    className="w-5 sm:w-6 h-6 rounded hover:bg-zinc-800 flex items-center justify-center text-zinc-500 cursor-pointer"
                    title={track.locked ? 'Unlock Track' : 'Lock Track'}
                  >
                    {track.locked ? <Lock className="w-3 h-3 text-amber-400" /> : <Unlock className="w-3 h-3" />}
                  </button>
                  {(track.kind === 'audio' || track.kind === 'music' || track.kind === 'video' || track.kind === 'overlay') && (
                    <>
                      <button
                        type="button"
                        onClick={() => onToggleTrackSolo(track.id)}
                        className={`hidden sm:flex w-6 h-6 rounded hover:bg-zinc-800 items-center justify-center cursor-pointer ${
                          track.solo ? 'text-cyan-400' : 'text-zinc-500'
                        }`}
                        title="Solo Track"
                      >
                        <Headphones className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleTrackMute(track.id)}
                        className="w-5 sm:w-6 h-6 rounded hover:bg-zinc-800 flex items-center justify-center text-zinc-400 cursor-pointer"
                        title={track.muted ? 'Unmute Track' : 'Mute Track'}
                      >
                        {track.muted ? <VolumeX className="w-3 h-3 text-rose-400" /> : <Volume2 className="w-3 h-3" />}
                      </button>
                    </>
                  )}
                  {track.kind !== 'audio' && track.kind !== 'music' && (
                    <button
                      type="button"
                      onClick={() => onToggleTrackHidden(track.id)}
                      className="w-5 sm:w-6 h-6 rounded hover:bg-zinc-800 flex items-center justify-center text-zinc-400 cursor-pointer"
                      title={track.hidden ? 'Show Track' : 'Hide Track'}
                    >
                      {track.hidden ? <EyeOff className="w-3 h-3 text-rose-400" /> : <Eye className="w-3 h-3" />}
                    </button>
                  )}
                  {canDeleteTrack && (
                    <button
                      type="button"
                      onClick={() => {
                        const hasClips = project.clips.some((c) => c.trackId === track.id);
                        if (hasClips) {
                          setTrackToConfirmDelete(track);
                        } else {
                          onDeleteTrack(track.id);
                        }
                      }}
                      className="w-6 h-6 rounded hover:bg-rose-500/20 flex items-center justify-center text-zinc-500 hover:text-rose-400 cursor-pointer"
                      title="Delete Track"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Center-Fixed White Playhead Viewport + Horizontally Scrollable Tracks */}
        <div className="flex-1 relative overflow-hidden bg-[#07080B]">
          <div
            ref={scrollRef}
            onScroll={handleViewportScroll}
            onPointerDown={handleViewportPointerDown}
            onPointerMove={handleViewportPointerMove}
            onPointerUp={handleViewportPointerUp}
            onPointerCancel={handleViewportPointerUp}
            onWheel={handleViewportWheel}
            className="w-full h-full overflow-x-auto overflow-y-hidden no-scrollbar touch-pan-y cursor-grab active:cursor-grabbing"
          >
            {/* 50% left/right horizontal centering gutters so scrollLeft = currentTime * zoom aligns directly with center white playhead */}
            <div style={{ display: 'flex', minHeight: '100%', width: 'max-content' }}>
              <div style={{ width: '50%', minWidth: '50vw' }} className="shrink-0 pointer-events-none" />

              <div style={{ width: timelineWidth }} className="relative min-h-full shrink-0">
                {/* Time Ruler */}
                <div
                  className={`${
                    compact ? 'h-5' : 'h-7'
                  } border-b border-zinc-800/80 relative bg-[#0E0F14] sticky top-0 z-10`}
                >
                  {ticks.map((sec) => (
                    <div
                      key={sec}
                      style={{ left: sec * zoom }}
                      className="absolute top-0 bottom-0 border-l border-zinc-700/70 pl-1 flex items-center text-[10px] font-mono-tabular text-zinc-400 pointer-events-none"
                    >
                      {formatTimecode(sec, project.fps).slice(0, 5)}
                    </div>
                  ))}
                </div>

                {/* Track Rows */}
                {project.tracks.map((track) => {
                  const clips = project.clips.filter((c) => c.trackId === track.id);
                  return (
                    <div
                      key={track.id}
                      className={`${compact ? 'h-8' : 'h-11 sm:h-12'} border-b border-zinc-800/40 relative ${
                        track.hidden ? 'opacity-45' : ''
                      }`}
                    >
                      {clips.map((clip) => {
                        const asset = clip.assetId
                          ? project.assets[clip.assetId]
                          : clip.effectLayer?.effectPhotoAssetId
                          ? project.assets[clip.effectLayer.effectPhotoAssetId]
                          : undefined;
                        return (
                          <TimelineClipCard
                            key={clip.id}
                            clip={clip}
                            track={track}
                            asset={asset}
                            zoom={zoom}
                            isSelected={clip.id === selectedClipId}
                            onClipPointerDown={handleClipPointerDown}
                            onClipPointerMove={handleClipPointerMove}
                            onClipPointerUp={handleClipPointerUp}
                            onSelectClip={onSelectClip}
                          />
                        );
                      })}

                      {/* InShot-style inline + button at end of Main Video track */}
                      {track.kind === 'video' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddMediaClick();
                          }}
                          style={{ left: mainVideoEnd * zoom + 8 }}
                          title="Add Clip to Main Video"
                          className="absolute top-1.5 bottom-1.5 w-8 rounded-lg bg-white/95 hover:bg-white text-zinc-950 flex items-center justify-center shadow cursor-pointer z-10"
                        >
                          <Plus className="w-4 h-4 stroke-[2.5]" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div style={{ width: '50%', minWidth: '50vw' }} className="shrink-0 pointer-events-none" />
            </div>
          </div>

          {/* FIXED VERTICAL WHITE PLAYHEAD (InShot signature center needle) */}
          <div
            style={{ left: '50%', transform: 'translateX(-50%)' }}
            className="absolute top-0 bottom-0 w-[2px] bg-white z-40 pointer-events-none shadow-[0_0_10px_rgba(255,255,255,0.85)]"
          >
            <div className="w-3 h-3 -ml-[5px] bg-white rotate-45 -mt-1.5 rounded-[2px] shadow" />
          </div>
        </div>
      </div>

      {/* Confirm Track Delete Modal (prevents accidental track deletion when track holds clips) */}
      {trackToConfirmDelete && onDeleteTrack && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setTrackToConfirmDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl bg-[#13141C] border border-zinc-700 p-4 space-y-3 shadow-2xl"
          >
            <h4 className="text-sm font-bold text-white">Delete "{trackToConfirmDelete.label}"?</h4>
            <p className="text-xs text-zinc-400">
              This track currently contains clips. Deleting it will remove all clips on this track (you can still Undo).
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTrackToConfirmDelete(null)}
                className="min-h-[38px] px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteTrack(trackToConfirmDelete.id);
                  setTrackToConfirmDelete(null);
                }}
                className="min-h-[38px] px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
              >
                Delete Track
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
