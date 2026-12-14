import React, { useRef, useState } from 'react';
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
  Play,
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
import { Project, TimelineClip, Track, TrackKind } from '../types/editor';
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
  onAddTrack: (kind: TrackKind) => void;
  onAddMediaClick: () => void;
  onDropFiles: (files: FileList) => void;
  justSplitClipId?: string | null;
  hasCopiedEffects?: boolean;
  compact?: boolean;
  onOpenAnimation?: (clipId: string) => void;
  onCopyEffects?: (clipId: string) => void;
  onPasteEffects?: (clipId: string) => void;
}

type DragMode =
  | { kind: 'scrub'; startX: number }
  | { kind: 'move'; clipId: string; startX: number; origStart: number }
  | { kind: 'trim-left'; clipId: string; startX: number }
  | { kind: 'trim-right'; clipId: string; startX: number };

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
  onAddTrack,
  onAddMediaClick,
  onDropFiles,
  justSplitClipId,
  hasCopiedEffects,
  compact = false,
  onOpenAnimation,
  onCopyEffects,
  onPasteEffects,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragMode | null>(null);
  const lastTrimDeltaRef = useRef(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showAddTrackMenu, setShowAddTrackMenu] = useState(false);

  const totalDuration = Math.max(12, getProjectDuration(project) + 4);
  const timelineWidth = Math.max(600, Math.ceil(totalDuration * zoom));

  const selectedClip = project.clips.find((c) => c.id === selectedClipId);

  const getTimeFromClientX = (clientX: number): number => {
    const container = scrollRef.current;
    if (!container) return 0;
    const rect = container.getBoundingClientRect();
    const x = clientX - rect.left + container.scrollLeft;
    return Math.max(0, Math.min(totalDuration, x / zoom));
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { kind: 'scrub', startX: e.clientX };
    onSeek(getTimeFromClientX(e.clientX));
  };

  const handleRulerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.kind === 'scrub') {
      onSeek(getTimeFromClientX(e.clientX));
    }
  };

  const handleRulerPointerUp = () => {
    dragRef.current = null;
  };

  const snapTime = (rawTime: number, excludeClipId: string): number => {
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
  };

  const handleClipPointerDown = (
    e: React.PointerEvent,
    clip: TimelineClip,
    track: Track,
    mode: 'move' | 'trim-left' | 'trim-right'
  ) => {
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
  };

  const handleClipPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || d.kind === 'scrub') return;
    const dx = e.clientX - d.startX;
    const dt = dx / zoom;

    if (d.kind === 'move') {
      const snapped = snapTime(d.origStart + dt, d.clipId);
      onMoveClip(d.clipId, snapped, false);
    } else if (d.kind === 'trim-left') {
      const stepDelta = dt - lastTrimDeltaRef.current;
      if (Math.abs(stepDelta) >= 0.02) {
        lastTrimDeltaRef.current = dt;
        onTrimClip(d.clipId, 'left', stepDelta, false);
      }
    } else if (d.kind === 'trim-right') {
      const stepDelta = dt - lastTrimDeltaRef.current;
      if (Math.abs(stepDelta) >= 0.02) {
        lastTrimDeltaRef.current = dt;
        onTrimClip(d.clipId, 'right', stepDelta, false);
      }
    }
  };

  const handleClipPointerUp = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || d.kind === 'scrub') return;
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
  };

  const tickInterval = zoom >= 90 ? 1 : zoom >= 45 ? 2 : 5;
  const ticks: number[] = [];
  for (let s = 0; s <= totalDuration; s += tickInterval) {
    ticks.push(s);
  }

  const trackColorStyle = (track: Track): string => {
    switch (track.kind) {
      case 'video':
        return 'bg-zinc-900/90 border-zinc-700';
      case 'overlay':
        return 'bg-blue-950/60 border-blue-600/70';
      case 'text':
        return 'bg-purple-950/60 border-purple-600/70';
      case 'effect':
        return 'bg-gradient-to-r from-purple-950/80 to-blue-950/80 border-blue-500/75';
      case 'audio':
        return 'bg-indigo-950/60 border-indigo-600/70';
    }
  };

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
      {/* Timeline Action & Zoom Header */}
      <div
        className={`${
          compact ? 'h-9' : 'h-11'
        } px-2 sm:px-4 border-b border-zinc-800/80 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar bg-[#0E0F14] transition-all`}
      >
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onAddMediaClick}
            className="min-h-[36px] px-3 rounded-lg bg-gradient-to-r from-purple-500 to-blue-500 hover:brightness-110 text-white font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Media</span>
          </button>

          {selectedClip && (
            <>
              <div className="w-px h-5 bg-zinc-800 mx-1" />
              <button
                type="button"
                onClick={() => onSplitClip(selectedClip.id)}
                title="Split at Playhead"
                className="min-h-[36px] px-2.5 rounded-lg bg-[#161821] hover:bg-zinc-800 text-zinc-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Scissors className="w-3.5 h-3.5 text-purple-400" />
                <span>Split</span>
              </button>
              {(selectedClip.type === 'video' || selectedClip.type === 'image') && onOpenAnimation && (
                <button
                  type="button"
                  onClick={() => onOpenAnimation(selectedClip.id)}
                  title="Animate Selected / Split Clip"
                  className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    justSplitClipId === selectedClip.id
                      ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white ring-2 ring-purple-400 shadow-[0_0_14px_rgba(139,92,246,0.6)] animate-pulse'
                      : 'bg-purple-600/20 hover:bg-purple-600/35 border border-purple-500/40 text-purple-200'
                  }`}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Animation</span>
                </button>
              )}
              {(selectedClip.type === 'video' || selectedClip.type === 'image') && onCopyEffects && (
                <button
                  type="button"
                  onClick={() => onCopyEffects(selectedClip.id)}
                  title="Copy Effects, Glow & Animation"
                  className="min-h-[36px] px-2.5 rounded-lg bg-[#161821] hover:bg-zinc-800 text-zinc-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5 text-blue-400" />
                  <span className="hidden sm:inline">Copy FX</span>
                </button>
              )}
              {(selectedClip.type === 'video' || selectedClip.type === 'image') &&
                hasCopiedEffects &&
                onPasteEffects && (
                  <button
                    type="button"
                    onClick={() => onPasteEffects(selectedClip.id)}
                    title="Paste Copied FX"
                    className="min-h-[36px] px-2.5 rounded-lg bg-blue-600/25 hover:bg-blue-600/40 border border-blue-500/45 text-blue-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>Paste FX</span>
                  </button>
                )}
              <button
                type="button"
                onClick={() => onDuplicateClip(selectedClip.id)}
                title="Duplicate Clip"
                className="min-h-[36px] px-2.5 rounded-lg bg-[#161821] hover:bg-zinc-800 text-zinc-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Duplicate</span>
              </button>
              {(selectedClip.type === 'video' || selectedClip.type === 'image') && (
                <button
                  type="button"
                  onClick={() => onMergeNextClip(selectedClip.id)}
                  title="Merge with Next Clip"
                  className="min-h-[36px] px-2.5 rounded-lg bg-[#161821] hover:bg-zinc-800 text-zinc-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Merge className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Merge</span>
                </button>
              )}
              {selectedClip.type === 'video' && (
                <>
                  <button
                    type="button"
                    onClick={() => onFreezeFrame(selectedClip.id)}
                    title="Freeze Frame at Playhead"
                    className="min-h-[36px] px-2.5 rounded-lg bg-[#161821] hover:bg-zinc-800 text-zinc-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-blue-400" />
                    <span className="hidden sm:inline">Freeze</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleReverse(selectedClip.id)}
                    title="Reverse Clip Playback"
                    className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedClip.reversed
                        ? 'bg-purple-500/20 border border-purple-500/50 text-purple-300'
                        : 'bg-[#161821] hover:bg-zinc-800 text-zinc-200'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Reverse</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onExtractAudio(selectedClip.id)}
                    title="Extract Audio"
                    className="min-h-[36px] px-2.5 rounded-lg bg-[#161821] hover:bg-zinc-800 text-zinc-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileAudio className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="hidden sm:inline">Audio</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onDeleteClip(selectedClip.id)}
                title="Delete Clip"
                className="min-h-[36px] px-2.5 rounded-lg bg-[#161821] hover:bg-rose-500/20 text-rose-400 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Delete</span>
              </button>
            </>
          )}
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-label="Zoom Out"
            onClick={() => onZoomChange(Math.max(28, zoom - 16))}
            className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <input
            type="range"
            min={28}
            max={180}
            value={zoom}
            onChange={(e) => onZoomChange(Number(e.target.value))}
            className="w-16 sm:w-24 studio-slider"
            aria-label="Timeline Zoom"
          />
          <button
            type="button"
            aria-label="Zoom In"
            onClick={() => onZoomChange(Math.min(180, zoom + 16))}
            className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Multi-Track Scrollable Grid (Unlimited vertical track scrolling) */}
      <div
        className={`flex flex-1 overflow-y-auto overflow-x-hidden transition-all ${
          compact
            ? 'min-h-[76px] max-h-[116px]'
            : 'min-h-[172px] sm:min-h-[220px] max-h-[290px]'
        }`}
      >
        {/* Left Sticky Track Controls */}
        <div
          className={`${
            compact ? 'w-24 sm:w-32' : 'w-28 sm:w-40'
          } shrink-0 bg-[#0E0F14] border-r border-zinc-800/80 flex flex-col`}
        >
          <div
            className={`${
              compact ? 'h-5' : 'h-6 sm:h-7'
            } border-b border-zinc-800/80 px-2 flex items-center justify-between relative`}
          >
            <span className="text-[10px] font-mono-tabular text-zinc-500">TRACKS ({project.tracks.length})</span>
            <button
              type="button"
              onClick={() => setShowAddTrackMenu((v) => !v)}
              title="Add New Unlimited Track"
              className="px-1.5 py-0.5 rounded bg-purple-500/20 hover:bg-purple-500/35 text-purple-300 text-[10px] font-semibold cursor-pointer"
            >
              + Track
            </button>

            {showAddTrackMenu && (
              <div className="absolute top-7 left-1 z-40 w-36 rounded-xl bg-[#161821] border border-zinc-700 p-1 shadow-2xl space-y-0.5">
                {(
                  [
                    { kind: 'video', label: '+ Video Track' },
                    { kind: 'effect', label: '+ Effects Layer' },
                    { kind: 'overlay', label: '+ Overlay / PiP' },
                    { kind: 'text', label: '+ Text / Caption' },
                    { kind: 'audio', label: '+ Audio Track' },
                  ] as Array<{ kind: TrackKind; label: string }>
                ).map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    onClick={() => {
                      onAddTrack(item.kind);
                      setShowAddTrackMenu(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] text-zinc-200 hover:bg-purple-500/25 hover:text-white cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {project.tracks.map((track, trackIdx) => (
            <div
              key={track.id}
              className={`${
                compact ? 'h-7 sm:h-8' : 'h-9 sm:h-12'
              } px-1.5 sm:px-2 border-b border-zinc-800/50 flex items-center justify-between gap-1 shrink-0`}
            >
              <span className="text-[11px] font-medium text-zinc-300 truncate">{track.label}</span>
              <div className="flex items-center shrink-0">
                {onReorderTrack && (
                  <>
                    <button
                      type="button"
                      disabled={trackIdx === 0}
                      onClick={() => onReorderTrack(track.id, 'up')}
                      className="w-4 h-5 rounded hover:bg-zinc-800 disabled:opacity-25 flex items-center justify-center text-zinc-500 hover:text-zinc-200 cursor-pointer"
                      title="Move Layer Up (Front)"
                    >
                      <ChevronUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={trackIdx === project.tracks.length - 1}
                      onClick={() => onReorderTrack(track.id, 'down')}
                      className="w-4 h-5 rounded hover:bg-zinc-800 disabled:opacity-25 flex items-center justify-center text-zinc-500 hover:text-zinc-200 cursor-pointer"
                      title="Move Layer Down (Behind)"
                    >
                      <ChevronDown className="w-3 h-3" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => onToggleTrackLock(track.id)}
                  className="w-5 h-5 rounded hover:bg-zinc-800 flex items-center justify-center text-zinc-500 cursor-pointer"
                  title={track.locked ? 'Unlock Track' : 'Lock Track'}
                >
                  {track.locked ? <Lock className="w-3 h-3 text-amber-400" /> : <Unlock className="w-3 h-3" />}
                </button>
                {track.kind === 'audio' || track.kind === 'video' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onToggleTrackSolo(track.id)}
                      className={`w-5 h-5 rounded hover:bg-zinc-800 flex items-center justify-center cursor-pointer ${
                        track.solo ? 'text-blue-400' : 'text-zinc-500'
                      }`}
                      title="Solo Track"
                    >
                      <Headphones className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleTrackMute(track.id)}
                      className="w-5 h-5 rounded hover:bg-zinc-800 flex items-center justify-center text-zinc-400 cursor-pointer"
                      title={track.muted ? 'Unmute Track' : 'Mute Track'}
                    >
                      {track.muted ? <VolumeX className="w-3 h-3 text-rose-400" /> : <Volume2 className="w-3 h-3" />}
                    </button>
                  </>
                ) : null}
                {track.kind !== 'audio' && (
                  <button
                    type="button"
                    onClick={() => onToggleTrackHidden(track.id)}
                    className="w-5 h-5 rounded hover:bg-zinc-800 flex items-center justify-center text-zinc-400 cursor-pointer"
                    title={track.hidden ? 'Show Track' : 'Hide Track'}
                  >
                    {track.hidden ? <EyeOff className="w-3 h-3 text-rose-400" /> : <Eye className="w-3 h-3" />}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Scrollable Time Ruler + Tracks */}
        <div
          ref={scrollRef}
          onClick={() => onSelectClip(null)}
          className="flex-1 overflow-x-auto overflow-y-hidden relative bg-[#07080B]"
        >
          <div style={{ width: timelineWidth }} className="relative min-h-full">
            {/* Time Ruler (Scrubbable) */}
            <div
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              onPointerUp={handleRulerPointerUp}
              onPointerCancel={handleRulerPointerUp}
              className={`${
                compact ? 'h-5' : 'h-6 sm:h-7'
              } border-b border-zinc-800/80 relative cursor-ew-resize bg-[#0E0F14] touch-none`}
            >
              {ticks.map((sec) => (
                <div
                  key={sec}
                  style={{ left: sec * zoom }}
                  className="absolute top-0 bottom-0 border-l border-zinc-700/70 pl-1 flex items-center text-[10px] font-mono-tabular text-zinc-400 pointer-events-none"
                >
                  {formatTimecode(sec).slice(0, 5)}
                </div>
              ))}
            </div>

            {/* Track Rows */}
            {project.tracks.map((track) => {
              const clips = project.clips.filter((c) => c.trackId === track.id);
              return (
                <div
                  key={track.id}
                  className={`${compact ? 'h-7 sm:h-8' : 'h-9 sm:h-12'} border-b border-zinc-800/40 relative`}
                >
                  {clips.map((clip) => {
                    const left = clip.startTime * zoom;
                    const width = Math.max(24, clip.duration * zoom);
                    const isSelected = clip.id === selectedClipId;
                    const asset = clip.assetId ? project.assets[clip.assetId] : undefined;

                    return (
                      <div
                        key={clip.id}
                        style={{ left, width }}
                        onPointerDown={(e) => handleClipPointerDown(e, clip, track, 'move')}
                        onPointerMove={handleClipPointerMove}
                        onPointerUp={handleClipPointerUp}
                        onPointerCancel={handleClipPointerUp}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectClip(clip.id);
                        }}
                        className={`absolute top-1 bottom-1 rounded-lg border overflow-hidden touch-none transition-shadow ${
                          track.locked ? 'cursor-not-allowed opacity-75' : 'cursor-grab active:cursor-grabbing'
                        } ${trackColorStyle(track)} ${
                          isSelected
                            ? 'ring-2 ring-purple-500 shadow-[0_0_12px_rgba(139,92,246,0.4)] z-10'
                            : 'hover:border-zinc-500'
                        }`}
                      >
                        {/* Filmstrip thumbnails */}
                        {asset?.thumbnails && asset.thumbnails.length > 0 && (
                          <div className="absolute inset-0 flex opacity-45 pointer-events-none">
                            {asset.thumbnails.map((thumb, i) => (
                              <img
                                key={i}
                                src={thumb}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="h-full flex-1 object-cover min-w-0"
                              />
                            ))}
                          </div>
                        )}

                        {/* Audio Waveform bars & Beat Markers */}
                        {clip.type === 'audio' && asset?.waveform && (
                          <div className="absolute inset-0 flex items-center gap-[1px] px-1 opacity-75 pointer-events-none">
                            {asset.waveform.slice(0, Math.max(8, Math.floor(width / 4))).map((pk, idx) => (
                              <div
                                key={idx}
                                style={{ height: `${Math.max(15, pk * 85)}%` }}
                                className="flex-1 bg-gradient-to-t from-blue-500 to-purple-400 rounded-full"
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

                        {/* Clip Label & Status Badges */}
                        <div className="relative z-10 px-2.5 h-full flex items-center justify-between gap-1 pointer-events-none">
                          <span className="text-[11px] font-medium text-white drop-shadow truncate">
                            {clip.type === 'text'
                              ? clip.textStyle?.text || clip.name
                              : clip.type === 'sticker' && clip.stickerEmoji
                              ? `${clip.stickerEmoji} ${clip.name}`
                              : clip.name}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {(clip.type === 'effect' || (clip.stackedEffects && clip.stackedEffects.length > 0)) && (
                              <span className="text-[9px] font-mono-tabular px-1 rounded bg-blue-600/80 text-white">
                                {clip.type === 'effect'
                                  ? clip.laser?.enabled
                                    ? 'LASER'
                                    : clip.effectLayer?.filterId && clip.effectLayer.filterId !== 'none'
                                    ? 'FLT'
                                    : 'FX'
                                  : `+${clip.stackedEffects?.length} FX`}
                              </span>
                            )}
                            {clip.clipAnimation &&
                              (clip.clipAnimation.in.presetId !== 'none' ||
                                clip.clipAnimation.out.presetId !== 'none' ||
                                clip.clipAnimation.combo.presetId !== 'none' ||
                                clip.clipAnimation.custom.presetId !== 'none') && (
                                <span className="text-[9px] font-mono-tabular px-1 rounded bg-purple-600/80 text-white">
                                  ANIM
                                </span>
                              )}
                            {clip.bgRemover?.enabled && (
                              <span className="text-[9px] font-mono-tabular px-1 rounded bg-emerald-600/80 text-white">
                                CUT
                              </span>
                            )}
                            {clip.glow?.enabled && (
                              <Sparkles className="w-3 h-3 text-purple-300" />
                            )}
                            {clip.reversed && (
                              <span className="text-[9px] font-mono-tabular px-1 rounded bg-purple-600/80 text-white">
                                REV
                              </span>
                            )}
                            {clip.speed !== 1 && (
                              <span className="text-[10px] font-mono-tabular text-blue-300">
                                {clip.speed}x
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Keyframe diamonds (Transform & Effect Intensity) */}
                        {clip.keyframes.map((kf) => (
                          <div
                            key={kf.id}
                            style={{ left: Math.max(4, Math.min(width - 8, kf.time * zoom)) }}
                            className="absolute bottom-1 w-2 h-2 bg-amber-400 rotate-45 pointer-events-none z-20"
                          />
                        ))}
                        {(clip.effectLayer?.intensityKeyframes ?? clip.effectIntensityKeyframes ?? []).map((ekf) => (
                          <div
                            key={ekf.id}
                            style={{ left: Math.max(4, Math.min(width - 8, ekf.time * zoom)) }}
                            className="absolute bottom-1 w-2 h-2 bg-blue-400 rotate-45 pointer-events-none z-20"
                          />
                        ))}

                        {/* Left Trim Handle */}
                        {isSelected && !track.locked && (
                          <div
                            onPointerDown={(e) => handleClipPointerDown(e, clip, track, 'trim-left')}
                            onPointerMove={handleClipPointerMove}
                            onPointerUp={handleClipPointerUp}
                            onPointerCancel={handleClipPointerUp}
                            className="absolute left-0 top-0 bottom-0 w-3.5 bg-gradient-to-b from-purple-500 to-blue-500 flex items-center justify-center cursor-ew-resize z-30 touch-none"
                          >
                            <div className="w-0.5 h-4 bg-white rounded-full" />
                          </div>
                        )}

                        {/* Right Trim Handle */}
                        {isSelected && !track.locked && (
                          <div
                            onPointerDown={(e) => handleClipPointerDown(e, clip, track, 'trim-right')}
                            onPointerMove={handleClipPointerMove}
                            onPointerUp={handleClipPointerUp}
                            onPointerCancel={handleClipPointerUp}
                            className="absolute right-0 top-0 bottom-0 w-3.5 bg-gradient-to-b from-purple-500 to-blue-500 flex items-center justify-center cursor-ew-resize z-30 touch-none"
                          >
                            <div className="w-0.5 h-4 bg-white rounded-full" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Playhead Needle */}
            <div
              style={{ left: currentTime * zoom }}
              className="absolute top-0 bottom-0 w-0.5 bg-white z-30 pointer-events-none shadow-[0_0_10px_rgba(139,92,246,0.85)]"
            >
              <div className="w-3 h-3 -ml-[5px] bg-gradient-to-br from-purple-500 to-blue-500 rounded-b-sm" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
