import { useCallback, useEffect, useState } from 'react';
import { EditorScreen } from './components/EditorScreen';
import { HomeScreen } from './components/HomeScreen';
import { StoreScreen } from './components/StoreScreen';
import { StoreTemplateItem } from './data/storeCatalog';
import { inspectAndImportFile, uid } from './services/mediaProcessor';
import {
  applyStoreTemplateToProject,
  createClipFromAsset,
  createEmptyProject,
  createProjectFromStoreTemplate,
  createProjectFromTemplate,
} from './services/projectFactory';
import {
  deleteProjectFromDB,
  getProjectFromDB,
  listProjectsFromDB,
  saveProjectToDB,
} from './services/storage';
import { AspectRatio, MediaAsset, Project, ToolId } from './types/editor';

export default function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [initialTool, setInitialTool] = useState<ToolId | null>(null);
  const [loadingTemplateId, setLoadingTemplateId] = useState<string | null>(null);
  const [importingBusy, setImportingBusy] = useState(false);
  const [showStore, setShowStore] = useState(false);

  const refreshProjects = useCallback(async () => {
    try {
      const list = await listProjectsFromDB();
      setProjects(list);
    } catch (e) {
      console.error('Failed to load saved projects:', e);
    }
  }, []);

  useEffect(() => {
    refreshProjects();
  }, [refreshProjects]);

  const handleSaveProject = useCallback(async (proj: Project) => {
    try {
      await saveProjectToDB(proj);
      setProjects((prev) => {
        const idx = prev.findIndex((p) => p.id === proj.id);
        if (idx === -1) return [proj, ...prev];
        const copy = [...prev];
        copy[idx] = proj;
        copy.sort((a, b) => b.updatedAt - a.updatedAt);
        return copy;
      });
    } catch (e) {
      console.error('Failed to persist project:', e);
    }
  }, []);

  const handleCreateBlankProject = async (
    aspectRatio: AspectRatio,
    platformPreset: Project['platformPreset'] = 'general'
  ) => {
    const proj = createEmptyProject(`Project ${projects.length + 1}`, aspectRatio, platformPreset);
    await handleSaveProject(proj);
    setInitialTool(null);
    setActiveProject(proj);
  };

  const handleImportAndCreate = async (
    files: FileList,
    aspectRatio: AspectRatio,
    autoOpenTool?: ToolId,
    platformPreset: Project['platformPreset'] = 'general'
  ) => {
    setImportingBusy(true);
    try {
      const proj = createEmptyProject(
        files[0]?.name.replace(/\.[^/.]+$/, '') || `Project ${projects.length + 1}`,
        aspectRatio,
        platformPreset
      );
      const assets = await Promise.all(Array.from(files).map((f) => inspectAndImportFile(f)));

      let cursorVideo = 0;
      let cursorAudio = 0;

      for (const asset of assets) {
        proj.assets[asset.id] = asset;
        if (!proj.thumbnail && asset.thumbnails?.[0]) {
          proj.thumbnail = asset.thumbnails[0];
        }
        if (asset.type === 'audio') {
          const clip = createClipFromAsset(asset, 'track-audio', cursorAudio);
          proj.clips.push(clip);
          cursorAudio += clip.duration;
        } else {
          const clip = createClipFromAsset(asset, 'track-video', cursorVideo);
          proj.clips.push(clip);
          cursorVideo += clip.duration;
        }
      }

      await handleSaveProject(proj);
      setInitialTool(autoOpenTool ?? null);
      setActiveProject(proj);
    } catch (e) {
      console.error('Import and create failed:', e);
    } finally {
      setImportingBusy(false);
    }
  };

  const handleSelectTemplate = async (templateId: string) => {
    setLoadingTemplateId(templateId);
    try {
      const proj = await createProjectFromTemplate(templateId);
      await handleSaveProject(proj);
      setInitialTool(null);
      setActiveProject(proj);
    } finally {
      setLoadingTemplateId(null);
    }
  };

  const handleUseStoreTemplateNewProject = async (tpl: StoreTemplateItem) => {
    const proj = await createProjectFromStoreTemplate(tpl);
    await handleSaveProject(proj);
    setShowStore(false);
    setInitialTool(null);
    setActiveProject(proj);
  };

  const handleApplyStoreTemplateToActive = async (tpl: StoreTemplateItem) => {
    if (!activeProject) return;
    const latest = (await getProjectFromDB(activeProject.id)) ?? activeProject;
    const updated = await applyStoreTemplateToProject(latest, tpl);
    await handleSaveProject(updated);
    setActiveProject(updated);
    setShowStore(false);
  };

  const handleAddStoreAudioToActive = async (asset: MediaAsset) => {
    if (activeProject) {
      const latest = (await getProjectFromDB(activeProject.id)) ?? activeProject;
      const musicTrackId =
        latest.tracks.find((t) => t.kind === 'music')?.id ||
        latest.tracks.find((t) => t.kind === 'audio')?.id ||
        'track-music';
      const endOfAudio = latest.clips
        .filter((c) => c.trackId === musicTrackId)
        .reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
      const clip = createClipFromAsset(asset, musicTrackId, endOfAudio);
      const updated: Project = {
        ...latest,
        updatedAt: Date.now(),
        assets: { ...latest.assets, [asset.id]: asset },
        clips: [...latest.clips, clip],
      };
      await handleSaveProject(updated);
      setActiveProject(updated);
    } else {
      const proj = createEmptyProject(asset.name, '9:16', 'reels');
      proj.assets[asset.id] = asset;
      proj.clips.push(createClipFromAsset(asset, 'track-music', 0));
      await handleSaveProject(proj);
      setShowStore(false);
      setInitialTool('audio');
      setActiveProject(proj);
    }
  };

  const handleImportStoreAudioFiles = async (files: FileList) => {
    const assets = await Promise.all(Array.from(files).map((f) => inspectAndImportFile(f)));
    for (const asset of assets) {
      await handleAddStoreAudioToActive(asset);
    }
  };

  const handleStartVoiceStudio = async () => {
    const proj = createEmptyProject(`Voiceover ${projects.length + 1}`, '9:16', 'reels');
    await handleSaveProject(proj);
    setInitialTool('voice');
    setActiveProject(proj);
  };

  const handleDuplicateProject = async (proj: Project) => {
    const now = Date.now();
    const dup: Project = {
      ...JSON.parse(JSON.stringify(proj)),
      id: uid('proj'),
      name: `${proj.name} Copy`,
      createdAt: now,
      updatedAt: now,
      isDraft: true,
    };
    await handleSaveProject(dup);
  };

  const handleDeleteProject = async (projectId: string) => {
    await deleteProjectFromDB(projectId);
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
  };

  const handleRestoreCloudProject = async (proj: Project) => {
    await handleSaveProject(proj);
    await refreshProjects();
  };

  return (
    <>
      {activeProject ? (
        <EditorScreen
          key={activeProject.id}
          initialProject={activeProject}
          initialTool={initialTool}
          onSaveProject={handleSaveProject}
          onBackHome={() => {
            setActiveProject(null);
            setInitialTool(null);
            refreshProjects();
          }}
          onOpenStore={() => setShowStore(true)}
        />
      ) : (
        <HomeScreen
          projects={projects}
          loadingTemplateId={loadingTemplateId}
          importingBusy={importingBusy}
          onCreateBlankProject={handleCreateBlankProject}
          onImportAndCreate={handleImportAndCreate}
          onOpenProject={(proj) => {
            setInitialTool(null);
            setActiveProject(proj);
          }}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onSelectTemplate={handleSelectTemplate}
          onStartVoiceStudio={handleStartVoiceStudio}
          onOpenStore={() => setShowStore(true)}
          onRestoreCloudProject={handleRestoreCloudProject}
          onOpenDiscoveryTool={async (tool: ToolId) => {
            if (projects.length > 0) {
              setInitialTool(tool);
              setActiveProject(projects[0]);
            } else {
              const proj = createEmptyProject(`Studio ${projects.length + 1}`, '9:16', 'reels');
              await handleSaveProject(proj);
              setInitialTool(tool);
              setActiveProject(proj);
            }
          }}
        />
      )}

      {showStore && (
        <StoreScreen
          hasActiveProject={Boolean(activeProject)}
          onClose={() => setShowStore(false)}
          onUseTemplateNewProject={handleUseStoreTemplateNewProject}
          onApplyTemplateToActive={activeProject ? handleApplyStoreTemplateToActive : undefined}
          onAddAudioAssetToTimeline={handleAddStoreAudioToActive}
          onImportCustomAudioToTimeline={handleImportStoreAudioFiles}
        />
      )}
    </>
  );
}
