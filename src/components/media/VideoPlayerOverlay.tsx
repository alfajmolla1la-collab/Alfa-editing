import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { enterNativePictureInPicture } from '../../services/nativeGallery';
import { TranslationStrings } from '../../data/i18n';

export type ActiveVideoSource =
  | {
      kind: 'youtube';
      id: string;
      videoId: string;
      title: string;
      subtitle: string;
      thumbnail: string;
      embedUrl: string;
      watchUrl: string;
    }
  | {
      kind: 'direct';
      id: string;
      title: string;
      subtitle: string;
      thumbnail: string;
      src: string;
      isOffline?: boolean;
      downloadUrl?: string;
      fileName?: string;
      mimeType?: string;
    };

interface VideoPlayerOverlayProps {
  media: ActiveVideoSource;
  minimized: boolean;
  t: TranslationStrings;
  onToggleMinimize: () => void;
  onClose: () => void;
  onDownloadDirect?: () => void;
  alreadyDownloaded?: boolean;
}

export const VideoPlayerOverlay: React.FC<VideoPlayerOverlayProps> = ({
  media,
  minimized,
  t,
  onToggleMinimize,
  onClose,
  onDownloadDirect,
  alreadyDownloaded,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [playing, setPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [playbackRate, setPlaybackRate] = useState(1);

  useEffect(() => {
    setCurrentTime(0);
    setDuration(0);
    setPlaying(true);
  }, [media.id]);

  const formatTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const seekBy = (delta: number) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, Math.min(el.duration || 0, el.currentTime + delta));
  };

  const handleFullscreen = async () => {
    const host = containerRef.current;
    if (!host) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await host.requestFullscreen();
      }
    } catch {
      const vid = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
      vid?.webkitEnterFullscreen?.();
    }
  };

  const handlePictureInPicture = async () => {
    if (media.kind === 'direct' && videoRef.current && 'requestPictureInPicture' in videoRef.current) {
      try {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
          return;
        }
        await videoRef.current.requestPictureInPicture();
        return;
      } catch {
        // fallback to native Android PiP or in-app mini player
      }
    }
    const enteredNative = await enterNativePictureInPicture();
    if (!enteredNative) {
      onToggleMinimize();
    }
  };

  // Minimized In-App Floating Mini-PiP Window
  if (minimized) {
    return (
      <div className="fixed bottom-20 lg:bottom-6 right-3 sm:right-6 z-50 w-72 sm:w-80 rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-700 shadow-2xl">
        <div className="relative aspect-video bg-black">
          {media.kind === 'youtube' ? (
            <iframe
              src={`${media.embedUrl}?autoplay=1&rel=0`}
              title={media.title}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <video
              ref={videoRef}
              src={media.src}
              autoPlay
              playsInline
              className="w-full h-full object-contain"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            />
          )}
          <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleMinimize}
              aria-label="Expand player"
              className="w-8 h-8 rounded-lg bg-black/75 text-white flex items-center justify-center cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close mini player"
              className="w-8 h-8 rounded-lg bg-black/75 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <div className="px-3 py-2 flex items-center justify-between gap-2 bg-zinc-950 text-white">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold truncate">{media.title}</div>
            <div className="text-[11px] text-zinc-400 truncate">{media.subtitle}</div>
          </div>
          {media.kind === 'direct' && (
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause' : 'Play'}
              className="w-9 h-9 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
          )}
        </div>
      </div>
    );
  }

  // Expanded Video Theater Player
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-5">
      <div
        ref={containerRef}
        className="w-full max-w-4xl rounded-2xl bg-white dark:bg-[#13151D] border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-2xl flex flex-col max-h-[95vh]"
      >
        {/* Top Bar */}
        <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-medium text-rose-600 dark:text-rose-400 truncate">
              {media.subtitle}
            </div>
            <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white truncate">
              {media.title}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handlePictureInPicture}
              title={t.pipButton}
              className="min-h-[40px] px-3 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 flex items-center gap-1.5 cursor-pointer"
            >
              <PictureInPicture2 className="w-4 h-4 text-rose-500" />
              <span className="hidden sm:inline">{t.pipButton}</span>
            </button>
            <button
              type="button"
              onClick={onToggleMinimize}
              title="Minimize to corner player"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-zinc-100 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-200 flex items-center justify-center cursor-pointer"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close player"
              className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Video Viewport */}
        <div className="relative aspect-video w-full bg-black">
          {media.kind === 'youtube' ? (
            <iframe
              src={`${media.embedUrl}?autoplay=1&rel=0`}
              title={media.title}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
            />
          ) : (
            <video
              ref={videoRef}
              src={media.src}
              autoPlay
              playsInline
              className="w-full h-full object-contain"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            />
          )}
        </div>

        {/* Playback Controls */}
        {media.kind === 'direct' ? (
          <div className="p-4 space-y-3 bg-zinc-50 dark:bg-[#0F1118]">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono-tabular text-zinc-600 dark:text-zinc-400 w-10">
                {formatTime(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(1, duration)}
                step={0.1}
                value={currentTime}
                onChange={(e) => {
                  const tVal = Number(e.target.value);
                  setCurrentTime(tVal);
                  if (videoRef.current) videoRef.current.currentTime = tVal;
                }}
                className="flex-1 media-slider"
              />
              <span className="text-xs font-mono-tabular text-zinc-600 dark:text-zinc-400 w-10 text-right">
                {formatTime(duration)}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => seekBy(-10)}
                  aria-label="Rewind 10 seconds"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-zinc-200/70 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={playing ? 'Pause' : 'Play'}
                  className="min-w-[44px] min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => seekBy(10)}
                  aria-label="Forward 10 seconds"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-zinc-200/70 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center cursor-pointer"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextMuted = !muted;
                    setMuted(nextMuted);
                    if (videoRef.current) videoRef.current.muted = nextMuted;
                  }}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-zinc-200/70 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center cursor-pointer"
                >
                  {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setVolume(v);
                    setMuted(v === 0);
                    if (videoRef.current) {
                      videoRef.current.volume = v;
                      videoRef.current.muted = v === 0;
                    }
                  }}
                  className="hidden sm:block w-20 media-slider"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Playback speed"
                  value={playbackRate}
                  onChange={(e) => {
                    const rate = Number(e.target.value);
                    setPlaybackRate(rate);
                    if (videoRef.current) videoRef.current.playbackRate = rate;
                  }}
                  className="h-10 px-2.5 rounded-xl bg-zinc-200/70 dark:bg-zinc-800 text-xs font-mono-tabular font-semibold text-zinc-900 dark:text-white cursor-pointer"
                >
                  {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                    <option key={r} value={r}>
                      {r}x
                    </option>
                  ))}
                </select>

                {onDownloadDirect && !media.isOffline && (
                  <button
                    type="button"
                    onClick={onDownloadDirect}
                    disabled={alreadyDownloaded}
                    className="min-h-[40px] px-3.5 rounded-xl bg-rose-600/10 dark:bg-rose-500/15 border border-rose-500/35 text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{alreadyDownloaded ? 'Saved Offline' : 'Download'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleFullscreen}
                  className="min-h-[40px] px-3 rounded-xl bg-zinc-200/70 dark:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.fullscreen}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="px-4 py-3 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs bg-zinc-50 dark:bg-[#0F1118]">
            <span className="text-zinc-600 dark:text-zinc-400">{t.discoverNote}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleFullscreen}
                className="min-h-[38px] px-3 rounded-xl bg-zinc-200 dark:bg-zinc-800 font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>{t.fullscreen}</span>
              </button>
              <a
                href={media.watchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold flex items-center gap-1.5"
              >
                <span>{t.openYoutube}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
