import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  Heart,
  Music,
  Play,
  Plus,
  Search,
  Shield,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  MUSIC_STORE_CATEGORIES,
  SFX_STORE_CATEGORIES,
  STORE_MUSIC_ITEMS,
  STORE_SFX_ITEMS,
  STORE_TEMPLATES,
  STORE_TEMPLATE_CATEGORIES,
  StoreMusicItem,
  StoreSfxItem,
  StoreTemplateItem,
} from '../data/storeCatalog';
import {
  generateStoreMusicAsset,
  generateStoreSfxAsset,
  inspectAndImportFile,
  uid,
} from '../services/mediaProcessor';
import { CustomStoreUpload, getKV, mediaPool, setKV } from '../services/storage';
import { AspectRatio, MediaAsset } from '../types/editor';

interface StoreScreenProps {
  hasActiveProject: boolean;
  onClose: () => void;
  onUseTemplateNewProject: (tpl: StoreTemplateItem) => Promise<void>;
  onApplyTemplateToActive?: (tpl: StoreTemplateItem) => Promise<void>;
  onAddAudioAssetToTimeline?: (asset: MediaAsset) => void;
  onImportCustomAudioToTimeline?: (files: FileList) => Promise<void>;
}

interface DownloadedStoreRecord {
  id: string;
  kind: 'template' | 'music' | 'sfx';
  title: string;
  assetId?: string;
  downloadedAt: number;
}

