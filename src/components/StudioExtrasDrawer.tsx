import React, { useMemo, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  AudioWaveform,
  Bone,
  Camera,
  Columns2,
  Compass,
  Grid,
  History,
  Image as ImageIcon,
  Keyboard,
  Layers,
  Maximize2,
  Palette,
  PenTool,
  Repeat,
  RotateCw,
  Ruler,
  Scissors,
  Sliders,
  Sparkles,
  Spline,
  Type,
  Video,
  X,
} from 'lucide-react';
import {
  AdjustmentBrushMode,
  AlignMode,
  LiquifyMode,
  PaletteAuditResult,
} from '../utils/pixelAndImageTools';
import {
  AdjustmentLayerConfig,
  BoneNode2D,
  CanvasRulerConfig,
  CubicBezierCurve,
  EditableTextLayerMeta,
  PerspectiveGuideConfig,
  SHORTCUT_PROFILES,
  ShortcutBindings,
  ShortcutProfileId,
  VirtualCameraState,
  createDefaultAdjustmentConfig,
  solveBoneChainFK,
} from '../utils/studioExtras';

export type ExtrasTabId = 'draw' | 'pixel' | 'anim' | 'layers' | 'extras';

export interface HistoryEntryView {
  index: number;
  label: string;
  isCurrent: boolean;
}

export interface CustomBrushPreset {
  name: string;
  size: number;
  angle: number;
  scatter: number;
  flow: number;
}

export interface StudioExtrasDrawerProps {
  section: ExtrasTabId | null;
  onClose: () => void;
  primaryColor: string;
  secondaryColor: string;
  // #1 Liquify
  liquifyActive: boolean;
  liquifyMode: LiquifyMode;
  onToggleLiquify: (active: boolean, mode: LiquifyMode) => void;
  // #2 Bezier Pen
  onOpenBezierPen: () => void;
  // #3 Perspective Guides
  perspective: PerspectiveGuideConfig;
  onChangePerspective: (p: PerspectiveGuideConfig) => void;
  // #4 Rulers
  ruler: CanvasRulerConfig;
  onChangeRuler: (r: CanvasRulerConfig) => void;
  // #5 Stylus pressure/tilt
  stylusPressure: boolean;
  stylusTilt: boolean;
  onToggleStylusPressure: () => void;
  onToggleStylusTilt: () => void;
  // #6 Custom Brush builder
  onApplyCustomBrush: (preset: CustomBrushPreset) => void;
  // #7 Adjustment Brush
  adjBrushMode: AdjustmentBrushMode | null;
  onSelectAdjBrush: (mode: AdjustmentBrushMode | null) => void;
  // #8 Clone Stamp
  cloneStampActive: boolean;
  onToggleCloneStamp: (active: boolean) => void;
  // #9 Tilemap 3x3 preview
  tilemapPreview: boolean;
  onToggleTilemapPreview: () => void;
  // #10 Smart Auto-Outline
  onSmartOutline: (mode: 'solid' | 'autoShade', thickness: 1 | 2) => void;
  // #11 & #12 Indexed palette & global color replace
  onReplaceColor: (fromHex: string, toHex: string, tol: number, allFrames: boolean) => void;
  // #13 RotSprite rotation
  onApplyRotSprite: (deg: number) => void;
  // #14 Auto-Shading ramp
  onApplyRampShade: (angleDeg: number, strength: number, useBayer: boolean) => void;
  // #15 Grid subdivision
  gridSubdiv: number;
  gridIsometric: boolean;
  onChangeGridSubdiv: (step: number, iso: boolean) => void;
  // #16 Palette Audit
  paletteAudit: PaletteAuditResult | null;
  onRefreshPaletteAudit: () => void;
  // #17 Custom Bezier Easing Curve
  bezierCurve: CubicBezierCurve;
  onChangeBezierCurve: (c: CubicBezierCurve) => void;
  // #18 Motion Path
  showMotionPath: boolean;
  onToggleMotionPath: () => void;
  // #19 Audio Track
  audioName: string | null;
  onLoadAudioFile: (file: File) => void;
  onClearAudio: () => void;
  // #20 Virtual Camera
  virtualCamera: VirtualCameraState;
  onChangeVirtualCamera: (c: VirtualCameraState) => void;
  // #21 Advanced Onion Skin
  onionPrevTint: string;
  onionNextTint: string;
  onionSteps: number;
  onChangeOnionAdvanced: (prev: string, next: string, steps: number) => void;
  // #22 2D Bone Rig (FK)
  rigBones: BoneNode2D[];
  onChangeRigBones: (bones: BoneNode2D[]) => void;
  onStampRigGuide: () => void;
  // #23 Motion Trail / Ghosting
  motionTrailEnabled: boolean;
  onToggleMotionTrail: () => void;
  // #24 Cyclic wrap shift
  onShiftWrap: (dx: number, dy: number) => void;
  // #33 Layer Mask
  onCreateLayerMask: () => void;
  onToggleLayerMask: () => void;
  // #34 Adjustment Layer
  onApplyAdjustment: (cfg: AdjustmentLayerConfig) => void;
  // #35 Editable Text Layer
  onRenderEditableText: (meta: EditableTextLayerMeta) => void;
  // #36 Gap Closing
  gapClosingSize: number;
  onChangeGapClosingSize: (v: number) => void;
  // #37 4-corner Warp
  onOpenWarpOverlay: () => void;
  // #38 Align & Distribute
  onAlignLayers: (mode: AlignMode) => void;
  // #39 Visual History
  historyEntries: HistoryEntryView[];
  onJumpHistory: (index: number) => void;
  // #46 Floating Reference
  refWindowOpen: boolean;
  onToggleRefWindow: () => void;
  // #47 Navigator Minimap
  navigatorOpen: boolean;
  onToggleNavigator: () => void;
  // #48 Shortcut Profiles
  shortcutProfile: ShortcutProfileId;
  shortcutKeys: ShortcutBindings;
  onChangeShortcuts: (profile: ShortcutProfileId, keys: ShortcutBindings) => void;
  // #49 Zen Mode
  zenMode: boolean;
  onToggleZenMode: () => void;
  // #50 Before/After & Timelapse
  onCaptureBeforeSnapshot: () => void;
  beforeAfterOpen: boolean;
  onCloseBeforeAfter: () => void;
  timelapseRecording: boolean;
  timelapseFrameCount: number;
  onToggleTimelapse: () => void;
  onExportTimelapse: () => void;
}

