import React, { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ScanFace,
  Sparkles,
  Sticker,
  Target,
  Trash2,
  Type,
  Wand2,
} from 'lucide-react';
import { trackSubjectFull, uid } from '../../services/mediaProcessor';
import { mediaPool } from '../../services/storage';
import {
  Keyframe,
  Project,
  TimelineClip,
  TrackingAccuracy,
  TrackingDirection,
  TrackingKeyframe,
  TrackingTrack,
} from '../../types/editor';

interface MotionTrackingPanelProps {
  project: Project;
  selectedClip: TimelineClip | null;
  currentTime: number;
  onSelectClip: (clipId: string) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
  onAddTrackedText: (text: string, points: TrackingKeyframe[], startTime: number, duration: number) => void;
  onAddTrackedSticker: (stickerId: string, emoji: string | undefined, points: TrackingKeyframe[], startTime: number, duration: number) => void;
  onSeek: (time: number) => void;
}

const TRACK_COLORS = ['#A855F7', '#38BDF8', '#22C55E', '#F59E0B', '#EC4899'];

function buildKeyframesFromTrack(
  points: TrackingKeyframe[],
  baseScale: number,
  baseRotation: number,
  baseOpacity: number
): Keyframe[] {
  return points.map((pt) => ({
    id: uid('kf'),
    time: pt.time,
    x: pt.x,
    y: pt.y,
    scale: Number((baseScale * pt.scale).toFixed(2)),
    rotation: Number((baseRotation + pt.rotation).toFixed(1)),
    opacity: baseOpacity,
    easing: 'linear',
  }));
}

