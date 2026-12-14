import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AudioWaveform,
  Blend,
  Bot,
  Camera,
  Captions,
  Crop,
  Crosshair,
  Diamond,
  Eraser,
  FileAudio,
  Film,
  FolderKanban,
  Gauge,
  ImagePlus,
  Layers,
  Mic,
  Music,
  Palette,
  Pipette,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  Shapes,
  Sliders,
  Sparkles,
  Square,
  Sticker,
  Sun,
  Trash2,
  Type,
  UserCheck,
  Volume2,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { LaserPresetDef } from '../data/laserPresets';
import {
  BUILTIN_MUSIC_TRACKS,
  DEFAULT_COLOR_GRADE,
  EMOJI_STICKERS,
  SFX_PRESETS,
  STICKER_DEFS,
} from '../data/presets';
import { STORE_SFX_ITEMS } from '../data/storeCatalog';
import {
  generateStoreSfxAsset,
  trackMotionRegion,
  uid,
} from '../services/mediaProcessor';
import { formatTimecode } from '../services/renderEngine';
import { mediaPool } from '../services/storage';
import {
  CustomLut,
  MediaAsset,
  Project,
  SpeedCurveMode,
  TextStyleConfig,
  TimelineClip,
  ToolId,
  TrackingKeyframe,
  TransitionTypeId,
  VoiceChangerMode,
} from '../types/editor';
import { AiToolsPanel } from './panels/AiToolsPanel';
import { AnimationSlotTab, AnimationStudioPanel } from './panels/AnimationStudioPanel';
import { BlendStudioPanel } from './panels/BlendStudioPanel';
import { CanvasStudioPanel } from './panels/CanvasStudioPanel';
import { CaptionsStudioPanel } from './panels/CaptionsStudioPanel';
import { CutoutStudioPanel } from './panels/CutoutStudioPanel';
import { EffectsFiltersPanel } from './panels/EffectsFiltersPanel';
import { EnhanceStudioPanel } from './panels/EnhanceStudioPanel';
import { GlowStudioPanel } from './panels/GlowStudioPanel';
import { LaserStudioPanel } from './panels/LaserStudioPanel';
import { MaskStudioPanel } from './panels/MaskStudioPanel';
import { MotionTrackingPanel } from './panels/MotionTrackingPanel';
import { PositionStudioPanel } from './panels/PositionStudioPanel';
import { TextStudioPanel } from './panels/TextStudioPanel';
import { TransitionStudioPanel } from './panels/TransitionStudioPanel';
import { ClipAnimationDirection, ClipAnimationPresetId } from '../types/editor';

export const TOOL_ITEMS: Array<{ id: ToolId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'media', label: 'Media', icon: Film },
  { id: 'canvas', label: 'Canvas', icon: Crop },
  { id: 'effects', label: 'Effects', icon: Wand2 },
  { id: 'laser', label: 'Laser FX', icon: Zap },
  { id: 'mask', label: 'Mask', icon: Shapes },
  { id: 'blend', label: 'Blend', icon: Blend },
  { id: 'adjust', label: 'Adjust', icon: Sliders },
  { id: 'volume', label: 'Volume', icon: Volume2 },
  { id: 'enhance', label: 'Enhance', icon: Sun },
  { id: 'tracking', label: 'Tracking', icon: Crosshair },
  { id: 'animation', label: 'Animation', icon: Play },
  { id: 'glow', label: 'Glow Studio', icon: Sparkles },
  { id: 'filters', label: 'Filters', icon: Palette },
  { id: 'cutout', label: 'Cutout', icon: UserCheck },
  { id: 'transitions', label: 'Transitions', icon: Layers },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'captions', label: 'Captions', icon: Captions },
  { id: 'audio', label: 'Audio', icon: Music },
  { id: 'sfx', label: 'SFX', icon: Volume2 },
  { id: 'stickers', label: 'Stickers', icon: Sticker },
  { id: 'ai', label: 'AI Tools', icon: Bot },
  { id: 'keyframes', label: 'Keyframes', icon: Diamond },
  { id: 'speed', label: 'Speed', icon: Gauge },
  { id: 'motion', label: 'Speed Ramp', icon: Film },
  { id: 'stabilize', label: 'Stabilize', icon: Scissors },
  { id: 'color', label: 'Color Grade', icon: Palette },
  { id: 'crop', label: 'Crop', icon: Crop },
  { id: 'chromakey', label: 'Chroma Key', icon: Pipette },
  { id: 'bgremove', label: 'BG Remove', icon: Eraser },
  { id: 'voice', label: 'Voiceover', icon: Mic },
  { id: 'extract', label: 'Extract Audio', icon: FileAudio },
  { id: 'pip', label: 'Overlay', icon: ImagePlus },
  { id: 'assets', label: 'Assets', icon: FolderKanban },
];