export const StudioExtrasDrawer: React.FC<StudioExtrasDrawerProps> = (props) => {
  const [rotAngle, setRotAngle] = useState(30);
  const [shadeAngle, setShadeAngle] = useState(-45);
  const [shadeBayer, setShadeBayer] = useState(true);
  const [replaceTol, setReplaceTol] = useState(12);
  const [replaceAll, setReplaceAll] = useState(false);
  const [outlineThick, setOutlineThick] = useState<1 | 2>(1);
  const [wrapX, setWrapX] = useState(16);
  const [wrapY, setWrapY] = useState(0);
  const [adjCfg, setAdjCfg] = useState<AdjustmentLayerConfig>(createDefaultAdjustmentConfig());
  const [customBrush, setCustomBrush] = useState<CustomBrushPreset>({
    name: 'Mi Pincel',
    size: 14,
    angle: 25,
    scatter: 20,
    flow: 85,
  });
  const [textMeta, setTextMeta] = useState<EditableTextLayerMeta>({
    text: 'Texto',
    fontFamily: 'sans-serif',
    fontSize: 42,
    color: props.primaryColor,
    strokeColor: '#000000',
    strokeWidth: 4,
    align: 'center',
    lineHeight: 1.2,
    x: 0.5,
    y: 0.5,
  });
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const solvedRig = useMemo(
    () => solveBoneChainFK(props.rigBones, 100, 105),
    [props.rigBones]
  );

  const tab = props.section;
  if (!tab) return null;

  const sectionMeta: Record<ExtrasTabId, { title: string; subtitle: string; icon: React.ReactNode }> = {
    draw: {
      title: 'Herramientas de Dibujo',
      subtitle: 'Licuar, Pluma Bézier, Clonar, Perspectiva, Reglas, Stylus y Creador de Pincel',
      icon: <PenTool className="h-4 w-4 text-[var(--studio-accent)]" />,
    },
    pixel: {
      title: 'Herramientas de Pixel Art',
      subtitle: 'Tilemap 3×3, Subdivisión, Auto-Outline, Reemplazo, RotSprite y Auditor de Paleta',
      icon: <Grid className="h-4 w-4 text-[var(--studio-accent)]" />,
    },
    anim: {
      title: 'Opciones de Animación',
      subtitle: 'Curvas Bézier, Audio, Ruta, Estela, Cámara Virtual, Cebolla y Esqueleto 2D',
      icon: <Spline className="h-4 w-4 text-[var(--studio-accent)]" />,
    },
    layers: {
      title: 'Máscaras, Texto y Ajustes',
      subtitle: 'Máscara de capa, Gap Close, Deformación 4 esquinas, Niveles, Texto, Alineación e Historial',
      icon: <Layers className="h-4 w-4 text-[var(--studio-accent)]" />,
    },
    extras: {
      title: 'Vista, Referencia y Atajos',
      subtitle: 'Referencia flotante, Navegador, Modo Zen, Comparador Antes/Después, Timelapse y Atajos',
      icon: <Sparkles className="h-4 w-4 text-[var(--studio-accent)]" />,
    },
  };
  const currentMeta = sectionMeta[tab];

  const cardCls =
    'rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5 flex flex-col gap-2';
  const btnCls =
    'rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--studio-text)] hover:border-[var(--studio-accent)] transition';
  const activeBtnCls =
    'rounded-lg border border-[var(--studio-accent)] bg-[var(--studio-accent)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--studio-accent-fg)]';

  return (
    <div
      data-testid={`tool-panel-${tab}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onClose();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4"
    >
      <div className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)] shadow-2xl">
        {/* Contextual Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--studio-border)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--studio-accent)]/15">
              {currentMeta.icon}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-[var(--studio-text)]">
                {currentMeta.title}
              </h2>
              <p className="truncate text-[10px] text-[var(--studio-muted)]">
                {currentMeta.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={`Cerrar ${currentMeta.title}`}
            onClick={props.onClose}
            className="shrink-0 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1.5 text-[var(--studio-muted)] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="studio-scroll grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto p-3 sm:grid-cols-2">
          {/* SECTION 1: DIBUJO HD */}
          {tab === 'draw' && (
            <>
              <div className={cardCls}>
                <span className="text-xs font-bold text-[var(--studio-text)]">
                  Licuar / Deformar
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['push', 'bloat', 'pinch', 'twirl'] as LiquifyMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        props.onToggleLiquify(!(props.liquifyActive && props.liquifyMode === m), m)
                      }
                      className={
                        props.liquifyActive && props.liquifyMode === m ? activeBtnCls : btnCls
                      }
                    >
                      {m === 'push'
                        ? 'Empujar'
                        : m === 'bloat'
                          ? 'Inflar'
                          : m === 'pinch'
                            ? 'Pellizcar'
                            : 'Remolino'}
                    </button>
                  ))}
                </div>
              </div>

              <div className={cardCls}>
                <span className="text-xs font-bold text-[var(--studio-text)]">
                  Pluma Bézier y Clonar
                </span>
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    data-testid="btn-open-bezier"
                    onClick={() => {
                      props.onClose();
                      props.onOpenBezierPen();
                    }}
                    className={btnCls}
                  >
                    Abrir Curva Bézier editable
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onToggleCloneStamp(!props.cloneStampActive)}
                    className={props.cloneStampActive ? activeBtnCls : btnCls}
                  >
                    {props.cloneStampActive
                      ? 'Tampón de Clonar: ACTIVO (Alt+clic origen)'
                      : 'Activar Tampón de Clonar'}
                  </button>
                </div>
              </div>

              <div className={cardCls}>
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--studio-text)]">
                  <Compass className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                  Guías de Perspectiva
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {(['off', '1pt', '2pt', '3pt'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => props.onChangePerspective({ ...props.perspective, mode: m })}
                      className={props.perspective.mode === m ? activeBtnCls : btnCls}
                    >
                      {m === 'off' ? 'Off' : m.toUpperCase()}
                    </button>
                  ))}
                </div>
                <label className="flex items-center justify-between text-[11px] text-[var(--studio-muted)]">
                  <span>Ajustar trazo a fugas</span>
                  <input
                    type="checkbox"
                    checked={props.perspective.snap}
                    onChange={(e) =>
                      props.onChangePerspective({ ...props.perspective, snap: e.target.checked })
                    }
                  />
                </label>
              </div>

              <div className={cardCls}>
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--studio-text)]">
                  <Ruler className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                  Reglas en Lienzo
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {(['off', 'circle', 'ellipse', 'line'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => props.onChangeRuler({ ...props.ruler, kind: k })}
                      className={props.ruler.kind === k ? activeBtnCls : btnCls}
                    >
                      {k === 'off'
                        ? 'Off'
                        : k === 'circle'
                          ? 'Círc.'
                          : k === 'ellipse'
                            ? 'Elip.'
                            : 'Recta'}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-[10px] text-[var(--studio-muted)]">
                  <span>Áng.</span>
                  <input
                    type="range"
                    min={0}
                    max={180}
                    value={props.ruler.angleDeg}
                    onChange={(e) =>
                      props.onChangeRuler({
                        ...props.ruler,
                        angleDeg: parseInt(e.target.value, 10),
                      })
                    }
                    className="flex-1"
                  />
                </label>
              </div>

              <div className={cardCls}>
                <span className="text-xs font-bold text-[var(--studio-text)]">
                  Stylus y Pincel de Ajuste
                </span>
                <div className="flex gap-2 text-[11px]">
                  <label className="flex items-center gap-1 text-[var(--studio-muted)]">
                    <input
                      type="checkbox"
                      checked={props.stylusPressure}
                      onChange={props.onToggleStylusPressure}
                    />
                    Presión
                  </label>
                  <label className="flex items-center gap-1 text-[var(--studio-muted)]">
                    <input
                      type="checkbox"
                      checked={props.stylusTilt}
                      onChange={props.onToggleStylusTilt}
                    />
                    Inclinación
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {(['desaturate', 'saturate', 'dodge', 'burn'] as AdjustmentBrushMode[]).map(
                    (m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() =>
                          props.onSelectAdjBrush(props.adjBrushMode === m ? null : m)
                        }
                        className={props.adjBrushMode === m ? activeBtnCls : btnCls}
                      >
                        {m === 'desaturate'
                          ? 'Desaturar'
                          : m === 'saturate'
                            ? 'Saturar'
                            : m === 'dodge'
                              ? 'Aclarar'
                              : 'Quemar'}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className={cardCls}>
                <span className="text-xs font-bold text-[var(--studio-text)]">
                  Creador de Pincel
                </span>
                <input
                  type="text"
                  value={customBrush.name}
                  onChange={(e) => setCustomBrush({ ...customBrush, name: e.target.value })}
                  className="rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[11px]"
                />
                <div className="grid grid-cols-2 gap-2 text-[10px] text-[var(--studio-muted)]">
                  <label className="flex flex-col">
                    Tamaño ({customBrush.size}px)
                    <input
                      type="range"
                      min={1}
                      max={120}
                      value={customBrush.size}
                      onChange={(e) =>
                        setCustomBrush({ ...customBrush, size: parseInt(e.target.value, 10) })
                      }
                    />
                  </label>
                  <label className="flex flex-col">
                    Dispersión ({customBrush.scatter}%)
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={customBrush.scatter}
                      onChange={(e) =>
                        setCustomBrush({ ...customBrush, scatter: parseInt(e.target.value, 10) })
                      }
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => props.onApplyCustomBrush(customBrush)}
                  className={activeBtnCls}
                >
                  Aplicar Pincel Personalizado
                </button>
              </div>
            </>
          )}

          {/* TAB 2: PIXEL ART PRO */}
          {tab === 'pixel' && (
            <>
              <div className={cardCls}>
                <span className="text-xs font-bold text-[var(--studio-text)]">
                  Tilemap 3×3 y Subdivisión
                </span>
                <button
                  type="button"
                  onClick={props.onToggleTilemapPreview}
                  className={props.tilemapPreview ? activeBtnCls : btnCls}
                >
                  {props.tilemapPreview ? 'Mosaico 3×3: ACTIVO' : 'Activar Mosaico 3×3'}
                </button>
                <div className="grid grid-cols-4 gap-1">
                  {[0, 8, 16, 32].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => props.onChangeGridSubdiv(s, props.gridIsometric)}
                      className={props.gridSubdiv === s ? activeBtnCls : btnCls}
                    >
                      {s === 0 ? 'Off' : `${s}px`}
                    </button>
                  ))}
                </div>
                <label className="flex items-center justify-between text-[11px] text-[var(--studio-muted)]">
                  <span>Guía Isométrica 2:1</span>
                  <input
                    type="checkbox"
                    checked={props.gridIsometric}
                    onChange={(e) => props.onChangeGridSubdiv(props.gridSubdiv, e.target.checked)}
                  />
                </label>
              </div>

              <div className={cardCls}>
                <span className="text-xs font-bold text-[var(--studio-text)]">
                  Auto-Outline Inteligente
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setOutlineThick(1)}
                    className={outlineThick === 1 ? activeBtnCls : btnCls}
                  >
                    1 px
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutlineThick(2)}
                    className={outlineThick === 2 ? activeBtnCls : btnCls}
                  >
                    2 px
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => props.onSmartOutline('solid', outlineThick)}
                    className={btnCls}
                  >
                    Borde Sólido
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onSmartOutline('autoShade', outlineThick)}
                    className={btnCls}
                  >
                    Auto-Sombra
                  </button>
                </div>
              </div>

              <div className={cardCls}>
                <span className="text-xs font-bold text-[var(--studio-text)]">
                  Reemplazo y Paleta Indexada
                </span>
                <div className="flex items-center justify-between text-[10px] text-[var(--studio-muted)]">
                  <span className="flex items-center gap-1">
                    <span
                      className="inline-block h-3.5 w-3.5 rounded border border-white/30"
                      style={{ backgroundColor: props.secondaryColor }}
                    />
                    →
                    <span
                      className="inline-block h-3.5 w-3.5 rounded border border-white/30"
                      style={{ backgroundColor: props.primaryColor }}
                    />
                  </span>
                  <span>Tol: {replaceTol}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  value={replaceTol}
                  onChange={(e) => setReplaceTol(parseInt(e.target.value, 10))}
                />
                <label className="flex items-center justify-between text-[10px] text-[var(--studio-muted)]">
                  <span>En todos los fotogramas</span>
                  <input
                    type="checkbox"
                    checked={replaceAll}
                    onChange={(e) => setReplaceAll(e.target.checked)}
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    props.onReplaceColor(
                      props.secondaryColor,
                      props.primaryColor,
                      replaceTol,
                      replaceAll
                    )
                  }
                  className={activeBtnCls}
                >
                  Reemplazar Sec. → Prim.
                </button>
              </div>

              <div className={cardCls}>
                <span className="text-xs font-bold text-[var(--studio-text)]">
                  RotSprite y Auto-Sombra
                </span>
                <label className="flex flex-col text-[10px] text-[var(--studio-muted)]">
                  Ángulo RotSprite: {rotAngle}°
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={rotAngle}
                    onChange={(e) => setRotAngle(parseInt(e.target.value, 10))}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => props.onApplyRotSprite(rotAngle)}
                  className={btnCls}
                >
                  <RotateCw className="mr-1 inline h-3 w-3" />
                  Aplicar RotSprite
                </button>
                <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--studio-muted)]">
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={shadeBayer}
                      onChange={(e) => setShadeBayer(e.target.checked)}
                    />
                    Bayer
                  </label>
                  <span>Luz {shadeAngle}°</span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={shadeAngle}
                    onChange={(e) => setShadeAngle(parseInt(e.target.value, 10))}
                    className="w-20"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => props.onApplyRampShade(shadeAngle, 0.45, shadeBayer)}
                  className={btnCls}
                >
                  Aplicar Rampa de Sombra
                </button>
              </div>

              <div className={`${cardCls} sm:col-span-2`}>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--studio-text)]">
                    <Palette className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                    Auditor de Paleta e Histograma
                  </span>
                  <button
                    type="button"
                    data-testid="btn-audit-palette"
                    onClick={props.onRefreshPaletteAudit}
                    className={btnCls}
                  >
                    Analizar lienzo
                  </button>
                </div>
                {props.paletteAudit ? (
                  <div className="flex flex-col gap-2 text-[10px]">
                    <div className="flex flex-wrap gap-2">
                      <span className="font-mono font-bold text-[var(--studio-text)]">
                        {props.paletteAudit.uniqueColors} colores únicos
                      </span>
                      <span className={props.paletteAudit.fitsGameBoy ? 'text-emerald-400' : 'text-[var(--studio-muted)]'}>
                        GB(4): {props.paletteAudit.fitsGameBoy ? 'OK' : 'Excede'}
                      </span>
                      <span className={props.paletteAudit.fitsPico8 ? 'text-emerald-400' : 'text-[var(--studio-muted)]'}>
                        PICO-8(16): {props.paletteAudit.fitsPico8 ? 'OK' : 'Excede'}
                      </span>
                      <span className={props.paletteAudit.fitsNes ? 'text-emerald-400' : 'text-[var(--studio-muted)]'}>
                        NES(54): {props.paletteAudit.fitsNes ? 'OK' : 'Excede'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {props.paletteAudit.entries.slice(0, 18).map((e) => (
                        <span
                          key={e.hex}
                          title={`${e.hex} (${e.percent}%)`}
                          className="flex items-center gap-1 rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1 py-0.5 font-mono"
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-sm"
                            style={{ backgroundColor: e.hex }}
                          />
                          {e.percent}%
                        </span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-[10px] text-[var(--studio-muted)]">
                    Pulsa “Analizar lienzo” para inspeccionar duplicados y límites retro.
                  </p>
                )}
              </div>
            </>
          )}

          {/* TAB 3: ANIMACIÓN Y KEYFRAMES */}
          {tab === 'anim' && (
            <>
              <div className={cardCls}>
                <span className="text-xs font-bold text-[var(--studio-text)]">
                  Curva Bézier (Graph Editor)
                </span>
                <svg
                  viewBox="0 0 100 100"
                  className="h-28 w-full rounded-lg border border-[var(--studio-border)] bg-black/30"
                >
                  <line x1="0" y1="100" x2="100" y2="0" stroke="rgba(148,163,184,0.3)" strokeDasharray="3 3" />
                  <path
                    d={`M 0 100 C ${props.bezierCurve.x1 * 100} ${(1 - props.bezierCurve.y1) * 100}, ${props.bezierCurve.x2 * 100} ${(1 - props.bezierCurve.y2) * 100}, 100 0`}
                    fill="none"
                    stroke="var(--studio-accent)"
                    strokeWidth="2.5"
                  />
                  <circle cx={props.bezierCurve.x1 * 100} cy={(1 - props.bezierCurve.y1) * 100} r="4" fill="#facc15" />
                  <circle cx={props.bezierCurve.x2 * 100} cy={(1 - props.bezierCurve.y2) * 100} r="4" fill="#38bdf8" />
                </svg>
                <div className="grid grid-cols-2 gap-1 text-[9px] text-[var(--studio-muted)]">
                  <label>
                    P1.y ({props.bezierCurve.y1.toFixed(2)})
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={props.bezierCurve.y1}
                      onChange={(e) =>
                        props.onChangeBezierCurve({
                          ...props.bezierCurve,
                          y1: parseFloat(e.target.value),
                        })
                      }
                    />
                  </label>
                  <label>
                    P2.y ({props.bezierCurve.y2.toFixed(2)})
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={props.bezierCurve.y2}
                      onChange={(e) =>
                        props.onChangeBezierCurve({
                          ...props.bezierCurve,
                          y2: parseFloat(e.target.value),
                        })
                      }
                    />
                  </label>
                </div>
              </div>

              <div className={cardCls}>
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--studio-text)]">
                  <AudioWaveform className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                  Pista de Audio y Guías de Movimiento
                </span>
                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) props.onLoadAudioFile(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className={btnCls}
                >
                  {props.audioName ? `Cambiar: ${props.audioName}` : 'Cargar Audio (.mp3/.wav)'}
                </button>
                {props.audioName && (
                  <button type="button" onClick={props.onClearAudio} className={btnCls}>
                    Quitar pista de audio
                  </button>
                )}
                <button
                  type="button"
                  onClick={props.onToggleMotionPath}
                  className={props.showMotionPath ? activeBtnCls : btnCls}
                >
                  Motion Path: {props.showMotionPath ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={props.onToggleMotionTrail}
                  className={props.motionTrailEnabled ? activeBtnCls : btnCls}
                >
                  Motion Trail: {props.motionTrailEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className={cardCls}>
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--studio-text)]">
                  <Camera className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                  Cámara Virtual y Cebolla Avanzada
                </span>
                <label className="flex items-center justify-between text-[11px]">
                  <span>Activar Cámara Virtual</span>
                  <input
                    type="checkbox"
                    checked={props.virtualCamera.enabled}
                    onChange={(e) =>
                      props.onChangeVirtualCamera({
                        ...props.virtualCamera,
                        enabled: e.target.checked,
                      })
                    }
                  />
                </label>
                <label className="flex flex-col text-[10px] text-[var(--studio-muted)]">
                  Zoom ({Math.round(props.virtualCamera.zoom * 100)}%)
                  <input
                    type="range"
                    min={0.6}
                    max={2.2}
                    step={0.05}
                    value={props.virtualCamera.zoom}
                    onChange={(e) =>
                      props.onChangeVirtualCamera({
                        ...props.virtualCamera,
                        zoom: parseFloat(e.target.value),
                      })
                    }
                  />
                </label>
                <label className="flex flex-col text-[10px] text-[var(--studio-muted)]">
                  Sacudida ({props.virtualCamera.shake})
                  <input
                    type="range"
                    min={0}
                    max={18}
                    value={props.virtualCamera.shake}
                    onChange={(e) =>
                      props.onChangeVirtualCamera({
                        ...props.virtualCamera,
                        shake: parseInt(e.target.value, 10),
                      })
                    }
                  />
                </label>
                <div className="flex items-center justify-between text-[10px] text-[var(--studio-muted)]">
                  <label className="flex items-center gap-1">
                    Antes
                    <input
                      type="color"
                      value={props.onionPrevTint}
                      onChange={(e) =>
                        props.onChangeOnionAdvanced(
                          e.target.value,
                          props.onionNextTint,
                          props.onionSteps
                        )
                      }
                      className="h-5 w-5"
                    />
                  </label>
                  <label className="flex items-center gap-1">
                    Desp.
                    <input
                      type="color"
                      value={props.onionNextTint}
                      onChange={(e) =>
                        props.onChangeOnionAdvanced(
                          props.onionPrevTint,
                          e.target.value,
                          props.onionSteps
                        )
                      }
                      className="h-5 w-5"
                    />
                  </label>
                  <span>Pasos: {props.onionSteps}</span>
                </div>
              </div>

              <div className={cardCls}>
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--studio-text)]">
                  <Bone className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                  Rigging 2D (FK) y Wrap Cíclico
                </span>
                <svg
                  viewBox="0 0 200 185"
                  className="h-28 w-full rounded-lg border border-[var(--studio-border)] bg-black/30"
                >
                  {solvedRig.map((b) => (
                    <g key={b.id}>
                      <line
                        x1={b.start.x}
                        y1={b.start.y}
                        x2={b.end.x}
                        y2={b.end.y}
                        stroke="#38bdf8"
                        strokeWidth="4"
                        strokeLinecap="round"
                      />
                      <circle cx={b.end.x} cy={b.end.y} r="4" fill="#facc15" />
                    </g>
                  ))}
                </svg>
                <div className="flex items-center gap-2 text-[10px]">
                  <span className="text-[var(--studio-muted)]">Torso</span>
                  <input
                    type="range"
                    min={-70}
                    max={70}
                    value={props.rigBones[1]?.angleDeg || 0}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      props.onChangeRigBones(
                        props.rigBones.map((b, i) => (i === 1 ? { ...b, angleDeg: val } : b))
                      );
                    }}
                    className="flex-1"
                  />
                  <button type="button" onClick={props.onStampRigGuide} className={btnCls}>
                    Estampar
                  </button>
                </div>
                <div className="flex items-center gap-1.5 pt-1 text-[10px]">
                  <Repeat className="h-3 w-3 text-[var(--studio-accent)]" />
                  <input
                    type="number"
                    value={wrapX}
                    onChange={(e) => setWrapX(parseInt(e.target.value, 10) || 0)}
                    className="w-12 rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1 py-0.5 text-center"
                  />
                  <input
                    type="number"
                    value={wrapY}
                    onChange={(e) => setWrapY(parseInt(e.target.value, 10) || 0)}
                    className="w-12 rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1 py-0.5 text-center"
                  />
                  <button
                    type="button"
                    onClick={() => props.onShiftWrap(wrapX, wrapY)}
                    className={`${btnCls} flex-1`}
                  >
                    Desplazar Wrap
                  </button>
                </div>
              </div>
            </>
          )}

          {/* TAB 4: CAPAS Y COLOR PRO */}
          {tab === 'layers' && (
            <>
              <div className={cardCls}>
                <span className="text-xs font-bold text-[var(--studio-text)]">
                  Máscara de Capa y Gap Close
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button type="button" onClick={props.onCreateLayerMask} className={btnCls}>
                    Crear Máscara
                  </button>
                  <button type="button" onClick={props.onToggleLayerMask} className={btnCls}>
                    Activar/Ver
                  </button>
                </div>
                <label className="flex flex-col text-[10px] text-[var(--studio-muted)]">
                  Cierre huecos bote: {props.gapClosingSize} px
                  <input
                    type="range"
                    min={0}
                    max={4}
                    value={props.gapClosingSize}
                    onChange={(e) => props.onChangeGapClosingSize(parseInt(e.target.value, 10))}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    props.onClose();
                    props.onOpenWarpOverlay();
                  }}
                  className={btnCls}
                >
                  <Scissors className="mr-1 inline h-3 w-3" />
                  Warp 4 Esquinas
                </button>
              </div>

              <div className={cardCls}>
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--studio-text)]">
                  <Sliders className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                  Ajuste No Destructivo
                </span>
                <div className="grid grid-cols-2 gap-1.5 text-[10px] text-[var(--studio-muted)]">
                  <label>
                    Brillo ({adjCfg.brightness})
                    <input
                      type="range"
                      min={-80}
                      max={80}
                      value={adjCfg.brightness}
                      onChange={(e) =>
                        setAdjCfg({ ...adjCfg, brightness: parseInt(e.target.value, 10) })
                      }
                    />
                  </label>
                  <label>
                    Contraste ({adjCfg.contrast})
                    <input
                      type="range"
                      min={-80}
                      max={80}
                      value={adjCfg.contrast}
                      onChange={(e) =>
                        setAdjCfg({ ...adjCfg, contrast: parseInt(e.target.value, 10) })
                      }
                    />
                  </label>
                  <label>
                    Saturación ({adjCfg.saturation})
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      value={adjCfg.saturation}
                      onChange={(e) =>
                        setAdjCfg({ ...adjCfg, saturation: parseInt(e.target.value, 10) })
                      }
                    />
                  </label>
                  <label>
                    Gamma ({adjCfg.gamma.toFixed(1)})
                    <input
                      type="range"
                      min={0.4}
                      max={2.2}
                      step={0.1}
                      value={adjCfg.gamma}
                      onChange={(e) =>
                        setAdjCfg({ ...adjCfg, gamma: parseFloat(e.target.value) })
                      }
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => props.onApplyAdjustment(adjCfg)}
                  className={activeBtnCls}
                >
                  Aplicar Ajuste / Niveles
                </button>
              </div>

              <div className={cardCls}>
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--studio-text)]">
                  <Type className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                  Texto Vectorial Editable
                </span>
                <input
                  type="text"
                  value={textMeta.text}
                  onChange={(e) => setTextMeta({ ...textMeta, text: e.target.value })}
                  className="rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-xs"
                />
                <div className="flex items-center gap-2 text-[10px]">
                  <input
                    type="number"
                    min={10}
                    max={240}
                    value={textMeta.fontSize}
                    onChange={(e) =>
                      setTextMeta({ ...textMeta, fontSize: parseInt(e.target.value, 10) || 32 })
                    }
                    className="w-16 rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1.5 py-1"
                  />
                  <input
                    type="color"
                    value={textMeta.color}
                    onChange={(e) => setTextMeta({ ...textMeta, color: e.target.value })}
                    className="h-6 w-6"
                  />
                  <button
                    type="button"
                    onClick={() => props.onRenderEditableText(textMeta)}
                    className={`${activeBtnCls} flex-1`}
                  >
                    Estampar / Re-editar
                  </button>
                </div>
              </div>

              <div className={cardCls}>
                <span className="text-xs font-bold text-[var(--studio-text)]">
                  Alineación de Capas
                </span>
                <div className="grid grid-cols-3 gap-1">
                  <button type="button" onClick={() => props.onAlignLayers('left')} className={btnCls} title="Izquierda">
                    <AlignStartVertical className="mx-auto h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => props.onAlignLayers('centerH')} className={btnCls} title="Centrar H">
                    <AlignCenterVertical className="mx-auto h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => props.onAlignLayers('right')} className={btnCls} title="Derecha">
                    <AlignEndVertical className="mx-auto h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => props.onAlignLayers('top')} className={btnCls} title="Arriba">
                    <AlignStartHorizontal className="mx-auto h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => props.onAlignLayers('centerV')} className={btnCls} title="Centrar V">
                    <AlignCenterHorizontal className="mx-auto h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => props.onAlignLayers('bottom')} className={btnCls} title="Abajo">
                    <AlignEndHorizontal className="mx-auto h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <button type="button" onClick={() => props.onAlignLayers('distributeH')} className={btnCls}>
                    Distribuir H
                  </button>
                  <button type="button" onClick={() => props.onAlignLayers('distributeV')} className={btnCls}>
                    Distribuir V
                  </button>
                </div>
              </div>

              <div className={`${cardCls} sm:col-span-2`}>
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--studio-text)]">
                  <History className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                  Historial Visual Navegable
                </span>
                <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                  {props.historyEntries.length === 0 ? (
                    <span className="text-[10px] text-[var(--studio-muted)]">
                      Los cambios aparecerán aquí para saltar entre estados.
                    </span>
                  ) : (
                    props.historyEntries.map((h) => (
                      <button
                        key={h.index}
                        type="button"
                        onClick={() => props.onJumpHistory(h.index)}
                        className={h.isCurrent ? activeBtnCls : btnCls}
                      >
                        {h.label}
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          )}

          {/* TAB 5: EXTRAS / ATAJOS / UI */}
          {tab === 'extras' && (
            <>
              <div className={cardCls}>
                <span className="text-xs font-bold text-[var(--studio-text)]">
                  Referencia, Navegador y Modo Zen
                </span>
                <button
                  type="button"
                  data-testid="btn-toggle-ref"
                  onClick={props.onToggleRefWindow}
                  className={props.refWindowOpen ? activeBtnCls : btnCls}
                >
                  <ImageIcon className="mr-1 inline h-3.5 w-3.5" />
                  Ventana de Referencia: {props.refWindowOpen ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  data-testid="btn-toggle-nav"
                  onClick={props.onToggleNavigator}
                  className={props.navigatorOpen ? activeBtnCls : btnCls}
                >
                  Miniatura Navegadora: {props.navigatorOpen ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  data-testid="btn-toggle-zen"
                  onClick={() => {
                    props.onToggleZenMode();
                    props.onClose();
                  }}
                  className={props.zenMode ? activeBtnCls : btnCls}
                >
                  <Maximize2 className="mr-1 inline h-3.5 w-3.5" />
                  Modo Zen / Pantalla Completa
                </button>
              </div>

              <div className={cardCls}>
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--studio-text)]">
                  <Columns2 className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                  Comparador y Timelapse
                </span>
                <button
                  type="button"
                  onClick={() => {
                    props.onCaptureBeforeSnapshot();
                    props.onClose();
                  }}
                  className={btnCls}
                >
                  {props.beforeAfterOpen
                    ? 'Actualizar instantánea Antes'
                    : 'Abrir Comparador Antes/Después'}
                </button>
                {props.beforeAfterOpen && (
                  <button type="button" onClick={props.onCloseBeforeAfter} className={btnCls}>
                    Cerrar Comparador
                  </button>
                )}
                <button
                  type="button"
                  onClick={props.onToggleTimelapse}
                  className={props.timelapseRecording ? activeBtnCls : btnCls}
                >
                  <Video className="mr-1 inline h-3.5 w-3.5" />
                  {props.timelapseRecording
                    ? `Detener Timelapse (${props.timelapseFrameCount}f)`
                    : 'Grabar Timelapse'}
                </button>
                {props.timelapseFrameCount >= 2 && (
                  <button type="button" onClick={props.onExportTimelapse} className={activeBtnCls}>
                    Descargar Timelapse (.webm)
                  </button>
                )}
              </div>

              <div className={`${cardCls} sm:col-span-2`}>
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--studio-text)]">
                  <Keyboard className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                  Perfiles de Atajos de Teclado
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(SHORTCUT_PROFILES) as ShortcutProfileId[]).map((pid) => (
                    <button
                      key={pid}
                      type="button"
                      onClick={() =>
                        props.onChangeShortcuts(pid, { ...SHORTCUT_PROFILES[pid].keys })
                      }
                      className={props.shortcutProfile === pid ? activeBtnCls : btnCls}
                    >
                      {SHORTCUT_PROFILES[pid].label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-1 text-[10px]">
                  {(Object.keys(props.shortcutKeys) as (keyof ShortcutBindings)[]).map((k) => (
                    <label
                      key={k}
                      className="flex items-center justify-between rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1.5 py-1"
                    >
                      <span className="capitalize text-[var(--studio-muted)]">{k}</span>
                      <input
                        type="text"
                        maxLength={1}
                        value={props.shortcutKeys[k]}
                        onChange={(e) => {
                          const v = (e.target.value || '').toLowerCase();
                          if (v) {
                            props.onChangeShortcuts(props.shortcutProfile, {
                              ...props.shortcutKeys,
                              [k]: v,
                            });
                          }
                        }}
                        className="w-5 text-center font-mono font-bold text-[var(--studio-accent)] bg-transparent uppercase"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
