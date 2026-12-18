import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Film,
  FolderDown,
  Link2,
  Music,
  Pause,
  Play,
  RotateCw,
  Share2,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { TranslationStrings } from '../../data/i18n';
import { LEGAL_DOWNLOADABLE_VIDEOS } from '../../data/legalMediaCatalog';
import { inspectDownloadUrl } from '../../services/mediaApi';
import { saveMediaBlobToDevice, shareMediaNative } from '../../services/nativeGallery';
import { getMediaBlobFromDB } from '../../services/storage';
import { DownloadTask, DownloadableMediaItem } from '../../types/media';

interface DownloaderLibraryViewProps {
  t: TranslationStrings;
  downloads: DownloadTask[];
  searchQuery: string;
  onEnqueueCustomUrl: (info: {
    url: string;
    title: string;
    fileName: string;
    mimeType: string;
    kind: 'video' | 'audio';
    totalBytes: number;
  }) => void;
  onEnqueueCatalogItem: (item: DownloadableMediaItem) => void;
  onPauseTask: (id: string) => void;
  onResumeTask: (task: DownloadTask) => void;
  onCancelTask: (id: string) => void;
  onDeleteTask: (task: DownloadTask) => void;
  onPlayOfflineTask: (task: DownloadTask) => void;
}