export const StoreScreen: React.FC<StoreScreenProps> = ({
  hasActiveProject,
  onClose,
  onUseTemplateNewProject,
  onApplyTemplateToActive,
  onAddAudioAssetToTimeline,
  onImportCustomAudioToTimeline,
}) => {
  const [tab, setTab] = useState<'templates' | 'music' | 'sfx' | 'library' | 'admin'>('templates');
  const [search, setSearch] = useState('');
  const [tplCategory, setTplCategory] = useState<string>('All');
  const [musicCategory, setMusicCategory] = useState<string>('All');
  const [sfxCategory, setSfxCategory] = useState<string>('All');

  const [favorites, setFavorites] = useState<string[]>([]);
  const [recentlyUsed, setRecentlyUsed] = useState<string[]>([]);
  const [downloads, setDownloads] = useState<Record<string, DownloadedStoreRecord>>({});
  const [customUploads, setCustomUploads] = useState<CustomStoreUpload[]>([]);
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});

  const [previewTpl, setPreviewTpl] = useState<StoreTemplateItem | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Admin upload form state
  const [adminKind, setAdminKind] = useState<'template' | 'music' | 'sfx'>('music');
  const [adminTitle, setAdminTitle] = useState('');
  const [adminCategory, setAdminCategory] = useState('Trending');
  const [adminTier, setAdminTier] = useState<'Free' | 'Premium'>('Free');
  const [adminAspect, setAdminAspect] = useState<AspectRatio>('9:16');

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const importAudioRef = useRef<HTMLInputElement>(null);
  const adminFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const loadStoreMeta = async () => {
      const [favs, recents, dls, uploads] = await Promise.all([
        getKV<string[]>('store_favorites', []),
        getKV<string[]>('store_recent', []),
        getKV<Record<string, DownloadedStoreRecord>>('store_downloads', {}),
        getKV<CustomStoreUpload[]>('custom_store_items', []),
      ]);
      setFavorites(favs);
      setRecentlyUsed(recents);
      setDownloads(dls);
      setCustomUploads(uploads);
    };
    loadStoreMeta();
    return () => {
      audioElRef.current?.pause();
    };
  }, []);

  const toggleFavorite = async (id: string) => {
    const next = favorites.includes(id) ? favorites.filter((x) => x !== id) : [id, ...favorites];
    setFavorites(next);
    await setKV('store_favorites', next);
  };

  const markRecent = async (id: string) => {
    const next = [id, ...recentlyUsed.filter((x) => x !== id)].slice(0, 20);
    setRecentlyUsed(next);
    await setKV('store_recent', next);
  };

  const stopAudioPreview = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    setPlayingAudioId(null);
  };

  const playMusicPreview = async (item: StoreMusicItem) => {
    if (playingAudioId === item.id) {
      stopAudioPreview();
      return;
    }
    stopAudioPreview();
    setPlayingAudioId(item.id);
    try {
      const dl = downloads[item.id];
      let url = dl?.assetId ? await mediaPool.resolveAssetUrl(dl.assetId) : undefined;
      if (!url) {
        const asset = await generateStoreMusicAsset(item);
        url = await mediaPool.resolveAssetUrl(asset.id);
      }
      if (!url) {
        setPlayingAudioId(null);
        return;
      }
      const audio = new Audio(url);
      audio.onended = () => setPlayingAudioId(null);
      audioElRef.current = audio;
      await audio.play();
    } catch {
      setPlayingAudioId(null);
    }
  };

  const playSfxPreview = async (item: StoreSfxItem) => {
    if (playingAudioId === item.id) {
      stopAudioPreview();
      return;
    }
    stopAudioPreview();
    setPlayingAudioId(item.id);
    try {
      const dl = downloads[item.id];
      let url = dl?.assetId ? await mediaPool.resolveAssetUrl(dl.assetId) : undefined;
      if (!url) {
        const asset = await generateStoreSfxAsset(item);
        url = await mediaPool.resolveAssetUrl(asset.id);
      }
      if (!url) {
        setPlayingAudioId(null);
        return;
      }
      const audio = new Audio(url);
      audio.onended = () => setPlayingAudioId(null);
      audioElRef.current = audio;
      await audio.play();
    } catch {
      setPlayingAudioId(null);
    }
  };

  const playCustomUploadPreview = async (up: CustomStoreUpload) => {
    if (playingAudioId === up.id) {
      stopAudioPreview();
      return;
    }
    stopAudioPreview();
    const url = await mediaPool.resolveAssetUrl(up.blobId);
    if (!url) return;
    setPlayingAudioId(up.id);
    const audio = new Audio(url);
    audio.onended = () => setPlayingAudioId(null);
    audioElRef.current = audio;
    await audio.play().catch(() => setPlayingAudioId(null));
  };

  const runDownloadWithProgress = async (
    id: string,
    kind: 'template' | 'music' | 'sfx',
    title: string,
    task: () => Promise<string | undefined>
  ): Promise<string | undefined> => {
    setDownloadProgress((p) => ({ ...p, [id]: 15 }));
    await new Promise((r) => setTimeout(r, 90));
    setDownloadProgress((p) => ({ ...p, [id]: 55 }));
    const assetId = await task();
    setDownloadProgress((p) => ({ ...p, [id]: 92 }));
    await new Promise((r) => setTimeout(r, 90));

    const record: DownloadedStoreRecord = {
      id,
      kind,
      title,
      assetId,
      downloadedAt: Date.now(),
    };
    const next = { ...downloads, [id]: record };
    setDownloads(next);
    await setKV('store_downloads', next);
    setDownloadProgress((p) => {
      const copy = { ...p };
      delete copy[id];
      return copy;
    });
    setStatusBanner(`"${title}" saved offline to your device library.`);
    return assetId;
  };

  const handleApplyMusic = async (item: StoreMusicItem) => {
    setBusyActionId(item.id);
    try {
      await markRecent(item.id);
      const existingDl = downloads[item.id];
      let asset: MediaAsset | null = null;
      if (existingDl?.assetId) {
        const blob = await mediaPool.resolveBlob(existingDl.assetId);
        if (blob) {
          asset = await inspectAndImportFile(blob, `${item.title}.wav`);
        }
      }
      if (!asset) {
        asset = await generateStoreMusicAsset(item);
        await runDownloadWithProgress(item.id, 'music', item.title, async () => asset!.id);
      }
      if (onAddAudioAssetToTimeline) {
        onAddAudioAssetToTimeline(asset);
        setStatusBanner(`Added "${item.title}" to timeline.`);
      } else {
        setStatusBanner(`Downloaded "${item.title}" for offline timeline use.`);
      }
    } finally {
      setBusyActionId(null);
    }
  };

  const handleApplySfx = async (item: StoreSfxItem) => {
    setBusyActionId(item.id);
    try {
      await markRecent(item.id);
      const asset = await generateStoreSfxAsset(item);
      await runDownloadWithProgress(item.id, 'sfx', item.title, async () => asset.id);
      if (onAddAudioAssetToTimeline) {
        onAddAudioAssetToTimeline(asset);
        setStatusBanner(`Added SFX "${item.title}" to timeline.`);
      } else {
        setStatusBanner(`Downloaded SFX "${item.title}" offline.`);
      }
    } finally {
      setBusyActionId(null);
    }
  };

  const handleAdminUpload = async (file: File) => {
    const title = adminTitle.trim() || file.name.replace(/\.[^/.]+$/, '');
    const blobId = uid('store-upload');
    await mediaPool.registerBlob(blobId, file, true);
    const inspected = await inspectAndImportFile(file, title);

    const upload: CustomStoreUpload = {
      id: uid('cst'),
      kind: adminKind,
      title,
      category: adminCategory,
      tier: adminTier,
      duration: inspected.duration || 8,
      aspectRatio: adminKind === 'template' ? adminAspect : undefined,
      blobId,
      mimeType: file.type || 'application/octet-stream',
      createdAt: Date.now(),
    };
    const next = [upload, ...customUploads];
    setCustomUploads(next);
    await setKV('custom_store_items', next);
    setAdminTitle('');
    setStatusBanner(`Published "${title}" to Store catalog.`);
  };

  const handleDeleteAdminUpload = async (id: string) => {
    const next = customUploads.filter((u) => u.id !== id);
    setCustomUploads(next);
    await setKV('custom_store_items', next);
  };

  const q = search.trim().toLowerCase();

  const filteredTemplates = STORE_TEMPLATES.filter((t) => {
    const catMatch = tplCategory === 'All' || t.category === tplCategory;
    const qMatch = !q || t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
    return catMatch && qMatch;
  });

  const filteredMusic = STORE_MUSIC_ITEMS.filter((m) => {
    const catMatch = musicCategory === 'All' || m.category === musicCategory;
    const qMatch =
      !q ||
      m.title.toLowerCase().includes(q) ||
      m.category.toLowerCase().includes(q) ||
      m.artist.toLowerCase().includes(q);
    return catMatch && qMatch;
  });

  const filteredSfx = STORE_SFX_ITEMS.filter((s) => {
    const catMatch = sfxCategory === 'All' || s.category === sfxCategory;
    const qMatch = !q || s.title.toLowerCase().includes(q) || s.category.toLowerCase().includes(q);
    return catMatch && qMatch;
  });

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 flex flex-col">
      <input
        ref={importAudioRef}
        type="file"
        accept="audio/*"
        multiple
        className="hidden"
        onChange={async (e) => {
          if (e.target.files?.length && onImportCustomAudioToTimeline) {
            await onImportCustomAudioToTimeline(e.target.files);
            setStatusBanner('Imported custom audio to project timeline.');
            e.target.value = '';
          }
        }}
      />

      <input
        ref={adminFileRef}
        type="file"
        accept={adminKind === 'template' ? 'video/*,image/*' : 'audio/*'}
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) {
            await handleAdminUpload(f);
            e.target.value = '';
          }
        }}
      />

      {/* Sticky Top Store Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#07080C]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopAudioPreview();
                onClose();
              }}
              className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="font-display font-bold text-base sm:text-lg text-white truncate">
                ALFA CREATOR STORE
              </div>
            </div>
          </div>

          <div className="relative flex-1 max-w-md hidden sm:block">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search templates, music, or SFX..."
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#11121A] border border-zinc-800 text-xs text-white focus:outline-none focus:border-purple-500"
            />
          </div>

          {onImportCustomAudioToTimeline && (
            <button
              type="button"
              onClick={() => importAudioRef.current?.click()}
              className="min-h-[38px] px-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Import Audio</span>
            </button>
          )}
        </div>

        {/* Store Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'templates', label: 'Templates Store', icon: Sparkles },
              { id: 'music', label: 'Music Store', icon: Music },
              { id: 'sfx', label: 'Sound Effects', icon: Volume2 },
              { id: 'library', label: 'Favorites & Offline', icon: Heart },
              { id: 'admin', label: 'Admin Upload', icon: Shield },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-[0_0_14px_rgba(139,92,246,0.35)]'
                    : 'bg-[#11121A] text-zinc-400 hover:text-white border border-zinc-800/90'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Mobile Search Bar */}
      <div className="sm:hidden px-4 pt-3">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search templates, music, SFX..."
            className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#11121A] border border-zinc-800 text-xs text-white focus:outline-none focus:border-purple-500"
          />
        </div>
      </div>

      {statusBanner && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-3">
          <div className="px-4 py-2.5 rounded-xl bg-purple-500/15 border border-purple-500/40 text-xs text-purple-200 flex items-center justify-between gap-2">
            <span>{statusBanner}</span>
            <button type="button" onClick={() => setStatusBanner(null)} className="text-purple-300 hover:text-white cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 space-y-6 pb-16">
        {/* 1. TEMPLATES STORE */}
        {tab === 'templates' && (
          <div className="space-y-4">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {STORE_TEMPLATE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTplCategory(cat)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border ${
                    tplCategory === cat
                      ? 'bg-purple-500/20 border-purple-500 text-purple-200'
                      : 'bg-[#101118] border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredTemplates.map((tpl) => {
                const isFav = favorites.includes(tpl.id);
                const isDownloaded = Boolean(downloads[tpl.id]);
                const pct = downloadProgress[tpl.id];

                return (
                  <div
                    key={tpl.id}
                    className="rounded-2xl bg-[#101118] border border-zinc-800/90 overflow-hidden flex flex-col justify-between hover:border-purple-500/50 transition-colors"
                  >
                    <div className="relative aspect-[16/10] bg-zinc-900 overflow-hidden">
                      <img
                        src={tpl.thumbnail}
                        alt={tpl.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            tpl.tier === 'Premium'
                              ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white'
                              : 'bg-zinc-900/85 text-zinc-200 border border-zinc-700'
                          }`}
                        >
                          {tpl.tier}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(tpl.id)}
                          className="w-7 h-7 rounded-lg bg-black/60 flex items-center justify-center text-white cursor-pointer"
                        >
                          <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                        </button>
                      </div>
                      <div className="absolute bottom-2.5 left-3 right-3">
                        <div className="font-display font-semibold text-sm text-white truncate">{tpl.title}</div>
                        <div className="text-[11px] text-zinc-300 font-mono-tabular">
                          {tpl.category} · {tpl.aspectRatio} · {tpl.duration}s
                        </div>
                      </div>
                    </div>

                    <div className="p-3 space-y-2">
                      {typeof pct === 'number' && (
                        <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-purple-500 to-blue-500 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewTpl(tpl)}
                          className="min-h-[38px] px-3 rounded-xl bg-[#181A24] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await runDownloadWithProgress(tpl.id, 'template', tpl.title, async () => tpl.id);
                          }}
                          title="Save Offline"
                          className={`min-h-[38px] px-2.5 rounded-xl border text-xs flex items-center justify-center cursor-pointer ${
                            isDownloaded
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                              : 'bg-[#181A24] border-zinc-800 text-zinc-300 hover:text-white'
                          }`}
                        >
                          {isDownloaded ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          disabled={busyActionId === tpl.id}
                          onClick={async () => {
                            setBusyActionId(tpl.id);
                            await markRecent(tpl.id);
                            if (hasActiveProject && onApplyTemplateToActive) {
                              await onApplyTemplateToActive(tpl);
                            } else {
                              await onUseTemplateNewProject(tpl);
                            }
                            setBusyActionId(null);
                          }}
                          className="min-h-[38px] flex-1 px-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:brightness-110 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          {busyActionId === tpl.id ? 'Applying...' : hasActiveProject ? 'Apply' : 'Use'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. MUSIC STORE */}
        {tab === 'music' && (
          <div className="space-y-4">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {MUSIC_STORE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setMusicCategory(cat)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border ${
                    musicCategory === cat
                      ? 'bg-blue-500/20 border-blue-500 text-blue-200'
                      : 'bg-[#101118] border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredMusic.map((m) => {
                const isPlaying = playingAudioId === m.id;
                const isFav = favorites.includes(m.id);
                const isDownloaded = Boolean(downloads[m.id]);
                const pct = downloadProgress[m.id];

                return (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-2xl bg-[#101118] border border-zinc-800/90 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => playMusicPreview(m)}
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
                            isPlaying
                              ? 'bg-purple-500 text-white'
                              : 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                          }`}
                        >
                          {isPlaying ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-white truncate">{m.title}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                m.tier === 'Premium' ? 'bg-purple-600 text-white' : 'bg-zinc-800 text-zinc-300'
                              }`}
                            >
                              {m.tier}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-400 font-mono-tabular truncate">
                            {m.artist} · {m.category} · {m.bpm} BPM · {m.duration}s
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(m.id)}
                          className="min-h-[36px] min-w-[36px] rounded-xl bg-[#181A24] border border-zinc-800 flex items-center justify-center cursor-pointer"
                        >
                          <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : 'text-zinc-400'}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            runDownloadWithProgress(m.id, 'music', m.title, async () => {
                              const asset = await generateStoreMusicAsset(m);
                              return asset.id;
                            })
                          }
                          className={`min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center cursor-pointer ${
                            isDownloaded
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                              : 'bg-[#181A24] border-zinc-800 text-zinc-300'
                          }`}
                        >
                          {isDownloaded ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          disabled={busyActionId === m.id}
                          onClick={() => handleApplyMusic(m)}
                          className="min-h-[36px] px-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          {busyActionId === m.id ? 'Loading...' : hasActiveProject ? '+ Timeline' : 'Download'}
                        </button>
                      </div>
                    </div>

                    {typeof pct === 'number' && (
                      <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-purple-500 to-blue-500" style={{ width: `${pct}%` }} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. SOUND EFFECTS STORE */}
        {tab === 'sfx' && (
          <div className="space-y-4">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {SFX_STORE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSfxCategory(cat)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border ${
                    sfxCategory === cat
                      ? 'bg-purple-500/20 border-purple-500 text-purple-200'
                      : 'bg-[#101118] border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredSfx.map((s) => {
                const isPlaying = playingAudioId === s.id;
                const isFav = favorites.includes(s.id);
                const isDownloaded = Boolean(downloads[s.id]);
                return (
                  <div
                    key={s.id}
                    className="p-3.5 rounded-2xl bg-[#101118] border border-zinc-800/90 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => playSfxPreview(s)}
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
                          isPlaying ? 'bg-blue-500 text-white' : 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                        }`}
                      >
                        {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
                      </button>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{s.title}</div>
                        <div className="text-[11px] text-zinc-400 font-mono-tabular">
                          {s.category} · {s.duration}s · {s.tier}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleFavorite(s.id)}
                        className="w-8 h-8 rounded-lg bg-[#181A24] flex items-center justify-center cursor-pointer"
                      >
                        <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : 'text-zinc-400'}`} />
                      </button>
                      <button
                        type="button"
                        disabled={busyActionId === s.id}
                        onClick={() => handleApplySfx(s)}
                        className="min-h-[34px] px-2.5 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        {isDownloaded && !hasActiveProject ? 'Saved' : hasActiveProject ? '+ Add' : 'Save'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. FAVORITES, RECENT & OFFLINE DOWNLOADS */}
        {tab === 'library' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="p-4 rounded-2xl bg-[#101118] border border-zinc-800 space-y-3">
              <div className="text-sm font-display font-semibold text-white">Offline Downloaded Assets ({Object.keys(downloads).length})</div>
              {Object.values(downloads).length === 0 ? (
                <p className="text-xs text-zinc-500">Download any template, music track, or sound effect for instant offline editing.</p>
              ) : (
                Object.values(downloads).map((d) => (
                  <div key={d.id} className="p-2.5 rounded-xl bg-[#181A24] border border-zinc-800 flex items-center justify-between text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-white truncate">{d.title}</div>
                      <div className="text-[10px] text-zinc-400 uppercase">{d.kind} · Cached Offline</div>
                    </div>
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  </div>
                ))
              )}
            </div>

            <div className="p-4 rounded-2xl bg-[#101118] border border-zinc-800 space-y-3">
              <div className="text-sm font-display font-semibold text-white">Favorites ({favorites.length})</div>
              {favorites.length === 0 ? (
                <p className="text-xs text-zinc-500">Tap the heart icon on any store card to bookmark it here.</p>
              ) : (
                favorites.map((fid) => {
                  const item =
                    STORE_TEMPLATES.find((t) => t.id === fid)?.title ||
                    STORE_MUSIC_ITEMS.find((m) => m.id === fid)?.title ||
                    STORE_SFX_ITEMS.find((s) => s.id === fid)?.title ||
                    fid;
                  return (
                    <div key={fid} className="p-2.5 rounded-xl bg-[#181A24] border border-zinc-800 flex items-center justify-between text-xs">
                      <span className="text-white truncate">{item}</span>
                      <button type="button" onClick={() => toggleFavorite(fid)} className="text-rose-400 cursor-pointer">
                        <Heart className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-4 rounded-2xl bg-[#101118] border border-zinc-800 space-y-3">
              <div className="text-sm font-display font-semibold text-white">Recently Used ({recentlyUsed.length})</div>
              {recentlyUsed.length === 0 ? (
                <p className="text-xs text-zinc-500">Applied templates, tracks, and SFX appear here.</p>
              ) : (
                recentlyUsed.map((rid) => {
                  const title =
                    STORE_TEMPLATES.find((t) => t.id === rid)?.title ||
                    STORE_MUSIC_ITEMS.find((m) => m.id === rid)?.title ||
                    STORE_SFX_ITEMS.find((s) => s.id === rid)?.title ||
                    rid;
                  return (
                    <div key={rid} className="p-2.5 rounded-xl bg-[#181A24] border border-zinc-800 text-xs text-zinc-200 truncate">
                      {title}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* 5. ADMIN STORE CONTENT MANAGER */}
        {tab === 'admin' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 p-5 rounded-2xl bg-[#101118] border border-zinc-800 space-y-4">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-purple-400" />
                <h3 className="font-display font-semibold text-base text-white">Upload Custom Store Asset</h3>
              </div>
              <p className="text-xs text-zinc-400">
                Publish your own licensed music, sound effects, or video/image template packs directly into the persistent offline Store catalog.
              </p>

              <div className="space-y-2">
                <label className="text-xs text-zinc-400">Asset Type</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['music', 'sfx', 'template'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setAdminKind(k)}
                      className={`min-h-[38px] rounded-xl border text-xs font-semibold capitalize cursor-pointer ${
                        adminKind === k
                          ? 'bg-purple-500/20 border-purple-500 text-white'
                          : 'bg-[#181A24] border-zinc-800 text-zinc-400'
                      }`}
                    >
                      {k}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-zinc-400">Title</label>
                <input
                  type="text"
                  value={adminTitle}
                  onChange={(e) => setAdminTitle(e.target.value)}
                  placeholder="e.g., Epic Bass Intro"
                  className="w-full h-10 px-3 rounded-xl bg-[#181A24] border border-zinc-800 text-xs text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs text-zinc-400">Category</label>
                  <input
                    type="text"
                    value={adminCategory}
                    onChange={(e) => setAdminCategory(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#181A24] border border-zinc-800 text-xs text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-zinc-400">License Tier</label>
                  <select
                    value={adminTier}
                    onChange={(e) => setAdminTier(e.target.value as 'Free' | 'Premium')}
                    className="w-full h-10 px-3 rounded-xl bg-[#181A24] border border-zinc-800 text-xs text-white"
                  >
                    <option value="Free">Free</option>
                    <option value="Premium">Premium</option>
                  </select>
                </div>
              </div>

              {adminKind === 'template' && (
                <div className="space-y-1.5">
                  <label className="text-xs text-zinc-400">Template Aspect Ratio</label>
                  <select
                    value={adminAspect}
                    onChange={(e) => setAdminAspect(e.target.value as AspectRatio)}
                    className="w-full h-10 px-3 rounded-xl bg-[#181A24] border border-zinc-800 text-xs text-white"
                  >
                    <option value="9:16">9:16 Vertical</option>
                    <option value="16:9">16:9 Widescreen</option>
                    <option value="1:1">1:1 Square</option>
                    <option value="4:5">4:5 Portrait</option>
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={() => adminFileRef.current?.click()}
                className="min-h-[46px] w-full rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Select Media & Publish to Store</span>
              </button>
            </div>

            <div className="lg:col-span-7 p-5 rounded-2xl bg-[#101118] border border-zinc-800 space-y-3">
              <div className="text-sm font-display font-semibold text-white">Published Custom Store Items ({customUploads.length})</div>
              {customUploads.length === 0 ? (
                <p className="text-xs text-zinc-500">No custom uploads published yet.</p>
              ) : (
                <div className="space-y-2">
                  {customUploads.map((up) => (
                    <div
                      key={up.id}
                      className="p-3 rounded-xl bg-[#181A24] border border-zinc-800 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{up.title}</div>
                        <div className="text-[11px] text-zinc-400 font-mono-tabular uppercase">
                          {up.kind} · {up.category} · {up.duration.toFixed(1)}s
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {up.kind !== 'template' && (
                          <button
                            type="button"
                            onClick={() => playCustomUploadPreview(up)}
                            className="w-8 h-8 rounded-lg bg-zinc-800 text-zinc-200 flex items-center justify-center cursor-pointer"
                          >
                            {playingAudioId === up.id ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          </button>
                        )}
                        {onAddAudioAssetToTimeline && up.kind !== 'template' && (
                          <button
                            type="button"
                            onClick={async () => {
                              const blob = await mediaPool.resolveBlob(up.blobId);
                              if (!blob) return;
                              const asset = await inspectAndImportFile(blob, up.title);
                              onAddAudioAssetToTimeline(asset);
                              setStatusBanner(`Added "${up.title}" to timeline.`);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            + Timeline
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteAdminUpload(up.id)}
                          className="w-8 h-8 rounded-lg bg-zinc-800 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Template Preview Modal */}
      {previewTpl && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-[#101118] border border-zinc-800 overflow-hidden">
            <div className="relative aspect-video bg-black">
              <img
                src={previewTpl.thumbnail}
                alt={previewTpl.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent flex flex-col items-center justify-center p-6 text-center">
                <div className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white drop-shadow-lg">
                  {previewTpl.headline}
                </div>
                <div className="text-xs text-purple-300 mt-1 font-medium">{previewTpl.subheadline}</div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTpl(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-xl bg-black/70 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <div className="font-display text-lg font-bold text-white">{previewTpl.title}</div>
                <div className="text-xs text-zinc-400 font-mono-tabular mt-0.5">
                  {previewTpl.category} · {previewTpl.aspectRatio} · {previewTpl.duration}s · Filter: {previewTpl.filterId}
                </div>
              </div>
              <div className="flex gap-2">
                {hasActiveProject && onApplyTemplateToActive && (
                  <button
                    type="button"
                    onClick={async () => {
                      const t = previewTpl;
                      setPreviewTpl(null);
                      await onApplyTemplateToActive(t);
                    }}
                    className="min-h-[44px] flex-1 rounded-xl bg-[#181A24] border border-purple-500/50 text-purple-200 font-semibold text-xs cursor-pointer"
                  >
                    Apply to Current Project
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const t = previewTpl;
                    setPreviewTpl(null);
                    await onUseTemplateNewProject(t);
                  }}
                  className="min-h-[44px] flex-1 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-xs cursor-pointer"
                >
                  Create New Project
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
