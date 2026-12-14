import React, { useRef, useState } from 'react';
import {
  Activity,
  AudioLines,
  Captions,
  Eraser,
  Film,
  Image,
  Languages,
  Mic,
  Scissors,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  applyNoiseReductionToAudio,
  detectVideoSceneCuts,
  inspectAndImportFile,
  synthesizeMotionVideoClip,
} from '../../services/mediaProcessor';
import { getPreviewDimensions } from '../../services/renderEngine';
import { mediaPool } from '../../services/storage';
import { MediaAsset, Project, TimelineClip, ToolId } from '../../types/editor';

interface AiToolsPanelProps {
  project: Project;
  selectedClip: TimelineClip | null;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
  onAddGeneratedVideoAsset: (asset: MediaAsset) => void;
  onAddGeneratedAudioAsset: (asset: MediaAsset) => void;
  onSceneSplitClip: (clipId: string, cutOffsets: number[]) => void;
  onBeatSyncProject: () => number;
  onSwitchTool: (tool: ToolId) => void;
  onTranslateCaptions: (targetLang: string, generateVoiceDub: boolean, voiceName: string) => Promise<string>;
}

const VOICES = [
  { id: 'Kore', label: 'Kore · Warm Studio' },
  { id: 'Puck', label: 'Puck · Upbeat Creator' },
  { id: 'Charon', label: 'Charon · Deep Cinema' },
  { id: 'Fenrir', label: 'Fenrir · Documentary' },
  { id: 'Zephyr', label: 'Zephyr · Crisp Narration' },
];

