import React, { useRef, useState } from 'react';
import {
  Captions,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  Film,
  FolderOpen,
  Layers,
  Mic,
  Plus,
  Scissors,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { TEMPLATE_DEFS } from '../data/presets';
import { AspectRatio, Project, ToolId } from '../types/editor';
import { formatTimecode, getProjectDuration } from '../services/renderEngine';
import { uid } from '../services/mediaProcessor';

interface HomeScreenProps {
  projects: Project[];
  loadingTemplateId: string | null;
  importingBusy: boolean;
  onCreateBlankProject: (aspectRatio: AspectRatio, platformPreset?: Project['platformPreset']) => void;
  onImportAndCreate: (
    files: FileList,
    aspectRatio: AspectRatio,
    autoOpenTool?: ToolId,
    platformPreset?: Project['platformPreset']
  ) => void;
  onOpenProject: (project: Project) => void;
  onDuplicateProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => void;
  onSelectTemplate: (templateId: string) => void;
  onStartVoiceStudio: () => void;
  onOpenStore: () => void;
  onRestoreCloudProject: (project: Project) => Promise<void>;
}

const MAKER_PRESETS: Array<{
  id: NonNullable<Project['platformPreset']>;
  aspect: AspectRatio;
  label: string;
  desc: string;
}> = [
  { id: 'reels', aspect: '9:16', label: 'Instagram Reels', desc: '9:16 Vertical' },
  { id: 'shorts', aspect: '9:16', label: 'YouTube Shorts', desc: '9:16 Fast Cut' },
  { id: 'ig-feed', aspect: '4:5', label: 'IG Feed Portrait', desc: '4:5 Social' },
  { id: 'general', aspect: '1:1', label: 'Square Post', desc: '1:1 Feed' },
  { id: 'youtube', aspect: '16:9', label: 'YouTube 4K HD', desc: '16:9 Widescreen' },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  projects,
  loadingTemplateId,
  importingBusy,
  onCreateBlankProject,
  onImportAndCreate,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onSelectTemplate,
  onStartVoiceStudio,
  onOpenStore,
  onRestoreCloudProject,
}) => {
  const [selectedPreset, setSelectedPreset] = useState<NonNullable<Project['platformPreset']>>('reels');
  const [selectedAspect, setSelectedAspect] = useState<AspectRatio>('9:16');
  const [projectFilter, setProjectFilter] = useState<'all' | 'drafts' | 'recent'>('all');
  const [showNewModal, setShowNewModal] = useState(false);

  const [showCloudModal, setShowCloudModal] = useState(false);
  const [cloudList, setCloudList] = useState<Array<{ id: string; name: string; savedAt: number }>>([]);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const editVideoInputRef = useRef<HTMLInputElement>(null);
  const autoCaptionInputRef = useRef<HTMLInputElement>(null);
  const newProjectMediaRef = useRef<HTMLInputElement>(null);
  const importJsonRef = useRef<HTMLInputElement>(null);
  const templatesSectionRef = useRef<HTMLElement>(null);
  const projectsSectionRef = useRef<HTMLElement>(null);

  const filteredProjects = projects.filter((p) => {
    if (projectFilter === 'drafts') return p.isDraft;
    if (projectFilter === 'recent') return !p.isDraft || Date.now() - p.updatedAt < 7 * 86400_000;
    return true;
  });

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  const selectMakerPreset = (preset: (typeof MAKER_PRESETS)[number]) => {
    setSelectedPreset(preset.id);
    setSelectedAspect(preset.aspect);
  };

  const handleFetchCloudBackups = async () => {
    setShowCloudModal(true);
    setCloudBusy(true);
    try {
      const resp = await fetch('/api/backup');
      const data = await resp.json();
      setCloudList(Array.isArray(data.backups) ? data.backups : []);
    } catch {
      setStatusMessage('Could not reach Cloud Backup server.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleBackupProjectToCloud = async (proj: Project) => {
    try {
      const resp = await fetch('/api/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: proj.id,
          name: proj.name,
          project: proj,
        }),
      });
      if (!resp.ok) throw new Error('Sync failed');
      setStatusMessage(`Backed up "${proj.name}" to Cloud Snapshot.`);
      setTimeout(() => setStatusMessage(null), 3200);
    } catch {
      setStatusMessage('Cloud backup failed.');
    }
  };

  const handleRestoreFromCloudId = async (id: string) => {
    setCloudBusy(true);
    try {
      const resp = await fetch(`/api/backup/${encodeURIComponent(id)}`);
      const data = await resp.json();
      if (resp.ok && data.project) {
        await onRestoreCloudProject(data.project as Project);
        setShowCloudModal(false);
        setStatusMessage(`Restored "${data.project.name}" from Cloud Snapshot.`);
        setTimeout(() => setStatusMessage(null), 3200);
      }
    } catch {
      setStatusMessage('Failed to restore cloud snapshot.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleExportProjectFile = (proj: Project) => {
    const json = JSON.stringify(proj, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${proj.name.replace(/[^a-zA-Z0-9_-]+/g, '_')}.alfa.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportProjectFile = async (file: File) => {
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt) as Project;
      if (!parsed || !Array.isArray(parsed.tracks) || !Array.isArray(parsed.clips)) {
        setStatusMessage('Invalid .alfa.json project file.');
        return;
      }
      const restored: Project = {
        ...parsed,
        id: uid('proj'),
        name: `${parsed.name || 'Imported Project'}`,
        updatedAt: Date.now(),
      };
      await onRestoreCloudProject(restored);
      setStatusMessage(`Imported project "${restored.name}".`);
      setTimeout(() => setStatusMessage(null), 3200);
    } catch {
      setStatusMessage('Could not parse project JSON file.');
    }
  };

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 flex flex-col">
      {/* Hidden native device gallery file inputs */}
      <input
        ref={editVideoInputRef}
        type="file"
        accept="video/*,image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportAndCreate(e.target.files, selectedAspect, undefined, selectedPreset);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={autoCaptionInputRef}
        type="file"
        accept="video/*,audio/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportAndCreate(e.target.files, selectedAspect, 'captions', selectedPreset);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={newProjectMediaRef}
        type="file"
        accept="video/*,image/*,audio/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            setShowNewModal(false);
            onImportAndCreate(e.target.files, selectedAspect, undefined, selectedPreset);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={importJsonRef}
        type="file"
        accept=".json,.alfa.json"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) {
            await handleImportProjectFile(f);
            e.target.value = '';
          }
        }}
      />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-14 border-b border-zinc-800/80 bg-[#050507]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <a
            href="#studio"
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2.5"
          >
            <img
              src="/assets/aistudio/file_000000006ee882088149a0db7aa7d7e2_3b0ccf7e.png"
              alt="ALFA EDITOR PRO Logo"
              className="w-8 h-8 rounded-lg object-cover border border-purple-500/40 shadow-[0_0_12px_rgba(139,92,246,0.55)]"
            />
            <span>ALFA EDITOR PRO</span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-400">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Studio
            </button>
            <button
              type="button"
              onClick={onOpenStore}
              className="text-purple-300 hover:text-purple-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Store</span>
            </button>
            <button
              type="button"
              onClick={() => templatesSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Templates
            </button>
            <button
              type="button"
              onClick={() => autoCaptionInputRef.current?.click()}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Captions
            </button>
            <button
              type="button"
              onClick={() => projectsSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Projects
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenStore}
              className="min-h-[40px] px-3 py-2 rounded-lg bg-[#12131C] hover:bg-[#191B28] border border-purple-500/40 text-purple-200 font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer md:hidden"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-purple-400" />
              <span>Store</span>
            </button>
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 hover:brightness-110 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 transition-all shadow-[0_0_20px_rgba(139,92,246,0.35)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Project</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-10 pb-24">
        {statusMessage && (
          <div className="px-4 py-2.5 rounded-xl bg-purple-600/20 border border-purple-500/40 text-xs text-purple-200 flex items-center justify-between">
            <span>{statusMessage}</span>
            <button type="button" onClick={() => setStatusMessage(null)} className="text-zinc-400 hover:text-white cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Hero Creation Surface */}
        <section id="studio" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Primary New Project Action Card */}
          <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-[#0E0F16] via-[#0B0C12] to-[#08090E] border border-zinc-800/90 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="text-xs font-semibold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-blue-400 tracking-wide">
                Pro Multi-Track Studio · WebGL Glow · 4K 120fps MP4
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
                Cut, glow, grade, and export studio-grade video in your browser.
              </h1>
              <p className="text-sm sm:text-base text-zinc-400 max-w-xl leading-relaxed">
                Import clips from your gallery, stack unlimited tracks, apply GPU Glow & AI tools, browse the Templates & Music Store, and export crisp MP4 files locally.
              </p>
            </div>

            <div className="space-y-4">
              {/* Maker Presets (Reels, Shorts, IG, YouTube) */}
              <div className="flex flex-wrap items-center gap-2">
                {MAKER_PRESETS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => selectMakerPreset(opt)}
                    className={`min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedPreset === opt.id
                        ? 'bg-gradient-to-r from-purple-600/30 to-blue-600/30 text-white border-purple-500 shadow-[0_0_12px_rgba(139,92,246,0.25)]'
                        : 'bg-[#12141C] text-zinc-300 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <span className="font-semibold">{opt.label}</span>
                    <span className="text-zinc-400 ml-1.5">· {opt.aspect}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  disabled={importingBusy}
                  onClick={() => editVideoInputRef.current?.click()}
                  className="min-h-[48px] flex-1 px-5 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:brightness-110 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-all shadow-[0_0_24px_rgba(139,92,246,0.35)] whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-5 h-5" />
                  <span>{importingBusy ? 'Importing Media...' : 'Import Video or Photo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onCreateBlankProject(selectedAspect, selectedPreset)}
                  className="min-h-[48px] px-5 py-3 rounded-xl bg-[#12141C] hover:bg-[#191C27] border border-zinc-800 text-zinc-200 font-medium text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-purple-400" />
                  <span>Blank Timeline</span>
                </button>
              </div>
            </div>
          </div>

          {/* Quick Studio Actions Grid */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => editVideoInputRef.current?.click()}
              className="min-h-[120px] rounded-2xl bg-[#0E0F15] hover:bg-[#141620] border border-zinc-800/90 p-5 text-left flex flex-col justify-between transition-colors cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Scissors className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display font-semibold text-base text-white">Edit Video</div>
                <div className="text-xs text-zinc-400 mt-0.5">Split, glow, speed & LUTs</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => autoCaptionInputRef.current?.click()}
              className="min-h-[120px] rounded-2xl bg-[#0E0F15] hover:bg-[#141620] border border-zinc-800/90 p-5 text-left flex flex-col justify-between transition-colors cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Captions className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display font-semibold text-base text-white">Auto Captions</div>
                <div className="text-xs text-zinc-400 mt-0.5">AI speech & translation</div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenStore}
              className="min-h-[120px] rounded-2xl bg-gradient-to-br from-purple-950/50 to-blue-950/40 hover:from-purple-900/50 hover:to-blue-900/50 border border-purple-500/40 p-5 text-left flex flex-col justify-between transition-all cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-blue-500 text-white flex items-center justify-center group-hover:scale-105 transition-transform">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display font-semibold text-base text-white">Store & Music</div>
                <div className="text-xs text-purple-200/80 mt-0.5">Templates, Audio & SFX</div>
              </div>
            </button>

            <button
              type="button"
              onClick={onStartVoiceStudio}
              className="min-h-[120px] rounded-2xl bg-[#0E0F15] hover:bg-[#141620] border border-zinc-800/90 p-5 text-left flex flex-col justify-between transition-colors cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Mic className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display font-semibold text-base text-white">Voice Studio</div>
                <div className="text-xs text-zinc-400 mt-0.5">Record, AI TTS & FX</div>
              </div>
            </button>
          </div>
        </section>

        {/* Quick Starter Templates Section */}
        <section ref={templatesSectionRef} className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">Featured Templates</h2>
              <p className="text-sm text-zinc-400 mt-0.5">
                Launch with pre-graded frames, keyframe motion, typography, and synthesized audio.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenStore}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#12131C] hover:bg-purple-600/25 border border-purple-500/40 text-purple-200 text-xs font-semibold flex items-center gap-2 self-start sm:self-auto cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-purple-400" />
              <span>Browse Full Templates Store (14+ Categories)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TEMPLATE_DEFS.map((tpl) => {
              const isLoading = loadingTemplateId === tpl.id;
              return (
                <div
                  key={tpl.id}
                  className="rounded-2xl bg-[#0E0F15] border border-zinc-800/90 overflow-hidden flex flex-col justify-between group"
                >
                  <div className="relative aspect-[16/10] bg-zinc-900 overflow-hidden">
                    <img
                      src={tpl.thumbnail}
                      alt={tpl.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3">
                      <div className="font-display font-semibold text-base text-white truncate">{tpl.title}</div>
                      <div className="text-xs text-zinc-300 font-mono-tabular mt-0.5">
                        {tpl.aspectRatio} · 00:{String(tpl.duration).padStart(2, '0')} · {tpl.clipCount} clips
                      </div>
                    </div>
                  </div>
                  <div className="p-4 flex flex-col gap-3 flex-1 justify-between">
                    <p className="text-xs text-zinc-400 leading-relaxed">{tpl.subtitle}</p>
                    <button
                      type="button"
                      disabled={Boolean(loadingTemplateId)}
                      onClick={() => onSelectTemplate(tpl.id)}
                      className="min-h-[44px] w-full px-4 py-2 rounded-xl bg-[#161822] hover:bg-gradient-to-r hover:from-purple-600 hover:to-blue-600 text-zinc-100 hover:text-white border border-zinc-800 hover:border-transparent text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                    >
                      {isLoading ? 'Loading Template...' : 'Use Template'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Draft Projects & Recent Projects + Cloud Backup + .alfa.json */}
        <section ref={projectsSectionRef} className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">Projects & Drafts</h2>
              <p className="text-sm text-zinc-400 mt-0.5">
                Auto-saved locally with Cloud Snapshot backup & .alfa.json project transfer.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleFetchCloudBackups}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#12131C] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-blue-300 flex items-center gap-1.5 cursor-pointer"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>Cloud Restore</span>
              </button>
              <button
                type="button"
                onClick={() => importJsonRef.current?.click()}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#12131C] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import .alfa</span>
              </button>

              <div className="inline-flex items-center gap-1 p-1 bg-[#0E0F15] border border-zinc-800 rounded-xl">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'drafts', label: 'Drafts' },
                    { id: 'recent', label: 'Recent' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setProjectFilter(tab.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      projectFilter === tab.id ? 'bg-purple-600 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredProjects.length === 0 ? (
            <div className="rounded-2xl bg-[#0E0F15] border border-zinc-800/90 p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 mx-auto flex items-center justify-center text-zinc-500">
                <Film className="w-6 h-6" />
              </div>
              <div className="font-display font-semibold text-base text-white">No saved projects yet</div>
              <p className="text-sm text-zinc-400 max-w-md mx-auto">
                Import a video or photo from your device, pick a template above, or explore the Templates Store.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProjects.map((proj) => {
                const dur = getProjectDuration(proj);
                return (
                  <div
                    key={proj.id}
                    className="rounded-2xl bg-[#0E0F15] border border-zinc-800/90 p-4 flex items-center gap-3 hover:border-purple-500/40 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj)}
                      className="w-18 h-18 rounded-xl bg-zinc-900 border border-zinc-800 overflow-hidden shrink-0 flex items-center justify-center cursor-pointer"
                    >
                      {proj.thumbnail ? (
                        <img
                          src={proj.thumbnail}
                          alt={proj.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Video className="w-6 h-6 text-zinc-600" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj)}
                        className="font-display font-semibold text-sm text-white truncate block text-left w-full hover:text-purple-400 transition-colors cursor-pointer"
                      >
                        {proj.name}
                      </button>
                      <div className="text-xs text-zinc-400 font-mono-tabular mt-1 truncate">
                        {proj.aspectRatio} · {formatTimecode(dur)} · {proj.clips.length} clips
                      </div>
                      <div className="text-xs text-zinc-500 mt-1">
                        {proj.isDraft ? 'Draft' : 'Exported'} · {formatDate(proj.updatedAt)}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1 shrink-0">
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          title="Open Project"
                          onClick={() => onOpenProject(proj)}
                          className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Duplicate Project"
                          onClick={() => onDuplicateProject(proj)}
                          className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Project"
                          onClick={() => onDeleteProject(proj.id)}
                          className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-rose-500/15 text-zinc-400 hover:text-rose-400 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-0.5 justify-end">
                        <button
                          type="button"
                          title="Cloud Backup Snapshot"
                          onClick={() => handleBackupProjectToCloud(proj)}
                          className="min-h-[30px] min-w-[34px] rounded-lg hover:bg-blue-500/15 text-blue-400 flex items-center justify-center cursor-pointer"
                        >
                          <CloudUpload className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Download .alfa.json Backup"
                          onClick={() => handleExportProjectFile(proj)}
                          className="min-h-[30px] min-w-[34px] rounded-lg hover:bg-purple-500/15 text-purple-300 flex items-center justify-center cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 pb-safe bg-[#050507]/95 backdrop-blur-md border-t border-zinc-800 grid grid-cols-5 items-center">
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="flex flex-col items-center justify-center min-h-[44px] text-purple-400 cursor-pointer"
        >
          <Scissors className="w-5 h-5" />
          <span className="text-[10px] font-medium mt-0.5">Studio</span>
        </button>
        <button
          type="button"
          onClick={onOpenStore}
          className="flex flex-col items-center justify-center min-h-[44px] text-zinc-300 cursor-pointer"
        >
          <ShoppingBag className="w-5 h-5 text-blue-400" />
          <span className="text-[10px] font-medium mt-0.5">Store</span>
        </button>
        <button
          type="button"
          onClick={() => templatesSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
          className="flex flex-col items-center justify-center min-h-[44px] text-zinc-400 cursor-pointer"
        >
          <Sparkles className="w-5 h-5" />
          <span className="text-[10px] font-medium mt-0.5">Templates</span>
        </button>
        <button
          type="button"
          onClick={() => autoCaptionInputRef.current?.click()}
          className="flex flex-col items-center justify-center min-h-[44px] text-zinc-400 cursor-pointer"
        >
          <Captions className="w-5 h-5" />
          <span className="text-[10px] font-medium mt-0.5">Captions</span>
        </button>
        <button
          type="button"
          onClick={() => projectsSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
          className="flex flex-col items-center justify-center min-h-[44px] text-zinc-400 cursor-pointer"
        >
          <FolderOpen className="w-5 h-5" />
          <span className="text-[10px] font-medium mt-0.5">Drafts</span>
        </button>
      </nav>

      {/* New Project Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#0E0F15] border border-zinc-800 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-white">Create New Project</h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="min-h-[40px] px-3 rounded-lg text-xs text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-zinc-400">Maker Preset & Aspect Ratio</div>
              <div className="grid grid-cols-2 gap-2">
                {MAKER_PRESETS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => selectMakerPreset(opt)}
                    className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      selectedPreset === opt.id
                        ? 'bg-purple-600/20 border-purple-500 text-white'
                        : 'bg-[#141620] border-zinc-800 text-zinc-300'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="text-[11px] text-zinc-400 font-mono-tabular">
                      {opt.aspect} · {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => newProjectMediaRef.current?.click()}
                className="min-h-[48px] w-full px-4 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:brightness-110 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Select Videos or Photos</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNewModal(false);
                  onCreateBlankProject(selectedAspect, selectedPreset);
                }}
                className="min-h-[48px] w-full px-4 py-3 rounded-xl bg-[#141620] hover:bg-zinc-800 text-zinc-200 border border-zinc-800 font-medium text-sm cursor-pointer"
              >
                Start with Empty Timeline
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cloud Backup & Restore Modal */}
      {showCloudModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0E0F15] border border-zinc-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cloud className="w-4 h-4 text-blue-400" />
                <h3 className="font-display text-base font-semibold text-white">Cloud Project Snapshots</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCloudModal(false)}
                className="w-8 h-8 rounded-lg hover:bg-zinc-800 text-zinc-400 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {cloudBusy ? (
              <div className="py-8 text-center text-xs text-zinc-400">Checking cloud snapshots...</div>
            ) : cloudList.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-400">
                No cloud snapshots yet. Click the cloud upload icon on any project card to sync it.
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {cloudList.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-[#141620] border border-zinc-800 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{item.name}</div>
                      <div className="text-[11px] text-zinc-400">
                        {new Date(item.savedAt).toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreFromCloudId(item.id)}
                      className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-white text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
