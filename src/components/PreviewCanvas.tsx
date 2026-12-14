import React, { useEffect, useRef, useState } from 'react';
import { Lock, RotateCw } from 'lucide-react';
import { CropTransformConfig, Project, TimelineClip, ToolId } from '../types/editor';
import {
  evaluateClipSourceTime,
  getClipCanvasBounds,
  getPreviewDimensions,
  renderFrameToCanvas,
} from '../services/renderEngine';
import { mediaPool } from '../services/storage';

interface PreviewCanvasProps {
  project: Project;
  currentTime: number;
  isPlaying: boolean;
  selectedClipId: string | null;
  beforeAfterSplit: number | null;
  onBeforeAfterChange?: (split: number) => void;
  showSafeZones?: boolean;
  onUpdateClipPosition?: (clipId: string, x: number, y: number) => void;
  onUpdateClipTransform?: (clipId: string, patch: Partial<CropTransformConfig>, commit?: boolean) => void;
  previewZoom?: number;
  onPreviewZoomChange?: (zoom: number) => void;
  panOffset?: { x: number; y: number };
  onPanOffsetChange?: (pan: { x: number; y: number }) => void;
  compactPadding?: boolean;
  activeTool?: ToolId | null;
  onSetTrackAnchor?: (nx: number, ny: number) => void;
  onSetLaserOrigin?: (nx: number, ny: number) => void;
}

const clampVal = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

const unwrapAngleDelta = (deltaDeg: number) => {
  let d = deltaDeg;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
};

