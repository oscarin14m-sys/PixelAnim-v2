import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_PALETTE } from './data/brushesAndTools';
import { isGlassTheme, resolveThemeVars } from './data/themes';
import {
  Project,
  RenderMode,
  ThemeConfig,
  createDefaultKeyframeTransform,
  createDefaultLayerEffects,
  createDefaultLayerKeyframeTrack,
} from './types/studio';
import { computeSafeWorkingDimensions } from './utils/canvasScale';
import { DeviceModeProvider, useDeviceMode } from './utils/deviceContext';
import { I18nProvider } from './utils/i18n';
import { OfflineStatusNotice } from './components/PWAInstallControls';
import { UpdatePendingBanner, useAppUpdateCheck } from './components/UpdateNotice';
import { MotionPresetId, applyMotionPresetToTrack, upsertKeyframeAtTime } from './utils/keyframeEngine';
import {
  Scene3DConfig,
  createDefaultScene3DConfig,
  createParallaxDemoScene3DConfig,
} from './utils/scene3DData';
import { renderCompositeProjectFrame } from './utils/layerRenderer';
import { renderCutoutCenteredForTarget } from './utils/smartLassoCutout';
import {
  SavedPaletteCollection,
  defaultBackground,
  defaultBgOptions,
  ensureProjectIntegrity,
  loadCustomPalette,
  loadFavoriteBrushes,
  loadProjects,
  loadRecentColors,
  loadSavedPalettes,
  loadTheme,
  saveCustomPalette,
  saveFavoriteBrushes,
  saveProjects,
  saveRecentColors,
  saveSavedPalettes,
  saveTheme,
} from './utils/storage';
import {
  buildZipBlob,
  idbLoadProjects,
  idbSaveProjects,
  stringToUtf8Bytes,
} from './utils/indexedDbStorage';
import { GalleryView } from './components/GalleryView';
import { ModalSection, NewCanvasModal } from './components/NewCanvasModal';
import { StudioView } from './components/StudioView';
import { Studio3DView } from './components/Studio3DView';
import { ThemeModal } from './components/BgAndExportModals';
import { ErrorBoundary } from './components/ErrorBoundary';