interface ToolInspectorProps {
  activeTool: ToolId | null;
  project: Project;
  selectedClip: TimelineClip | null;
  currentTime: number;
  beforeAfterSplit: number | null;
  animationTab?: AnimationSlotTab;
  onAnimationTabChange?: (tab: AnimationSlotTab) => void;
  onApplyTransitionToAll?: (type: TransitionTypeId, duration: number, direction?: 'left' | 'right' | 'up' | 'down') => void;
  onBeforeAfterChange: (val: number | null) => void;
  onSelectTool: (tool: ToolId | null) => void;
  onSelectClip: (clipId: string) => void;
  onUpdateProject?: (updater: (p: Project) => Project) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
  onSeek: (time: number) => void;
  onAddTextClip: (text: string, isCaption?: boolean, overrideStyle?: Partial<TextStyleConfig>) => void;
  onAddStickerClip: (stickerId: string, emoji?: string) => void;
  onAddTrackedText: (text: string, points: TrackingKeyframe[], startTime: number, duration: number) => void;
  onAddTrackedSticker: (stickerId: string, emoji: string | undefined, points: TrackingKeyframe[], startTime: number, duration: number) => void;
  onAddLaserLayerClip?: (preset: LaserPresetDef) => string;
  onAddAnimationLayerClip?: (
    presetId: ClipAnimationPresetId,
    speed: number,
    intensity: number,
    direction: ClipAnimationDirection
  ) => void;
  onAddBuiltInMusic: (musicId: string) => Promise<void>;
  onAddAudioAsset: (asset: MediaAsset) => void;
  onAddVideoAsset: (asset: MediaAsset) => void;
  onInsertExistingAsset: (asset: MediaAsset) => void;
  onImportAudioFiles: (files: FileList) => Promise<void>;
  onImportPipFiles: (files: FileList) => Promise<void>;
  onImportMediaFiles?: (files: FileList) => Promise<void>;
  onAddVoiceRecording: (blob: Blob, duration: number) => Promise<void>;
  onExtractAudio: (clipId: string) => void;
  onFreezeFrame: (clipId: string) => void;
  onSceneSplitClip: (clipId: string, cutOffsets: number[]) => void;
  onBeatSyncProject: () => number;
  onAddCustomLut: (lut: CustomLut) => void;
  onRunAutoCaptions: (language: string, preset: 'classic' | 'boldPop' | 'minimal' | 'cinema') => Promise<{ count: number; error?: string }>;
  onTranslateCaptions: (targetLang: string, generateVoiceDub: boolean, voiceName: string) => Promise<string>;
  onImportSrtText: (srtContent: string) => void;
  onClearCaptions?: () => void;
  onMatchVideoAspectRatio?: () => void;
}

