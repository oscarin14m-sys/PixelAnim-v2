import React, { useEffect, useState } from 'react';
import { Box, Clapperboard, Grid3X3, Lock, Sparkles, Unlock, X } from 'lucide-react';
import { BG_QUICK_COLORS } from '../data/brushesAndTools';
import { BackgroundConfig, PaperSheetStyle, ProjectType, RenderMode } from '../types/studio';
import { clampCanvasDim, formatDimCompact } from '../utils/canvasScale';
import { PAPER_SHEET_STYLES, getPaperSheetMeta } from '../utils/paperStyles';
import {
  SCENE_3D_BG_PRESETS,
  Scene3DBgPresetId,
  Scene3DConfig,
  getBgPresetById,
} from '../utils/scene3DData';

export type ModalSection = 'pixel' | 'hd' | 'keyframe' | 'model3d';

interface NewCanvasModalProps {
  open: boolean;
  initialSection?: ModalSection;
  onClose: () => void;
  onCreate: (config: {
    name: string;
    type: ProjectType;
    renderMode: RenderMode;
    origW: number;
    origH: number;
    background: BackgroundConfig;
    keyframeDurationSec?: number;
    keyframeFps?: number;
    scene3d?: Partial<Scene3DConfig>;
    includeParallaxDemo?: boolean;
  }) => void;
}

const PIXEL_CLASSIC_PRESETS: [number, number, string][] = [
  [1, 1, '1×1'],
  [8, 8, '8×8'],
  [16, 16, '16×16'],
  [32, 32, '32×32'],
  [64, 64, '64×64'],
  [128, 128, '128×128'],
  [256, 256, '256×256'],
  [512, 512, '512×512'],
];

const PIXEL_MEGA_PRESETS: [number, number, string][] = [
  [1024, 1024, '1K'],
  [2048, 2048, '2K'],
  [4096, 4096, '4K'],
  [10000, 10000, '10K'],
  [50000, 50000, '50K'],
  [100000, 100000, '100K'],
];

const HD_NORMAL_PRESETS: [number, number, string][] = [
  [800, 800, '800×800'],
  [1080, 1080, '1080×1080'],
  [1080, 1350, '1080×1350'],
  [1920, 1080, 'Full HD'],
  [2480, 3508, 'A4 Print'],
  [3840, 2160, '4K UHD'],
];

const HD_MEGA_PRESETS: [number, number, string][] = [
  [10000, 10000, '10K'],
  [50000, 50000, '50K'],
  [100000, 100000, '100K'],
];

const STAGE_3D_SIZE_PRESETS: { size: number; label: string }[] = [
  { size: 44, label: '44' },
  { size: 80, label: '80' },
  { size: 200, label: '200' },
  { size: 1000, label: '1K' },
  { size: 100000, label: '100K' },
];

const KEYFRAME_VIDEO_PRESETS: [number, number, string][] = [
  [1280, 720, 'HD 720p'],
  [1920, 1080, 'Full HD 16:9'],
  [1080, 1920, 'Reels 9:16'],
  [1080, 1080, 'Cuadrado 1:1'],
  [800, 600, '800×600'],
  [320, 180, 'Pixel Video'],
];