export const AiToolsPanel: React.FC<AiToolsPanelProps> = ({
  project,
  selectedClip,
  onUpdateClip,
  onAddGeneratedVideoAsset,
  onAddGeneratedAudioAsset,
  onSceneSplitClip,
  onBeatSyncProject,
  onSwitchTool,
  onTranslateCaptions,
}) => {
  const [aiTab, setAiTab] = useState<'video' | 'audio' | 'retouch'>('video');
  const [videoPrompt, setVideoPrompt] = useState('Neon cyberpunk Tokyo street rain reflections cinematic zoom');
  const [videoDur, setVideoDur] = useState(5);
  const [imgMotion, setImgMotion] = useState<'zoomIn' | 'panLeft' | 'panRight' | 'orbit'>('zoomIn');

  const [ttsText, setTtsText] = useState('Welcome to ALFA Editor Pro. Cut, glow, and export in 4K.');
  const [ttsVoice, setTtsVoice] = useState('Kore');
  const [ttsStyle, setTtsStyle] = useState('Energetic video narrator');
  const [translateLang, setTranslateLang] = useState('Hindi');
  const [translateWithDub, setTranslateWithDub] = useState(false);

  const [busy, setBusy] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const imgToVideoInputRef = useRef<HTMLInputElement>(null);

  const targetVisualClip =
    selectedClip && (selectedClip.type === 'video' || selectedClip.type === 'image')
      ? selectedClip
      : project.clips.find((c) => c.type === 'video' || c.type === 'image') ?? null;

  const targetVideoClip =
    selectedClip && selectedClip.type === 'video'
      ? selectedClip
      : project.clips.find((c) => c.type === 'video') ?? null;

  const targetAudioClip =
    selectedClip && (selectedClip.type === 'audio' || selectedClip.type === 'video')
      ? selectedClip
      : project.clips.find((c) => (c.type === 'audio' || c.type === 'video') && c.assetId) ?? null;

  // 1. AI Video Generator (Cloud Omni endpoint check + Gemini Storyboard Motion Synth)
  const handleAiVideoGenerate = async () => {
    if (!videoPrompt.trim()) return;
    setBusy('video-gen');
    setStatusMsg('Checking Cloud AI Video & generating storyboard...');
    const dims = getPreviewDimensions(project.aspectRatio);

    try {
      // Check cloud Omni endpoint first
      const cloudRes = await fetch('/api/ai/video-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: videoPrompt,
          aspectRatio: project.aspectRatio,
          duration: videoDur,
        }),
      });
      if (cloudRes.ok) {
        const payload = await cloudRes.json();
        if (payload.videoBase64) {
          const bin = atob(payload.videoBase64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const blob = new Blob([bytes], { type: payload.mimeType || 'video/mp4' });
          const asset = await inspectAndImportFile(blob, `AI Video - ${videoPrompt.slice(0, 18)}.mp4`);
          onAddGeneratedVideoAsset(asset);
          setStatusMsg('Cloud AI Video rendered & added to timeline.');
          setBusy(null);
          return;
        }
      }
    } catch {
      // Fallback smoothly to free-tier Storyboard Motion Synth
    }

    try {
      setStatusMsg('Generating AI Storyboard scenes & synthesizing motion video...');
      let scenes = undefined;
      try {
        const sbRes = await fetch('/api/ai/storyboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: videoPrompt, durationSeconds: videoDur }),
        });
        if (sbRes.ok) {
          const sbJson = await sbRes.json();
          if (Array.isArray(sbJson.scenes) && sbJson.scenes.length > 0) {
            scenes = sbJson.scenes;
          }
        }
      } catch {
        // Local gradient storyboard fallback
      }

      const webmBlob = await synthesizeMotionVideoClip({
        width: dims.width,
        height: dims.height,
        duration: videoDur,
        scenes,
        promptText: videoPrompt,
      });
      const asset = await inspectAndImportFile(webmBlob, `AI Motion - ${videoPrompt.slice(0, 18)}.webm`);
      onAddGeneratedVideoAsset(asset);
      setStatusMsg('AI Motion Video generated and added to timeline (free-tier storyboard + motion engine).');
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'AI Video synthesis failed.');
    } finally {
      setBusy(null);
    }
  };

  // 2. AI Image to Video
  const handleImageToVideo = async (file: File) => {
    setBusy('img-to-video');
    setStatusMsg('Animating image into motion video clip...');
    try {
      const url = URL.createObjectURL(file);
      const dims = getPreviewDimensions(project.aspectRatio);
      const blob = await synthesizeMotionVideoClip({
        width: dims.width,
        height: dims.height,
        duration: 5,
        imageUrl: url,
        motionStyle: imgMotion,
      });
      URL.revokeObjectURL(url);
      const asset = await inspectAndImportFile(blob, `I2V ${imgMotion} - ${file.name.replace(/\.[^/.]+$/, '')}.webm`);
      onAddGeneratedVideoAsset(asset);
      setStatusMsg(`Converted "${file.name}" into 5s ${imgMotion} video clip.`);
    } catch {
      setStatusMsg('Failed to animate image into video.');
    } finally {
      setBusy(null);
    }
  };

  // 3. AI Voice Generator
  const handleGenerateVoice = async () => {
    if (!ttsText.trim()) return;
    setBusy('tts');
    setStatusMsg('Synthesizing AI studio voiceover...');
    try {
      const resp = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: ttsText, voiceName: ttsVoice, style: ttsStyle }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.audioBase64) {
        setStatusMsg(data?.message || 'AI Voice Generator unavailable.');
        return;
      }
      const bin = atob(data.audioBase64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const wavBlob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      const asset = await inspectAndImportFile(wavBlob, `AI Voice (${ttsVoice}).wav`);
      onAddGeneratedAudioAsset(asset);
      setStatusMsg(`Generated AI voice "${ttsVoice}" and added to Audio track.`);
    } catch {
      setStatusMsg('AI Voice Generator request failed.');
    } finally {
      setBusy(null);
    }
  };

  // 4. AI Scene Detection
  const handleSceneDetect = async () => {
    if (!targetVideoClip?.assetId) {
      setStatusMsg('Import a video clip first for AI Scene Detection.');
      return;
    }
    setBusy('scene');
    setStatusMsg('Analyzing video frames for scene cuts...');
    try {
      const url = await mediaPool.resolveAssetUrl(targetVideoClip.assetId);
      if (!url) throw new Error('Video URL missing');
      const cuts = await detectVideoSceneCuts(url, targetVideoClip.duration);
      if (cuts.length === 0) {
        setStatusMsg('No sharp scene transitions detected inside this clip.');
      } else {
        onSceneSplitClip(targetVideoClip.id, cuts);
        setStatusMsg(`Detected ${cuts.length} scene cut(s) and split clip on timeline!`);
      }
    } catch {
      setStatusMsg('Scene detection could not analyze this video.');
    } finally {
      setBusy(null);
    }
  };

  // 5. AI Noise Removal
  const handleNoiseRemoval = async () => {
    if (!targetAudioClip?.assetId) {
      setStatusMsg('Select an audio or video clip first to remove background noise.');
      return;
    }
    setBusy('denoise');
    setStatusMsg('Running spectral gate & high-pass voice denoiser...');
    try {
      const asset = project.assets[targetAudioClip.assetId];
      const blob = await mediaPool.resolveBlob(targetAudioClip.assetId, asset?.staticUrl);
      if (!blob) throw new Error('Audio blob unavailable');
      const { asset: cleanAsset } = await applyNoiseReductionToAudio(blob, 80);
      onUpdateClip(targetAudioClip.id, (c) => ({ ...c, noiseReduction: 80 }), true);
      onAddGeneratedAudioAsset(cleanAsset);
      setStatusMsg('Denoised clean audio track added at playhead.');
    } catch {
      setStatusMsg('Could not decode audio stream for noise removal.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <input
        ref={imgToVideoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) {
            await handleImageToVideo(f);
            e.target.value = '';
          }
        }}
      />

      {/* AI Category Switcher */}
      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            { id: 'video', label: 'AI Video Gen' },
            { id: 'audio', label: 'Voice & Sync' },
            { id: 'retouch', label: 'Retouch & Cut' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setAiTab(t.id)}
            className={`min-h-[36px] rounded-xl text-xs font-semibold border cursor-pointer ${
              aiTab === t.id
                ? 'bg-gradient-to-r from-purple-600 to-blue-600 border-transparent text-white'
                : 'bg-[#161822] border-zinc-800 text-zinc-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div className="p-2.5 rounded-xl bg-purple-500/15 border border-purple-500/35 text-xs text-purple-200">
          {statusMsg}
        </div>
      )}

      {/* TAB 1: AI VIDEO GENERATOR & AI IMAGE TO VIDEO */}
      {aiTab === 'video' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <span>AI Video Generator</span>
            </div>
            <textarea
              rows={2}
              value={videoPrompt}
              onChange={(e) => setVideoPrompt(e.target.value)}
              placeholder="Describe scene, motion & aesthetic..."
              className="w-full rounded-xl bg-[#0D0E14] border border-zinc-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500"
            />
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">Clip Duration: {videoDur}s</span>
              <input
                type="range"
                min={3}
                max={10}
                value={videoDur}
                onChange={(e) => setVideoDur(Number(e.target.value))}
                className="w-28 studio-slider"
              />
            </div>
            <button
              type="button"
              disabled={busy === 'video-gen'}
              onClick={handleAiVideoGenerate}
              className="min-h-[42px] w-full rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Film className="w-4 h-4" />
              <span>{busy === 'video-gen' ? 'Generating Video...' : 'Generate AI Video Clip'}</span>
            </button>
            <div className="text-[10px] text-zinc-500 leading-relaxed">
              Uses Storyboard + Motion Synth on free tier; set a billing-enabled GEMINI_API_KEY in Secrets to enable cloud Omni video rendering.
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Image className="w-4 h-4 text-blue-400" />
              <span>AI Image to Video</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['zoomIn', 'panLeft', 'panRight', 'orbit'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setImgMotion(m)}
                  className={`min-h-[34px] rounded-lg border text-[11px] capitalize cursor-pointer ${
                    imgMotion === m
                      ? 'bg-blue-500/20 border-blue-500 text-white font-semibold'
                      : 'bg-[#0D0E14] border-zinc-800 text-zinc-400'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={busy === 'img-to-video'}
              onClick={() => imgToVideoInputRef.current?.click()}
              className="min-h-[42px] w-full rounded-xl bg-[#1E202E] hover:bg-zinc-800 border border-blue-500/40 text-blue-200 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Wand2 className="w-4 h-4" />
              <span>{busy === 'img-to-video' ? 'Animating Image...' : 'Pick Photo & Animate to Video'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: AI VOICE GENERATOR, AUTO CAPTIONS, TRANSLATION, BEAT SYNC, NOISE REMOVAL */}
      {aiTab === 'audio' && (
        <div className="space-y-3.5">
          {/* AI Voice Generator */}
          <div className="p-3.5 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Mic className="w-4 h-4 text-purple-400" />
              <span>AI Voice Generator (TTS)</span>
            </div>
            <textarea
              rows={2}
              value={ttsText}
              onChange={(e) => setTtsText(e.target.value)}
              className="w-full rounded-xl bg-[#0D0E14] border border-zinc-800 px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={ttsVoice}
                onChange={(e) => setTtsVoice(e.target.value)}
                className="h-9 rounded-lg bg-[#0D0E14] border border-zinc-800 px-2 text-xs text-white"
              >
                {VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={ttsStyle}
                onChange={(e) => setTtsStyle(e.target.value)}
                placeholder="Tone style..."
                className="h-9 rounded-lg bg-[#0D0E14] border border-zinc-800 px-2.5 text-xs text-white"
              />
            </div>
            <button
              type="button"
              disabled={busy === 'tts'}
              onClick={handleGenerateVoice}
              className="min-h-[40px] w-full rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-xs cursor-pointer"
            >
              {busy === 'tts' ? 'Synthesizing Voice...' : 'Generate AI Voice Track'}
            </button>
          </div>

          {/* AI Video Translation */}
          <div className="p-3.5 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Languages className="w-4 h-4 text-blue-400" />
              <span>AI Video Translation & Dub</span>
            </div>
            <div className="flex gap-2">
              <select
                value={translateLang}
                onChange={(e) => setTranslateLang(e.target.value)}
                className="flex-1 h-9 rounded-lg bg-[#0D0E14] border border-zinc-800 px-2.5 text-xs text-white"
              >
                {['Spanish', 'Hindi', 'French', 'Japanese', 'Portuguese', 'German', 'Arabic', 'English'].map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setTranslateWithDub((v) => !v)}
                className={`px-3 h-9 rounded-lg text-[11px] border font-medium cursor-pointer ${
                  translateWithDub ? 'bg-blue-500/20 border-blue-500 text-blue-200' : 'bg-[#0D0E14] border-zinc-800 text-zinc-400'
                }`}
              >
                + AI Dub
              </button>
            </div>
            <button
              type="button"
              disabled={busy === 'translate'}
              onClick={async () => {
                setBusy('translate');
                const msg = await onTranslateCaptions(translateLang, translateWithDub, ttsVoice);
                setStatusMsg(msg);
                setBusy(null);
              }}
              className="min-h-[38px] w-full rounded-xl bg-[#1E202E] hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-white cursor-pointer"
            >
              {busy === 'translate' ? 'Translating...' : `Translate Video to ${translateLang}`}
            </button>
          </div>

          {/* Quick Actions: Auto Captions, Beat Sync, Noise Removal */}
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => onSwitchTool('captions')}
              className="min-h-[40px] px-3 rounded-xl bg-[#161822] hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-200 flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Captions className="w-4 h-4 text-amber-400" />
                AI Auto Captions Studio
              </span>
              <span className="text-[11px] text-purple-400">Open →</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const count = onBeatSyncProject();
                setStatusMsg(count > 0 ? `Synced ${count} beat marker keyframes on active clips.` : 'Add a music or audio clip first for beat sync.');
              }}
              className="min-h-[40px] px-3 rounded-xl bg-[#161822] hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-200 flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-purple-400" />
                AI Beat Sync (Auto Beat Keyframes)
              </span>
              <span className="text-[11px] text-purple-400">Run</span>
            </button>

            <button
              type="button"
              disabled={busy === 'denoise'}
              onClick={handleNoiseRemoval}
              className="min-h-[40px] px-3 rounded-xl bg-[#161822] hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-200 flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <AudioLines className="w-4 h-4 text-emerald-400" />
                {busy === 'denoise' ? 'Denoising Audio...' : 'AI Noise Removal (Clean Speech)'}
              </span>
              <span className="text-[11px] text-emerald-400">Apply</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: AI ENHANCE, BACKGROUND REMOVER, OBJECT REMOVER, SCENE DETECTION */}
      {aiTab === 'retouch' && (
        <div className="space-y-3.5">
          {/* AI Scene Detection */}
          <div className="p-3.5 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Scissors className="w-4 h-4 text-purple-400" />
              <span>AI Scene Detection</span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Scans frame histograms and automatically splits your video clip at camera scene cuts.
            </p>
            <button
              type="button"
              disabled={busy === 'scene'}
              onClick={handleSceneDetect}
              className="min-h-[40px] w-full rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-xs cursor-pointer"
            >
              {busy === 'scene' ? 'Detecting Scene Cuts...' : 'Detect & Split Scenes'}
            </button>
          </div>

          {targetVisualClip ? (
            <>
              {/* AI Video Enhancement */}
              <div className="p-3.5 rounded-xl bg-[#161822] border border-zinc-800 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-white">AI Video Enhancement</span>
                  <span className="font-mono-tabular text-purple-300">{targetVisualClip.aiEnhance ?? 0}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={targetVisualClip.aiEnhance ?? 0}
                  onChange={(e) =>
                    onUpdateClip(targetVisualClip.id, (c) => ({ ...c, aiEnhance: Number(e.target.value) }))
                  }
                  className="w-full studio-slider"
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateClip(
                      targetVisualClip.id,
                      (c) => ({
                        ...c,
                        aiEnhance: 80,
                        hdrBoost: 45,
                        colorGrade: { ...c.colorGrade, sharpen: 35, contrast: 12 },
                      }),
                      true
                    )
                  }
                  className="w-full py-2 rounded-lg bg-[#0D0E14] border border-zinc-700 text-[11px] font-semibold text-zinc-200 cursor-pointer"
                >
                  One-Tap 4K AI Upscale & Clarity
                </button>
              </div>

              {/* AI Background Remover Quick Toggle */}
              <button
                type="button"
                onClick={() => onSwitchTool('bgremove')}
                className="w-full p-3 rounded-xl bg-[#161822] border border-zinc-800 flex items-center justify-between text-xs text-white cursor-pointer"
              >
                <span className="flex items-center gap-2 font-medium">
                  <Eraser className="w-4 h-4 text-blue-400" />
                  AI Background Remover Studio
                </span>
                <span className="text-purple-400">Open →</span>
              </button>

              {/* AI Object Remover */}
              <div className="p-3.5 rounded-xl bg-[#161822] border border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-white">AI Object Remover</div>
                    <div className="text-[10px] text-zinc-400">Inpaint watermark / object zone</div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateClip(
                        targetVisualClip.id,
                        (c) => ({
                          ...c,
                          objectRemover: {
                            ...(c.objectRemover ?? {
                              enabled: false,
                              x: 0.5,
                              y: 0.5,
                              width: 0.22,
                              height: 0.14,
                              feather: 35,
                            }),
                            enabled: !c.objectRemover?.enabled,
                          },
                        }),
                        true
                      )
                    }
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      targetVisualClip.objectRemover?.enabled
                        ? 'bg-purple-600 text-white'
                        : 'bg-zinc-800 text-zinc-300'
                    }`}
                  >
                    {targetVisualClip.objectRemover?.enabled ? 'Active' : 'Off'}
                  </button>
                </div>

                {targetVisualClip.objectRemover?.enabled && (
                  <div className="space-y-2 pt-1">
                    {(
                      [
                        { k: 'x', label: 'Patch X', min: 10, max: 90 },
                        { k: 'y', label: 'Patch Y', min: 10, max: 90 },
                        { k: 'width', label: 'Width', min: 5, max: 55 },
                        { k: 'height', label: 'Height', min: 5, max: 55 },
                      ] as const
                    ).map((s) => (
                      <div key={s.k} className="space-y-1">
                        <div className="flex justify-between text-[11px] text-zinc-400">
                          <span>{s.label}</span>
                          <span>{Math.round((targetVisualClip.objectRemover![s.k] ?? 0.2) * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={s.min}
                          max={s.max}
                          value={Math.round((targetVisualClip.objectRemover![s.k] ?? 0.2) * 100)}
                          onChange={(e) =>
                            onUpdateClip(targetVisualClip.id, (c) => ({
                              ...c,
                              objectRemover: {
                                ...c.objectRemover!,
                                [s.k]: Number(e.target.value) / 100,
                              },
                            }))
                          }
                          className="w-full studio-slider"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-zinc-400">Import or select a video/image clip to use AI Retouch tools.</p>
          )}
        </div>
      )}
    </div>
  );
};