const SliderRow: React.FC<{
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
      <span className="font-mono-tabular text-zinc-400">
        {Number.isInteger(step) ? value : value.toFixed(2)}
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

export const ToolInspector: React.FC<ToolInspectorProps> = ({
  activeTool,
  project,
  selectedClip,
  currentTime,
  beforeAfterSplit,
  animationTab,
  onAnimationTabChange,
  onApplyTransitionToAll,
  onBeforeAfterChange,
  onSelectTool,
  onSelectClip,
  onUpdateProject,
  onUpdateClip,
  onSeek,
  onAddTextClip,
  onAddStickerClip,
  onAddTrackedText,
  onAddTrackedSticker,
  onAddLaserLayerClip,
  onAddAnimationLayerClip,
  onAddBuiltInMusic,
  onAddAudioAsset,
  onAddVideoAsset,
  onInsertExistingAsset,
  onImportAudioFiles,
  onImportPipFiles,
  onImportMediaFiles,
  onAddVoiceRecording,
  onExtractAudio,
  onFreezeFrame,
  onSceneSplitClip,
  onBeatSyncProject,
  onAddCustomLut,
  onRunAutoCaptions,
  onTranslateCaptions,
  onImportSrtText,
  onClearCaptions,
  onMatchVideoAspectRatio,
}) => {
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [trackStatus, setTrackStatus] = useState<string | null>(null);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [recLevel, setRecLevel] = useState(0);
  const [recError, setRecError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recTimerRef = useRef<number | null>(null);
  const meterRafRef = useRef<number | null>(null);
  const recStartRef = useRef<number>(0);

  const audioFileRef = useRef<HTMLInputElement>(null);
  const pipFileRef = useRef<HTMLInputElement>(null);
  const mediaFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      if (meterRafRef.current) cancelAnimationFrame(meterRafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (!activeTool) return null;

  const targetVisualClip =
    selectedClip && (selectedClip.type === 'video' || selectedClip.type === 'image')
      ? selectedClip
      : project.clips.find((c) => c.type === 'video' || c.type === 'image') ?? null;

  const targetAudioClip =
    selectedClip && (selectedClip.type === 'audio' || selectedClip.type === 'video')
      ? selectedClip
      : project.clips.find((c) => c.type === 'audio' || c.type === 'video') ?? null;

  const targetAnyClip = selectedClip ?? targetVisualClip ?? project.clips[0] ?? null;

  const startVoiceRecording = async () => {
    setRecError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArr = new Uint8Array(analyser.frequencyBinCount);

      const updateMeter = () => {
        analyser.getByteTimeDomainData(dataArr);
        let peak = 0;
        for (let i = 0; i < dataArr.length; i++) {
          const v = Math.abs(dataArr[i] - 128) / 128;
          if (v > peak) peak = v;
        }
        setRecLevel(Math.min(100, Math.round(peak * 180)));
        meterRafRef.current = requestAnimationFrame(updateMeter);
      };
      updateMeter();

      const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        if (recTimerRef.current) clearInterval(recTimerRef.current);
        if (meterRafRef.current) cancelAnimationFrame(meterRafRef.current);
        stream.getTracks().forEach((t) => t.stop());
        ctx.close().catch(() => {});
        const elapsed = Math.max(0.5, (Date.now() - recStartRef.current) / 1000);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setIsRecording(false);
        setRecLevel(0);
        await onAddVoiceRecording(blob, elapsed);
      };

      recStartRef.current = Date.now();
      setRecSeconds(0);
      setIsRecording(true);
      recorder.start(200);
      recorderRef.current = recorder;

      recTimerRef.current = window.setInterval(() => {
        setRecSeconds((Date.now() - recStartRef.current) / 1000);
      }, 100);
    } catch {
      setRecError('Microphone permission denied or unavailable on this device.');
    }
  };

  const stopVoiceRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleRunMotionTrack = async () => {
    if (!targetAnyClip) return;
    const baseVideo = project.clips.find((c) => c.type === 'video' && c.assetId);
    if (!baseVideo?.assetId) {
      setTrackStatus('Add a main video clip first to track motion.');
      return;
    }
    setBusyMsg('motion-track');
    setTrackStatus('Tracking object motion path across frames...');
    try {
      const url = await mediaPool.resolveAssetUrl(baseVideo.assetId);
      if (!url) throw new Error('No video URL');
      const pts = await trackMotionRegion(url, baseVideo.duration, targetAnyClip.transform.x, targetAnyClip.transform.y);
      onUpdateClip(
        targetAnyClip.id,
        (c) => ({
          ...c,
          keyframes: pts.map((p) => ({
            id: uid('kf'),
            time: p.time,
            x: p.x,
            y: p.y,
            scale: c.transform.scale,
            rotation: c.transform.rotation,
            opacity: c.opacity,
            easing: 'linear' as const,
          })),
        }),
        true
      );
      setTrackStatus(`Generated ${pts.length} motion-tracked keyframes!`);
    } catch {
      setTrackStatus('Motion tracking could not scan video.');
    } finally {
      setBusyMsg(null);
    }
  };

  const toolTitle = TOOL_ITEMS.find((t) => t.id === activeTool)?.label ?? 'Inspector';

  return (
    <div className="bg-[#0E0F14] border-t lg:border-t-0 lg:border-l border-zinc-800/90 flex flex-col max-h-[38vh] lg:max-h-none lg:h-full lg:w-[350px] shrink-0">
      <input
        ref={audioFileRef}
        type="file"
        accept="audio/*"
        multiple
        className="hidden"
        onChange={async (e) => {
          if (e.target.files?.length) {
            await onImportAudioFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={pipFileRef}
        type="file"
        accept="video/*,image/*"
        multiple
        className="hidden"
        onChange={async (e) => {
          if (e.target.files?.length) {
            await onImportPipFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={mediaFileRef}
        type="file"
        accept="video/*,image/*,audio/*"
        multiple
        className="hidden"
        onChange={async (e) => {
          if (e.target.files?.length && onImportMediaFiles) {
            await onImportMediaFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Inspector Header */}
      <div className="h-11 px-4 border-b border-zinc-800/80 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Sliders className="w-4 h-4 text-cyan-400 shrink-0" />
          <span className="font-display font-semibold text-sm text-white truncate">{toolTitle}</span>
        </div>
        <button
          type="button"
          onClick={() => onSelectTool(null)}
          className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Inspector Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTool === 'canvas' && onUpdateProject && (
          <CanvasStudioPanel
            project={project}
            selectedClip={targetVisualClip}
            onUpdateProject={onUpdateProject}
            onUpdateClip={onUpdateClip}
            onMatchVideoAspectRatio={onMatchVideoAspectRatio}
          />
        )}

        {activeTool === 'animation' && (
          <AnimationStudioPanel
            targetClip={targetVisualClip}
            activeTab={animationTab}
            onTabChange={onAnimationTabChange}
            onUpdateClip={onUpdateClip}
            onAddAnimationLayerClip={onAddAnimationLayerClip}
            onSelectTool={onSelectTool}
          />
        )}

        {activeTool === 'volume' && (
          <div className="space-y-4">
            {targetAudioClip ? (
              <div className="p-3.5 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white truncate">{targetAudioClip.name}</span>
                  <button
                    type="button"
                    onClick={() => onUpdateClip(targetAudioClip.id, (c) => ({ ...c, muted: !c.muted }), true)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      targetAudioClip.muted ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {targetAudioClip.muted ? 'Muted' : 'Audio On'}
                  </button>
                </div>
                <SliderRow
                  label="Volume"
                  value={Math.round(targetAudioClip.volume * 100)}
                  min={0}
                  max={200}
                  unit="%"
                  onChange={(v) => onUpdateClip(targetAudioClip.id, (c) => ({ ...c, volume: v / 100 }))}
                />
                <SliderRow
                  label="Fade In"
                  value={targetAudioClip.fadeIn}
                  min={0}
                  max={4}
                  step={0.1}
                  unit="s"
                  onChange={(v) => onUpdateClip(targetAudioClip.id, (c) => ({ ...c, fadeIn: v }))}
                />
                <SliderRow
                  label="Fade Out"
                  value={targetAudioClip.fadeOut}
                  min={0}
                  max={4}
                  step={0.1}
                  unit="s"
                  onChange={(v) => onUpdateClip(targetAudioClip.id, (c) => ({ ...c, fadeOut: v }))}
                />
                <SliderRow
                  label="Noise Reduction"
                  value={targetAudioClip.noiseReduction ?? 0}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => onUpdateClip(targetAudioClip.id, (c) => ({ ...c, noiseReduction: v }))}
                />
                {targetAudioClip.type === 'video' && (
                  <button
                    type="button"
                    onClick={() => onExtractAudio(targetAudioClip.id)}
                    className="min-h-[38px] w-full rounded-xl bg-[#0D0E14] border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileAudio className="w-3.5 h-3.5" />
                    <span>Extract Audio to Audio Track</span>
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs text-zinc-400">Select a video or music clip to control volume and fades.</p>
            )}
          </div>
        )}

        {activeTool === 'laser' && (
          <LaserStudioPanel
            project={project}
            selectedClip={selectedClip}
            currentTime={currentTime}
            onSelectClip={onSelectClip}
            onUpdateClip={onUpdateClip}
            onAddLaserLayerClip={onAddLaserLayerClip}
          />
        )}

        {activeTool === 'glow' && (
          <GlowStudioPanel
            project={project}
            targetClip={selectedClip}
            beforeAfterSplit={beforeAfterSplit}
            onBeforeAfterChange={onBeforeAfterChange}
            onSelectClip={onSelectClip}
            onUpdateClip={onUpdateClip}
          />
        )}

        {activeTool === 'ai' && (
          <AiToolsPanel
            project={project}
            selectedClip={selectedClip}
            onUpdateClip={onUpdateClip}
            onAddGeneratedVideoAsset={onAddVideoAsset}
            onAddGeneratedAudioAsset={onAddAudioAsset}
            onSceneSplitClip={onSceneSplitClip}
            onBeatSyncProject={onBeatSyncProject}
            onSwitchTool={(t) => onSelectTool(t)}
            onTranslateCaptions={onTranslateCaptions}
          />
        )}

        {(activeTool === 'effects' || activeTool === 'filters') && (
          <EffectsFiltersPanel
            mode={activeTool}
            project={project}
            targetVisualClip={targetVisualClip}
            beforeAfterSplit={beforeAfterSplit}
            onBeforeAfterChange={onBeforeAfterChange}
            onUpdateClip={onUpdateClip}
            onAddCustomLut={onAddCustomLut}
          />
        )}

        {activeTool === 'text' && (
          <TextStudioPanel
            selectedClip={selectedClip}
            onAddTextClip={onAddTextClip}
            onUpdateClip={onUpdateClip}
          />
        )}

        {/* AUDIO & VOICE CHANGER STUDIO */}
        {activeTool === 'audio' && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => audioFileRef.current?.click()}
                className="min-h-[42px] flex-1 px-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Import Audio</span>
              </button>
              <button
                type="button"
                onClick={() => onBeatSyncProject()}
                className="min-h-[42px] px-3 rounded-xl bg-[#161822] border border-zinc-800 text-xs font-medium text-purple-300 flex items-center gap-1.5 cursor-pointer"
              >
                <Activity className="w-4 h-4" />
                <span>Beat Sync</span>
              </button>
            </div>

            {targetAudioClip && (
              <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white truncate">{targetAudioClip.name}</span>
                  <button
                    type="button"
                    onClick={() => onUpdateClip(targetAudioClip.id, (c) => ({ ...c, muted: !c.muted }), true)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                      targetAudioClip.muted ? 'bg-rose-500/20 text-rose-400' : 'bg-zinc-800 text-zinc-200'
                    }`}
                  >
                    {targetAudioClip.muted ? 'Muted' : 'Active'}
                  </button>
                </div>
                <SliderRow
                  label="Volume"
                  value={Math.round(targetAudioClip.volume * 100)}
                  min={0}
                  max={200}
                  unit="%"
                  onChange={(v) => onUpdateClip(targetAudioClip.id, (c) => ({ ...c, volume: v / 100 }))}
                />
                <SliderRow
                  label="Fade In"
                  value={targetAudioClip.fadeIn}
                  min={0}
                  max={4}
                  step={0.1}
                  unit="s"
                  onChange={(v) => onUpdateClip(targetAudioClip.id, (c) => ({ ...c, fadeIn: v }))}
                />
                <SliderRow
                  label="Fade Out"
                  value={targetAudioClip.fadeOut}
                  min={0}
                  max={4}
                  step={0.1}
                  unit="s"
                  onChange={(v) => onUpdateClip(targetAudioClip.id, (c) => ({ ...c, fadeOut: v }))}
                />
                <SliderRow
                  label="Noise Reduction"
                  value={targetAudioClip.noiseReduction ?? 0}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => onUpdateClip(targetAudioClip.id, (c) => ({ ...c, noiseReduction: v }))}
                />
                <div className="space-y-1.5">
                  <div className="text-xs text-zinc-400">Voice Changer FX</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['none', 'deep', 'chipmunk', 'robot', 'radio', 'echo'] as VoiceChangerMode[]).map((vc) => (
                      <button
                        key={vc}
                        type="button"
                        onClick={() => onUpdateClip(targetAudioClip.id, (c) => ({ ...c, voiceChanger: vc }), true)}
                        className={`py-1.5 rounded-lg border text-[11px] capitalize cursor-pointer ${
                          (targetAudioClip.voiceChanger || 'none') === vc
                            ? 'bg-purple-500/20 border-purple-500 text-white font-semibold'
                            : 'bg-[#0D0E14] border-zinc-800 text-zinc-300'
                        }`}
                      >
                        {vc}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-semibold text-zinc-400">Built-In Studio Music</div>
              {BUILTIN_MUSIC_TRACKS.map((m) => (
                <div
                  key={m.id}
                  className="p-2.5 rounded-xl bg-[#161822] border border-zinc-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white truncate">{m.title}</div>
                    <div className="text-[11px] text-zinc-400 font-mono-tabular">
                      {m.genre} · {m.bpm} BPM · {m.duration}s
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(busyMsg)}
                    onClick={async () => {
                      setBusyMsg(m.id);
                      await onAddBuiltInMusic(m.id);
                      setBusyMsg(null);
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-xs font-semibold text-white shrink-0 cursor-pointer"
                  >
                    {busyMsg === m.id ? 'Adding...' : 'Add'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SOUND EFFECTS (SFX) STUDIO */}
        {activeTool === 'sfx' && (
          <div className="space-y-3">
            <div className="text-xs text-zinc-400">Instant Sound Effects Synth (adds directly at playhead)</div>
            {STORE_SFX_ITEMS.map((sfx) => (
              <div
                key={sfx.id}
                className="p-2.5 rounded-xl bg-[#161822] border border-zinc-800 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{sfx.title}</div>
                  <div className="text-[10px] text-zinc-400 font-mono-tabular">
                    {sfx.category} · {sfx.duration}s
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyMsg === sfx.id}
                  onClick={async () => {
                    setBusyMsg(sfx.id);
                    const asset = await generateStoreSfxAsset(sfx);
                    onAddAudioAsset(asset);
                    setBusyMsg(null);
                  }}
                  className="min-h-[34px] px-3 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {busyMsg === sfx.id ? '...' : '+ Add'}
                </button>
              </div>
            ))}
            {SFX_PRESETS.slice(0, 3).map((sp) => (
              <div key={sp.id} className="hidden">{sp.title}</div>
            ))}
          </div>
        )}

        {/* AUTO CAPTIONS & SUBTITLES */}
        {activeTool === 'captions' && (
          <CaptionsStudioPanel
            project={project}
            selectedClip={selectedClip}
            onUpdateClip={onUpdateClip}
            onAddTextClip={onAddTextClip}
            onRunAutoCaptions={onRunAutoCaptions}
            onImportSrtText={onImportSrtText}
            onClearCaptions={onClearCaptions}
            onSeek={onSeek}
          />
        )}

        {/* TRANSITION STUDIO */}
        {activeTool === 'transitions' && (
          <TransitionStudioPanel
            targetVisualClip={targetVisualClip}
            onUpdateClip={onUpdateClip}
            onApplyToAllCuts={(type, dur, dir) => onApplyTransitionToAll?.(type, dur, dir)}
          />
        )}

        {/* STICKERS & EMOJI */}
        {activeTool === 'stickers' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-zinc-400">Emoji Stickers</div>
              <div className="grid grid-cols-6 gap-1.5">
                {EMOJI_STICKERS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => onAddStickerClip('emoji', em)}
                    className="h-10 rounded-xl bg-[#161822] hover:bg-zinc-800 border border-zinc-800 text-lg flex items-center justify-center cursor-pointer"
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-zinc-400">Vector Callouts & Badges</div>
              <div className="grid grid-cols-2 gap-2">
                {STICKER_DEFS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onAddStickerClip(st.id)}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-[#161822] hover:bg-zinc-800 border border-zinc-800 text-left flex items-center gap-2 cursor-pointer"
                  >
                    <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: st.color }} />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-white truncate">{st.label}</div>
                      <div className="text-[10px] text-zinc-400">{st.category}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {selectedClip?.type === 'sticker' && (
              <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
                <SliderRow
                  label="Sticker Scale"
                  value={selectedClip.transform.scale}
                  min={0.3}
                  max={3}
                  step={0.05}
                  unit="x"
                  onChange={(v) =>
                    onUpdateClip(selectedClip.id, (c) => ({ ...c, transform: { ...c.transform, scale: v } }))
                  }
                />
                <SliderRow
                  label="Rotation"
                  value={selectedClip.transform.rotation}
                  min={-180}
                  max={180}
                  unit="°"
                  onChange={(v) =>
                    onUpdateClip(selectedClip.id, (c) => ({ ...c, transform: { ...c.transform, rotation: v } }))
                  }
                />
              </div>
            )}
          </div>
        )}

        {/* KEYFRAMES & MOTION TRACKING */}
        {activeTool === 'keyframes' && (
          <div className="space-y-4">
            {targetAnyClip ? (
              <>
                <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-300 font-medium truncate">{targetAnyClip.name}</span>
                    <span className="font-mono-tabular text-purple-400">{targetAnyClip.keyframes.length} keyframes</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const localT = Math.max(0, Math.min(targetAnyClip.duration, currentTime - targetAnyClip.startTime));
                      onUpdateClip(
                        targetAnyClip.id,
                        (c) => {
                          const existing = c.keyframes.find((k) => Math.abs(k.time - localT) < 0.08);
                          if (existing) {
                            return {
                              ...c,
                              keyframes: c.keyframes.map((k) =>
                                k.id === existing.id
                                  ? {
                                      ...k,
                                      x: c.transform.x,
                                      y: c.transform.y,
                                      scale: c.transform.scale,
                                      rotation: c.transform.rotation,
                                      opacity: c.opacity,
                                    }
                                  : k
                              ),
                            };
                          }
                          return {
                            ...c,
                            keyframes: [
                              ...c.keyframes,
                              {
                                id: uid('kf'),
                                time: Number(localT.toFixed(2)),
                                x: c.transform.x,
                                y: c.transform.y,
                                scale: c.transform.scale,
                                rotation: c.transform.rotation,
                                opacity: c.opacity,
                                easing: 'easeInOut',
                              },
                            ],
                          };
                        },
                        true
                      );
                    }}
                    className="min-h-[40px] w-full px-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Diamond className="w-3.5 h-3.5" />
                    <span>Add / Set Keyframe at Playhead</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyMsg === 'motion-track'}
                    onClick={handleRunMotionTrack}
                    className="min-h-[38px] w-full px-3 rounded-xl bg-[#0D0E14] border border-blue-500/40 text-blue-200 font-semibold text-xs cursor-pointer"
                  >
                    {busyMsg === 'motion-track' ? 'Tracking...' : 'Auto Motion Track Layer'}
                  </button>
                  {trackStatus && <div className="text-[11px] text-blue-300">{trackStatus}</div>}
                </div>

                <div className="space-y-3">
                  <SliderRow
                    label="Position X"
                    value={targetAnyClip.transform.x}
                    min={-0.8}
                    max={0.8}
                    step={0.02}
                    onChange={(v) =>
                      onUpdateClip(targetAnyClip.id, (c) => ({ ...c, transform: { ...c.transform, x: v } }))
                    }
                  />
                  <SliderRow
                    label="Position Y"
                    value={targetAnyClip.transform.y}
                    min={-0.8}
                    max={0.8}
                    step={0.02}
                    onChange={(v) =>
                      onUpdateClip(targetAnyClip.id, (c) => ({ ...c, transform: { ...c.transform, y: v } }))
                    }
                  />
                  <SliderRow
                    label="Scale"
                    value={targetAnyClip.transform.scale}
                    min={0.3}
                    max={2.5}
                    step={0.02}
                    unit="x"
                    onChange={(v) =>
                      onUpdateClip(targetAnyClip.id, (c) => ({ ...c, transform: { ...c.transform, scale: v } }))
                    }
                  />
                  <SliderRow
                    label="Rotation"
                    value={targetAnyClip.transform.rotation}
                    min={-180}
                    max={180}
                    unit="°"
                    onChange={(v) =>
                      onUpdateClip(targetAnyClip.id, (c) => ({ ...c, transform: { ...c.transform, rotation: v } }))
                    }
                  />
                  <SliderRow
                    label="Opacity"
                    value={Math.round(targetAnyClip.opacity * 100)}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) => onUpdateClip(targetAnyClip.id, (c) => ({ ...c, opacity: v / 100 }))}
                  />
                </div>

                {targetAnyClip.keyframes.length > 0 && (
                  <div className="space-y-1.5">
                    {[...targetAnyClip.keyframes]
                      .sort((a, b) => a.time - b.time)
                      .map((kf) => (
                        <div
                          key={kf.id}
                          className="p-2 rounded-xl bg-[#161822] border border-zinc-800 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-mono-tabular text-amber-400">{kf.time.toFixed(2)}s</span>
                          <span className="text-zinc-400 truncate">
                            ({kf.x.toFixed(2)}, {kf.y.toFixed(2)}) · {kf.scale.toFixed(2)}x
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateClip(
                                targetAnyClip.id,
                                (c) => ({ ...c, keyframes: c.keyframes.filter((k) => k.id !== kf.id) }),
                                true
                              )
                            }
                            className="p-1 text-zinc-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-zinc-400">Select a clip on the timeline to animate keyframes.</p>
            )}
          </div>
        )}

        {/* SPEED + REVERSE + FREEZE FRAME + SMOOTH SLOW-MO */}
        {activeTool === 'speed' && (
          <div className="space-y-4">
            {targetAnyClip ? (
              <>
                <SliderRow
                  label="Playback Speed"
                  value={targetAnyClip.speed}
                  min={0.1}
                  max={10}
                  step={0.1}
                  unit="x"
                  onChange={(newSpeed) => {
                    onUpdateClip(targetAnyClip.id, (c) => {
                      const baseSpan = Math.max(0.2, c.outPoint - c.inPoint);
                      return {
                        ...c,
                        speed: newSpeed,
                        duration: Math.max(0.2, Number((baseSpan / newSpeed).toFixed(2))),
                      };
                    });
                  }}
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {[0.1, 0.25, 0.5, 1, 1.5, 2, 5, 10].map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() =>
                        onUpdateClip(
                          targetAnyClip.id,
                          (c) => {
                            const baseSpan = Math.max(0.2, c.outPoint - c.inPoint);
                            return {
                              ...c,
                              speed: sp,
                              duration: Math.max(0.2, Number((baseSpan / sp).toFixed(2))),
                            };
                          },
                          true
                        )
                      }
                      className={`min-h-[36px] rounded-lg border font-mono-tabular text-xs cursor-pointer ${
                        Math.abs(targetAnyClip.speed - sp) < 0.05
                          ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white border-transparent font-bold'
                          : 'bg-[#161822] border-zinc-800 text-zinc-300'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>

                {targetAnyClip.type === 'video' && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onUpdateClip(targetAnyClip.id, (c) => ({ ...c, reversed: !c.reversed }), true)}
                      className={`min-h-[42px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        targetAnyClip.reversed
                          ? 'bg-purple-600 text-white border-purple-500'
                          : 'bg-[#161822] border-zinc-800 text-zinc-300'
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{targetAnyClip.reversed ? 'Reversed' : 'Reverse Video'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onFreezeFrame(targetAnyClip.id)}
                      className="min-h-[42px] rounded-xl bg-[#161822] border border-zinc-800 hover:border-blue-500 text-xs font-semibold text-blue-300 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Freeze Frame</span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onUpdateClip(
                      targetAnyClip.id,
                      (c) => ({ ...c, smoothSlowMo: !c.smoothSlowMo, speedCurve: !c.smoothSlowMo ? 'slowmo' : 'uniform' }),
                      true
                    )
                  }
                  className={`min-h-[40px] w-full rounded-xl border text-xs font-semibold cursor-pointer ${
                    targetAnyClip.smoothSlowMo
                      ? 'bg-blue-500/20 border-blue-500 text-blue-200'
                      : 'bg-[#161822] border-zinc-800 text-zinc-300'
                  }`}
                >
                  {targetAnyClip.smoothSlowMo ? 'Smooth Optical Slow-Mo: Enabled' : 'Enable Smooth Slow-Mo Interpolation'}
                </button>
              </>
            ) : (
              <p className="text-xs text-zinc-400">Select a clip to adjust speed.</p>
            )}
          </div>
        )}

        {/* SPEED RAMPING CURVES */}
        {activeTool === 'motion' && (
          <div className="space-y-3">
            {targetAnyClip ? (
              (
                [
                  { id: 'uniform', name: 'Uniform Linear', desc: 'Constant playback rate' },
                  { id: 'slowmo', name: 'Smooth Slow-Mo (0.5x)', desc: 'Cinematic center deceleration' },
                  { id: 'bullet', name: 'Bullet Time Ramp', desc: 'Fast entry · Ultra-slow peak · Fast exit' },
                  { id: 'hyperlapse', name: 'Hyper-Lapse 4x', desc: 'Progressive time-lapse acceleration' },
                  { id: 'flash', name: 'Flash Beat Cut', desc: 'Snappy ease-out momentum' },
                ] as Array<{ id: SpeedCurveMode; name: string; desc: string }>
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() =>
                    onUpdateClip(
                      targetAnyClip.id,
                      (c) => {
                        const targetSpeed = mode.id === 'slowmo' ? 0.5 : mode.id === 'hyperlapse' ? 4 : c.speed;
                        const baseSpan = Math.max(0.2, c.outPoint - c.inPoint);
                        return {
                          ...c,
                          speedCurve: mode.id,
                          speed: targetSpeed,
                          duration: Math.max(0.2, Number((baseSpan / targetSpeed).toFixed(2))),
                        };
                      },
                      true
                    )
                  }
                  className={`w-full p-3 rounded-xl border text-left cursor-pointer ${
                    targetAnyClip.speedCurve === mode.id
                      ? 'bg-purple-500/15 border-purple-500'
                      : 'bg-[#161822] border-zinc-800'
                  }`}
                >
                  <div className="text-xs font-semibold text-white">{mode.name}</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">{mode.desc}</div>
                </button>
              ))
            ) : (
              <p className="text-xs text-zinc-400">Select a clip to apply speed ramps.</p>
            )}
          </div>
        )}

        {/* CUTOUT STUDIO (AI Background Removal, Person/Object Cutout, Green Screen, Outline & Neon) */}
        {(activeTool === 'cutout' || activeTool === 'chromakey' || activeTool === 'bgremove') && (
          <CutoutStudioPanel
            key={activeTool}
            project={project}
            targetVisualClip={targetVisualClip}
            currentTime={currentTime}
            initialSubTab={activeTool === 'chromakey' ? 'chroma' : 'cutout'}
            onUpdateClip={onUpdateClip}
            onSelectTool={onSelectTool}
          />
        )}

        {/* STABILIZATION */}
        {activeTool === 'stabilize' && (
          <div className="space-y-4">
            {targetVisualClip ? (
              <>
                <SliderRow
                  label="Gyro Stabilization"
                  value={targetVisualClip.stabilization}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => onUpdateClip(targetVisualClip.id, (c) => ({ ...c, stabilization: v }))}
                />
                <div className="flex gap-2">
                  {[0, 35, 70, 100].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => onUpdateClip(targetVisualClip.id, (c) => ({ ...c, stabilization: lvl }), true)}
                      className={`flex-1 min-h-[38px] rounded-lg border text-xs font-mono-tabular cursor-pointer ${
                        targetVisualClip.stabilization === lvl
                          ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white border-transparent font-bold'
                          : 'bg-[#161822] border-zinc-800 text-zinc-300'
                      }`}
                    >
                      {lvl === 0 ? 'Off' : `${lvl}%`}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs text-zinc-400">Select a video clip to stabilize.</p>
            )}
          </div>
        )}

        {/* ADJUST & COLOR GRADING (InShot Adjust tool) */}
        {(activeTool === 'color' || activeTool === 'adjust') && (
          <div className="space-y-3.5">
            {targetVisualClip ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onBeforeAfterChange(beforeAfterSplit === null ? 0.5 : null)}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer ${
                      beforeAfterSplit !== null
                        ? 'bg-purple-600/25 border-purple-500 text-white'
                        : 'bg-[#161822] border-zinc-800 text-zinc-300'
                    }`}
                  >
                    {beforeAfterSplit !== null ? 'Hide Compare' : 'Before / After'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateClip(
                        targetVisualClip.id,
                        (c) => ({
                          ...c,
                          hdrBoost: 0,
                          aiEnhance: 0,
                          colorGrade: { ...DEFAULT_COLOR_GRADE },
                        }),
                        true
                      )
                    }
                    className="text-xs text-purple-400 hover:underline cursor-pointer"
                  >
                    Reset All
                  </button>
                </div>
                <SliderRow
                  label="HDR Boost"
                  value={targetVisualClip.hdrBoost ?? 0}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => onUpdateClip(targetVisualClip.id, (c) => ({ ...c, hdrBoost: v }))}
                />
                {(
                  [
                    ['exposure', 'Exposure', -100, 100],
                    ['brightness', 'Brightness', -100, 100],
                    ['contrast', 'Contrast', -100, 100],
                    ['saturation', 'Saturation', -100, 100],
                    ['vibrance', 'Vibrance', -100, 100],
                    ['highlights', 'Highlights', -100, 100],
                    ['shadows', 'Shadows', -100, 100],
                    ['temperature', 'Temperature', -100, 100],
                    ['tint', 'Tint', -100, 100],
                    ['clarity', 'Clarity', -100, 100],
                    ['sharpen', 'Sharpness', 0, 100],
                    ['fade', 'Fade', 0, 100],
                    ['vignette', 'Vignette', 0, 100],
                  ] as const
                ).map(([key, label, min, max]) => (
                  <SliderRow
                    key={key}
                    label={label}
                    value={targetVisualClip.colorGrade[key] ?? 0}
                    min={min}
                    max={max}
                    onChange={(v) =>
                      onUpdateClip(targetVisualClip.id, (c) => ({
                        ...c,
                        colorGrade: { ...c.colorGrade, [key]: v },
                      }))
                    }
                  />
                ))}
              </>
            ) : (
              <p className="text-xs text-zinc-400">Select a clip to adjust color grading.</p>
            )}
          </div>
        )}

        {/* POSITION, SCALE, ROTATE & CROP STUDIO */}
        {activeTool === 'crop' && (
          <PositionStudioPanel
            project={project}
            selectedClip={selectedClip}
            currentTime={currentTime}
            onSelectClip={onSelectClip}
            onUpdateClip={onUpdateClip}
            onSeek={onSeek}
            onMatchVideoAspectRatio={onMatchVideoAspectRatio}
          />
        )}

        {/* MASK STUDIO */}
        {activeTool === 'mask' && (
          <MaskStudioPanel
            project={project}
            targetClip={selectedClip}
            currentTime={currentTime}
            onSelectClip={onSelectClip}
            onUpdateClip={onUpdateClip}
            onSeek={onSeek}
          />
        )}

        {/* BLEND MODES STUDIO */}
        {activeTool === 'blend' && (
          <BlendStudioPanel
            project={project}
            targetClip={selectedClip}
            beforeAfterSplit={beforeAfterSplit}
            onBeforeAfterChange={onBeforeAfterChange}
            onSelectClip={onSelectClip}
            onUpdateClip={onUpdateClip}
          />
        )}

        {/* VIDEO ENHANCE STUDIO */}
        {activeTool === 'enhance' && (
          <EnhanceStudioPanel
            project={project}
            targetClip={selectedClip}
            beforeAfterSplit={beforeAfterSplit}
            onBeforeAfterChange={onBeforeAfterChange}
            onSelectClip={onSelectClip}
            onUpdateClip={onUpdateClip}
          />
        )}

        {/* MOTION TRACKING STUDIO */}
        {activeTool === 'tracking' && (
          <MotionTrackingPanel
            project={project}
            selectedClip={selectedClip}
            currentTime={currentTime}
            onSelectClip={onSelectClip}
            onUpdateClip={onUpdateClip}
            onAddTrackedText={onAddTrackedText}
            onAddTrackedSticker={onAddTrackedSticker}
            onSeek={onSeek}
          />
        )}

        {/* VOICEOVER */}
        {activeTool === 'voice' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#161822] border border-zinc-800 space-y-4 text-center">
              <div className="font-mono-tabular text-2xl font-bold text-white">{formatTimecode(recSeconds)}</div>
              <div className="h-3 rounded-full bg-zinc-900 overflow-hidden border border-zinc-800">
                <div className="h-full bg-gradient-to-r from-purple-500 to-blue-500 transition-all duration-75" style={{ width: `${recLevel}%` }} />
              </div>
              {recError && <div className="text-xs text-rose-400">{recError}</div>}
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startVoiceRecording}
                  className="min-h-[46px] w-full rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                  <span>Start Voiceover Recording</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopVoiceRecording}
                  className="min-h-[46px] w-full rounded-xl bg-zinc-100 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-current" />
                  <span>Stop & Add to Audio Track</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* AUDIO EXTRACTION */}
        {activeTool === 'extract' && (
          <div className="space-y-4">
            {selectedClip?.type === 'video' ? (
              <div className="p-4 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <AudioWaveform className="w-4 h-4 text-emerald-400" />
                  <span className="truncate">{selectedClip.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onExtractAudio(selectedClip.id)}
                  className="min-h-[44px] w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <FileAudio className="w-4 h-4" />
                  <span>Extract Audio to Track</span>
                </button>
              </div>
            ) : (
              <p className="text-xs text-zinc-400">Tap a video clip on the timeline to extract its audio track.</p>
            )}
          </div>
        )}

        {/* PiP OVERLAY */}
        {activeTool === 'pip' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => pipFileRef.current?.click()}
              className="min-h-[44px] w-full px-4 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" />
              <span>Add Picture-in-Picture Media</span>
            </button>

            {selectedClip &&
            project.tracks.find((t) => t.id === selectedClip.trackId)?.kind === 'overlay' &&
            selectedClip.type !== 'sticker' ? (
              <div className="space-y-3">
                <SliderRow
                  label="PiP Scale"
                  value={selectedClip.transform.scale}
                  min={0.2}
                  max={2.2}
                  step={0.02}
                  unit="x"
                  onChange={(v) =>
                    onUpdateClip(selectedClip.id, (c) => ({ ...c, transform: { ...c.transform, scale: v } }))
                  }
                />
                <SliderRow
                  label="Corner Radius"
                  value={selectedClip.borderRadius}
                  min={0}
                  max={140}
                  unit="px"
                  onChange={(v) => onUpdateClip(selectedClip.id, (c) => ({ ...c, borderRadius: v }))}
                />
                <SliderRow
                  label="Border Width"
                  value={selectedClip.pipBorderWidth}
                  min={0}
                  max={16}
                  unit="px"
                  onChange={(v) => onUpdateClip(selectedClip.id, (c) => ({ ...c, pipBorderWidth: v }))}
                />
              </div>
            ) : (
              <p className="text-xs text-zinc-400">
                Import a video or photo as a PiP overlay, then drag it directly on the preview canvas.
              </p>
            )}
          </div>
        )}

        {/* MEDIA & ASSET LIBRARY BIN */}
        {(activeTool === 'media' || activeTool === 'assets') && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => mediaFileRef.current?.click()}
                className="min-h-[44px] px-3 rounded-xl bg-white hover:bg-zinc-100 text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Video / Photo</span>
              </button>
              <button
                type="button"
                onClick={() => pipFileRef.current?.click()}
                className="min-h-[44px] px-3 rounded-xl bg-[#161822] hover:bg-zinc-800 border border-zinc-800 text-cyan-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                <span>Add Overlay</span>
              </button>
            </div>

            <div className="text-xs font-semibold text-zinc-400 pt-1">
              Project Media Bin ({Object.keys(project.assets).length} files)
            </div>
            {Object.values(project.assets).length === 0 ? (
              <p className="text-xs text-zinc-500">Tap &ldquo;Add Video / Photo&rdquo; above to import clips from your device.</p>
            ) : (
              Object.values(project.assets).map((asset) => (
                <div
                  key={asset.id}
                  className="p-2.5 rounded-xl bg-[#161822] border border-zinc-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white truncate">{asset.name}</div>
                    <div className="text-[10px] text-zinc-400 font-mono-tabular uppercase">
                      {asset.type} · {asset.duration.toFixed(1)}s
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInsertExistingAsset(asset)}
                    className="px-2.5 py-1.5 rounded-lg bg-cyan-500 text-zinc-950 text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    + Insert
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