export const NewCanvasModal: React.FC<NewCanvasModalProps> = ({
  open,
  initialSection = 'hd',
  onClose,
  onCreate,
}) => {
  const [section, setSection] = useState<ModalSection>(initialSection);
  const [renderMode, setRenderMode] = useState<RenderMode>(
    initialSection === 'pixel' ? 'pixel' : 'hd'
  );
  const [name, setName] = useState('Nueva Ilustración HD');
  const [type, setType] = useState<ProjectType>(
    initialSection === 'keyframe' ? 'keyframe' : 'illustration'
  );
  const [width, setWidth] = useState(1080);
  const [height, setHeight] = useState(1350);
  const [aspectLocked, setAspectLocked] = useState(false);
  const [aspectRatio, setAspectRatio] = useState(1);
  const [bgType, setBgType] = useState<'transparent' | 'white' | 'black' | 'paper' | 'custom'>('transparent');
  const [paperStyle, setPaperStyle] = useState<PaperSheetStyle>('notebook');
  const [bgColor, setBgColor] = useState('#4a90d9');
  const [bgColor2, setBgColor2] = useState('#1e293b');
  const [bgGradient, setBgGradient] = useState(false);
  const [kfDurationSec, setKfDurationSec] = useState(4);
  const [kfFps, setKfFps] = useState(30);
  const [bg3dPreset, setBg3dPreset] = useState<Scene3DBgPresetId>('obsidian');
  const [depthFollow3d, setDepthFollow3d] = useState(true);
  const [startWithDemo3d, setStartWithDemo3d] = useState(false);
  const [worldSize3d, setWorldSize3d] = useState(44);

  useEffect(() => {
    if (!open) return;
    setSection(initialSection);
    if (initialSection === 'pixel') {
      setRenderMode('pixel');
      setType('illustration');
      setName('Nuevo Pixel Art');
      setWidth(32);
      setHeight(32);
      setAspectRatio(1);
    } else if (initialSection === 'keyframe') {
      setRenderMode('hd');
      setType('keyframe');
      setName('Nueva Animación Keyframe');
      setWidth(1280);
      setHeight(720);
      setAspectRatio(1280 / 720);
      setKfDurationSec(4);
      setKfFps(30);
    } else if (initialSection === 'model3d') {
      setRenderMode('hd');
      setType('model3d');
      setName('Nuevo Escenario 3D');
      setBg3dPreset('obsidian');
      setDepthFollow3d(true);
      setStartWithDemo3d(false);
      setWorldSize3d(44);
    } else {
      setRenderMode('hd');
      setType('illustration');
      setName('Nueva Ilustración HD');
      setWidth(1080);
      setHeight(1350);
      setAspectRatio(1080 / 1350);
    }
  }, [open, initialSection]);

  if (!open) return null;

  const switchSection = (next: ModalSection) => {
    setSection(next);
    if (next === 'pixel') {
      setRenderMode('pixel');
      if (type === 'keyframe' || type === 'model3d') setType('illustration');
      if (name.startsWith('Nueva ')) setName('Nuevo Pixel Art');
      setWidth(32);
      setHeight(32);
      setAspectRatio(1);
    } else if (next === 'keyframe') {
      setRenderMode('hd');
      setType('keyframe');
      if (name.startsWith('Nuevo ') || name.startsWith('Nueva ')) {
        setName('Nueva Animación Keyframe');
      }
      setWidth(1280);
      setHeight(720);
      setAspectRatio(1280 / 720);
    } else if (next === 'model3d') {
      setRenderMode('hd');
      setType('model3d');
      if (name.startsWith('Nuevo ') || name.startsWith('Nueva ')) {
        setName('Nuevo Escenario 3D');
      }
    } else {
      setRenderMode('hd');
      if (type === 'keyframe' || type === 'model3d') setType('illustration');
      if (name.startsWith('Nuevo ') || name.startsWith('Nueva ')) {
        setName('Nueva Ilustración HD');
      }
      setWidth(1080);
      setHeight(1350);
      setAspectRatio(1080 / 1350);
    }
  };

  const applyPreset = (w: number, h: number) => {
    setWidth(w);
    setHeight(h);
    setAspectRatio(w / Math.max(1, h));
    if (section === 'keyframe' && w <= 320) {
      setRenderMode('pixel');
    }
  };

  const handleDimChange = (dim: 'w' | 'h', rawVal: string) => {
    const parsed = parseInt(rawVal, 10);
    const clean = clampCanvasDim(Number.isNaN(parsed) ? 1 : parsed, renderMode);
    if (!aspectLocked) {
      if (dim === 'w') setWidth(clean);
      else setHeight(clean);
      return;
    }
    if (dim === 'w') {
      setWidth(clean);
      setHeight(clampCanvasDim(Math.round(clean / Math.max(0.01, aspectRatio)), renderMode));
    } else {
      setHeight(clean);
      setWidth(clampCanvasDim(Math.round(clean * aspectRatio), renderMode));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let background: BackgroundConfig = {
      type: 'transparent',
      color: '#ffffff',
      color2: '#4a90d9',
      angle: 135,
      presetId: 'transparent',
    };
    if (bgType === 'white') {
      background = { type: 'solid', color: '#ffffff', color2: '#ffffff', angle: 135, presetId: 'white' };
    } else if (bgType === 'black') {
      background = { type: 'solid', color: '#000000', color2: '#000000', angle: 135, presetId: 'black' };
    } else if (bgType === 'paper') {
      const sheet = getPaperSheetMeta(paperStyle);
      background = {
        type: 'paper',
        color: sheet.defaultColor,
        color2: sheet.defaultColor,
        angle: 135,
        presetId: `paper_${sheet.id}`,
        paperStyle: sheet.id,
        paperWrinkles: sheet.defaultWrinkles,
        paperBinding: sheet.supportsBinding,
      };
    } else if (bgType === 'custom') {
      background = {
        type: bgGradient ? 'gradient' : 'solid',
        color: bgColor,
        color2: bgColor2,
        angle: 135,
        presetId: 'custom',
      };
    }

    const finalType: ProjectType =
      section === 'keyframe' ? 'keyframe' : section === 'model3d' ? 'model3d' : type;

    if (section === 'model3d') {
      const preset = getBgPresetById(bg3dPreset);
      onCreate({
        name: name.trim() || 'Escenario 3D',
        type: 'model3d',
        renderMode: 'hd',
        origW: 1280,
        origH: 720,
        background,
        includeParallaxDemo: startWithDemo3d,
        scene3d: {
          bgPreset: preset.id,
          bgColor: preset.bgColor,
          planeDepthFollow: depthFollow3d,
          planeDepthInverted: true,
          worldSize: worldSize3d,
        },
      });
      return;
    }

    onCreate({
      name:
        name.trim() ||
        (section === 'keyframe'
          ? 'Animación Keyframe'
          : renderMode === 'pixel'
            ? 'Pixel Art sin título'
            : 'Obra sin título'),
      type: finalType,
      renderMode,
      origW: clampCanvasDim(width, renderMode),
      origH: clampCanvasDim(height, renderMode),
      background,
      keyframeDurationSec: section === 'keyframe' ? kfDurationSec : undefined,
      keyframeFps: section === 'keyframe' ? kfFps : undefined,
    });
  };

  const maxDim = 100000;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-t-2xl sm:rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--studio-border)] pb-3">
          <div>
            <h2 className="text-sm font-bold text-white">Crear Nuevo Proyecto</h2>
            <p className="text-[11px] text-[var(--studio-muted)]">
              Elige apartado: Pixel Art (1–100K), Normal HD, Keyframes o 3D
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-[var(--studio-muted)] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* FOUR SEPARATED WORKSPACE APARTADOS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-1.5">
          <button
            type="button"
            onClick={() => switchSection('pixel')}
            className={`flex flex-col items-start gap-0.5 rounded-lg border px-2 py-2 text-left transition ${
              section === 'pixel'
                ? 'border-emerald-400 bg-emerald-500/15 text-white'
                : 'border-transparent bg-transparent text-[var(--studio-muted)] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-1 text-[11px] font-bold">
              <Grid3X3 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              Pixel Art
            </span>
            <span className="font-mono text-[9px] text-emerald-300/90 truncate w-full">
              1 px – 100K
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchSection('hd')}
            className={`flex flex-col items-start gap-0.5 rounded-lg border px-2 py-2 text-left transition ${
              section === 'hd'
                ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/15 text-white'
                : 'border-transparent bg-transparent text-[var(--studio-muted)] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-1 text-[11px] font-bold">
              <Sparkles className="h-3.5 w-3.5 text-[var(--studio-accent)] shrink-0" />
              Normal HD
            </span>
            <span className="font-mono text-[9px] text-sky-300/90 truncate w-full">
              Ilustración
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchSection('keyframe')}
            className={`flex flex-col items-start gap-0.5 rounded-lg border px-2 py-2 text-left transition ${
              section === 'keyframe'
                ? 'border-amber-400 bg-amber-500/15 text-white'
                : 'border-transparent bg-transparent text-[var(--studio-muted)] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-1 text-[11px] font-bold">
              <Clapperboard className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              Keyframes
            </span>
            <span className="font-mono text-[9px] text-amber-300/90 truncate w-full">
              Video / Motion
            </span>
          </button>

          <button
            type="button"
            data-testid="modal-section-3d"
            onClick={() => switchSection('model3d')}
            className={`flex flex-col items-start gap-0.5 rounded-lg border px-2 py-2 text-left transition ${
              section === 'model3d'
                ? 'border-violet-400 bg-violet-500/15 text-white'
                : 'border-transparent bg-transparent text-[var(--studio-muted)] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-1 text-[11px] font-bold">
              <Box className="h-3.5 w-3.5 text-violet-400 shrink-0" />
              3D
            </span>
            <span className="font-mono text-[9px] text-violet-300/90 truncate w-full">
              Escenario libre
            </span>
          </button>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-[var(--studio-muted)]">Título del proyecto</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 text-xs text-white outline-none focus:border-[var(--studio-accent)]"
          />
        </label>

        {section === 'model3d' ? (
          <div className="flex flex-col gap-3 rounded-lg border border-violet-400/35 bg-[var(--studio-card-bg)] p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-violet-300">
                Espacio de Dibujo en 3D
              </span>
              <span className="font-mono text-[10px] text-[var(--studio-muted)]">
                Planos en profundidad Z
              </span>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-violet-400/50 bg-violet-500/10 p-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
                <Box className="h-6 w-6" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">Escenario 3D Libre</div>
                <div className="text-[10px] text-[var(--studio-muted)]">
                  Sin planos ni cajas: dibuja libremente en el aire desde cualquier ángulo con cintas, tubos 3D y chispas.
                </div>
              </div>
            </div>

            <div>
              <span className="text-[10px] font-semibold text-[var(--studio-muted)]">
                Plantilla inicial
              </span>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setStartWithDemo3d(false)}
                  className={`rounded-md border py-2 text-[11px] font-bold transition ${
                    !startWithDemo3d
                      ? 'border-violet-400 bg-violet-500/25 text-white'
                      : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200'
                  }`}
                >
                  Escenario vacío
                </button>
                <button
                  type="button"
                  onClick={() => setStartWithDemo3d(true)}
                  className={`rounded-md border py-2 text-[11px] font-bold transition ${
                    startWithDemo3d
                      ? 'border-violet-400 bg-violet-500/25 text-white'
                      : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200'
                  }`}
                >
                  Escultura Demo 3D
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDepthFollow3d((v) => !v)}
              className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left transition ${
                depthFollow3d
                  ? 'border-sky-400 bg-sky-500/15 text-white'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
              }`}
            >
              <div>
                <div className="text-[11px] font-bold">Profundidad ligada al zoom</div>
                <div className="text-[10px] text-[var(--studio-muted)]">
                  Al acercarte dibujas lejos · al alejarte dibujas cerca
                </div>
              </div>
              <span className="font-mono text-[10px] font-bold text-sky-300">
                {depthFollow3d ? 'ON' : 'OFF'}
              </span>
            </button>

            <div>
              <span className="text-[10px] font-semibold text-[var(--studio-muted)]">
                Tamaño del escenario 3D
              </span>
              <div className="mt-1 grid grid-cols-5 gap-1">
                {STAGE_3D_SIZE_PRESETS.map((st) => (
                  <button
                    key={st.size}
                    type="button"
                    data-testid={`btn-3d-size-${st.size}`}
                    onClick={() => setWorldSize3d(st.size)}
                    className={`rounded-md border py-1.5 font-mono text-[10px] font-bold transition ${
                      worldSize3d === st.size
                        ? 'border-violet-400 bg-violet-500/25 text-white'
                        : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-[10px] font-semibold text-[var(--studio-muted)]">
                Ambiente del espacio 3D
              </span>
              <div className="mt-1 grid grid-cols-3 gap-1.5">
                {SCENE_3D_BG_PRESETS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => setBg3dPreset(bg.id)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 transition ${
                      bg3dPreset === bg.id
                        ? 'border-violet-400 bg-violet-500/20 text-white'
                        : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded border border-white/25"
                      style={{ backgroundColor: bg.bgColor }}
                    />
                    <span className="text-[10px] font-semibold truncate">{bg.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : section === 'keyframe' ? (
          <div className="flex flex-col gap-2.5 rounded-lg border border-amber-400/35 bg-[var(--studio-card-bg)] p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-amber-300">
                Configuración de Video y Línea de Tiempo
              </span>
              <span className="font-mono text-[10px] text-[var(--studio-muted)]">
                Interpolación NLE
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {KEYFRAME_VIDEO_PRESETS.map(([pw, ph, label]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => applyPreset(pw, ph)}
                  className={`rounded-md border py-1.5 font-mono text-[11px] font-semibold transition ${
                    width === pw && height === ph
                      ? 'border-amber-400 bg-amber-500/20 text-white'
                      : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200 hover:bg-[var(--studio-hover)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-0.5 flex items-center justify-between">
              <span className="text-[10px] font-bold text-amber-300/90">
                Mega Keyframes (10K – 100K px)
              </span>
              <span className="font-mono text-[10px] text-[var(--studio-muted)]">
                Máximo 100,000 px
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {HD_MEGA_PRESETS.map(([pw, ph, label]) => (
                <button
                  key={`kf-${label}`}
                  type="button"
                  data-testid={`btn-kf-preset-${label.toLowerCase()}`}
                  onClick={() => applyPreset(pw, ph)}
                  className={`min-h-[34px] rounded-md border py-1 font-mono text-[11px] font-bold transition ${
                    width === pw && height === ph
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-amber-200/80 hover:bg-[var(--studio-hover)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <span className="text-[10px] font-semibold text-[var(--studio-muted)]">
                  Duración inicial
                </span>
                <div className="mt-1 grid grid-cols-5 gap-1">
                  {[2, 4, 6, 8, 10].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setKfDurationSec(sec)}
                      className={`rounded border py-1 font-mono text-[10px] font-bold ${
                        kfDurationSec === sec
                          ? 'border-amber-400 bg-amber-400 text-slate-950'
                          : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-[10px] font-semibold text-[var(--studio-muted)]">
                  Velocidad (FPS)
                </span>
                <div className="mt-1 grid grid-cols-3 gap-1">
                  {[24, 30, 60].map((fps) => (
                    <button
                      key={fps}
                      type="button"
                      onClick={() => setKfFps(fps)}
                      className={`rounded border py-1 font-mono text-[10px] font-bold ${
                        kfFps === fps
                          ? 'border-amber-400 bg-amber-400 text-slate-950'
                          : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200'
                      }`}
                    >
                      {fps} fps
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5 text-[11px]">
              <span className="text-[var(--studio-muted)]">Acabado de trazo en capas:</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setRenderMode('hd')}
                  className={`rounded px-2 py-1 text-[10px] font-bold ${
                    renderMode === 'hd'
                      ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                      : 'border border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
                  }`}
                >
                  HD Suave
                </button>
                <button
                  type="button"
                  onClick={() => setRenderMode('pixel')}
                  className={`rounded px-2 py-1 text-[10px] font-bold ${
                    renderMode === 'pixel'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'border border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
                  }`}
                >
                  Pixelado
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('illustration')}
                className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${
                  type === 'illustration'
                    ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                    : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200'
                }`}
              >
                Ilustración / Cuadro
              </button>
              <button
                type="button"
                onClick={() => setType('animation')}
                className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${
                  type === 'animation'
                    ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                    : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200'
                }`}
              >
                Animación por Frames
              </button>
            </div>

            {section === 'pixel' ? (
              <div className="flex flex-col gap-2 rounded-lg border border-emerald-500/30 bg-[var(--studio-card-bg)] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-emerald-300">
                    Sprites Clásicos (1 – 512 px)
                  </span>
                  <span className="font-mono text-[10px] text-[var(--studio-muted)]">
                    Rejilla exacta 1:1
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {PIXEL_CLASSIC_PRESETS.map(([pw, ph, label]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => applyPreset(pw, ph)}
                      className={`rounded-md border py-1.5 font-mono text-[11px] font-semibold transition ${
                        width === pw && height === ph
                          ? 'border-emerald-400 bg-emerald-500/20 text-white'
                          : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200 hover:bg-[var(--studio-hover)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="mt-1 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-300">
                    Mega Pixel Art (1K – 100K px)
                  </span>
                  <span className="font-mono text-[10px] text-[var(--studio-muted)]">
                    Máximo 100,000 px
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {PIXEL_MEGA_PRESETS.map(([pw, ph, label]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => applyPreset(pw, ph)}
                      className={`min-h-[38px] rounded-md border py-1.5 font-mono text-[11px] font-bold transition ${
                        width === pw && height === ph
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-amber-200/80 hover:bg-[var(--studio-hover)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2 rounded-lg border border-[var(--studio-accent)]/30 bg-[var(--studio-card-bg)] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-sky-300">
                    Lienzos Normal / HD (Pintura e Ilustración)
                  </span>
                  <span className="font-mono text-[10px] text-[var(--studio-muted)]">
                    Antialiasing suave
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {HD_NORMAL_PRESETS.map(([pw, ph, label]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => applyPreset(pw, ph)}
                      className={`rounded-md border py-1.5 font-mono text-[11px] font-semibold transition ${
                        width === pw && height === ph
                          ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/20 text-white'
                          : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200 hover:bg-[var(--studio-hover)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-300">
                    Mega Normal HD (10K – 100K px)
                  </span>
                  <span className="font-mono text-[10px] text-[var(--studio-muted)]">
                    Máximo 100,000 px
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {HD_MEGA_PRESETS.map(([pw, ph, label]) => (
                    <button
                      key={label}
                      type="button"
                      data-testid={`btn-hd-preset-${label.toLowerCase()}`}
                      onClick={() => applyPreset(pw, ph)}
                      className={`min-h-[36px] rounded-md border py-1.5 font-mono text-[11px] font-bold transition ${
                        width === pw && height === ph
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-amber-200/80 hover:bg-[var(--studio-hover)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Custom Dimension Inputs (hidden for 3D which uses UV texture resolution above) */}
        {section !== 'model3d' && (
        <>
        <div className="flex items-end gap-2">
          <label className="flex-1 flex flex-col gap-1">
            <span className="flex items-center justify-between text-[11px] text-[var(--studio-muted)]">
              <span>Ancho (px)</span>
              <span className="font-mono text-[10px] text-[var(--studio-accent)]">
                {formatDimCompact(width)}
              </span>
            </span>
            <input
              type="number"
              min={1}
              max={maxDim}
              value={width}
              onChange={(e) => handleDimChange('w', e.target.value)}
              className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-[var(--studio-accent)]"
            />
          </label>

          <button
            type="button"
            onClick={() => {
              setAspectLocked(!aspectLocked);
              setAspectRatio(width / Math.max(1, height));
            }}
            aria-label="Bloquear proporción"
            className={`rounded-lg border p-2 ${
              aspectLocked
                ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
            }`}
          >
            {aspectLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
          </button>

          <label className="flex-1 flex flex-col gap-1">
            <span className="flex items-center justify-between text-[11px] text-[var(--studio-muted)]">
              <span>Alto (px)</span>
              <span className="font-mono text-[10px] text-[var(--studio-accent)]">
                {formatDimCompact(height)}
              </span>
            </span>
            <input
              type="number"
              min={1}
              max={maxDim}
              value={height}
              onChange={(e) => handleDimChange('h', e.target.value)}
              className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-[var(--studio-accent)]"
            />
          </label>
        </div>

        {/* Initial Background */}
        <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3">
          <span className="text-xs font-bold text-gray-200">Fondo inicial</span>
          <div className="mt-2 grid grid-cols-5 gap-1.5">
            {(
              [
                { id: 'transparent', label: 'Transp.' },
                { id: 'white', label: 'Blanco' },
                { id: 'black', label: 'Negro' },
                { id: 'paper', label: 'Hoja' },
                { id: 'custom', label: 'Color' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setBgType(opt.id)}
                className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 text-[10px] font-semibold ${
                  bgType === opt.id
                    ? 'border-[var(--studio-accent)] bg-[var(--studio-surface)] text-white'
                    : 'border-[var(--studio-border)] bg-[var(--studio-panel)] text-[var(--studio-muted)]'
                }`}
              >
                <span
                  className={`h-4 w-7 rounded border border-gray-500 ${opt.id === 'transparent' ? 'checker-bg' : ''}`}
                  style={
                    opt.id === 'white'
                      ? { backgroundColor: '#ffffff' }
                      : opt.id === 'black'
                        ? { backgroundColor: '#000000' }
                        : opt.id === 'paper'
                          ? { background: getPaperSheetMeta(paperStyle).previewBg }
                          : opt.id === 'custom'
                            ? {
                                background: bgGradient
                                  ? `linear-gradient(135deg, ${bgColor}, ${bgColor2})`
                                  : bgColor,
                              }
                            : undefined
                  }
                />
                {opt.label}
              </button>
            ))}
          </div>

          {bgType === 'paper' && (
            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              {PAPER_SHEET_STYLES.map((sheet) => (
                <button
                  key={sheet.id}
                  type="button"
                  onClick={() => setPaperStyle(sheet.id)}
                  title={sheet.description}
                  className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 text-[10px] font-semibold ${
                    paperStyle === sheet.id
                      ? 'border-[var(--studio-accent)] bg-[var(--studio-surface)] text-white'
                      : 'border-[var(--studio-border)] bg-[var(--studio-panel)] text-[var(--studio-muted)]'
                  }`}
                >
                  <span
                    className="h-5 w-full rounded border border-black/25"
                    style={{ background: sheet.previewBg }}
                  />
                  <span className="truncate w-full text-center">{sheet.label}</span>
                </button>
              ))}
            </div>
          )}

          {bgType === 'custom' && (
            <div className="mt-2.5 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="h-7 w-7 cursor-pointer rounded bg-transparent"
                />
                {bgGradient && (
                  <input
                    type="color"
                    value={bgColor2}
                    onChange={(e) => setBgColor2(e.target.value)}
                    className="h-7 w-7 cursor-pointer rounded bg-transparent"
                  />
                )}
                <label className="ml-auto flex items-center gap-1.5 text-xs text-gray-300">
                  <input
                    type="checkbox"
                    checked={bgGradient}
                    onChange={(e) => setBgGradient(e.target.checked)}
                  />
                  Gradiente
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {BG_QUICK_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setBgColor(c);
                      setBgGradient(false);
                    }}
                    aria-label={`Color rápido ${c}`}
                    className="h-5 w-5 rounded border border-gray-600"
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
        </>
        )}

        <button
          type="submit"
          data-testid="btn-modal-submit-create"
          className={`mt-1 w-full rounded-lg py-2.5 text-xs font-bold transition hover:brightness-110 ${
            section === 'pixel'
              ? 'bg-emerald-500 text-slate-950'
              : section === 'keyframe'
                ? 'bg-amber-400 text-slate-950'
                : section === 'model3d'
                  ? 'bg-violet-500 text-white'
                  : 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
          }`}
        >
          {section === 'model3d'
            ? `Crear Escenario 3D (${startWithDemo3d ? 'Demo' : 'Vacío'})`
            : section === 'keyframe'
              ? `Crear Animación Keyframe (${width}×${height} · ${kfDurationSec}s @ ${kfFps}fps)`
              : section === 'pixel'
                ? `Crear Pixel Art (${formatDimCompact(width)}×${formatDimCompact(height)})`
                : `Crear Lienzo Normal HD (${width}×${height})`}
        </button>
      </form>
    </div>
  );
};