function AppShell() {
  const { isMobileUI } = useDeviceMode();
  const [projects, setProjects] = useState<Project[]>(() => loadProjects());
  const [activeProjectId, setActiveProjectId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const loaded = loadProjects();
      return loaded[0]?.id || null;
    }
    return null;
  });
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newModalSection, setNewModalSection] = useState<ModalSection>('hd');
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeConfig>(() => loadTheme());
  const [recentColors, setRecentColors] = useState<string[]>(() => loadRecentColors());
  const [customPalette, setCustomPalette] = useState<string[]>(() => loadCustomPalette());
  const [savedPalettes, setSavedPalettes] = useState<SavedPaletteCollection[]>(() =>
    loadSavedPalettes()
  );
  const [favoriteBrushes, setFavoriteBrushes] = useState<string[]>(() =>
    loadFavoriteBrushes()
  );
  const [toast, setToast] = useState<string | null>(null);
  const [pendingFocusLayerId, setPendingFocusLayerId] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const {
    update: availableUpdate,
    checking: checkingUpdate,
    checkNow: checkForUpdatesNow,
    dismiss: dismissAvailableUpdate,
  } = useAppUpdateCheck();

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  };

  useEffect(() => {
    const resolved = resolveThemeVars(theme);
    const root = document.documentElement;
    root.setAttribute('data-theme-mode', resolved.mode);
    root.setAttribute('data-theme', theme.preset || 'graphite');
    root.setAttribute('data-theme-glass', isGlassTheme(theme.preset) ? 'true' : 'false');
    for (const [key, val] of Object.entries(resolved.vars)) {
      root.style.setProperty(key, val);
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme && resolved.vars['--studio-bg']) {
      metaTheme.setAttribute('content', resolved.vars['--studio-bg']);
    }
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    let active = true;
    idbLoadProjects<Project>().then((stored) => {
      if (active && stored && stored.length > 0) {
        setProjects(stored.map(ensureProjectIntegrity));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    saveProjects(projects);
    void idbSaveProjects(projects);
  }, [projects]);

  const handleExportFullBackupZip = () => {
    const entries = [
      {
        name: 'manifest.json',
        data: stringToUtf8Bytes(
          JSON.stringify(
            {
              app: 'PixelAnim Studio',
              version: '0.79',
              exportedAt: new Date().toISOString(),
              projectCount: projects.length,
            },
            null,
            2
          )
        ),
      },
      {
        name: 'palettes.json',
        data: stringToUtf8Bytes(JSON.stringify({ customPalette, savedPalettes }, null, 2)),
      },
      ...projects.map((p, idx) => ({
        name: `projects/${idx + 1}_${(p.name || 'obra').replace(/[^a-z0-9_-]/gi, '_')}.json`,
        data: stringToUtf8Bytes(JSON.stringify(p)),
      })),
    ];
    const blob = buildZipBlob(entries);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PixelAnim_Backup_v0.79_${new Date().toISOString().slice(0, 10)}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Respaldo ZIP exportado (${projects.length} obras)`);
  };

  const palette = useMemo(() => {
    const set = new Set([...DEFAULT_PALETTE, ...customPalette]);
    return Array.from(set);
  }, [customPalette]);

  const keyframeProjects = useMemo(
    () => projects.filter((p) => p.type === 'keyframe'),
    [projects]
  );

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const handleCreateProject = (cfg: {
    name: string;
    type: Project['type'];
    renderMode: Project['renderMode'];
    origW: number;
    origH: number;
    background: Project['background'];
    keyframeDurationSec?: number;
    keyframeFps?: number;
    scene3d?: Partial<Scene3DConfig>;
    includeParallaxDemo?: boolean;
  }) => {
    if (cfg.type === 'model3d') {
      const sCfg = cfg.includeParallaxDemo
        ? createParallaxDemoScene3DConfig()
        : createDefaultScene3DConfig(cfg.scene3d);
      const newProj3d: Project = {
        id: 'proj_3d_' + Date.now(),
        name: cfg.name,
        type: 'model3d',
        renderMode: 'hd',
        origW: 1280,
        origH: 720,
        width: 1280,
        height: 720,
        background: {
          type: 'solid',
          color: sCfg.bgColor,
          color2: '#1b202d',
          angle: 145,
          presetId: 'space',
        },
        bgOptions: defaultBgOptions(),
        layers: [
          {
            id: 'l_3d_' + Date.now(),
            name: 'Planos 3D',
            visible: true,
            opacity: 1,
            blend: 'source-over',
            locked: false,
            alphaLock: false,
            clipped: false,
            effects: createDefaultLayerEffects(),
          },
        ],
        frames: [{ id: 'f_3d_' + Date.now(), duration: 1, layerData: {} }],
        scene3d: sCfg,
        thumbnail: null,
        updatedAt: Date.now(),
      };
      setProjects((prev) => [newProj3d, ...prev]);
      setNewModalOpen(false);
      setActiveProjectId(newProj3d.id);
      return;
    }

    const { width, height } = computeSafeWorkingDimensions(
      cfg.origW,
      cfg.origH,
      cfg.renderMode
    );

    const lId = 'layer_' + Date.now();
    const newProj: Project = {
      id: 'proj_' + Date.now(),
      name: cfg.name,
      type: cfg.type,
      renderMode: cfg.renderMode,
      origW: cfg.origW,
      origH: cfg.origH,
      width,
      height,
      background: cfg.background,
      bgOptions: defaultBgOptions(),
      layers: [
        {
          id: lId,
          name: 'Capa 1',
          visible: true,
          opacity: 1,
          blend: 'source-over',
          locked: false,
          alphaLock: false,
          clipped: false,
          effects: createDefaultLayerEffects(),
        },
      ],
      frames: [
        {
          id: 'frame_' + Date.now(),
          duration: 1,
          layerData: { [lId]: null },
        },
      ],
      keyframeDurationSec: cfg.keyframeDurationSec ?? 4,
      keyframeFps: cfg.keyframeFps ?? 30,
      keyframeTracks: cfg.type === 'keyframe' ? { [lId]: createDefaultLayerKeyframeTrack() } : {},
      thumbnail: null,
      updatedAt: Date.now(),
    };

    setProjects((prev) => [newProj, ...prev]);
    setNewModalOpen(false);
    setActiveProjectId(newProj.id);
  };

  const handleExportCutoutToKeyframe = async (opts: {
    cutoutCanvas: HTMLCanvasElement;
    sourceRenderMode: RenderMode;
    targetProjectId: string;
    newProjectName: string;
    newProjectWidth: number;
    newProjectHeight: number;
    layerName: string;
    initialPreset: MotionPresetId | 'none';
    openTargetAfter: boolean;
  }) => {
    const layerId = 'l_exp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5);
    const newLayer = {
      id: layerId,
      name: opts.layerName || 'Recorte',
      visible: true,
      opacity: 1,
      blend: 'source-over' as const,
      locked: false,
      alphaLock: false,
      clipped: false,
      effects: createDefaultLayerEffects(),
    };

    if (opts.targetProjectId === '__new__') {
      const safeRenderMode: RenderMode = opts.sourceRenderMode === 'pixel' && opts.newProjectWidth <= 320 ? 'pixel' : 'hd';
      const { width, height } = computeSafeWorkingDimensions(
        opts.newProjectWidth,
        opts.newProjectHeight,
        safeRenderMode
      );
      const centeredUrl = renderCutoutCenteredForTarget(
        opts.cutoutCanvas,
        width,
        height,
        opts.sourceRenderMode,
        safeRenderMode
      );
      const dur = 4;
      const track =
        opts.initialPreset === 'none'
          ? upsertKeyframeAtTime(
              createDefaultLayerKeyframeTrack(),
              0,
              createDefaultKeyframeTransform()
            )
          : applyMotionPresetToTrack(opts.initialPreset, dur, width);

      const newProj: Project = {
        id: 'proj_kf_' + Date.now(),
        name: opts.newProjectName || 'Escena Keyframe',
        type: 'keyframe',
        renderMode: safeRenderMode,
        origW: opts.newProjectWidth,
        origH: opts.newProjectHeight,
        width,
        height,
        background: {
          type: 'gradient',
          color: '#0f172a',
          color2: '#1e293b',
          angle: 135,
          presetId: 'night',
        },
        bgOptions: defaultBgOptions(),
        layers: [newLayer],
        frames: [{ id: 'f_' + Date.now(), duration: 1, layerData: { [layerId]: centeredUrl } }],
        keyframeDurationSec: dur,
        keyframeFps: 30,
        keyframeTracks: { [layerId]: track },
        thumbnail: centeredUrl,
        updatedAt: Date.now(),
      };
      try {
        const thumbCv = await renderCompositeProjectFrame(newProj, 0, 1, { maxDim: 400, timeSec: 0 });
        newProj.thumbnail = thumbCv.toDataURL('image/png');
      } catch {
        // keep fallback
      }
      setProjects((prev) => [newProj, ...prev]);
      if (opts.openTargetAfter) {
        setPendingFocusLayerId(layerId);
        setActiveProjectId(newProj.id);
      }
      showToast(`Exportado a nuevo proyecto "${newProj.name}"`);
      return;
    }

    const existing = projects.find((p) => p.id === opts.targetProjectId);
    if (!existing) return;

    const centeredUrl = renderCutoutCenteredForTarget(
      opts.cutoutCanvas,
      existing.width,
      existing.height,
      opts.sourceRenderMode,
      existing.renderMode
    );
    const dur = existing.keyframeDurationSec || 4;
    const track =
      opts.initialPreset === 'none'
        ? upsertKeyframeAtTime(
            createDefaultLayerKeyframeTrack(),
            0,
            createDefaultKeyframeTransform()
          )
        : applyMotionPresetToTrack(opts.initialPreset, dur, existing.width);

    const updatedTarget: Project = {
      ...existing,
      layers: [...existing.layers, newLayer],
      frames: existing.frames.map((fr, idx) => ({
        ...fr,
        layerData: {
          ...fr.layerData,
          [layerId]: idx === 0 ? centeredUrl : centeredUrl,
        },
      })),
      keyframeTracks: {
        ...(existing.keyframeTracks || {}),
        [layerId]: track,
      },
      updatedAt: Date.now(),
    };
    try {
      const thumbCv = await renderCompositeProjectFrame(updatedTarget, 0, 1, { maxDim: 400, timeSec: 0 });
      updatedTarget.thumbnail = thumbCv.toDataURL('image/png');
    } catch {
      // ignore
    }

    setProjects((prev) => prev.map((p) => (p.id === updatedTarget.id ? updatedTarget : p)));
    if (opts.openTargetAfter) {
      setPendingFocusLayerId(layerId);
      setActiveProjectId(updatedTarget.id);
    }
    showToast(`Exportado a "${updatedTarget.name}"`);
  };

  return (
    <div
      className={`flex h-full w-full items-stretch justify-center overflow-hidden ${
        isMobileUI ? 'bg-[var(--studio-bg)]' : ''
      }`}
    >
      <div
        data-device-shell={isMobileUI ? 'mobile' : 'desktop'}
        className={`relative h-full overflow-hidden transition-[max-width] duration-200 ${
          isMobileUI
            ? 'w-full max-w-[440px] border-x border-[var(--studio-border)] shadow-2xl'
            : 'w-full'
        }`}
      >
      {activeProject ? (
        activeProject.type === 'model3d' ? (
          <Studio3DView
            project={activeProject}
            onUpdateProject={(updated) => {
              setProjects((prev) =>
                prev.map((p) => (p.id === updated.id ? updated : p))
              );
            }}
            onReturnToGallery={(thumb) => {
              if (thumb) {
                setProjects((prev) =>
                  prev.map((p) =>
                    p.id === activeProject.id
                      ? { ...p, thumbnail: thumb, updatedAt: Date.now() }
                      : p
                  )
                );
              }
              setActiveProjectId(null);
            }}
            onShowToast={showToast}
          />
        ) : (
        <StudioView
          project={activeProject}
          initialFocusLayerId={pendingFocusLayerId}
          keyframeProjects={keyframeProjects}
          palette={palette}
          savedPalettes={savedPalettes}
          recentColors={recentColors}
          favoriteBrushes={favoriteBrushes}
          onUpdateProject={(updated) => {
            setProjects((prev) =>
              prev.map((p) => (p.id === updated.id ? updated : p))
            );
          }}
          onReturnToGallery={(thumb) => {
            if (thumb) {
              setProjects((prev) =>
                prev.map((p) =>
                  p.id === activeProject.id
                    ? { ...p, thumbnail: thumb, updatedAt: Date.now() }
                    : p
                )
              );
            }
            setActiveProjectId(null);
          }}
          onAddRecentColor={(hex) => {
            const clean = hex.toLowerCase();
            const next = [clean, ...recentColors.filter((c) => c !== clean)].slice(0, 18);
            setRecentColors(next);
            saveRecentColors(next);
          }}
          onAddPaletteColor={(hex) => {
            const clean = hex.toLowerCase();
            if (!palette.includes(clean)) {
              const next = [...customPalette, clean];
              setCustomPalette(next);
              saveCustomPalette(next);
            }
          }}
          onSavePaletteCollection={(name, colors) => {
            const cleanColors = Array.from(new Set(colors.map((c) => c.toLowerCase()))).slice(0, 24);
            const entry: SavedPaletteCollection = {
              id: 'pal_' + Date.now(),
              name: name.trim() || `Paleta ${savedPalettes.length + 1}`,
              colors: cleanColors,
              createdAt: Date.now(),
            };
            const next = [entry, ...savedPalettes].slice(0, 30);
            setSavedPalettes(next);
            saveSavedPalettes(next);
          }}
          onDeletePaletteCollection={(id) => {
            const next = savedPalettes.filter((p) => p.id !== id);
            setSavedPalettes(next);
            saveSavedPalettes(next);
          }}
          onLoadPaletteCollection={(colors) => {
            const merged = new Set([...customPalette, ...colors.map((c) => c.toLowerCase())]);
            const next = Array.from(merged);
            setCustomPalette(next);
            saveCustomPalette(next);
          }}
          onToggleFavoriteBrush={(id) => {
            const next = favoriteBrushes.includes(id)
              ? favoriteBrushes.filter((b) => b !== id)
              : [...favoriteBrushes, id];
            setFavoriteBrushes(next);
            saveFavoriteBrushes(next);
          }}
          onExportCutoutToKeyframe={handleExportCutoutToKeyframe}
          onShowToast={showToast}
        />
        )
      ) : (
        <GalleryView
          projects={projects}
          onOpenProject={(idx) => setActiveProjectId(projects[idx]?.id || null)}
          onShowToast={showToast}
          onDuplicateProject={(idx) => {
            const src = projects[idx];
            if (!src) return;
            const copy: Project = {
              ...JSON.parse(JSON.stringify(src)),
              id: 'proj_' + Date.now(),
              name: `${src.name} (Copia)`,
              updatedAt: Date.now(),
            };
            setProjects((prev) => [copy, ...prev]);
            showToast('Obra duplicada');
          }}
          onDeleteProject={(idx) => {
            setProjects((prev) => prev.filter((_, i) => i !== idx));
            showToast('Obra eliminada');
          }}
          onOpenNewCanvas={(section) => {
            setNewModalSection(section || 'hd');
            setNewModalOpen(true);
          }}
          onOpenThemeModal={() => setThemeModalOpen(true)}
          onImportImage={(file) => {
            const r = new FileReader();
            r.onload = (ev) => {
              const im = new Image();
              im.onload = () => {
                const c = document.createElement('canvas');
                const s = Math.min(1, 2048 / Math.max(im.width, im.height));
                c.width = Math.max(1, Math.round(im.width * s));
                c.height = Math.max(1, Math.round(im.height * s));
                c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
                const u = c.toDataURL('image/png');
                const lId = 'l_' + Date.now();
                const proj: Project = {
                  id: 'proj_' + Date.now(),
                  name: file.name.replace(/\.[^/.]+$/, ''),
                  type: 'illustration',
                  renderMode: 'hd',
                  origW: im.width,
                  origH: im.height,
                  width: c.width,
                  height: c.height,
                  background: defaultBackground(),
                  bgOptions: defaultBgOptions(),
                  layers: [
                    {
                      id: lId,
                      name: 'Imagen',
                      visible: true,
                      opacity: 1,
                      blend: 'source-over',
                      locked: false,
                      alphaLock: false,
                      clipped: false,
                      effects: createDefaultLayerEffects(),
                    },
                  ],
                  frames: [
                    {
                      id: 'f_' + Date.now(),
                      duration: 1,
                      layerData: { [lId]: u },
                    },
                  ],
                  thumbnail: u,
                  updatedAt: Date.now(),
                };
                setProjects((prev) => [proj, ...prev]);
                showToast('Imagen importada');
              };
              im.src = String(ev.target?.result || '');
            };
            r.readAsDataURL(file);
          }}
          onImportJson={(file) => {
            const r = new FileReader();
            r.onload = (ev) => {
              try {
                const parsed = ensureProjectIntegrity(
                  JSON.parse(String(ev.target?.result || '{}'))
                );
                parsed.id = 'proj_' + Date.now();
                setProjects((prev) => [parsed, ...prev]);
                showToast('Proyecto JSON importado');
              } catch {
                showToast('Archivo JSON inválido');
              }
            };
            r.readAsText(file);
          }}
          onExportFullBackupZip={handleExportFullBackupZip}
          updateInfo={availableUpdate}
          checkingUpdate={checkingUpdate}
          onCheckUpdates={checkForUpdatesNow}
        />
      )}

      <NewCanvasModal
        open={newModalOpen}
        initialSection={newModalSection}
        onClose={() => setNewModalOpen(false)}
        onCreate={handleCreateProject}
      />

      <ThemeModal
        open={themeModalOpen}
        theme={theme}
        onClose={() => setThemeModalOpen(false)}
        onUpdateTheme={setTheme}
      />

      {toast && (
        <div
          className={`pointer-events-none z-50 -translate-x-1/2 rounded-full border border-[var(--studio-accent)] bg-[var(--studio-panel)] px-4 py-1.5 text-xs font-bold text-white shadow-xl ${
            isMobileUI ? 'absolute left-1/2 top-[104px] max-w-[90%] truncate' : 'fixed left-1/2 top-[104px]'
          }`}
        >
          {toast}
        </div>
      )}
      <OfflineStatusNotice />
      {!activeProject && (
        <UpdatePendingBanner update={availableUpdate} onDismiss={dismissAvailableUpdate} />
      )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <I18nProvider>
        <DeviceModeProvider>
          <AppShell />
        </DeviceModeProvider>
      </I18nProvider>
    </ErrorBoundary>
  );
}