export const MotionTrackingPanel: React.FC<MotionTrackingPanelProps> = ({
  project,
  selectedClip,
  currentTime,
  onSelectClip,
  onUpdateClip,
  onAddTrackedText,
  onAddTrackedSticker,
  onSeek,
}) => {
  const videoClips = project.clips.filter((c) => c.type === 'video' && Boolean(c.assetId));
  const sourceClip =
    selectedClip && selectedClip.type === 'video' && selectedClip.assetId
      ? selectedClip
      : videoClips[0] ?? null;

  const [mode, setMode] = useState<'object' | 'face' | 'subject'>('object');
  const [accuracy, setAccuracy] = useState<TrackingAccuracy>('balanced');
  const [direction, setDirection] = useState<TrackingDirection>('forward');
  const [trackingState, setTrackingState] = useState<'idle' | 'running' | 'paused'>('idle');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [newTextLabel, setNewTextLabel] = useState('TARGET');
  const [selectedPointIdx, setSelectedPointIdx] = useState(0);
  const runTokenRef = useRef(0);

  // Sync local anchor with preview canvas clicks/drags on sourceClip
  const activeTrack: TrackingTrack | undefined =
    sourceClip?.trackingTracks?.find((t) => t.id === sourceClip.activeTrackId) ??
    sourceClip?.trackingTracks?.[0];

  const anchorX = sourceClip?.trackSubjectBox?.x ?? activeTrack?.anchorX ?? 0;
  const anchorY = sourceClip?.trackSubjectBox?.y ?? activeTrack?.anchorY ?? 0;
  const boxSize = sourceClip?.trackSubjectBox?.w ?? activeTrack?.boxSize ?? 0.22;

  useEffect(() => {
    setSelectedPointIdx(0);
    setTrackingState('idle');
  }, [sourceClip?.id]);

  if (!sourceClip) {
    return (
      <p className="text-xs text-zinc-400">
        Add a video clip to the timeline first to run Object, Face, or Subject Motion Tracking.
      </p>
    );
  }

  const tracks = sourceClip.trackingTracks ?? [];
  const points = activeTrack?.points ?? sourceClip.trackingPoints ?? [];
  const textClips = project.clips.filter((c) => c.type === 'text');
  const stickerClips = project.clips.filter((c) => c.type === 'sticker');
  const trackedGlow = sourceClip.trackedGlow ?? {
    enabled: false,
    color: '#8B5CF6',
    intensity: 110,
    radius: 56,
    points,
  };

  const setTargetAnchor = (nx: number, ny: number, nextBoxSize = boxSize) => {
    const clampedX = Number(Math.max(-0.92, Math.min(0.92, nx)).toFixed(3));
    const clampedY = Number(Math.max(-0.92, Math.min(0.92, ny)).toFixed(3));
    onUpdateClip(sourceClip.id, (c) => {
      const box = { x: clampedX, y: clampedY, w: nextBoxSize, h: nextBoxSize };
      const curTracks = c.trackingTracks ?? [];
      const curId = c.activeTrackId ?? curTracks[0]?.id;
      const nextTracks = curTracks.map((t) =>
        t.id === curId ? { ...t, anchorX: clampedX, anchorY: clampedY, boxSize: nextBoxSize } : t
      );
      return {
        ...c,
        trackSubjectBox: box,
        trackingTracks: nextTracks.length > 0 ? nextTracks : c.trackingTracks,
      };
    });
  };

  const handleAddTrackTarget = () => {
    const nextIdx = tracks.length + 1;
    const newTrack: TrackingTrack = {
      id: uid('track_tgt'),
      name: `Target ${nextIdx}`,
      color: TRACK_COLORS[(nextIdx - 1) % TRACK_COLORS.length],
      accuracy,
      direction,
      boxSize: 0.22,
      anchorX: 0,
      anchorY: 0,
      points: [],
    };
    onUpdateClip(
      sourceClip.id,
      (c) => {
        const baseTracks =
          (c.trackingTracks && c.trackingTracks.length > 0)
            ? c.trackingTracks
            : [
                {
                  id: c.activeTrackId || uid('track_tgt'),
                  name: 'Target 1',
                  color: TRACK_COLORS[0],
                  accuracy,
                  direction,
                  boxSize: c.trackSubjectBox?.w ?? 0.22,
                  anchorX: c.trackSubjectBox?.x ?? 0,
                  anchorY: c.trackSubjectBox?.y ?? 0,
                  points: c.trackingPoints ?? [],
                },
              ];
        return {
          ...c,
          trackingTracks: [...baseTracks, newTrack],
          activeTrackId: newTrack.id,
          trackSubjectBox: { x: 0, y: 0, w: 0.22, h: 0.22 },
          trackingPoints: [],
        };
      },
      true
    );
    setStatusMsg(`Added ${newTrack.name}. Tap video preview to position crosshair.`);
  };

  const handleSwitchTrack = (tr: TrackingTrack) => {
    onUpdateClip(
      sourceClip.id,
      (c) => ({
        ...c,
        activeTrackId: tr.id,
        trackSubjectBox: { x: tr.anchorX, y: tr.anchorY, w: tr.boxSize, h: tr.boxSize },
        trackingPoints: tr.points,
      }),
      false
    );
  };

  const handleDeleteTrack = (trackId: string) => {
    if (tracks.length <= 1) return;
    const remaining = tracks.filter((t) => t.id !== trackId);
    const nextActive = remaining[0];
    onUpdateClip(
      sourceClip.id,
      (c) => ({
        ...c,
        trackingTracks: remaining,
        activeTrackId: nextActive?.id,
        trackSubjectBox: nextActive
          ? { x: nextActive.anchorX, y: nextActive.anchorY, w: nextActive.boxSize, h: nextActive.boxSize }
          : undefined,
        trackingPoints: nextActive?.points ?? [],
      }),
      true
    );
  };

  const handleRunTrack = async () => {
    if (!sourceClip.assetId) return;
    const token = ++runTokenRef.current;
    setTrackingState('running');
    setStatusMsg(`Analyzing frames (${accuracy} · ${direction})...`);
    try {
      const asset = project.assets[sourceClip.assetId];
      const url = await mediaPool.resolveAssetUrl(sourceClip.assetId, asset?.staticUrl);
      if (!url) throw new Error('Video source missing');

      const result = await trackSubjectFull(url, sourceClip.duration, {
        mode,
        initNormX: anchorX,
        initNormY: anchorY,
        boxSize,
      });

      if (runTokenRef.current !== token) return;

      const rawPts = result.points;
      const trackedPoints: TrackingKeyframe[] =
        direction === 'backward' ? [...rawPts].reverse() : rawPts;
      setSelectedPointIdx(0);

      onUpdateClip(
        sourceClip.id,
        (c) => {
          const curId = activeTrack?.id ?? c.activeTrackId ?? uid('track_tgt');
          const curTracks =
            c.trackingTracks && c.trackingTracks.length > 0
              ? c.trackingTracks
              : [
                  {
                    id: curId,
                    name: 'Target 1',
                    color: TRACK_COLORS[0],
                    accuracy,
                    direction,
                    boxSize,
                    anchorX,
                    anchorY,
                    points: trackedPoints,
                  },
                ];
          const updatedTracks = curTracks.map((t) =>
            t.id === curId
              ? {
                  ...t,
                  accuracy,
                  direction,
                  boxSize,
                  anchorX,
                  anchorY,
                  points: trackedPoints,
                }
              : t
          );
          return {
            ...c,
            activeTrackId: curId,
            trackingTracks: updatedTracks,
            trackSubjectBox: { x: anchorX, y: anchorY, w: boxSize, h: boxSize },
            trackingPoints: trackedPoints,
            trackedGlow: c.trackedGlow?.enabled
              ? { ...c.trackedGlow, points: trackedPoints }
              : c.trackedGlow,
          };
        },
        true
      );

      setTrackingState('idle');
      setStatusMsg(
        `Tracked ${trackedPoints.length} frames (${
          mode === 'face'
            ? result.usedFaceApi
              ? 'FaceDetector AI'
              : 'Face Saliency'
            : mode === 'subject'
            ? 'Moving Subject'
            : 'Object Lock'
        }).`
      );
    } catch {
      if (runTokenRef.current === token) {
        setTrackingState('idle');
        setStatusMsg('Unable to scan video frames for tracking.');
      }
    }
  };

  const handlePauseTrack = () => {
    runTokenRef.current++;
    setTrackingState('paused');
    setStatusMsg('Tracking paused. Adjust crosshair or Resume.');
  };

  const handleResetTrack = () => {
    runTokenRef.current++;
    setTrackingState('idle');
    setSelectedPointIdx(0);
    onUpdateClip(
      sourceClip.id,
      (c) => ({
        ...c,
        trackingPoints: [],
        trackingTracks: (c.trackingTracks ?? []).map((t) =>
          t.id === (activeTrack?.id ?? c.activeTrackId) ? { ...t, points: [] } : t
        ),
        trackedGlow: c.trackedGlow ? { ...c.trackedGlow, enabled: false, points: [] } : c.trackedGlow,
      }),
      true
    );
    setStatusMsg('Tracking path reset.');
  };

  const attachExistingOverlay = (clipId: string) => {
    if (points.length === 0) return;
    onUpdateClip(
      clipId,
      (c) => ({
        ...c,
        startTime: sourceClip.startTime,
        duration: Math.max(c.duration, Math.min(sourceClip.duration, c.duration)),
        keyframes: buildKeyframesFromTrack(points, c.transform.scale, c.transform.rotation, c.opacity),
      }),
      true
    );
    onSelectClip(clipId);
    setStatusMsg('Attached tracking path keyframes to overlay.');
  };

  const updateTrackedGlow = (patch: Partial<typeof trackedGlow>, commit = false) => {
    onUpdateClip(
      sourceClip.id,
      (c) => ({
        ...c,
        trackedGlow: {
          enabled: c.trackedGlow?.enabled ?? false,
          color: c.trackedGlow?.color ?? '#8B5CF6',
          intensity: c.trackedGlow?.intensity ?? 110,
          radius: c.trackedGlow?.radius ?? 56,
          points: c.trackingPoints ?? [],
          ...patch,
        },
      }),
      commit
    );
  };

  const activePoint = points[Math.min(selectedPointIdx, Math.max(0, points.length - 1))];

  const updatePoint = (idx: number, patch: Partial<TrackingKeyframe>) => {
    if (!points[idx]) return;
    const nextPts = points.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    onUpdateClip(
      sourceClip.id,
      (c) => ({
        ...c,
        trackingPoints: nextPts,
        trackingTracks: (c.trackingTracks ?? []).map((t) =>
          t.id === (activeTrack?.id ?? c.activeTrackId) ? { ...t, points: nextPts } : t
        ),
        trackedGlow: c.trackedGlow ? { ...c.trackedGlow, points: nextPts } : c.trackedGlow,
      }),
      false
    );
  };

  const handleSmoothPath = () => {
    if (points.length < 3) return;
    const smoothed = points.map((pt, i) => {
      if (i === 0 || i === points.length - 1) return pt;
      const prev = points[i - 1];
      const next = points[i + 1];
      return {
        ...pt,
        x: Number(((prev.x + pt.x + next.x) / 3).toFixed(3)),
        y: Number(((prev.y + pt.y + next.y) / 3).toFixed(3)),
        scale: Number(((prev.scale + pt.scale + next.scale) / 3).toFixed(3)),
        rotation: Number(((prev.rotation + pt.rotation + next.rotation) / 3).toFixed(1)),
      };
    });
    onUpdateClip(
      sourceClip.id,
      (c) => ({
        ...c,
        trackingPoints: smoothed,
        trackingTracks: (c.trackingTracks ?? []).map((t) =>
          t.id === (activeTrack?.id ?? c.activeTrackId) ? { ...t, points: smoothed } : t
        ),
        trackedGlow: c.trackedGlow ? { ...c.trackedGlow, points: smoothed } : c.trackedGlow,
      }),
      true
    );
    setStatusMsg('Smoothed tracking path with 3-tap stabilizer.');
  };

  const selectClosestToPlayhead = () => {
    if (points.length === 0) return;
    const localT = Math.max(0, currentTime - sourceClip.startTime);
    let bestIdx = 0;
    let bestDiff = Infinity;
    points.forEach((p, i) => {
      const d = Math.abs(p.time - localT);
      if (d < bestDiff) {
        bestDiff = d;
        bestIdx = i;
      }
    });
    setSelectedPointIdx(bestIdx);
  };

  return (
    <div className="space-y-4">
      {/* Video Selector */}
      {videoClips.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {videoClips.map((vc) => (
            <button
              key={vc.id}
              type="button"
              onClick={() => onSelectClip(vc.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap shrink-0 cursor-pointer ${
                vc.id === sourceClip.id
                  ? 'bg-purple-500/20 border-purple-500 text-purple-200'
                  : 'bg-[#161822] border-zinc-800 text-zinc-400'
              }`}
            >
              {vc.name.slice(0, 15)}
            </button>
          ))}
        </div>
      )}

      {/* Multi-Track Target Switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {tracks.map((tr) => {
          const isCur = tr.id === activeTrack?.id;
          return (
            <div
              key={tr.id}
              className={`flex items-center gap-1 pl-2 pr-1 py-1 rounded-lg border text-[11px] shrink-0 ${
                isCur
                  ? 'bg-purple-500/20 border-purple-500 text-white'
                  : 'bg-[#161822] border-zinc-800 text-zinc-400'
              }`}
            >
              <button
                type="button"
                onClick={() => handleSwitchTrack(tr)}
                className="flex items-center gap-1.5 cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: tr.color }} />
                <span>{tr.name}</span>
              </button>
              {tracks.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeleteTrack(tr.id)}
                  className="p-0.5 text-zinc-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
        <button
          type="button"
          onClick={handleAddTrackTarget}
          className="px-2.5 py-1 rounded-lg bg-[#161822] border border-dashed border-zinc-700 hover:border-purple-500 text-[11px] text-purple-300 flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          <span>Track</span>
        </button>
      </div>

      {/* Tracking Mode Tabs */}
      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            { id: 'object', label: 'Track Object', icon: Crosshair },
            { id: 'face', label: 'Track Face', icon: ScanFace },
            { id: 'subject', label: 'Subject', icon: Target },
          ] as const
        ).map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`min-h-[40px] px-2 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-purple-600/30 to-blue-600/30 border-purple-500 text-white'
                  : 'bg-[#161822] border-zinc-800 text-zinc-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Accuracy & Direction Options */}
      <div className="grid grid-cols-2 gap-2">
        <select
          value={accuracy}
          onChange={(e) => setAccuracy(e.target.value as TrackingAccuracy)}
          aria-label="Tracking Accuracy"
          className="h-9 rounded-xl bg-[#161822] border border-zinc-800 px-2.5 text-xs text-white"
        >
          <option value="fast">Speed: Fast</option>
          <option value="balanced">Speed: Balanced</option>
          <option value="high">Accuracy: High</option>
        </select>

        <select
          value={direction}
          onChange={(e) => setDirection(e.target.value as TrackingDirection)}
          aria-label="Tracking Direction"
          className="h-9 rounded-xl bg-[#161822] border border-zinc-800 px-2.5 text-xs text-white"
        >
          <option value="forward">Dir: Forward</option>
          <option value="backward">Dir: Backward</option>
          <option value="both">Dir: Both Ways</option>
        </select>
      </div>

      {/* Anchor Target Pad & Region Controls */}
      <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-300 font-medium">Target Anchor</span>
          <span className="font-mono-tabular text-[11px] text-zinc-400">
            ({Math.round(anchorX * 100)}%, {Math.round(anchorY * 100)}%)
          </span>
        </div>

        {/* Interactive reticle pad */}
        <div
          role="presentation"
          onPointerDown={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
            setTargetAnchor(nx, ny);
          }}
          className="relative h-24 rounded-xl bg-[#090A10] border border-zinc-800 overflow-hidden cursor-crosshair select-none"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(139,92,246,0.12),transparent_70%)]" />
          <div
            className="absolute border-2 border-purple-400 rounded-lg pointer-events-none shadow-[0_0_12px_rgba(168,85,247,0.5)]"
            style={{
              left: `${(anchorX * 0.5 + 0.5) * 100}%`,
              top: `${(anchorY * 0.5 + 0.5) * 100}%`,
              width: `${Math.round(boxSize * 80)}px`,
              height: `${Math.round(boxSize * 80)}px`,
              transform: 'translate(-50%, -50%)',
            }}
          />
          <span className="absolute bottom-1.5 right-2 text-[10px] text-zinc-500">
            Tap video preview or pad
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-zinc-400">Region Box Size</span>
            <span className="font-mono-tabular text-zinc-300">{Math.round(boxSize * 100)}%</span>
          </div>
          <input
            type="range"
            min={8}
            max={48}
            value={Math.round(boxSize * 100)}
            onChange={(e) => setTargetAnchor(anchorX, anchorY, Number(e.target.value) / 100)}
            className="w-full studio-slider"
          />
        </div>

        {/* Start / Pause / Resume / Reset Action Row */}
        <div className="flex items-center gap-2">
          {trackingState === 'running' ? (
            <button
              type="button"
              onClick={handlePauseTrack}
              className="min-h-[42px] flex-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Pause className="w-4 h-4 fill-current" />
              <span>Pause Tracking</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRunTrack}
              className="min-h-[42px] flex-1 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:brightness-110 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {trackingState === 'paused' ? (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Resume Tracking</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>{points.length > 0 ? 'Re-Track Subject' : 'Start Tracking'}</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleResetTrack}
            title="Reset Tracking Data"
            className="min-h-[42px] px-3 rounded-xl bg-[#0D0E14] border border-zinc-800 hover:border-rose-500/50 text-zinc-300 hover:text-rose-300 text-xs font-medium flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>

        {statusMsg && (
          <div className="text-[11px] text-purple-200 bg-purple-500/15 border border-purple-500/30 rounded-lg px-2.5 py-2">
            {statusMsg}
          </div>
        )}
      </div>

      {/* Attach Overlays & Tracked Glow */}
      <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white">Attach to Tracked Subject</span>
          <span className="font-mono-tabular text-[11px] text-purple-400">{points.length} pts</span>
        </div>

        {/* Attach Text */}
        <div className="space-y-1.5">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newTextLabel}
              onChange={(e) => setNewTextLabel(e.target.value)}
              placeholder="Tracked text label..."
              className="flex-1 h-9 px-2.5 rounded-lg bg-[#0D0E14] border border-zinc-800 text-xs text-white"
            />
            <button
              type="button"
              disabled={points.length === 0}
              onClick={() => {
                onAddTrackedText(
                  newTextLabel || 'TRACKED',
                  points,
                  sourceClip.startTime,
                  Math.min(4, sourceClip.duration)
                );
                setStatusMsg('Added motion-tracked text layer.');
              }}
              className="h-9 px-3 rounded-lg bg-purple-600/25 border border-purple-500/50 disabled:opacity-40 text-purple-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Type className="w-3.5 h-3.5" />
              <span>+ Text</span>
            </button>
          </div>
          {textClips.length > 0 && (
            <div className="flex gap-1 overflow-x-auto no-scrollbar">
              {textClips.slice(0, 4).map((tc) => (
                <button
                  key={tc.id}
                  type="button"
                  disabled={points.length === 0}
                  onClick={() => attachExistingOverlay(tc.id)}
                  className="px-2 py-1 rounded-md bg-[#0D0E14] border border-zinc-800 text-[10px] text-zinc-300 hover:border-purple-500 whitespace-nowrap cursor-pointer disabled:opacity-40"
                >
                  Link &ldquo;{tc.name.slice(0, 12)}&rdquo;
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Attach Sticker */}
        <div className="space-y-1.5">
          <div className="text-[11px] text-zinc-400 flex items-center gap-1">
            <Sticker className="w-3.5 h-3.5 text-blue-400" />
            <span>Attach Motion Sticker</span>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {['🎯', '🔥', '⚡', '✨'].map((em) => (
              <button
                key={em}
                type="button"
                disabled={points.length === 0}
                onClick={() => {
                  onAddTrackedSticker('emoji', em, points, sourceClip.startTime, sourceClip.duration);
                  setStatusMsg(`Attached ${em} sticker to motion path.`);
                }}
                className="w-9 h-9 rounded-lg bg-[#0D0E14] border border-zinc-800 hover:border-blue-500 disabled:opacity-40 text-base flex items-center justify-center cursor-pointer"
              >
                {em}
              </button>
            ))}
            <button
              type="button"
              disabled={points.length === 0}
              onClick={() => {
                onAddTrackedSticker('focus-brackets', undefined, points, sourceClip.startTime, sourceClip.duration);
                setStatusMsg('Attached Focus Callout to motion path.');
              }}
              className="h-9 px-2.5 rounded-lg bg-[#0D0E14] border border-zinc-800 hover:border-blue-500 disabled:opacity-40 text-[11px] text-zinc-200 cursor-pointer"
            >
              Focus Box
            </button>
            {stickerClips.slice(0, 2).map((sc) => (
              <button
                key={sc.id}
                type="button"
                disabled={points.length === 0}
                onClick={() => attachExistingOverlay(sc.id)}
                className="h-9 px-2.5 rounded-lg bg-[#0D0E14] border border-zinc-800 text-[10px] text-zinc-300 hover:border-blue-500 cursor-pointer disabled:opacity-40"
              >
                Link {sc.name.slice(0, 10)}
              </button>
            ))}
          </div>
        </div>

        {/* Attach Moving Glow Effect */}
        <div className="pt-1 border-t border-zinc-800/80 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-medium text-white">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span>Moving Subject Glow Aura</span>
            </div>
            <button
              type="button"
              disabled={points.length === 0}
              onClick={() =>
                updateTrackedGlow(
                  { enabled: !trackedGlow.enabled, points },
                  true
                )
              }
              className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer disabled:opacity-40 ${
                trackedGlow.enabled
                  ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white'
                  : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {trackedGlow.enabled ? 'On' : 'Attach Glow'}
            </button>
          </div>

          {trackedGlow.enabled && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-zinc-400">Aura Color</span>
                <input
                  type="color"
                  value={trackedGlow.color}
                  onChange={(e) => updateTrackedGlow({ color: e.target.value })}
                  className="h-7 w-16 rounded bg-[#0D0E14] border border-zinc-700 cursor-pointer"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-400">Aura Intensity</span>
                  <span className="font-mono-tabular text-zinc-300">{trackedGlow.intensity}%</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={200}
                  value={trackedGlow.intensity}
                  onChange={(e) => updateTrackedGlow({ intensity: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-400">Aura Radius</span>
                  <span className="font-mono-tabular text-zinc-300">{trackedGlow.radius}px</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={150}
                  value={trackedGlow.radius}
                  onChange={(e) => updateTrackedGlow({ radius: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Manual Keyframe Correction */}
      {points.length > 0 && activePoint && (
        <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">Manual Path Correction</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={selectClosestToPlayhead}
                className="px-2 py-1 rounded-md bg-[#0D0E14] border border-zinc-700 text-[10px] text-zinc-300 cursor-pointer"
              >
                At Playhead
              </button>
              <button
                type="button"
                onClick={handleSmoothPath}
                className="px-2 py-1 rounded-md bg-blue-500/20 border border-blue-500/40 text-[10px] text-blue-200 cursor-pointer"
              >
                Smooth Path
              </button>
            </div>
          </div>

          <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
            {points.map((pt, idx) => (
              <button
                key={pt.id}
                type="button"
                onClick={() => {
                  setSelectedPointIdx(idx);
                  onSeek(sourceClip.startTime + pt.time);
                }}
                className={`px-2 py-1 rounded-md font-mono-tabular text-[10px] border shrink-0 cursor-pointer ${
                  idx === selectedPointIdx
                    ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                    : 'bg-[#0D0E14] border-zinc-800 text-zinc-400'
                }`}
              >
                {pt.time.toFixed(1)}s
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {[
              { key: 'x', label: 'Nudge X', min: -100, max: 100, val: Math.round(activePoint.x * 100), unit: '%' },
              { key: 'y', label: 'Nudge Y', min: -100, max: 100, val: Math.round(activePoint.y * 100), unit: '%' },
              { key: 'scale', label: 'Track Scale', min: 30, max: 250, val: Math.round(activePoint.scale * 100), unit: '%' },
              { key: 'rotation', label: 'Track Rotation', min: -180, max: 180, val: Math.round(activePoint.rotation), unit: '°' },
            ].map((c) => (
              <div key={c.key} className="space-y-0.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-400">{c.label}</span>
                  <span className="font-mono-tabular text-zinc-300">
                    {c.val}
                    {c.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={c.min}
                  max={c.max}
                  value={c.val}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (c.key === 'x') updatePoint(selectedPointIdx, { x: n / 100 });
                    else if (c.key === 'y') updatePoint(selectedPointIdx, { y: n / 100 });
                    else if (c.key === 'scale') updatePoint(selectedPointIdx, { scale: n / 100 });
                    else updatePoint(selectedPointIdx, { rotation: n });
                  }}
                  className="w-full studio-slider"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