export const PreviewCanvas: React.FC<PreviewCanvasProps> = ({
  project,
  currentTime,
  isPlaying,
  selectedClipId,
  beforeAfterSplit,
  onBeforeAfterChange,
  showSafeZones = false,
  onUpdateClipPosition,
  onUpdateClipTransform,
  previewZoom = 1,
  onPreviewZoomChange,
  panOffset = { x: 0, y: 0 },
  onPanOffsetChange,
  compactPadding = false,
  activeTool = null,
  onSetTrackAnchor,
  onSetLaserOrigin,
}) => {
  const outerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaElementsRef = useRef<Map<string, HTMLVideoElement | HTMLImageElement>>(new Map());
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [activeTransformDrag, setActiveTransformDrag] = useState<
    'move' | 'scale' | 'scaleX' | 'scaleY' | 'rotate' | null
  >(null);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<
    | {
        target: 'viewport';
        initDist: number;
        initZoom: number;
      }
    | {
        target: 'clip';
        clipId: string;
        initDist: number;
        initAngle: number;
        initScale: number;
        initRotation: number;
      }
    | null
  >(null);
  const lastTapRef = useRef<number>(0);

  const dragStateRef = useRef<
    | { mode: 'clip'; clipId: string; startX: number; startY: number; initX: number; initY: number }
    | {
        mode: 'scale';
        clipId: string;
        centerX: number;
        centerY: number;
        initDist: number;
        initScale: number;
      }
    | {
        mode: 'scaleX' | 'scaleY';
        clipId: string;
        startX: number;
        startY: number;
        rad: number;
        sign: number;
        initBoxSpanPx: number;
        initAxisScale: number;
      }
    | {
        mode: 'rotate';
        clipId: string;
        centerX: number;
        centerY: number;
        initAngle: number;
        initRotation: number;
      }
    | { mode: 'split' }
    | { mode: 'trackAnchor' }
    | { mode: 'laserOrigin' }
    | { mode: 'pan'; startX: number; startY: number; initPanX: number; initPanY: number }
    | null
  >(null);

  const dims = getPreviewDimensions(project.aspectRatio, project.customWidth, project.customHeight);
  const renderStateRef = useRef({
    project,
    currentTime,
    width: dims.width,
    height: dims.height,
    beforeAfterSplit,
  });
  renderStateRef.current = {
    project,
    currentTime,
    width: dims.width,
    height: dims.height,
    beforeAfterSplit,
  };

  // Measure outer stage container cleanly so video fills maximum available space with exact aspect ratio
  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setStageSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Sync media elements whenever project assets or clips change (supports extracted audio on video assets)
  useEffect(() => {
    let cancelled = false;
    const elements = mediaElementsRef.current;
    const audios = audioElementsRef.current;

    const loadAssets = async () => {
      const audioAssetIds = new Set<string>();
      for (const [assetId, asset] of Object.entries(project.assets)) {
        if (asset.type === 'audio') audioAssetIds.add(assetId);
      }
      for (const clip of project.clips) {
        if (clip.type === 'audio' && clip.assetId) audioAssetIds.add(clip.assetId);
      }

      for (const assetId of audioAssetIds) {
        const asset = project.assets[assetId];
        if (!asset || audios.has(assetId)) continue;
        const url = await mediaPool.resolveAssetUrl(assetId, asset.staticUrl);
        if (!url || cancelled) continue;
        const audio = document.createElement('audio');
        audio.src = url;
        audio.preload = 'auto';
        audios.set(assetId, audio);
      }

      for (const [assetId, asset] of Object.entries(project.assets)) {
        if (asset.type === 'audio') continue;

        if (!elements.has(assetId)) {
          const url = await mediaPool.resolveAssetUrl(assetId, asset.staticUrl);
          if (!url || cancelled) continue;
          if (asset.type === 'image') {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              if (!cancelled && canvasRef.current) {
                const ctx = canvasRef.current.getContext('2d');
                if (ctx) {
                  const s = renderStateRef.current;
                  renderFrameToCanvas(ctx, s.project, s.currentTime, elements, s.width, s.height, s.beforeAfterSplit);
                }
              }
            };
            img.src = url;
            elements.set(assetId, img);
          } else {
            const video = document.createElement('video');
            video.crossOrigin = 'anonymous';
            video.playsInline = true;
            video.preload = 'auto';
            video.onloadeddata = () => {
              if (!cancelled && canvasRef.current) {
                const ctx = canvasRef.current.getContext('2d');
                if (ctx) {
                  const s = renderStateRef.current;
                  renderFrameToCanvas(ctx, s.project, s.currentTime, elements, s.width, s.height, s.beforeAfterSplit);
                }
              }
            };
            video.src = url;
            elements.set(assetId, video);
          }
        }
      }
    };

    loadAssets();
    return () => {
      cancelled = true;
    };
  }, [project.assets, project.clips]);

  // Pause all media elements when playback stops
  useEffect(() => {
    if (!isPlaying) {
      for (const el of mediaElementsRef.current.values()) {
        if (el instanceof HTMLVideoElement && !el.paused) el.pause();
      }
      for (const audio of audioElementsRef.current.values()) {
        if (!audio.paused) audio.pause();
      }
    }
  }, [isPlaying]);

  // Synchronize video/audio elements and render current frame
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const trackMap = new Map(project.tracks.map((t) => [t.id, t]));
    const anySolo = project.tracks.some((t) => t.solo);

    for (const clip of project.clips) {
      if (!clip.assetId) continue;
      const track = trackMap.get(clip.trackId);
      const trackMutedBySolo = anySolo && !track?.solo;
      const isActive = currentTime >= clip.startTime && currentTime < clip.startTime + clip.duration;

      if (clip.type === 'video') {
        const video = mediaElementsRef.current.get(clip.assetId);
        if (video instanceof HTMLVideoElement) {
          if (isActive) {
            const targetSrcTime = evaluateClipSourceTime(clip, currentTime);
            const rate = Math.max(0.25, Math.min(4, clip.speed || 1));
            if (Math.abs(video.playbackRate - rate) > 0.05) video.playbackRate = rate;

            const shouldMute = Boolean(track?.muted || trackMutedBySolo || clip.muted || clip.volume <= 0 || clip.reversed);
            video.muted = shouldMute;
            if (!shouldMute) {
              const localT = currentTime - clip.startTime;
              let env = 1;
              if (clip.fadeIn > 0 && localT < clip.fadeIn) env = localT / clip.fadeIn;
              if (clip.fadeOut > 0 && clip.duration - localT < clip.fadeOut) {
                env = Math.min(env, (clip.duration - localT) / clip.fadeOut);
              }
              video.volume = Math.max(0, Math.min(1, clip.volume * env));
            }

            if (isPlaying && !clip.reversed) {
              if (Math.abs(video.currentTime - targetSrcTime) > 0.22) video.currentTime = targetSrcTime;
              if (video.paused && video.readyState >= 2) video.play().catch(() => {});
            } else {
              if (!video.paused) video.pause();
              if (Math.abs(video.currentTime - targetSrcTime) > 0.03) video.currentTime = targetSrcTime;
            }
          } else if (!video.paused) {
            video.pause();
          }
        }
      } else if (clip.type === 'audio') {
        const audio = audioElementsRef.current.get(clip.assetId);
        if (audio) {
          const shouldPlay =
            isPlaying && isActive && !track?.muted && !trackMutedBySolo && !clip.muted && clip.volume > 0 && !clip.reversed;
          if (shouldPlay) {
            const targetSrcTime = evaluateClipSourceTime(clip, currentTime);
            let rate = Math.max(0.25, Math.min(4, clip.speed || 1));
            if (clip.voiceChanger === 'deep') rate = Math.max(0.5, rate * 0.78);
            else if (clip.voiceChanger === 'chipmunk') rate = Math.min(3.5, rate * 1.38);
            if (Math.abs(audio.playbackRate - rate) > 0.05) audio.playbackRate = rate;

            const localT = currentTime - clip.startTime;
            let env = 1;
            if (clip.fadeIn > 0 && localT < clip.fadeIn) env = localT / clip.fadeIn;
            if (clip.fadeOut > 0 && clip.duration - localT < clip.fadeOut) {
              env = Math.min(env, (clip.duration - localT) / clip.fadeOut);
            }
            audio.volume = Math.max(0, Math.min(1, clip.volume * env));

            if (Math.abs(audio.currentTime - targetSrcTime) > 0.22) audio.currentTime = targetSrcTime;
            if (audio.paused) audio.play().catch(() => {});
          } else if (!audio.paused) {
            audio.pause();
          }
        }
      }
    }

    renderFrameToCanvas(ctx, project, currentTime, mediaElementsRef.current, dims.width, dims.height, beforeAfterSplit);
  }, [project, currentTime, isPlaying, dims.width, dims.height, beforeAfterSplit]);

  // Repaint when video element finishes seeking while paused or stepping reversed playback
  useEffect(() => {
    const handleSeeked = () => {
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          const s = renderStateRef.current;
          renderFrameToCanvas(ctx, s.project, s.currentTime, mediaElementsRef.current, s.width, s.height, s.beforeAfterSplit);
        }
      }
    };
    const vids = Array.from(mediaElementsRef.current.values()).filter(
      (v): v is HTMLVideoElement => v instanceof HTMLVideoElement
    );
    vids.forEach((v) => v.addEventListener('seeked', handleSeeked));
    return () => vids.forEach((v) => v.removeEventListener('seeked', handleSeeked));
  }, [project.assets, project.clips]);

  const selectedClip: TimelineClip | undefined = project.clips.find((c) => c.id === selectedClipId);
  const selectedVisible = Boolean(
    selectedClip &&
      selectedClip.type !== 'audio' &&
      currentTime >= selectedClip.startTime &&
      currentTime <= selectedClip.startTime + selectedClip.duration
  );
  const isSelectedLocked = Boolean(selectedClip?.transform.locked);
  const canTransformSelected = Boolean(
    selectedVisible &&
      selectedClip &&
      !isSelectedLocked &&
      (onUpdateClipTransform || onUpdateClipPosition)
  );

  const selectedBounds =
    selectedVisible && selectedClip
      ? getClipCanvasBounds(
          selectedClip,
          project,
          mediaElementsRef.current,
          dims.width,
          dims.height,
          Math.max(0, Math.min(selectedClip.duration, currentTime - selectedClip.startTime))
        )
      : null;

  const showSelectionBox = Boolean(
    selectedVisible &&
      selectedClip &&
      selectedBounds &&
      !isPlaying &&
      beforeAfterSplit === null &&
      activeTool !== 'tracking' &&
      activeTool !== 'laser' &&
      previewZoom <= 1.05
  );

  const applyClipTransformPatch = (clipId: string, patch: Partial<CropTransformConfig>, commit = false) => {
    if (onUpdateClipTransform) {
      onUpdateClipTransform(clipId, patch, commit);
    } else if (onUpdateClipPosition && typeof patch.x === 'number' && typeof patch.y === 'number') {
      onUpdateClipPosition(clipId, patch.x, patch.y);
    }
  };

  const getPinchMetrics = (map: Map<number, { x: number; y: number }>) => {
    const pts = Array.from(map.values());
    if (pts.length < 2) return { dist: 0, angle: 0 };
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    return {
      dist: Math.hypot(dx, dy),
      angle: (Math.atan2(dy, dx) * 180) / Math.PI,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Multi-touch pinch/twist: transforms selected unlocked clip when previewZoom <= 1.05, otherwise zooms viewport
    if (pointersRef.current.size === 2) {
      const { dist, angle } = getPinchMetrics(pointersRef.current);
      if (
        canTransformSelected &&
        selectedClip &&
        onUpdateClipTransform &&
        previewZoom <= 1.05 &&
        activeTool !== 'tracking' &&
        activeTool !== 'laser'
      ) {
        e.currentTarget.setPointerCapture(e.pointerId);
        pinchStateRef.current = {
          target: 'clip',
          clipId: selectedClip.id,
          initDist: Math.max(12, dist),
          initAngle: angle,
          initScale: selectedClip.transform.scale,
          initRotation: selectedClip.transform.rotation,
        };
        dragStateRef.current = null;
        setActiveTransformDrag('scale');
        return;
      }
      if (onPreviewZoomChange) {
        e.currentTarget.setPointerCapture(e.pointerId);
        pinchStateRef.current = {
          target: 'viewport',
          initDist: Math.max(10, dist),
          initZoom: previewZoom,
        };
        dragStateRef.current = null;
        return;
      }
    }

    // Double-tap / double-click resets zoom cleanly (or toggles 1x -> 1.6x -> 1x) when not directly positioning
    const now = Date.now();
    if (
      pointersRef.current.size === 1 &&
      onPreviewZoomChange &&
      activeTool !== 'crop' &&
      now - lastTapRef.current < 260
    ) {
      lastTapRef.current = 0;
      if (Math.abs(previewZoom - 1) > 0.05) {
        onPreviewZoomChange(1);
        onPanOffsetChange?.({ x: 0, y: 0 });
      } else {
        onPreviewZoomChange(1.6);
      }
      return;
    }
    lastTapRef.current = now;

    if (typeof beforeAfterSplit === 'number' && canvasRef.current && onBeforeAfterChange) {
      const rect = canvasRef.current.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
      if (Math.abs(nx - beforeAfterSplit) < 0.08) {
        e.currentTarget.setPointerCapture(e.pointerId);
        dragStateRef.current = { mode: 'split' };
        return;
      }
    }

    if (activeTool === 'tracking' && onSetTrackAnchor && canvasRef.current && previewZoom <= 1.05) {
      const rect = canvasRef.current.getBoundingClientRect();
      const nx = Math.max(-0.92, Math.min(0.92, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1));
      const ny = Math.max(-0.92, Math.min(0.92, ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1));
      e.currentTarget.setPointerCapture(e.pointerId);
      onSetTrackAnchor(Number(nx.toFixed(3)), Number(ny.toFixed(3)));
      dragStateRef.current = { mode: 'trackAnchor' };
      return;
    }

    if (activeTool === 'laser' && onSetLaserOrigin && canvasRef.current && previewZoom <= 1.05) {
      const rect = canvasRef.current.getBoundingClientRect();
      const nx = Math.max(-0.95, Math.min(0.95, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1));
      const ny = Math.max(-0.95, Math.min(0.95, ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1));
      e.currentTarget.setPointerCapture(e.pointerId);
      onSetLaserOrigin(Number(nx.toFixed(3)), Number(ny.toFixed(3)));
      dragStateRef.current = { mode: 'laserOrigin' };
      return;
    }

    if (canTransformSelected && selectedClip && previewZoom <= 1.05) {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragStateRef.current = {
        mode: 'clip',
        clipId: selectedClip.id,
        startX: e.clientX,
        startY: e.clientY,
        initX: selectedClip.transform.x,
        initY: selectedClip.transform.y,
      };
      setActiveTransformDrag('move');
      return;
    }

    if (previewZoom > 1.02 && onPanOffsetChange) {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragStateRef.current = {
        mode: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        initPanX: panOffset.x,
        initPanY: panOffset.y,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pointersRef.current.size === 2 && pinchStateRef.current) {
      const { dist, angle } = getPinchMetrics(pointersRef.current);
      if (pinchStateRef.current.target === 'clip') {
        const nextScale = clampVal(
          Number((pinchStateRef.current.initScale * (dist / pinchStateRef.current.initDist)).toFixed(2)),
          0.2,
          4
        );
        const angleDelta = unwrapAngleDelta(angle - pinchStateRef.current.initAngle);
        const nextRot = clampVal(Math.round(pinchStateRef.current.initRotation + angleDelta), -360, 360);
        applyClipTransformPatch(pinchStateRef.current.clipId, { scale: nextScale, rotation: nextRot }, false);
        return;
      }
      if (pinchStateRef.current.target === 'viewport' && onPreviewZoomChange && dist > 0) {
        const nextZ = clampVal(
          Number((pinchStateRef.current.initZoom * (dist / pinchStateRef.current.initDist)).toFixed(2)),
          0.5,
          3
        );
        onPreviewZoomChange(nextZ);
        return;
      }
    }

    const ds = dragStateRef.current;
    if (!ds || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();

    if (ds.mode === 'split' && onBeforeAfterChange) {
      const ratio = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / Math.max(1, rect.width)));
      onBeforeAfterChange(Number(ratio.toFixed(2)));
      return;
    }
    if (ds.mode === 'trackAnchor' && onSetTrackAnchor) {
      const nx = Math.max(-0.92, Math.min(0.92, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1));
      const ny = Math.max(-0.92, Math.min(0.92, ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1));
      onSetTrackAnchor(Number(nx.toFixed(3)), Number(ny.toFixed(3)));
      return;
    }
    if (ds.mode === 'laserOrigin' && onSetLaserOrigin) {
      const nx = Math.max(-0.95, Math.min(0.95, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1));
      const ny = Math.max(-0.95, Math.min(0.95, ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1));
      onSetLaserOrigin(Number(nx.toFixed(3)), Number(ny.toFixed(3)));
      return;
    }
    if (ds.mode === 'clip') {
      const dx = ((e.clientX - ds.startX) / Math.max(1, rect.width)) * 2;
      const dy = ((e.clientY - ds.startY) / Math.max(1, rect.height)) * 2;
      let nx = clampVal(Number((ds.initX + dx).toFixed(3)), -1.4, 1.4);
      let ny = clampVal(Number((ds.initY + dy).toFixed(3)), -1.4, 1.4);
      if (Math.abs(nx) < 0.025) nx = 0;
      if (Math.abs(ny) < 0.025) ny = 0;
      applyClipTransformPatch(ds.clipId, { x: nx, y: ny }, false);
      return;
    }
    if (ds.mode === 'pan' && onPanOffsetChange) {
      const limit = 240 * previewZoom;
      const nx = Math.max(-limit, Math.min(limit, ds.initPanX + (e.clientX - ds.startX)));
      const ny = Math.max(-limit, Math.min(limit, ds.initPanY + (e.clientY - ds.startY)));
      onPanOffsetChange({ x: nx, y: ny });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    const activeClipDrag = dragStateRef.current;
    const activePinch = pinchStateRef.current;

    if (pointersRef.current.size < 2) {
      if (activePinch?.target === 'clip') {
        const latest = project.clips.find((c) => c.id === activePinch.clipId);
        if (latest) {
          applyClipTransformPatch(
            latest.id,
            { scale: latest.transform.scale, rotation: latest.transform.rotation },
            true
          );
        }
      }
      pinchStateRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      if (activeClipDrag?.mode === 'clip') {
        const latest = project.clips.find((c) => c.id === activeClipDrag.clipId);
        if (latest) {
          applyClipTransformPatch(latest.id, { x: latest.transform.x, y: latest.transform.y }, true);
        }
      }
      dragStateRef.current = null;
      setActiveTransformDrag(null);
    }
  };

  // Dedicated pointer handlers for Corner Scale, Edge Width/Height, and Top Rotation Knob
  const startHandleDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    kind: 'corner' | 'left' | 'right' | 'top' | 'bottom' | 'rotate'
  ) => {
    if (!canTransformSelected || !selectedClip || !selectedBounds || !canvasRef.current) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const rect = canvasRef.current.getBoundingClientRect();
    const centerX = rect.left + (selectedBounds.cx / dims.width) * rect.width;
    const centerY = rect.top + (selectedBounds.cy / dims.height) * rect.height;
    const boxWScreen = (selectedBounds.boxW / dims.width) * rect.width;
    const boxHScreen = (selectedBounds.boxH / dims.height) * rect.height;
    const rad = (selectedBounds.rotationDeg * Math.PI) / 180;

    if (kind === 'corner') {
      dragStateRef.current = {
        mode: 'scale',
        clipId: selectedClip.id,
        centerX,
        centerY,
        initDist: Math.max(12, Math.hypot(e.clientX - centerX, e.clientY - centerY)),
        initScale: selectedClip.transform.scale,
      };
      setActiveTransformDrag('scale');
    } else if (kind === 'left' || kind === 'right') {
      dragStateRef.current = {
        mode: 'scaleX',
        clipId: selectedClip.id,
        startX: e.clientX,
        startY: e.clientY,
        rad,
        sign: kind === 'right' ? 1 : -1,
        initBoxSpanPx: Math.max(24, boxWScreen),
        initAxisScale: selectedClip.transform.scaleX ?? 1,
      };
      setActiveTransformDrag('scaleX');
    } else if (kind === 'top' || kind === 'bottom') {
      dragStateRef.current = {
        mode: 'scaleY',
        clipId: selectedClip.id,
        startX: e.clientX,
        startY: e.clientY,
        rad,
        sign: kind === 'bottom' ? 1 : -1,
        initBoxSpanPx: Math.max(24, boxHScreen),
        initAxisScale: selectedClip.transform.scaleY ?? 1,
      };
      setActiveTransformDrag('scaleY');
    } else if (kind === 'rotate') {
      dragStateRef.current = {
        mode: 'rotate',
        clipId: selectedClip.id,
        centerX,
        centerY,
        initAngle: (Math.atan2(e.clientY - centerY, e.clientX - centerX) * 180) / Math.PI,
        initRotation: selectedClip.transform.rotation,
      };
      setActiveTransformDrag('rotate');
    }
  };

  const moveHandleDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds) return;
    e.stopPropagation();

    if (ds.mode === 'scale') {
      const dist = Math.hypot(e.clientX - ds.centerX, e.clientY - ds.centerY);
      const nextScale = clampVal(Number((ds.initScale * (dist / ds.initDist)).toFixed(2)), 0.2, 4);
      applyClipTransformPatch(ds.clipId, { scale: nextScale }, false);
    } else if (ds.mode === 'scaleX') {
      const proj = (e.clientX - ds.startX) * Math.cos(ds.rad) + (e.clientY - ds.startY) * Math.sin(ds.rad);
      const nextScaleX = clampVal(
        Number((ds.initAxisScale * (1 + (2 * ds.sign * proj) / ds.initBoxSpanPx)).toFixed(2)),
        0.2,
        3
      );
      applyClipTransformPatch(ds.clipId, { scaleX: nextScaleX }, false);
    } else if (ds.mode === 'scaleY') {
      const proj = -(e.clientX - ds.startX) * Math.sin(ds.rad) + (e.clientY - ds.startY) * Math.cos(ds.rad);
      const nextScaleY = clampVal(
        Number((ds.initAxisScale * (1 + (2 * ds.sign * proj) / ds.initBoxSpanPx)).toFixed(2)),
        0.2,
        3
      );
      applyClipTransformPatch(ds.clipId, { scaleY: nextScaleY }, false);
    } else if (ds.mode === 'rotate') {
      const curAngle = (Math.atan2(e.clientY - ds.centerY, e.clientX - ds.centerX) * 180) / Math.PI;
      const delta = unwrapAngleDelta(curAngle - ds.initAngle);
      let nextRot = clampVal(Math.round(ds.initRotation + delta), -360, 360);
      for (const snapDeg of [-360, -270, -180, -90, 0, 90, 180, 270, 360]) {
        if (Math.abs(nextRot - snapDeg) <= 2) {
          nextRot = snapDeg;
          break;
        }
      }
      applyClipTransformPatch(ds.clipId, { rotation: nextRot }, false);
    }
  };

  const endHandleDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const ds = dragStateRef.current;
    if (ds && (ds.mode === 'scale' || ds.mode === 'scaleX' || ds.mode === 'scaleY' || ds.mode === 'rotate')) {
      const latest = project.clips.find((c) => c.id === ds.clipId);
      if (latest) {
        applyClipTransformPatch(
          latest.id,
          {
            scale: latest.transform.scale,
            scaleX: latest.transform.scaleX,
            scaleY: latest.transform.scaleY,
            rotation: latest.transform.rotation,
          },
          true
        );
      }
    }
    dragStateRef.current = null;
    setActiveTransformDrag(null);
  };

  // Compute exact fitted dimensions inside outerRef keeping true aspect ratio without stretching
  const pad = compactPadding ? 2 : 6;
  const availW = Math.max(24, stageSize.w - pad * 2);
  const availH = Math.max(24, stageSize.h - pad * 2);
  const fitRatio = stageSize.w > 0 ? Math.min(availW / dims.width, availH / dims.height) : 0;
  const boxStyle: React.CSSProperties =
    fitRatio > 0
      ? {
          width: `${Math.round(dims.width * fitRatio)}px`,
          height: `${Math.round(dims.height * fitRatio)}px`,
        }
      : {
          aspectRatio: `${dims.width} / ${dims.height}`,
          maxWidth: '100%',
          maxHeight: '100%',
        };

  return (
    <div
      ref={outerRef}
      onWheel={(e) => {
        if ((e.ctrlKey || e.metaKey) && onPreviewZoomChange) {
          e.preventDefault();
          const next = Math.max(0.5, Math.min(3, Number((previewZoom - e.deltaY * 0.004).toFixed(2))));
          onPreviewZoomChange(next);
        }
      }}
      className={`relative w-full h-full flex items-center justify-center select-none overflow-hidden ${
        compactPadding ? 'p-0.5' : 'p-1 sm:p-2'
      }`}
    >
      <div
        className="relative flex items-center justify-center rounded-xl overflow-hidden shadow-2xl border border-zinc-800/80 bg-black transition-transform duration-75"
        style={{
          ...boxStyle,
          transform: `translate3d(${panOffset.x}px, ${panOffset.y}px, 0) scale(${previewZoom})`,
          transformOrigin: 'center center',
        }}
      >
        <canvas
          ref={canvasRef}
          width={dims.width}
          height={dims.height}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-full h-full block touch-none ${
            beforeAfterSplit !== null
              ? 'cursor-ew-resize'
              : activeTool === 'tracking' || activeTool === 'laser'
              ? 'cursor-crosshair'
              : previewZoom > 1.02
              ? 'cursor-grab active:cursor-grabbing'
              : canTransformSelected
              ? 'cursor-move'
              : 'cursor-default'
          }`}
        />

        {/* Center Snap Crosshair Guidelines while manually dragging any clip */}
        {activeTransformDrag === 'move' && selectedClip && (
          <div className="absolute inset-0 pointer-events-none">
            {Math.abs(selectedClip.transform.x) < 0.02 && (
              <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[1.5px] bg-purple-400/90 shadow-[0_0_8px_rgba(168,85,247,0.8)]" />
            )}
            {Math.abs(selectedClip.transform.y) < 0.02 && (
              <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[1.5px] bg-purple-400/90 shadow-[0_0_8px_rgba(168,85,247,0.8)]" />
            )}
          </div>
        )}

        {/* Interactive Selection Border, Corner/Edge Resize Handles & Rotation Knob */}
        {showSelectionBox && selectedClip && selectedBounds && (
          <div className="absolute inset-0 pointer-events-none">
            <div
              style={{
                left: `${(selectedBounds.cx / dims.width) * 100}%`,
                top: `${(selectedBounds.cy / dims.height) * 100}%`,
                width: `${(selectedBounds.boxW / dims.width) * 100}%`,
                height: `${(selectedBounds.boxH / dims.height) * 100}%`,
                transform: `translate(-50%, -50%) rotate(${selectedBounds.rotationDeg}deg)`,
              }}
              className={`absolute border-[1.5px] ${
                isSelectedLocked
                  ? 'border-amber-400/85 border-dashed'
                  : 'border-purple-400/95 shadow-[0_0_0_1px_rgba(15,23,42,0.55)]'
              }`}
            >
              {isSelectedLocked ? (
                <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-amber-500/90 text-black text-[9px] font-bold flex items-center gap-1">
                  <Lock className="w-2.5 h-2.5" />
                  <span>Locked</span>
                </div>
              ) : (
                canTransformSelected && (
                  <>
                    {/* Top Rotation Handle */}
                    <div
                      onPointerDown={(e) => startHandleDrag(e, 'rotate')}
                      onPointerMove={moveHandleDrag}
                      onPointerUp={endHandleDrag}
                      onPointerCancel={endHandleDrag}
                      title="Drag to rotate (-360° to +360°)"
                      className="pointer-events-auto touch-none absolute -top-7 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-purple-600 border-2 border-white text-white shadow-lg flex items-center justify-center cursor-grab active:cursor-grabbing"
                    >
                      <RotateCw className="w-3 h-3" />
                    </div>
                    <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-[1.5px] h-2.5 bg-purple-400/90" />

                    {/* 4 Corner Handles (Uniform Scale) */}
                    {(
                      [
                        '-top-2 -left-2 cursor-nwse-resize',
                        '-top-2 -right-2 cursor-nesw-resize',
                        '-bottom-2 -left-2 cursor-nesw-resize',
                        '-bottom-2 -right-2 cursor-nwse-resize',
                      ] as const
                    ).map((pos, idx) => (
                      <div
                        key={idx}
                        onPointerDown={(e) => startHandleDrag(e, 'corner')}
                        onPointerMove={moveHandleDrag}
                        onPointerUp={endHandleDrag}
                        onPointerCancel={endHandleDrag}
                        title="Drag corner to resize"
                        className={`pointer-events-auto touch-none absolute ${pos} w-4 h-4 rounded-full bg-white border-2 border-purple-500 shadow-md`}
                      />
                    ))}

                    {/* 4 Edge Handles (Width & Height) */}
                    <div
                      onPointerDown={(e) => startHandleDrag(e, 'left')}
                      onPointerMove={moveHandleDrag}
                      onPointerUp={endHandleDrag}
                      onPointerCancel={endHandleDrag}
                      title="Drag to adjust width"
                      className="pointer-events-auto touch-none absolute top-1/2 -left-1.5 -translate-y-1/2 w-2.5 h-6 rounded-full bg-white border border-purple-500 shadow cursor-ew-resize"
                    />
                    <div
                      onPointerDown={(e) => startHandleDrag(e, 'right')}
                      onPointerMove={moveHandleDrag}
                      onPointerUp={endHandleDrag}
                      onPointerCancel={endHandleDrag}
                      title="Drag to adjust width"
                      className="pointer-events-auto touch-none absolute top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-6 rounded-full bg-white border border-purple-500 shadow cursor-ew-resize"
                    />
                    <div
                      onPointerDown={(e) => startHandleDrag(e, 'top')}
                      onPointerMove={moveHandleDrag}
                      onPointerUp={endHandleDrag}
                      onPointerCancel={endHandleDrag}
                      title="Drag to adjust height"
                      className="pointer-events-auto touch-none absolute -top-1.5 left-1/2 -translate-x-1/2 h-2.5 w-6 rounded-full bg-white border border-purple-500 shadow cursor-ns-resize"
                    />
                    <div
                      onPointerDown={(e) => startHandleDrag(e, 'bottom')}
                      onPointerMove={moveHandleDrag}
                      onPointerUp={endHandleDrag}
                      onPointerCancel={endHandleDrag}
                      title="Drag to adjust height"
                      className="pointer-events-auto touch-none absolute -bottom-1.5 left-1/2 -translate-x-1/2 h-2.5 w-6 rounded-full bg-white border border-purple-500 shadow cursor-ns-resize"
                    />
                  </>
                )
              )}
            </div>

            {activeTransformDrag && (
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-black/85 border border-purple-500/45 text-[10px] font-mono-tabular text-purple-100 whitespace-nowrap shadow-lg">
                {activeTransformDrag === 'rotate'
                  ? `Angle ${Math.round(selectedBounds.rotationDeg)}°`
                  : activeTransformDrag === 'scale'
                  ? `Scale ${Math.round(selectedClip.transform.scale * 100)}%`
                  : activeTransformDrag === 'scaleX' || activeTransformDrag === 'scaleY'
                  ? `W ${Math.round((selectedClip.transform.scaleX ?? 1) * 100)}% · H ${Math.round(
                      (selectedClip.transform.scaleY ?? 1) * 100
                    )}%`
                  : `X ${Math.round(selectedClip.transform.x * 100)}% · Y ${Math.round(
                      selectedClip.transform.y * 100
                    )}%`}
              </div>
            )}
          </div>
        )}

        {/* Interactive Motion Tracking Crosshair & Path Overlay (UI only) */}
        {activeTool === 'tracking' && (() => {
          const trackClip =
            selectedClip?.type === 'video'
              ? selectedClip
              : project.clips.find((c) => c.type === 'video');
          if (!trackClip) return null;
          const activeTrack =
            trackClip.trackingTracks?.find((t) => t.id === trackClip.activeTrackId) ??
            trackClip.trackingTracks?.[0];
          const pts = activeTrack?.points ?? trackClip.trackingPoints ?? [];
          const box = trackClip.trackSubjectBox ?? {
            x: activeTrack?.anchorX ?? 0,
            y: activeTrack?.anchorY ?? 0,
            w: activeTrack?.boxSize ?? 0.22,
            h: activeTrack?.boxSize ?? 0.22,
          };
          const accent = activeTrack?.color || '#A855F7';
          return (
            <div className="absolute inset-0 pointer-events-none">
              {pts.length > 1 && (
                <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <polyline
                    fill="none"
                    stroke={accent}
                    strokeWidth="0.8"
                    strokeDasharray="1.8 1.2"
                    points={pts
                      .map((p) => `${((p.x * 0.5 + 0.5) * 100).toFixed(2)},${((p.y * 0.5 + 0.5) * 100).toFixed(2)}`)
                      .join(' ')}
                  />
                  {pts.map((p) => (
                    <circle
                      key={p.id}
                      cx={(p.x * 0.5 + 0.5) * 100}
                      cy={(p.y * 0.5 + 0.5) * 100}
                      r="0.9"
                      fill={accent}
                    />
                  ))}
                </svg>
              )}
              <div
                style={{
                  left: `${(box.x * 0.5 + 0.5) * 100}%`,
                  top: `${(box.y * 0.5 + 0.5) * 100}%`,
                  width: `${Math.max(14, box.w * 45)}%`,
                  height: `${Math.max(14, box.h * 45)}%`,
                  borderColor: accent,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute border-2 rounded-lg shadow-[0_0_14px_rgba(168,85,247,0.55)] flex items-center justify-center"
              >
                <div className="w-2.5 h-2.5 rounded-full bg-white ring-2 ring-purple-500" />
              </div>
              <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 border border-purple-500/40 text-[10px] text-purple-200 font-medium">
                Tap video to set tracking target
              </div>
            </div>
          );
        })()}

        {/* Interactive Laser Origin Handle Overlay (UI only) */}
        {activeTool === 'laser' && (() => {
          const laserClip =
            selectedClip?.laser?.enabled
              ? selectedClip
              : project.clips.find((c) => c.laser?.enabled) ?? selectedClip;
          const laser = laserClip?.laser;
          if (!laser) return null;
          return (
            <div className="absolute inset-0 pointer-events-none">
              <div
                style={{
                  left: `${(laser.x * 0.5 + 0.5) * 100}%`,
                  top: `${(laser.y * 0.5 + 0.5) * 100}%`,
                  borderColor: laser.color,
                  boxShadow: `0 0 14px ${laser.color}`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute w-6 h-6 rounded-full border-2 bg-white/25 flex items-center justify-center"
              >
                <div className="w-2 h-2 rounded-full bg-white" />
              </div>
              <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 border border-blue-500/40 text-[10px] text-blue-200 font-medium">
                Tap or drag video to aim Laser emitter
              </div>
            </div>
          );
        })()}

        {/* Reels / YouTube Shorts / IG Safe-Zone Overlay Guide (UI only, never exported) */}
        {showSafeZones && project.aspectRatio === '9:16' && (
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-[12%] bottom-[22%] left-[7%] right-[16%] border border-dashed border-purple-400/55 rounded-lg" />
            <div className="absolute right-2 bottom-[24%] flex flex-col gap-2 items-center opacity-55">
              <div className="w-6 h-6 rounded-full bg-white/25" />
              <div className="w-6 h-6 rounded-full bg-white/25" />
              <div className="w-6 h-6 rounded-full bg-white/25" />
            </div>
            <div className="absolute left-3 bottom-3 right-12 h-8 rounded-md bg-white/10 border border-white/15 flex items-center px-2 text-[10px] text-purple-200 font-medium">
              Reels / Shorts Safe Title Zone
            </div>
          </div>
        )}

        {/* Interactive Split Handle Pill */}
        {typeof beforeAfterSplit === 'number' && beforeAfterSplit > 0 && beforeAfterSplit < 1 && (
          <div
            style={{ left: `${beforeAfterSplit * 100}%` }}
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 pointer-events-none w-7 h-7 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 border-2 border-white shadow-lg flex items-center justify-center text-[10px] font-bold text-white"
          >
            ⇄
          </div>
        )}

        {project.clips.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 pointer-events-none">
            <div className="text-sm font-medium text-zinc-300">Timeline is empty</div>
            <div className="text-xs text-zinc-500 mt-1">Tap + Add Media below or launch AI Studio / Templates</div>
          </div>
        )}
      </div>
    </div>
  );
};