export const DownloaderLibraryView: React.FC<DownloaderLibraryViewProps> = ({
  t,
  downloads,
  searchQuery,
  onEnqueueCustomUrl,
  onEnqueueCatalogItem,
  onPauseTask,
  onResumeTask,
  onCancelTask,
  onDeleteTask,
  onPlayOfflineTask,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [inspecting, setInspecting] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [urlNotice, setUrlNotice] = useState<string | null>(null);
  const [libraryFilter, setLibraryFilter] = useState<'all' | 'video' | 'audio'>('all');
  const [busyExportId, setBusyExportId] = useState<string | null>(null);

  const q = searchQuery.trim().toLowerCase();

  const activeTasks = useMemo(
    () =>
      downloads.filter(
        (d) =>
          d.status !== 'completed' &&
          (!q || d.title.toLowerCase().includes(q) || d.fileName.toLowerCase().includes(q))
      ),
    [downloads, q]
  );

  const completedTasks = useMemo(
    () =>
      downloads.filter(
        (d) =>
          d.status === 'completed' &&
          (libraryFilter === 'all' || d.kind === libraryFilter) &&
          (!q || d.title.toLowerCase().includes(q) || d.fileName.toLowerCase().includes(q))
      ),
    [downloads, libraryFilter, q]
  );

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes <= 0) return '0 MB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleInspectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = urlInput.trim();
    if (!raw) return;
    setInspecting(true);
    setUrlError(null);
    setUrlNotice(null);
    try {
      const info = await inspectDownloadUrl(raw);
      onEnqueueCustomUrl({
        url: info.url,
        title: info.fileName.replace(/\.[^/.]+$/, ''),
        fileName: info.fileName,
        mimeType: info.mimeType,
        kind: info.kind,
        totalBytes: info.contentLength,
      });
      setUrlInput('');
      setUrlNotice(`Added "${info.fileName}" to download queue.`);
      window.setTimeout(() => setUrlNotice(null), 3000);
    } catch (err) {
      setUrlError(
        err instanceof Error ? err.message : 'Unable to validate download URL.'
      );
    } finally {
      setInspecting(false);
    }
  };

  const handleSaveToDevice = async (task: DownloadTask) => {
    if (!task.blobId) return;
    setBusyExportId(task.id);
    try {
      const blob = await getMediaBlobFromDB(task.blobId);
      if (!blob) throw new Error('Offline file not found');
      const saved = await saveMediaBlobToDevice(blob, task.fileName, task.mimeType, task.kind);
      setUrlNotice(
        saved.savedToNativeGallery
          ? `Saved to ${saved.relativePath}`
          : `Downloaded "${saved.fileName}"`
      );
      window.setTimeout(() => setUrlNotice(null), 3200);
    } catch {
      setUrlError('Could not export file from offline cache.');
    } finally {
      setBusyExportId(null);
    }
  };

  const handleShareTask = async (task: DownloadTask) => {
    if (!task.blobId) return;
    const blob = await getMediaBlobFromDB(task.blobId);
    if (!blob) return;
    await shareMediaNative(blob, task.fileName, task.title, task.mimeType, task.contentUri);
  };

  return (
    <div className="space-y-7">
      <div>
        <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
          HTTP Range Resumable Engine · Android MediaStore
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white tracking-tight mt-0.5">
          {t.downloadsTitle}
        </h1>
      </div>

      {/* Direct Legal URL Downloader Form */}
      <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5 space-y-3.5">
        <form onSubmit={handleInspectSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder={t.pasteUrlPlaceholder}
              className="w-full h-11 pl-10 pr-3 rounded-xl bg-zinc-50 dark:bg-[#0C0D12] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white placeholder-zinc-500 focus:border-rose-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={inspecting || !urlInput.trim()}
            className="min-h-[44px] px-5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{inspecting ? 'Checking URL...' : t.inspectAndDownload}</span>
          </button>
        </form>

        <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
          {t.legalNote}
        </p>

        {urlError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{urlError}</span>
          </div>
        )}

        {urlNotice && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{urlNotice}</span>
          </div>
        )}
      </div>

      {/* Active Download Queue (Pause / Resume / Cancel) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white">
            {t.activeQueue} ({activeTasks.length})
          </h2>
        </div>

        {activeTasks.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-5 space-y-3">
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              No active transfers in queue. Queue any permitted direct MP4/MP3 link above or tap a quick open-license video below:
            </div>
            <div className="flex flex-wrap gap-2">
              {LEGAL_DOWNLOADABLE_VIDEOS.slice(0, 3).map((item) => {
                const already = downloads.some((d) => d.url === item.url && d.status === 'completed');
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={already}
                    onClick={() => onEnqueueCatalogItem(item)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-zinc-100 dark:bg-zinc-800/90 hover:bg-rose-600 hover:text-white text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-45 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{already ? `${item.title} (Saved)` : item.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {activeTasks.map((task) => {
              const pct =
                task.totalBytes > 0
                  ? Math.min(100, Math.round((task.receivedBytes / task.totalBytes) * 100))
                  : 0;
              return (
                <div
                  key={task.id}
                  className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                        {task.title}
                      </div>
                      <div className="text-xs font-mono-tabular text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {task.status.toUpperCase()} · {formatBytes(task.receivedBytes)}
                        {task.totalBytes > 0 ? ` / ${formatBytes(task.totalBytes)}` : ''}
                        {task.speedBps > 0 ? ` · ${formatBytes(task.speedBps)}/s` : ''}
                      </div>
                      {task.errorMessage && (
                        <div className="text-xs text-rose-500 mt-1">{task.errorMessage}</div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {task.status === 'downloading' ? (
                        <button
                          type="button"
                          onClick={() => onPauseTask(task.id)}
                          className="min-h-[38px] px-3 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Pause className="w-3.5 h-3.5" />
                          <span>{t.pause}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onResumeTask(task)}
                          className="min-h-[38px] px-3 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          <span>{task.status === 'error' ? t.retry : t.resume}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onCancelTask(task.id)}
                        aria-label={t.cancel}
                        className="min-w-[38px] min-h-[38px] rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-rose-500 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-rose-600 transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Offline Media Library */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white">
            {t.offlineLibrary} ({completedTasks.length})
          </h2>

          <div className="flex items-center gap-1.5">
            {(
              [
                ['all', 'All'],
                ['video', 'Videos'],
                ['audio', 'Audio'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setLibraryFilter(k)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  libraryFilter === k
                    ? 'bg-rose-600 text-white'
                    : 'bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {completedTasks.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-8 text-center space-y-2">
            <FolderDown className="w-8 h-8 text-zinc-400 mx-auto" />
            <div className="text-sm font-bold text-zinc-900 dark:text-white">
              Your offline vault is empty
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              Downloaded open-license videos and MP3 tracks are saved offline on your device for instant playback without internet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {completedTasks.map((task) => (
              <div
                key={task.id}
                className="rounded-2xl bg-white dark:bg-[#15171F] border border-zinc-200 dark:border-zinc-800 p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl bg-rose-600/10 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    {task.kind === 'audio' ? (
                      <Music className="w-5 h-5" />
                    ) : (
                      <Film className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                      {task.title}
                    </h3>
                    <div className="text-xs font-mono-tabular text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                      {formatBytes(task.totalBytes || task.receivedBytes)} · {task.qualityLabel}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {task.relativePath || task.fileName}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
                  <button
                    type="button"
                    onClick={() => onPlayOfflineTask(task)}
                    className="min-h-[40px] flex-1 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{t.playOffline}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyExportId === task.id}
                    onClick={() => handleSaveToDevice(task)}
                    className="min-h-[40px] px-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-900 dark:text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t.saveToGallery}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShareTask(task)}
                    aria-label="Share file"
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task)}
                    aria-label={t.deleteItem}
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:text-rose-500 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
