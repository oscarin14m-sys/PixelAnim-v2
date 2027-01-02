import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Brush,
  Circle,
  Clapperboard,
  Copy,
  Crop,
  MessageSquare,
  Stamp,
  Eye,
  EyeOff,
  Diamond,
  Download,
  Eraser,
  Film,
  FlipHorizontal2,
  Grid3X3,
  Hand,
  HelpCircle,
  Image as ImageIcon,
  Lasso,
  Layers as LayersIcon,
  Maximize2,
  Minus,
  MoreHorizontal,
  MousePointer,
  Move,
  PaintBucket,
  Palette,
  PanelLeft,
  Pause,
  Pencil,
  PencilOff,
  PictureInPicture2,
  Pipette,
  Play,
  Plus,
  Redo2,
  RotateCw,
  Scaling,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Square,
  StepBack,
  StepForward,
  Sun,
  Type as TypeIcon,
  Undo2,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { BRUSHES, TOOLS } from '../data/brushesAndTools';
import {
  BackgroundConfig,
  BgOptions,
  BlendMode,
  KeyframeEasing,
  KeyframeTransform,
  Layer,
  LayerEffects,
  LayerKeyframeTrack,
  PlayMode,
  Point,
  Project,
  RenderMode,
  SelectionRect,
  SymmetryMode,
  ToolId,
  createDefaultKeyframeTransform,
  createDefaultLayerEffects,
  createDefaultLayerKeyframeTrack,
} from '../types/studio';
import {
  SmudgeMode,
  StrokeDistanceCarry,
  clampBrushSpacing,
  computeVelocityWidthScale,
  drawBrushLine,
  drawQuadraticSmooth,
  isEraserBrush,
  sampleAverageColor,
  smudgeStrokeStep,
  stampBrushPoint,
} from '../utils/brushEngine';
import { extractDominantPalette, hexToRgb, rgbToHex } from '../utils/color';
import { useDeviceMode } from '../utils/deviceContext';
import {
  GradientDitherMode,
  applyPixelOutline,
  bresenhamLine,
  classifyMultiFingerTap,
  computeContentBBox,
  computeFloodFillPixels,
  computeMagicWandBBox,
  filterPixelPerfectPoints,
  midpointEllipseOutline,
  rasterizePixelRect,
  renderDitheredGradientBuffer,
} from '../utils/geometry';
import {
  BubbleFontStyle,
  BubbleStyle,
  EditableShapeState,
  ParticleEmitterKind,
  SpeechBubbleState,
  WarpQuadCorners,
  createDefaultParticleEmitter,
  reflectPointAcrossAxis,
  renderEditableShapeToCtx,
  applyDuotoneRGBA,
  applyVignetteRGBA,
  despeckleOrphansRGBA,
  quantizePaletteRGBA,
  renderParticleEmitterToCtx,
  renderSpeechBubbleToCtx,
  resolveLayerParentChain,
  rotSpriteRGBA,
  snapLineToVanishingPoint,
  warpQuadRGBA,
} from '../utils/studioV061';
import {
  AdjustmentBrushMode,
  AlignMode,
  LiquifyMode,
  PaletteAuditResult,
  analyzePaletteHistogram,
  applyDirectionalRampShadeRGBA,
  buildSpriteSheetMetadata,
  computeLayerAlignOffsets,
  rasterToSvgString,
  replaceColorRGBA,
  shiftLayerWrapRGBA,
  smartAutoOutlineRGBA,
} from '../utils/pixelAndImageTools';
import {
  UndoEntry,
  compactUndoEntry,
  createFullUndoEntry,
  releaseCanvasBuffer,
  trimUndoStacks,
} from '../utils/undoHistory';
import {
  AdjustmentLayerConfig,
  BoneNode2D,
  CanvasRulerConfig,
  CubicBezierCurve,
  EditableTextLayerMeta,
  PerspectiveGuideConfig,
  ShortcutBindings,
  ShortcutProfileId,
  VirtualCameraState,
  applyAdjustmentRGBA,
  createDefaultCanvasRuler,
  createDefaultCharacterRig,
  createDefaultPerspectiveGuide,
  createDefaultVirtualCamera,
  getPreferredVideoMimeType,
  loadShortcutBindings,
  saveShortcutBindings,
  solveBoneChainFK,
} from '../utils/studioExtras';
import { ExtrasTabId, StudioExtrasDrawer } from './StudioExtrasDrawer';
import {
  AudioWaveformStrip,
  BeforeAfterOverlay,
  BezierPenOverlay,
  CanvasRulerGuideBadge,
  FloatingNavigator,
  FloatingReferenceWindow,
  WarpQuadOverlay,
} from './FloatingStudioWidgets';
import {
  StampItem,
  getBuiltInStamps,
  loadUserStamps,
  saveUserStamps,
} from '../data/stamps';
import { StampsPanel } from './StampsPanel';
import {
  SavedPaletteCollection,
  loadLeftHandedMode,
  saveLeftHandedMode,
} from '../utils/storage';
import { encodeAnimatedGif } from '../utils/gifEncoder';
import {
  LIGHT_PRESETS,
  LightConfig,
  LightPresetId,
  createDefaultLightConfig,
  doesLayerReceiveLight,
  getLightPreset,
  renderLightEffectOnCanvas,
} from '../utils/lightEngine';
import {
  MotionPresetId,
  applyMotionPresetToTrack,
  clampNum,
  clearLayerTrack,
  closeTrackLoop,
  evaluateLayerTrackAtTime,
  findNearestKeyframeAtTime,
  findSurroundingKeyframeTimes,
  mapKeyframeCanvasToLocal,
  mapLocalToKeyframeCanvas,
  mirrorTrackX,
  removeKeyframeById,
  reverseLayerTrack,
  sampleMotionPathPoints,
  stepKeyframeTime,
  stretchLayerTrack,
  updateKeyframeTimeById,
  upsertKeyframeAtTime,
} from '../utils/keyframeEngine';
import { extractCanvasCutout } from '../utils/smartLassoCutout';
import {
  applyChromaticAberration,
  applyFilmGrain,
  applyPixelateFilter,
  applyPosterize,
  applySharpenFilter,
  drawBackgroundToCtx,
  fillCheckerboard,
  invalidateLayerFXCache,
  loadImageAsync,
  renderCompositeProjectFrame,
  renderLayerWithFX,
} from '../utils/layerRenderer';
import { getPaperSheetMeta } from '../utils/paperStyles';
import {
  bufferToLogicalCoord,
  computeSafeWorkingDimensions,
  formatDimensionsPair,
  logicalToBufferSize,
} from '../utils/canvasScale';
import {
  QUICK_STRIP_MAX_SIZE,
  sizeToStripProgress,
  stepBrushSize,
  stripProgressToSize,
} from '../utils/quickStrip';
import { bgDisplayName } from '../utils/storage';
import { BackgroundModal, ExportModal, ShortcutsModal } from './BgAndExportModals';
import { BrushStudioPanel } from './BrushStudioPanel';
import { ColorInspector } from './ColorInspector';
import { ExportToKeyframeModal } from './ExportToKeyframeModal';
import { KeyframeInspectorPanel } from './KeyframeInspectorPanel';
import { KeyframeTimelinePanel } from './KeyframeTimelinePanel';
import { LayersPanel } from './LayersPanel';
import { QuickBrushStrip } from './QuickBrushStrip';
import { TimelinePanel } from './TimelinePanel';

interface StudioViewProps {
  project: Project;
  initialFocusLayerId?: string | null;
  keyframeProjects: Project[];
  palette: string[];
  savedPalettes?: SavedPaletteCollection[];
  recentColors: string[];
  favoriteBrushes: string[];
  onUpdateProject: (proj: Project) => void;
  onReturnToGallery: (thumbnail: string | null) => void;
  onExportCutoutToKeyframe: (opts: {
    cutoutCanvas: HTMLCanvasElement;
    sourceRenderMode: RenderMode;
    targetProjectId: string;
    newProjectName: string;
    newProjectWidth: number;
    newProjectHeight: number;
    layerName: string;
    initialPreset: MotionPresetId | 'none';
    openTargetAfter: boolean;
  }) => void;
  onAddRecentColor: (hex: string) => void;
  onAddPaletteColor: (hex: string) => void;
  onSavePaletteCollection?: (name: string, colors: string[]) => void;
  onDeletePaletteCollection?: (id: string) => void;
  onLoadPaletteCollection?: (colors: string[]) => void;
  onToggleFavoriteBrush: (id: string) => void;
  onShowToast: (msg: string) => void;
}

interface TransformState {
  layerId: string;
  sub: HTMLCanvasElement;
  cx: number;
  cy: number;
  w: number;
  h: number;
  angle: number;
  flipH: number;
  flipV: number;
  dragMode: string | null;
  startPt: Point | null;
  initBox: { cx: number; cy: number; w: number; h: number; angle: number } | null;
  warpCorners?: WarpQuadCorners | null;
}

const TOOL_ICON_MAP: Record<ToolId, React.ReactNode> = {
  brush: <Brush className="h-4 w-4" />,
  eraser: <Eraser className="h-4 w-4" />,
  bucket: <PaintBucket className="h-4 w-4" />,
  gradient: <SlidersHorizontal className="h-4 w-4" />,
  smudge: <Sparkles className="h-4 w-4" />,
  light: <Sun className="h-4 w-4" />,
  eyedropper: <Pipette className="h-4 w-4" />,
  select: <Square className="h-4 w-4 stroke-dashed" />,
  lasso: <Lasso className="h-4 w-4" />,
  wand: <Wand2 className="h-4 w-4" />,
  move: <Move className="h-4 w-4" />,
  transform: <Scaling className="h-4 w-4" />,
  line: <Minus className="h-4 w-4 -rotate-45" />,
  rect: <Square className="h-4 w-4" />,
  circle: <Circle className="h-4 w-4" />,
  arrow: <ArrowUpRight className="h-4 w-4" />,
  bubble: <MessageSquare className="h-4 w-4" />,
  stamp: <Stamp className="h-4 w-4" />,
  text: <TypeIcon className="h-4 w-4" />,
  hand: <Hand className="h-4 w-4" />,
};

export const StudioView: React.FC<StudioViewProps> = ({
  project,
  initialFocusLayerId,
  keyframeProjects,
  palette,
  savedPalettes = [],
  recentColors,
  favoriteBrushes,
  onUpdateProject,
  onReturnToGallery,
  onExportCutoutToKeyframe,
  onAddRecentColor,
  onAddPaletteColor,
  onSavePaletteCollection,
  onDeletePaletteCollection,
  onLoadPaletteCollection,
  onToggleFavoriteBrush,
  onShowToast,
}) => {
  const { isMobileUI } = useDeviceMode();
  // Core studio UI states
  const isKeyframeMode = project.type === 'keyframe';
  const [activeFrameIndex, setActiveFrameIndex] = useState(0);
  const [activeLayerIndex, setActiveLayerIndex] = useState(0);
  const [currentTool, setCurrentTool] = useState<ToolId>(
    project.type === 'keyframe' ? 'move' : 'brush'
  );
  const [currentBrush, setCurrentBrush] = useState<string>(
    project.renderMode === 'pixel' ? 'pixelperfect' : 'gpen'
  );
  const [primaryColor, setPrimaryColor] = useState('#4a90d9');
  const [secondaryColor, setSecondaryColor] = useState('#ffffff');
  const [brushSize, setBrushSize] = useState(project.renderMode === 'pixel' ? 1 : 6);
  const [brushOpacity, setBrushOpacity] = useState(1);
  const [brushSpacing, setBrushSpacing] = useState(100);
  const [stabilizerLevel, setStabilizerLevel] = useState(2);
  const [scatterLevel, setScatterLevel] = useState(0);
  const [bucketTolerance, setBucketTolerance] = useState(12);
  const [smoothStrokes, setSmoothStrokes] = useState(project.renderMode !== 'pixel');
  const [shapeFilled, setShapeFilled] = useState(false);
  const [shapeDashed, setShapeDashed] = useState(false);
  const [shapePixelCrisp, setShapePixelCrisp] = useState(project.renderMode === 'pixel');
  const [gradientDitherMode, setGradientDitherMode] = useState<GradientDitherMode>(
    project.renderMode === 'pixel' ? 'bayer4' : 'smooth'
  );
  const [bucketFillMode, setBucketFillMode] = useState<'solid' | 'gradient'>('solid');
  const [bucketExpand, setBucketExpand] = useState(0);
  const [lightConfig, setLightConfig] = useState<LightConfig>(() =>
    createDefaultLightConfig(project.width, project.height, 'sun')
  );
  const lightConfigRef = useRef<LightConfig>(lightConfig);
  lightConfigRef.current = lightConfig;
  const isDraggingLightRef = useRef(false);
  const lightPreviewCanvasRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const lightCompositeCanvasRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));

  // Keyframe Animation States
  const [playheadTime, setPlayheadTime] = useState(0);
  const playheadTimeRef = useRef(0);
  const [autoKeyframe, setAutoKeyframe] = useState(true);
  const [selectedKeyframeId, setSelectedKeyframeId] = useState<string | null>(null);
  const [kfOnionSkin, setKfOnionSkin] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [showMotionPath, setShowMotionPath] = useState(true);
  const [smudgeStrength, setSmudgeStrength] = useState(0.68);
  const [smudgeMode, setSmudgeMode] = useState<SmudgeMode>('smudge');
  const [copiedKeyframeTf, setCopiedKeyframeTf] = useState<KeyframeTransform | null>(null);

  // Smart Cutout -> Export to Keyframe states & refs
  const [kfCutoutMode, setKfCutoutMode] = useState(false);
  const kfCutoutModeRef = useRef(false);
  kfCutoutModeRef.current = kfCutoutMode;
  const [kfCutoutSmartSnap, setKfCutoutSmartSnap] = useState(true);
  const [kfCutoutSource, setKfCutoutSource] = useState<'all' | 'layer'>('all');
  const [kfCutoutPreview, setKfCutoutPreview] = useState<ReturnType<typeof extractCanvasCutout>>(null);
  const [exportToKfModalOpen, setExportToKfModalOpen] = useState(false);
  const kfCutoutRawPtsRef = useRef<Point[]>([]);
  const kfCutoutContourRef = useRef<Point[]>([]);
  const kfCutoutBBoxRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);

  // View options
  const [symmetryMode, setSymmetryMode] = useState<SymmetryMode>('OFF');
  const [symAxisEnabled, setSymAxisEnabled] = useState(false);
  const [symAxisAngle, setSymAxisAngle] = useState(0); // rotatable mirror axis in degrees
  const [showPixelGrid, setShowPixelGrid] = useState(true);
  const [mirrorView, setMirrorView] = useState(false);
  const [tileMode, setTileMode] = useState(false);
  const [showThirds, setShowThirds] = useState(false);
  const [perspectiveMode, setPerspectiveMode] = useState<0 | 1 | 2 | 3>(0);
  const [snapToPerspective, setSnapToPerspective] = useState(true);
  const [rotSpriteEnabled, setRotSpriteEnabled] = useState(project.renderMode === 'pixel');
  const [warpModeEnabled, setWarpModeEnabled] = useState(false);
  const [bubbleEditor, setBubbleEditor] = useState<SpeechBubbleState | null>(null);
  const [editableShape, setEditableShape] = useState<EditableShapeState | null>(null);
  const [userStamps, setUserStamps] = useState<StampItem[]>(() => loadUserStamps());
  const builtInStamps = useMemo(() => getBuiltInStamps(), []);
  const allStamps = useMemo(() => [...userStamps, ...builtInStamps], [userStamps, builtInStamps]);
  const [selectedStampId, setSelectedStampId] = useState<string | null>(null);
  const [stampScale, setStampScale] = useState(1.0);
  const [stampRotation, setStampRotation] = useState(0);
  const [refOpacity, setRefOpacity] = useState(1);
  const [pinnedRefs, setPinnedRefs] = useState<
    { id: string; src: string; x: number; y: number; size: number; opacity: number }[]
  >([]);
  const pinnedRefDragRef = useRef<{ id: string; sx: number; sy: number; ox: number; oy: number } | null>(null);
  const bubbleDragRef = useRef<{ mode: 'body' | 'tail'; sx: number; sy: number; ox: number; oy: number } | null>(null);
  const shapeNodeDragRef = useRef<'p0' | 'p1' | null>(null);
  const [cleanMode, setCleanMode] = useState(false);
  const [leftHandedMode, setLeftHandedMode] = useState<boolean>(() => loadLeftHandedMode());
  const [showQuickBrushStrip, setShowQuickBrushStrip] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('pixelanim_quick_strip');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [brushStudioOpen, setBrushStudioOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('pixelanim_brush_open');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [brushStudioMode, setBrushStudioMode] = useState<'docked' | 'floating'>(() => {
    try {
      return localStorage.getItem('pixelanim_brush_mode') === 'floating' ? 'floating' : 'docked';
    } catch {
      return 'docked';
    }
  });
  const [brushStudioPos, setBrushStudioPos] = useState<{ x: number; y: number }>({ x: 64, y: 20 });
  const brushStudioDragRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const lastCoordUpdateTsRef = useRef(0);
  const lastCursorCoordRef = useRef<{ x: number; y: number } | null>(null);
  const toggleBrushStudioOpen = useCallback((next?: boolean) => {
    setBrushStudioOpen((prev) => {
      const val = typeof next === 'boolean' ? next : !prev;
      try {
        localStorage.setItem('pixelanim_brush_open', val ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return val;
    });
  }, []);
  const setBrushStudioModePersist = useCallback((mode: 'docked' | 'floating') => {
    setBrushStudioMode(mode);
    try {
      localStorage.setItem('pixelanim_brush_mode', mode);
    } catch {
      // ignore storage errors
    }
  }, []);
  const [showMiniPreview, setShowMiniPreview] = useState(false);
  const [miniPreviewScale, setMiniPreviewScale] = useState<'fit' | '1x' | '2x'>('fit');
  const miniPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewZoomPct, setViewZoomPct] = useState(100);
  const [viewOffsetDisplay, setViewOffsetDisplay] = useState({ x: 0, y: 0 });
  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number } | null>(null);
  const [isRightPanningUi, setIsRightPanningUi] = useState(false);

  // Panels & Modals
  const [rightTab, setRightTab] = useState<'layers' | 'keyframes' | 'color'>(
    project.type === 'keyframe' ? 'keyframes' : 'layers'
  );
  const [mobilePanel, setMobilePanel] = useState<
    'none' | 'brushes' | 'layers' | 'keyframes' | 'color' | 'view'
  >('none');
  const [timelineVisible, setTimelineVisible] = useState(
    project.type === 'animation' || project.type === 'keyframe' || project.frames.length > 1
  );
  const [bgModalOpen, setBgModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [headerMoreOpen, setHeaderMoreOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [statsData, setStatsData] = useState<{
    colors: number;
    pixels: number;
    topColors: string[];
  } | null>(null);
  const [textModalOpen, setTextModalOpen] = useState<{ x: number; y: number } | null>(null);
  const [textInputVal, setTextInputVal] = useState('PixelAnim');
  const [renamingTitle, setRenamingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(project.name);

  // Contextual tool sheet state (distributed across Drawing, Pixel Art, Animation, Layers & View)
  const [activeToolSection, setActiveToolSection] = useState<ExtrasTabId | null>(null);
  const [liquifyActive, setLiquifyActive] = useState(false);
  const [liquifyMode, setLiquifyMode] = useState<LiquifyMode>('push');
  const [bezierPenOpen, setBezierPenOpen] = useState(false);
  const [warpOverlayOpen, setWarpOverlayOpen] = useState(false);
  const [perspectiveCfg, setPerspectiveCfg] = useState<PerspectiveGuideConfig>(() =>
    createDefaultPerspectiveGuide()
  );
  const [rulerCfg, setRulerCfg] = useState<CanvasRulerConfig>(() => createDefaultCanvasRuler());
  const [stylusPressure, setStylusPressure] = useState(true);
  const [stylusTilt, setStylusTilt] = useState(false);
  const [adjBrushMode, setAdjBrushMode] = useState<AdjustmentBrushMode | null>(null);
  const [cloneStampActive, setCloneStampActive] = useState(false);
  const [tilemapPreview, setTilemapPreview] = useState(false);
  const [gridSubdiv, setGridSubdiv] = useState(0);
  const [gridIsometric, setGridIsometric] = useState(false);
  const [paletteAudit, setPaletteAudit] = useState<PaletteAuditResult | null>(null);
  const [bezierCurve, setBezierCurve] = useState<CubicBezierCurve>({
    x1: 0.25,
    y1: 0.1,
    x2: 0.25,
    y2: 1.0,
  });
  const [virtualCamera, setVirtualCamera] = useState<VirtualCameraState>(() =>
    createDefaultVirtualCamera()
  );
  const [onionPrevTint, setOnionPrevTint] = useState('#ef4444');
  const [onionNextTint, setOnionNextTint] = useState('#22c55e');
  const [rigBones, setRigBones] = useState<BoneNode2D[]>(() => createDefaultCharacterRig());
  const [motionTrailEnabled, setMotionTrailEnabled] = useState(false);
  const [gapClosingSize, setGapClosingSize] = useState(2);
  const [refWindowOpen, setRefWindowOpen] = useState(false);
  const [navigatorOpen, setNavigatorOpen] = useState(false);
  const [shortcutState, setShortcutState] = useState<{
    profile: ShortcutProfileId;
    keys: ShortcutBindings;
  }>(() => loadShortcutBindings());
  const [zenMode, setZenMode] = useState(false);
  const [beforeAfterSrc, setBeforeAfterSrc] = useState<string | null>(null);
  const [timelapseRecording, setTimelapseRecording] = useState(false);
  const [timelapseFrames, setTimelapseFrames] = useState<string[]>([]);

  // Timeline / Animation states
  const [isPlaying, setIsPlaying] = useState(false);
  const [playMode, setPlayMode] = useState<PlayMode>('normal');
  const [playFps, setPlayFps] = useState(8);
  const [onionSkinEnabled, setOnionSkinEnabled] = useState(false);
  const [onionSkinOpacity, setOnionSkinOpacity] = useState(0.32);
  const [onionPrevCount, setOnionPrevCount] = useState(1);
  const [onionNextCount, setOnionNextCount] = useState(1);
  const [audioGuide, setAudioGuide] = useState<{
    name: string;
    url: string;
    durationSec: number;
    volume: number;
    muted: boolean;
    peaks: number[];
  } | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const [copiedFrameData, setCopiedFrameData] = useState<Record<string, string | null> | null>(null);
  const [frameThumbnails, setFrameThumbnails] = useState<Record<string, string>>({});
  const [layerThumbnails, setLayerThumbnails] = useState<Record<string, string>>({});
  const [copiedEffects, setCopiedEffects] = useState<LayerEffects | null>(null);

  // Preview Modal
  const [animPreviewOpen, setAnimPreviewOpen] = useState(false);
  const [animPreviewFrames, setAnimPreviewFrames] = useState<HTMLCanvasElement[]>([]);
  const [animPreviewIdx, setAnimPreviewIdx] = useState(0);
  const [animPreviewPlaying, setAnimPreviewPlaying] = useState(true);

  // Export states
  const [exportScale, setExportScale] = useState(1);
  const [exportBgMode, setExportBgMode] = useState<'project' | 'transparent' | 'white' | 'black'>('project');

  // Selection / Transform state flags for UI bars
  const [selectionRectUi, setSelectionRectUi] = useState<SelectionRect | null>(null);
  const [transformActiveUi, setTransformActiveUi] = useState(false);

  // Floating reference image
  const [refImgSrc, setRefImgSrc] = useState<string | null>(null);
  const [refSize, setRefSize] = useState(150);
  const [refPos, setRefPos] = useState({ x: 16, y: 16 });
  const refDragRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const refPickCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Mutable canvas & interaction refs (for 60fps painting without React re-render lag)
  const viewportContainerRef = useRef<HTMLDivElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const brushCursorRef = useRef<HTMLDivElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const layerCanvasesRef = useRef<Record<string, HTMLCanvasElement>>({});
  const onionPrevRef = useRef<HTMLCanvasElement | null>(null);
  const onionNextRef = useRef<HTMLCanvasElement | null>(null);
  const onionPrevListRef = useRef<HTMLCanvasElement[]>([]);
  const onionNextListRef = useRef<HTMLCanvasElement[]>([]);
  const clipScratchRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const thumbScratchRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const eyedropperScratchRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const filterSnapshotRef = useRef<HTMLCanvasElement | null>(null);

  const projectRef = useRef<Project>(project);
  projectRef.current = project;
  const getBufferBrushSize = (logical = brushSize) => {
    const p = projectRef.current;
    return logicalToBufferSize(logical, p.origW, p.width, p.origH, p.height);
  };
  const activeFrameIdxRef = useRef(activeFrameIndex);
  activeFrameIdxRef.current = activeFrameIndex;
  const activeLayerIdxRef = useRef(activeLayerIndex);
  activeLayerIdxRef.current = activeLayerIndex;

  const viewRef = useRef({ scale: 1, offsetX: 0, offsetY: 0 });
  const viewportDirtyRef = useRef(true);
  const undoStackRef = useRef<UndoEntry[]>([]);
  const redoStackRef = useRef<UndoEntry[]>([]);

  // Interaction refs
  const activePointersRef = useRef<Map<number, Point>>(new Map());
  const isDrawingRef = useRef(false);
  const isPanningRef = useRef(false);
  const panButtonRef = useRef<number>(-1);
  const lastPinchDistRef = useRef(0);
  const lastPinchCenterRef = useRef<Point | null>(null);
  const touchGestureRef = useRef<{
    active: boolean;
    startTs: number;
    maxPointers: number;
    maxTravel: number;
    starts: Map<number, Point>;
  }>({
    active: false,
    startTs: 0,
    maxPointers: 0,
    maxTravel: 0,
    starts: new Map(),
  });
  const touchPreSnapshotRef = useRef<{
    layerId: string;
    img: ImageData;
    undoAdded: boolean;
    redoCopy: UndoEntry[];
    previewClear: boolean;
  } | null>(null);
  const lastRawPtRef = useRef<Point | null>(null);
  const lastMidPtRef = useRef<Point | null>(null);
  const shapeStartPtRef = useRef<Point | null>(null);
  const lastMoveTsRef = useRef(0);
  const strokeWidthScaleRef = useRef(1);
  const hueStepRef = useRef(0);
  const strokeDistCarryRef = useRef<StrokeDistanceCarry>({ dist: 0 });
  const pixelPerfectRawPtsRef = useRef<Point[]>([]);
  const selectionRectRef = useRef<SelectionRect | null>(null);
  const lassoPtsRef = useRef<Point[]>([]);
  const moveSnapshotRef = useRef<HTMLCanvasElement | null>(null);
  const moveStartPtRef = useRef<Point | null>(null);
  const lastSmudgePtRef = useRef<Point | null>(null);
  const lastSmudgeColorRef = useRef<{ r: number; g: number; b: number; a: number } | null>(null);
  const transformStateRef = useRef<TransformState | null>(null);
  const keyframeDragRef = useRef<{
    layerId: string;
    mode: 'move' | 'scale' | 'rotate';
    startPt: Point;
    initTransform: KeyframeTransform;
    pivotCanvasPt: Point;
    startDist: number;
    startAngle: number;
  } | null>(null);
  const perspPtsRef = useRef<Point[]>([
    { x: 0.25, y: 0.5 },
    { x: 0.75, y: 0.5 },
    { x: 0.5, y: 0.12 },
  ]);
  const draggingPerspIdxRef = useRef(-1);

  const markDirty = useCallback(() => {
    viewportDirtyRef.current = true;
  }, []);

  useEffect(() => {
    markDirty();
  }, [currentTool, lightConfig, markDirty]);

  const seekPlayheadTime = useCallback(
    (timeSec: number) => {
      const dur = Math.max(0.5, projectRef.current.keyframeDurationSec || 4);
      const clamped = Math.round(clampNum(timeSec, 0, dur) * 1000) / 1000;
      playheadTimeRef.current = clamped;
      setPlayheadTime(clamped);
      markDirty();
    },
    [markDirty]
  );

  // Forward/inverse keyframe coordinate helpers imported from ../utils/keyframeEngine

  // Update layer thumbnails helper (reuses a single 36x36 scratch canvas to minimize allocations)
  const refreshLayerThumbnails = useCallback(() => {
    const thumbs: Record<string, string> = {};
    const proj = projectRef.current;
    const t = thumbScratchRef.current;
    if (t.width !== 36 || t.height !== 36) {
      t.width = 36;
      t.height = 36;
    }
    const tx = t.getContext('2d')!;
    for (const l of proj.layers) {
      const c = layerCanvasesRef.current[l.id];
      if (!c) continue;
      tx.clearRect(0, 0, 36, 36);
      const s = Math.min(36 / c.width, 36 / c.height);
      const dw = c.width * s;
      const dh = c.height * s;
      tx.drawImage(c, (36 - dw) / 2, (36 - dh) / 2, dw, dh);
      thumbs[l.id] = t.toDataURL('image/png');
    }
    setLayerThumbnails(thumbs);
  }, []);

  const refreshFrameThumbnails = useCallback(async (proj: Project) => {
    const map: Record<string, string> = {};
    for (let i = 0; i < proj.frames.length; i++) {
      const comp = await renderCompositeProjectFrame(proj, i, 1, { maxDim: 72 });
      map[proj.frames[i].id] = comp.toDataURL('image/png');
      releaseCanvasBuffer(comp);
    }
    setFrameThumbnails(map);
  }, []);

  // Build onion skin buffers (supports 0..4 previous red & next blue frames)
  const buildOnionBuffers = useCallback(
    async (
      proj: Project,
      frameIdx: number,
      prevCountOverride?: number,
      nextCountOverride?: number
    ) => {
      const prevCount = prevCountOverride ?? onionPrevCount;
      const nextCount = nextCountOverride ?? onionNextCount;
      const tintCanvas = (src: HTMLCanvasElement, hex: string) => {
        const c = document.createElement('canvas');
        c.width = src.width;
        c.height = src.height;
        const x = c.getContext('2d')!;
        x.drawImage(src, 0, 0);
        x.globalCompositeOperation = 'source-atop';
        x.fillStyle = hex;
        x.globalAlpha = 0.62;
        x.fillRect(0, 0, c.width, c.height);
        return c;
      };

      const prevList: HTMLCanvasElement[] = [];
      for (let d = 1; d <= prevCount; d++) {
        const idx = frameIdx - d;
        if (idx < 0) break;
        prevList.push(
          tintCanvas(
            await renderCompositeProjectFrame(proj, idx, 1, { includeBg: false }),
            '#f43f5e'
          )
        );
      }

      const nextList: HTMLCanvasElement[] = [];
      for (let d = 1; d <= nextCount; d++) {
        const idx = frameIdx + d;
        if (idx >= proj.frames.length) break;
        nextList.push(
          tintCanvas(
            await renderCompositeProjectFrame(proj, idx, 1, { includeBg: false }),
            '#3b82f6'
          )
        );
      }

      onionPrevListRef.current = prevList;
      onionNextListRef.current = nextList;
      onionPrevRef.current = prevList[0] || null;
      onionNextRef.current = nextList[0] || null;
      markDirty();
    },
    [markDirty, onionNextCount, onionPrevCount]
  );

  // Load frame canvases into memory
  const loadFrameCanvases = useCallback(
    (proj: Project, frameIdx: number, onReady?: () => void) => {
      const frame = proj.frames[frameIdx];
      if (!frame) return;
      const map: Record<string, HTMLCanvasElement> = {};
      const nonGroupLayers = proj.layers.filter((l) => !l.isGroup);
      let pending = nonGroupLayers.length;

      const swapLayerCanvases = (nextMap: Record<string, HTMLCanvasElement>) => {
        const prevMap = layerCanvasesRef.current;
        for (const id of Object.keys(prevMap)) {
          if (prevMap[id] !== nextMap[id]) {
            invalidateLayerFXCache(prevMap[id]);
            releaseCanvasBuffer(prevMap[id]);
          }
        }
        layerCanvasesRef.current = nextMap;
      };

      if (pending === 0) {
        swapLayerCanvases(map);
        markDirty();
        onReady?.();
        return;
      }

      for (const layer of nonGroupLayers) {
        const c = document.createElement('canvas');
        c.width = Math.max(1, proj.width);
        c.height = Math.max(1, proj.height);
        const ctx = c.getContext('2d', { willReadFrequently: true })!;
        ctx.imageSmoothingEnabled = proj.renderMode === 'hd';
        map[layer.id] = c;

        const url = frame.layerData[layer.id];
        if (url) {
          const img = new Image();
          img.onload = () => {
            ctx.drawImage(img, 0, 0);
            if (--pending === 0) {
              swapLayerCanvases(map);
              refreshLayerThumbnails();
              markDirty();
              onReady?.();
            }
          };
          img.onerror = () => {
            if (--pending === 0) {
              swapLayerCanvases(map);
              refreshLayerThumbnails();
              markDirty();
              onReady?.();
            }
          };
          img.src = url;
        } else if (--pending === 0) {
          swapLayerCanvases(map);
          refreshLayerThumbnails();
          markDirty();
          onReady?.();
        }
      }

      if (onionSkinEnabled) {
        buildOnionBuffers(proj, frameIdx);
      } else {
        onionPrevRef.current = null;
        onionNextRef.current = null;
      }
    },
    [buildOnionBuffers, markDirty, onionSkinEnabled, refreshLayerThumbnails]
  );

  // Commit current canvas data into project state
  const commitFrameToProject = useCallback(
    (frameIdxOverride?: number): Project => {
      const proj = projectRef.current;
      const idx = frameIdxOverride ?? activeFrameIdxRef.current;
      const frames = proj.frames.map((fr, fi) => {
        if (fi !== idx) return fr;
        const nextLayerData: Record<string, string | null> = { ...fr.layerData };
        for (const l of proj.layers) {
          if (l.isGroup) continue;
          const cv = layerCanvasesRef.current[l.id];
          if (cv) nextLayerData[l.id] = cv.toDataURL('image/png');
        }
        return { ...fr, layerData: nextLayerData };
      });
      const updated: Project = { ...proj, frames, updatedAt: Date.now() };
      onUpdateProject(updated);
      refreshLayerThumbnails();
      refreshFrameThumbnails(updated);
      return updated;
    },
    [onUpdateProject, refreshFrameThumbnails, refreshLayerThumbnails]
  );

  // Fit canvas to viewport
  const fitCanvasToScreen = useCallback(() => {
    const cv = displayCanvasRef.current;
    const proj = projectRef.current;
    if (!cv || !proj) return;
    const r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const scale = Math.max(
      0.05,
      Math.min(
        Math.max(80, r.width - 40) / proj.width,
        Math.max(80, r.height - 40) / proj.height
      )
    );
    const ox = Math.round((r.width - proj.width * scale) / 2);
    const oy = Math.round((r.height - proj.height * scale) / 2);
    viewRef.current = { scale, offsetX: ox, offsetY: oy };
    setViewZoomPct(Math.round(scale * 100));
    setViewOffsetDisplay({ x: ox, y: oy });
    markDirty();
  }, [markDirty]);

  const zoomAtPoint = useCallback(
    (clientX: number, clientY: number, factor: number) => {
      const cv = displayCanvasRef.current;
      if (!cv) return;
      const r = cv.getBoundingClientRect();
      const sx = clientX - r.left;
      const sy = clientY - r.top;
      const prev = viewRef.current;
      const nextScale = Math.max(0.05, Math.min(64, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      const ox = sx - (sx - prev.offsetX) * ratio;
      const oy = sy - (sy - prev.offsetY) * ratio;
      viewRef.current = { scale: nextScale, offsetX: ox, offsetY: oy };
      setViewZoomPct(Math.round(nextScale * 100));
      setViewOffsetDisplay({ x: Math.round(ox), y: Math.round(oy) });
      markDirty();
    },
    [markDirty]
  );

  // Isolate pinch-to-zoom strictly inside the <canvas> so removing user-scalable=no keeps the rest of the page zoomable
  useEffect(() => {
    const cv = displayCanvasRef.current;
    if (!cv) return;
    const preventPagePinch = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
      }
    };
    const preventGesture = (e: Event) => {
      e.preventDefault();
    };
    cv.addEventListener('touchmove', preventPagePinch, { passive: false });
    cv.addEventListener('gesturestart', preventGesture, { passive: false });
    cv.addEventListener('gesturechange', preventGesture, { passive: false });
    return () => {
      cv.removeEventListener('touchmove', preventPagePinch);
      cv.removeEventListener('gesturestart', preventGesture);
      cv.removeEventListener('gesturechange', preventGesture);
    };
  }, []);

  const zoomTo100 = useCallback(() => {
    const cv = displayCanvasRef.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const cx = r.width / 2;
    const cy = r.height / 2;
    const prev = viewRef.current;
    const ratio = 1 / prev.scale;
    const ox = cx - (cx - prev.offsetX) * ratio;
    const oy = cy - (cy - prev.offsetY) * ratio;
    viewRef.current = { scale: 1, offsetX: ox, offsetY: oy };
    setViewZoomPct(100);
    setViewOffsetDisplay({ x: Math.round(ox), y: Math.round(oy) });
    markDirty();
  }, [markDirty]);

  // Resize display canvas on mount / container resize
  const resizeDisplayCanvas = useCallback(() => {
    const container = viewportContainerRef.current;
    const cv = displayCanvasRef.current;
    if (!container || !cv) return;
    const r = container.getBoundingClientRect();
    const w = Math.max(1, Math.floor(r.width));
    const h = Math.max(1, Math.floor(r.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = w * dpr;
    cv.height = h * dpr;
    const ctx = cv.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    markDirty();
  }, [markDirty]);

  // Initial mount & project change setup
  useEffect(() => {
    previewCanvasRef.current.width = Math.max(1, project.width);
    previewCanvasRef.current.height = Math.max(1, project.height);
    undoStackRef.current = [];
    redoStackRef.current = [];
    playheadTimeRef.current = 0;
    setPlayheadTime(0);
    setSelectedKeyframeId(null);
    setIsPlaying(false);
    setKfCutoutMode(false);
    setKfCutoutPreview(null);
    setExportToKfModalOpen(false);
    kfCutoutRawPtsRef.current = [];
    kfCutoutContourRef.current = [];
    kfCutoutBBoxRef.current = null;
    setTimelineVisible(
      project.type === 'animation' || project.type === 'keyframe' || project.frames.length > 1
    );
    setRightTab(project.type === 'keyframe' ? 'keyframes' : 'layers');
    setCurrentTool(project.type === 'keyframe' ? 'move' : 'brush');
    const focusIdx = initialFocusLayerId
      ? project.layers.findIndex((l) => l.id === initialFocusLayerId)
      : -1;
    setActiveLayerIndex(focusIdx >= 0 ? focusIdx : 0);
    loadFrameCanvases(project, 0, () => {
      resizeDisplayCanvas();
      fitCanvasToScreen();
      requestAnimationFrame(() => {
        resizeDisplayCanvas();
        fitCanvasToScreen();
      });
      refreshFrameThumbnails(project);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  useEffect(() => {
    const onResize = () => resizeDisplayCanvas();
    window.addEventListener('resize', onResize);
    const container = viewportContainerRef.current;
    let ro: ResizeObserver | null = null;
    if (container && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        resizeDisplayCanvas();
      });
      ro.observe(container);
    }
    return () => {
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
    };
  }, [resizeDisplayCanvas]);

  // Release detached canvas/history backing buffers immediately on unmount
  useEffect(() => {
    return () => {
      undoStackRef.current = [];
      redoStackRef.current = [];
      touchPreSnapshotRef.current = null;
      const map = layerCanvasesRef.current;
      for (const id of Object.keys(map)) {
        invalidateLayerFXCache(map[id]);
        releaseCanvasBuffer(map[id]);
      }
      layerCanvasesRef.current = {};
      releaseCanvasBuffer(previewCanvasRef.current);
      releaseCanvasBuffer(clipScratchRef.current);
      releaseCanvasBuffer(thumbScratchRef.current);
      releaseCanvasBuffer(eyedropperScratchRef.current);
      releaseCanvasBuffer(filterSnapshotRef.current);
      filterSnapshotRef.current = null;
      releaseCanvasBuffer(onionPrevRef.current);
      releaseCanvasBuffer(onionNextRef.current);
      for (const c of onionPrevListRef.current) releaseCanvasBuffer(c);
      for (const c of onionNextListRef.current) releaseCanvasBuffer(c);
      onionPrevListRef.current = [];
      onionNextListRef.current = [];
    };
  }, []);

  useEffect(() => {
    // Re-sync backing resolution and re-center neatly whenever cleanMode toggles
    const id = requestAnimationFrame(() => {
      resizeDisplayCanvas();
      fitCanvasToScreen();
    });
    return () => cancelAnimationFrame(id);
  }, [cleanMode, resizeDisplayCanvas, fitCanvasToScreen]);

  // Render loop
  useEffect(() => {
    let rafId = 0;
    const render = () => {
      if (viewportDirtyRef.current) {
        drawViewport();
        viewportDirtyRef.current = false;
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  });

  const drawViewport = () => {
    const cv = displayCanvasRef.current;
    const proj = projectRef.current;
    if (!cv || !proj) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const r = cv.getBoundingClientRect();
    const { scale, offsetX, offsetY } = viewRef.current;
    const cw = proj.width * scale;
    const ch = proj.height * scale;

    const rootStyles = getComputedStyle(document.documentElement);
    ctx.fillStyle = rootStyles.getPropertyValue('--studio-bg').trim() || '#111216';
    ctx.fillRect(0, 0, r.width, r.height);

    ctx.save();
    if (mirrorView) {
      ctx.translate(offsetX + cw, 0);
      ctx.scale(-1, 1);
      ctx.translate(-offsetX, 0);
    }

    // Tile 3x3 preview
    if (tileMode) {
      const tb = document.createElement('canvas');
      tb.width = proj.width;
      tb.height = proj.height;
      const tx = tb.getContext('2d')!;
      if (proj.background.type !== 'transparent' && proj.bgOptions.showInCanvas) {
        drawBackgroundToCtx(tx, 0, 0, tb.width, tb.height, proj.background, true);
      }
      for (const l of proj.layers) {
        if (l.isGroup || !l.visible) continue;
        const lc = layerCanvasesRef.current[l.id];
        if (!lc) continue;
        tx.save();
        tx.globalAlpha = l.opacity;
        tx.globalCompositeOperation = (l.blend || 'source-over') as GlobalCompositeOperation;
        tx.drawImage(renderLayerWithFX(lc, l.effects), 0, 0);
        tx.restore();
      }
      ctx.save();
      ctx.globalAlpha = 0.5;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (ox || oy) {
            ctx.drawImage(tb, offsetX + ox * cw, offsetY + oy * ch, cw, ch);
          }
        }
      }
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(offsetX, offsetY, cw, ch);
    ctx.clip();

    if (proj.background.type !== 'transparent' && proj.bgOptions.showInCanvas) {
      drawBackgroundToCtx(ctx, offsetX, offsetY, cw, ch, proj.background, false);
    } else {
      fillCheckerboard(ctx, offsetX, offsetY, cw, ch);
    }

    ctx.imageSmoothingEnabled = proj.renderMode === 'hd';

    if (onionSkinEnabled && !isPlaying) {
      onionPrevListRef.current.forEach((cvPrev, idx) => {
        ctx.save();
        ctx.globalAlpha = onionSkinOpacity * Math.pow(0.62, idx);
        ctx.drawImage(cvPrev, offsetX, offsetY, cw, ch);
        ctx.restore();
      });
      onionNextListRef.current.forEach((cvNext, idx) => {
        ctx.save();
        ctx.globalAlpha = onionSkinOpacity * 0.85 * Math.pow(0.62, idx);
        ctx.drawImage(cvNext, offsetX, offsetY, cw, ch);
        ctx.restore();
      });
    }

    // Group visibility / opacity lookup
    const groupVis = new Map<string, boolean>();
    const groupOp = new Map<string, number>();
    for (const l of proj.layers) {
      if (l.isGroup) {
        groupVis.set(l.id, l.visible);
        groupOp.set(l.id, l.opacity);
      }
    }

    // Onion Skin Ghosts for Keyframe mode (prev/next keyframes of active layer)
    if (proj.type === 'keyframe' && kfOnionSkin && !isPlaying) {
      const al = proj.layers[activeLayerIdxRef.current];
      const alc = al && !al.isGroup ? layerCanvasesRef.current[al.id] : null;
      const alTrack = al ? proj.keyframeTracks?.[al.id] : undefined;
      if (al && alc && alTrack) {
        const { prev, next } = findSurroundingKeyframeTimes(
          alTrack,
          playheadTimeRef.current
        );
        const ax = (alTrack.anchorX ?? 0.5) * proj.width;
        const ay = (alTrack.anchorY ?? 0.5) * proj.height;
        const renderedGhostBase = renderLayerWithFX(alc, al.effects);
        const drawGhost = (tGhost: number | null, alpha: number) => {
          if (tGhost === null) return;
          const tfG = evaluateLayerTrackAtTime(alTrack, tGhost);
          ctx.save();
          ctx.globalAlpha = al.opacity * tfG.opacity * alpha;
          ctx.translate(offsetX + (ax + tfG.x) * scale, offsetY + (ay + tfG.y) * scale);
          if (tfG.rotation !== 0) ctx.rotate((tfG.rotation * Math.PI) / 180);
          if ((tfG.skewX ?? 0) !== 0) {
            ctx.transform(1, 0, Math.tan(((tfG.skewX ?? 0) * Math.PI) / 180), 1, 0, 0);
          }
          ctx.scale(
            tfG.scaleX * (tfG.flipX ? -1 : 1),
            tfG.scaleY * (tfG.flipY ? -1 : 1)
          );
          ctx.translate(-(offsetX + ax * scale), -(offsetY + ay * scale));
          ctx.drawImage(renderedGhostBase, offsetX, offsetY, cw, ch);
          ctx.restore();
        };
        drawGhost(prev ? prev.time : null, 0.28);
        drawGhost(next ? next.time : null, 0.2);
      }
    }

    // Collect ALL visible Light Layers (plus live Luz tool preview if not already editing a Light Layer)
    const activeLayerForLight = proj.layers[activeLayerIdxRef.current];
    const editingExistingLightLayer = Boolean(
      currentTool === 'light' &&
      !kfCutoutModeRef.current &&
      activeLayerForLight &&
      activeLayerForLight.visible &&
      activeLayerForLight.lightConfig
    );

    const activeLights: Array<{ cfg: LightConfig; alpha: number; isLivePreview?: boolean }> = [];
    for (const layerItem of proj.layers) {
      if (layerItem.isGroup || !layerItem.visible || !layerItem.lightConfig) continue;
      if (layerItem.groupId && groupVis.get(layerItem.groupId) === false) continue;
      const gOpLight = layerItem.groupId ? (groupOp.get(layerItem.groupId) ?? 1) : 1;
      activeLights.push({
        cfg: layerItem.lightConfig,
        alpha: Math.max(0, Math.min(1, layerItem.opacity * gOpLight)),
      });
    }
    if (currentTool === 'light' && !kfCutoutModeRef.current && !editingExistingLightLayer) {
      activeLights.push({ cfg: lightConfigRef.current, alpha: 1, isLivePreview: true });
    }

    // Reusable per-layer transformed silhouette buffer for isolated shadow / terminator / rim passes
    const singleLayerCv = lightCompositeCanvasRef.current;
    if (singleLayerCv.width !== proj.width || singleLayerCv.height !== proj.height) {
      singleLayerCv.width = proj.width;
      singleLayerCv.height = proj.height;
    }
    const singleLayerCtx = singleLayerCv.getContext('2d')!;
    const lp = lightPreviewCanvasRef.current;
    if (lp.width !== proj.width || lp.height !== proj.height) {
      lp.width = proj.width;
      lp.height = proj.height;
    }
    const lx = lp.getContext('2d');

    let prevVisibleRaw: HTMLCanvasElement | null = null;
    for (let i = 0; i < proj.layers.length; i++) {
      const l = proj.layers[i];
      if (l.isGroup || !l.visible) continue;
      if (l.groupId && groupVis.get(l.groupId) === false) continue;

      // Live dynamic Light Layer — atmospheric glow, god rays, dust motes, and lens flare at its stack position
      if (l.lightConfig) {
        if (lx) {
          lx.clearRect(0, 0, lp.width, lp.height);
          renderLightEffectOnCanvas(lx, null, l.lightConfig, {
            drawIntoSeparateLightLayer: true,
            renderPass: 'atmosphere',
            timeSec: playheadTimeRef.current,
          });
          const gOp = l.groupId ? (groupOp.get(l.groupId) ?? 1) : 1;
          ctx.save();
          ctx.globalAlpha = l.opacity * gOp;
          ctx.globalCompositeOperation = 'source-over';
          ctx.drawImage(lp, offsetX, offsetY, cw, ch);
          ctx.restore();
        }
        continue;
      }

      // Live animated particle / spotlight emitter layer
      if (l.particleEmitter?.enabled) {
        if (lx) {
          lx.clearRect(0, 0, lp.width, lp.height);
          const totalFrames = Math.max(1, proj.frames.length);
          const phase =
            proj.type === 'keyframe'
              ? playheadTimeRef.current / Math.max(0.5, proj.keyframeDurationSec || 4)
              : activeFrameIdxRef.current / totalFrames;
          renderParticleEmitterToCtx(
            lx,
            lp.width,
            lp.height,
            l.particleEmitter,
            phase,
            proj.renderMode === 'pixel'
          );
          const gOpP = l.groupId ? (groupOp.get(l.groupId) ?? 1) : 1;
          ctx.save();
          ctx.globalAlpha = l.opacity * gOpP;
          ctx.globalCompositeOperation = 'source-over';
          ctx.drawImage(lp, offsetX, offsetY, cw, ch);
          ctx.restore();
        }
        continue;
      }

      // Live linked instance draws directly from its master layer's pixels with offset!
      let lc = l.linkMasterId ? layerCanvasesRef.current[l.linkMasterId] : layerCanvasesRef.current[l.id];
      if (!lc) continue;
      if (l.linkMasterId && (l.linkOffsetX || l.linkOffsetY)) {
        const scratch = clipScratchRef.current;
        if (scratch.width !== proj.width || scratch.height !== proj.height) {
          scratch.width = proj.width;
          scratch.height = proj.height;
        }
        const sx = scratch.getContext('2d')!;
        sx.clearRect(0, 0, scratch.width, scratch.height);
        sx.drawImage(lc, l.linkOffsetX || 0, l.linkOffsetY || 0);
        lc = scratch;
      }

      const activePreview =
        i === activeLayerIdxRef.current &&
        isDrawingRef.current &&
        currentTool !== 'select' &&
        currentTool !== 'lasso'
          ? previewCanvasRef.current
          : null;

      const skipFxCache =
        Boolean(l.linkMasterId && (l.linkOffsetX || l.linkOffsetY)) ||
        (i === activeLayerIdxRef.current && isDrawingRef.current);
      const renderedLayer = renderLayerWithFX(lc, l.effects, activePreview, skipFxCache);
      const gOp = l.groupId ? (groupOp.get(l.groupId) ?? 1) : 1;

      const kfTrack = proj.type === 'keyframe' ? proj.keyframeTracks?.[l.id] : undefined;
      const kfTf =
        proj.type === 'keyframe'
          ? evaluateLayerTrackAtTime(kfTrack, playheadTimeRef.current)
          : null;

      const layerSourceToDraw = (() => {
        if (l.clipped && prevVisibleRaw) {
          const scratch = clipScratchRef.current;
          scratch.width = proj.width;
          scratch.height = proj.height;
          const sx = scratch.getContext('2d')!;
          sx.clearRect(0, 0, scratch.width, scratch.height);
          sx.drawImage(renderedLayer, 0, 0);
          sx.globalCompositeOperation = 'destination-in';
          sx.drawImage(prevVisibleRaw, 0, 0);
          return scratch;
        }
        return renderedLayer;
      })();

      if (!(l.clipped && prevVisibleRaw)) {
        prevVisibleRaw = lc;
      }

      // Check which active lights apply to this layer (works for layers ABOVE or BELOW any Light Layer!)
      const receivesLight = activeLights.length > 0 && doesLayerReceiveLight(l);
      const matchingLights = receivesLight
        ? activeLights.filter(
            (lt) => lt.cfg.affectAllLayers !== false || i === activeLayerIdxRef.current
          )
        : [];

      const parentChain =
        proj.type === 'keyframe' ? resolveLayerParentChain(proj.layers, l.id) : [];

      const applyChainToCtx = (
        targetCtx: CanvasRenderingContext2D,
        ox: number,
        oy: number,
        sc: number
      ) => {
        for (const chainLayer of parentChain) {
          const tr = proj.keyframeTracks?.[chainLayer.id];
          const tf = evaluateLayerTrackAtTime(tr, playheadTimeRef.current);
          const ax = (chainLayer.pivotX ?? tr?.anchorX ?? 0.5) * proj.width;
          const ay = (chainLayer.pivotY ?? tr?.anchorY ?? 0.5) * proj.height;
          targetCtx.translate(ox + (ax + tf.x) * sc, oy + (ay + tf.y) * sc);
          if (tf.rotation !== 0) {
            targetCtx.rotate((tf.rotation * Math.PI) / 180);
          }
          if ((tf.skewX ?? 0) !== 0) {
            targetCtx.transform(1, 0, Math.tan(((tf.skewX ?? 0) * Math.PI) / 180), 1, 0, 0);
          }
          targetCtx.scale(
            tf.scaleX * (tf.flipX ? -1 : 1),
            tf.scaleY * (tf.flipY ? -1 : 1)
          );
          targetCtx.translate(-(ox + ax * sc), -(oy + ay * sc));
        }
      };

      if (matchingLights.length > 0 && lx) {
        singleLayerCtx.clearRect(0, 0, singleLayerCv.width, singleLayerCv.height);
        singleLayerCtx.save();
        singleLayerCtx.globalAlpha = l.opacity * gOp * (kfTf ? kfTf.opacity : 1);
        if (kfTf) {
          applyChainToCtx(singleLayerCtx, 0, 0, 1);
        }
        singleLayerCtx.drawImage(layerSourceToDraw, 0, 0);
        singleLayerCtx.restore();

        // Phase 1: projected cast shadows strictly BEHIND this lit layer
        for (const lt of matchingLights) {
          lx.clearRect(0, 0, lp.width, lp.height);
          renderLightEffectOnCanvas(
            lx,
            singleLayerCv,
            {
              ...lt.cfg,
              shadowStrength: lt.cfg.shadowStrength * lt.alpha,
              intensity: lt.cfg.intensity * lt.alpha,
              rimStrength: (lt.cfg.rimStrength ?? 1) * lt.alpha,
            },
            {
              includeShadowOnLayer: true,
              drawIntoSeparateLightLayer: true,
              renderPass: 'shadow',
              timeSec: playheadTimeRef.current,
            }
          );
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.drawImage(lp, offsetX, offsetY, cw, ch);
          ctx.restore();
        }
      }

      // Draw the layer itself (with blend mode + KF filters + parent-child joint chain)
      ctx.save();
      ctx.globalAlpha = l.opacity * gOp * (kfTf ? kfTf.opacity : 1);
      ctx.globalCompositeOperation = (l.blend || 'source-over') as GlobalCompositeOperation;

      if (kfTf) {
        const filters: string[] = [];
        if (kfTf.blur > 0.05) {
          filters.push(`blur(${(kfTf.blur * scale).toFixed(2)}px)`);
        }
        if (Math.abs((kfTf.brightness ?? 1) - 1) > 0.01) {
          filters.push(`brightness(${(kfTf.brightness ?? 1).toFixed(2)})`);
        }
        if (Math.abs(kfTf.hueRotate ?? 0) > 0.5) {
          filters.push(`hue-rotate(${(kfTf.hueRotate ?? 0).toFixed(1)}deg)`);
        }
        if (Math.abs((kfTf.saturate ?? 1) - 1) > 0.01) {
          filters.push(`saturate(${(kfTf.saturate ?? 1).toFixed(2)})`);
        }
        if (Math.abs((kfTf.contrast ?? 1) - 1) > 0.01) {
          filters.push(`contrast(${(kfTf.contrast ?? 1).toFixed(2)})`);
        }
        if (filters.length > 0) {
          ctx.filter = filters.join(' ');
        }
        applyChainToCtx(ctx, offsetX, offsetY, scale);
      }

      ctx.drawImage(layerSourceToDraw, offsetX, offsetY, cw, ch);
      ctx.restore();

      // Phase 2: cool shadow terminator + warm key-wrap diffuse + 2-pass rim highlight strictly ON this lit layer
      if (matchingLights.length > 0 && lx) {
        for (const lt of matchingLights) {
          lx.clearRect(0, 0, lp.width, lp.height);
          renderLightEffectOnCanvas(
            lx,
            singleLayerCv,
            {
              ...lt.cfg,
              shadowStrength: lt.cfg.shadowStrength * lt.alpha,
              intensity: lt.cfg.intensity * lt.alpha,
              rimStrength: (lt.cfg.rimStrength ?? 1) * lt.alpha,
            },
            {
              includeShadowOnLayer: true,
              drawIntoSeparateLightLayer: true,
              renderPass: 'lit',
              timeSec: playheadTimeRef.current,
            }
          );
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.drawImage(lp, offsetX, offsetY, cw, ch);
          ctx.restore();
        }
      }
    }

    // Active Layer Keyframe Motion Path + Interactive Gizmo Overlay
    if (proj.type === 'keyframe' && !isPlaying) {
      const al = proj.layers[activeLayerIdxRef.current];
      if (al && !al.isGroup) {
        const tr = proj.keyframeTracks?.[al.id];
        const ax = (tr?.anchorX ?? 0.5) * proj.width;
        const ay = (tr?.anchorY ?? 0.5) * proj.height;
        const dur = proj.keyframeDurationSec || 4;
        const pathPts = showMotionPath ? sampleMotionPathPoints(tr, dur, 40) : [];

        if (showMotionPath && pathPts.length > 1) {
          const curvePts = pathPts.filter((p) => !p.isKeyframe);
          const kfNodes = pathPts.filter((p) => p.isKeyframe);
          ctx.save();
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          curvePts.forEach((p, idx) => {
            const sx = offsetX + (ax + p.x) * scale;
            const sy = offsetY + (ay + p.y) * scale;
            if (idx === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          });
          ctx.stroke();
          ctx.setLineDash([]);

          for (const kp of kfNodes) {
            const sx = offsetX + (ax + kp.x) * scale;
            const sy = offsetY + (ay + kp.y) * scale;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = '#fbbf24';
            ctx.strokeStyle = '#111216';
            ctx.lineWidth = 1.5;
            ctx.fillRect(-4, -4, 8, 8);
            ctx.strokeRect(-4, -4, 8, 8);
            ctx.restore();
          }
          ctx.restore();
        }

        if (currentTool === 'move') {
          const tf = evaluateLayerTrackAtTime(tr, playheadTimeRef.current);
          const c0 = mapLocalToKeyframeCanvas(0, 0, ax, ay, tf);
          const c1 = mapLocalToKeyframeCanvas(proj.width, 0, ax, ay, tf);
          const c2 = mapLocalToKeyframeCanvas(proj.width, proj.height, ax, ay, tf);
          const c3 = mapLocalToKeyframeCanvas(0, proj.height, ax, ay, tf);
          const topMid = mapLocalToKeyframeCanvas(proj.width / 2, 0, ax, ay, tf);
          const rotHandle = mapLocalToKeyframeCanvas(
            proj.width / 2,
            -26 / Math.max(0.25, scale),
            ax,
            ay,
            tf
          );
          const piv = { x: ax + tf.x, y: ay + tf.y };

          const toScr = (p: Point) => ({
            x: offsetX + p.x * scale,
            y: offsetY + p.y * scale,
          });
          const s0 = toScr(c0);
          const s1 = toScr(c1);
          const s2 = toScr(c2);
          const s3 = toScr(c3);
          const sTop = toScr(topMid);
          const sRot = toScr(rotHandle);
          const sPiv = toScr(piv);

          ctx.save();
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(s0.x, s0.y);
          ctx.lineTo(s1.x, s1.y);
          ctx.lineTo(s2.x, s2.y);
          ctx.lineTo(s3.x, s3.y);
          ctx.closePath();
          ctx.stroke();
          ctx.setLineDash([]);

          // Rotation stem & knob
          ctx.beginPath();
          ctx.moveTo(sTop.x, sTop.y);
          ctx.lineTo(sRot.x, sRot.y);
          ctx.stroke();
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(sRot.x, sRot.y, 5, 0, Math.PI * 2);
          ctx.fill();

          // 4 corner scale handles
          [s0, s1, s2, s3].forEach((sc) => {
            ctx.fillStyle = '#111216';
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2;
            ctx.fillRect(sc.x - 4, sc.y - 4, 8, 8);
            ctx.strokeRect(sc.x - 4, sc.y - 4, 8, 8);
          });

          // Anchor pivot crosshair
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(sPiv.x, sPiv.y, 5, 0, Math.PI * 2);
          ctx.moveTo(sPiv.x - 8, sPiv.y);
          ctx.lineTo(sPiv.x + 8, sPiv.y);
          ctx.moveTo(sPiv.x, sPiv.y - 8);
          ctx.lineTo(sPiv.x, sPiv.y + 8);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Active transform overlay (standard box or 4-corner Warp quad)
    const ts = transformStateRef.current;
    if (ts) {
      if (warpModeEnabled && ts.warpCorners) {
        const wc = ts.warpCorners;
        const pts = [wc.tl, wc.tr, wc.br, wc.bl];
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(offsetX + wc.tl.x * scale, offsetY + wc.tl.y * scale);
        ctx.lineTo(offsetX + wc.tr.x * scale, offsetY + wc.tr.y * scale);
        ctx.lineTo(offsetX + wc.br.x * scale, offsetY + wc.br.y * scale);
        ctx.lineTo(offsetX + wc.bl.x * scale, offsetY + wc.bl.y * scale);
        ctx.closePath();
        ctx.stroke();

        // Render live low-cost quad mesh preview grid + draggable corner handles
        ctx.strokeStyle = 'rgba(56,189,248,0.45)';
        ctx.lineWidth = 1;
        for (const f of [0.25, 0.5, 0.75]) {
          const topX = wc.tl.x + (wc.tr.x - wc.tl.x) * f;
          const topY = wc.tl.y + (wc.tr.y - wc.tl.y) * f;
          const botX = wc.bl.x + (wc.br.x - wc.bl.x) * f;
          const botY = wc.bl.y + (wc.br.y - wc.bl.y) * f;
          ctx.beginPath();
          ctx.moveTo(offsetX + topX * scale, offsetY + topY * scale);
          ctx.lineTo(offsetX + botX * scale, offsetY + botY * scale);
          ctx.stroke();
          const leftX = wc.tl.x + (wc.bl.x - wc.tl.x) * f;
          const leftY = wc.tl.y + (wc.bl.y - wc.tl.y) * f;
          const rightX = wc.tr.x + (wc.br.x - wc.tr.x) * f;
          const rightY = wc.tr.y + (wc.br.y - wc.tr.y) * f;
          ctx.beginPath();
          ctx.moveTo(offsetX + leftX * scale, offsetY + leftY * scale);
          ctx.lineTo(offsetX + rightX * scale, offsetY + rightY * scale);
          ctx.stroke();
        }
        pts.forEach((p) => {
          const sx = offsetX + p.x * scale;
          const sy = offsetY + p.y * scale;
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.fillRect(sx - 5, sy - 5, 10, 10);
          ctx.strokeRect(sx - 5, sy - 5, 10, 10);
        });
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(offsetX + ts.cx * scale, offsetY + ts.cy * scale);
        ctx.rotate(ts.angle);
        ctx.scale(ts.flipH, ts.flipV);
        ctx.drawImage(
          ts.sub,
          (-ts.w / 2) * scale,
          (-ts.h / 2) * scale,
          ts.w * scale,
          ts.h * scale
        );
        ctx.strokeStyle = rotSpriteEnabled ? '#34d399' : '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.strokeRect((-ts.w / 2) * scale, (-ts.h / 2) * scale, ts.w * scale, ts.h * scale);
        ctx.restore();
      }
    }

    // Live editable Speech Bubble preview & draggable tail handle
    if (bubbleEditor) {
      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);
      renderSpeechBubbleToCtx(ctx, bubbleEditor);
      ctx.restore();
      // Draggable tail handle (cyan) & body center handle (amber)
      const tx = offsetX + bubbleEditor.tailX * scale;
      const ty = offsetY + bubbleEditor.tailY * scale;
      const bx = offsetX + (bubbleEditor.x + bubbleEditor.w / 2) * scale;
      const by = offsetY + (bubbleEditor.y + bubbleEditor.h / 2) * scale;
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.75)';
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(offsetX + bubbleEditor.x * scale, offsetY + bubbleEditor.y * scale, bubbleEditor.w * scale, bubbleEditor.h * scale);
      ctx.setLineDash([]);
      if (bubbleEditor.style !== 'caption') {
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(tx, ty, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Live editable Geometric Shape preview & draggable control nodes
    if (editableShape) {
      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);
      renderEditableShapeToCtx(ctx, editableShape);
      ctx.restore();
      [
        { x: editableShape.x0, y: editableShape.y0 },
        { x: editableShape.x1, y: editableShape.y1 },
      ].forEach((pt) => {
        const sx = offsetX + pt.x * scale;
        const sy = offsetY + pt.y * scale;
        ctx.save();
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
    }

    // Pixel grid (clipped to viewport for zero lag on 1-100K canvases)
    if (showPixelGrid && (proj.renderMode === 'pixel' ? scale >= 4 : scale >= 8)) {
      const startX = Math.max(1, Math.floor(-offsetX / scale));
      const endX = Math.min(proj.width - 1, Math.ceil((r.width - offsetX) / scale));
      const startY = Math.max(1, Math.floor(-offsetY / scale));
      const endY = Math.min(proj.height - 1, Math.ceil((r.height - offsetY) / scale));
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = startX; x <= endX; x++) {
        const sx = offsetX + x * scale;
        ctx.moveTo(sx, Math.max(offsetY, 0));
        ctx.lineTo(sx, Math.min(offsetY + ch, r.height));
      }
      for (let y = startY; y <= endY; y++) {
        const sy = offsetY + y * scale;
        ctx.moveTo(Math.max(offsetX, 0), sy);
        ctx.lineTo(Math.min(offsetX + cw, r.width), sy);
      }
      ctx.stroke();
    }

    // Rule of thirds
    if (showThirds) {
      ctx.strokeStyle = 'rgba(74,144,217,0.6)';
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      [1 / 3, 1 / 2, 2 / 3].forEach((f) => {
        ctx.moveTo(offsetX + cw * f, offsetY);
        ctx.lineTo(offsetX + cw * f, offsetY + ch);
        ctx.moveTo(offsetX, offsetY + ch * f);
        ctx.lineTo(offsetX + cw, offsetY + ch * f);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Perspective guides (1, 2, or 3 vanishing points with draggable handles)
    if (perspectiveMode > 0) {
      const colors = ['#f59e0b', '#ec4899', '#38bdf8'];
      for (let p = 0; p < perspectiveMode; p++) {
        const vp = perspPtsRef.current[p];
        if (!vp) continue;
        const vx = offsetX + vp.x * cw;
        const vy = offsetY + vp.y * ch;
        ctx.strokeStyle = colors[p % colors.length];
        ctx.globalAlpha = 0.48;
        ctx.beginPath();
        for (let a = 0; a < 16; a++) {
          const ang = (a * Math.PI) / 8;
          ctx.moveTo(vx, vy);
          ctx.lineTo(vx + Math.cos(ang) * 2200, vy + Math.sin(ang) * 2200);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = colors[p % colors.length];
        ctx.beginPath();
        ctx.arc(vx, vy, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Symmetry guides (standard + rotatable arbitrary angle axis)
    if (symmetryMode !== 'OFF' || symAxisEnabled) {
      ctx.strokeStyle = symAxisEnabled ? 'rgba(52,211,153,0.85)' : 'rgba(74,144,217,0.75)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      if (symmetryMode === 'X' || symmetryMode === 'XY') {
        ctx.moveTo(offsetX + cw / 2, offsetY);
        ctx.lineTo(offsetX + cw / 2, offsetY + ch);
      }
      if (symmetryMode === 'Y' || symmetryMode === 'XY') {
        ctx.moveTo(offsetX, offsetY + ch / 2);
        ctx.lineTo(offsetX + cw, offsetY + ch / 2);
      }
      if (symAxisEnabled) {
        const rad = (symAxisAngle * Math.PI) / 180;
        const len = Math.hypot(cw, ch);
        const cxS = offsetX + cw / 2;
        const cyS = offsetY + ch / 2;
        ctx.moveTo(cxS - Math.cos(rad) * len, cyS - Math.sin(rad) * len);
        ctx.lineTo(cxS + Math.cos(rad) * len, cyS + Math.sin(rad) * len);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Selection overlay
    if (lassoPtsRef.current.length > 1) {
      ctx.strokeStyle = '#4a90d9';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      lassoPtsRef.current.forEach((p, idx) => {
        const sx = offsetX + p.x * scale;
        const sy = offsetY + p.y * scale;
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (selectionRectRef.current) {
      const sr = selectionRectRef.current;
      ctx.strokeStyle = '#4a90d9';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(
        offsetX + sr.x * scale,
        offsetY + sr.y * scale,
        sr.w * scale,
        sr.h * scale
      );
      ctx.setLineDash([]);
    }

    // Live Luz (Sun / Volumetric Lighting) atmosphere preview + interactive sun gizmo
    if (currentTool === 'light' && !kfCutoutModeRef.current) {
      const lc = lightConfigRef.current;
      // Draw atmosphere only for unsaved preview (selected Light Layer already rendered its atmosphere in the stack)
      if (!editingExistingLightLayer && lx) {
        lx.clearRect(0, 0, lp.width, lp.height);
        renderLightEffectOnCanvas(lx, null, lc, {
          drawIntoSeparateLightLayer: true,
          renderPass: 'atmosphere',
          timeSec: playheadTimeRef.current,
        });
        ctx.save();
        ctx.drawImage(lp, offsetX, offsetY, cw, ch);
        ctx.restore();
      }
      // Draggable sun handle
      const gx = offsetX + lc.x * scale;
      const gy = offsetY + lc.y * scale;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 1.6;
      ctx.fillStyle = lc.color;
      ctx.beginPath();
      ctx.arc(gx, gy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = lc.color;
      ctx.beginPath();
      ctx.arc(gx, gy, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Subtle guide line toward center showing light direction
      const cxS = offsetX + cw * 0.5;
      const cyS = offsetY + ch * 0.5;
      ctx.strokeStyle = 'rgba(253,224,71,0.5)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(cxS, cyS);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Smart Cutout-to-Keyframe overlay
    if (kfCutoutModeRef.current) {
      if (isDrawingRef.current && kfCutoutRawPtsRef.current.length > 1) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        kfCutoutRawPtsRef.current.forEach((p, idx) => {
          const sx = offsetX + p.x * scale;
          const sy = offsetY + p.y * scale;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (kfCutoutContourRef.current.length > 2) {
        const cPts = kfCutoutContourRef.current;
        ctx.save();
        ctx.fillStyle = 'rgba(7, 9, 14, 0.56)';
        ctx.beginPath();
        ctx.rect(offsetX, offsetY, cw, ch);
        cPts.forEach((p, idx) => {
          const sx = offsetX + p.x * scale;
          const sy = offsetY + p.y * scale;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        ctx.fill('evenodd');

        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        cPts.forEach((p, idx) => {
          const sx = offsetX + p.x * scale;
          const sy = offsetY + p.y * scale;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        ctx.stroke();

        const bb = kfCutoutBBoxRef.current;
        if (bb) {
          const bx = offsetX + bb.x * scale;
          const by = offsetY + bb.y * scale;
          const bw = bb.w * scale;
          const bh = bb.h * scale;
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(bx, by, bw, bh);
          ctx.setLineDash([]);
          ctx.fillStyle = '#fbbf24';
          [
            [bx, by],
            [bx + bw, by],
            [bx, by + bh],
            [bx + bw, by + bh],
          ].forEach(([cx, cy]) => {
            ctx.fillRect(cx - 3.5, cy - 3.5, 7, 7);
          });
        }
        ctx.restore();
      }
    }

    ctx.restore();
    ctx.restore();

    // Canvas border
    ctx.strokeStyle = mirrorView
      ? '#f59e0b'
      : rootStyles.getPropertyValue('--studio-border').trim() || '#2e333f';
    ctx.lineWidth = 1;
    ctx.strokeRect(offsetX - 0.5, offsetY - 0.5, cw + 1, ch + 1);

    // Sync real-time 1:1 / 2x / Fit corner preview canvas directly from project layers
    // so extreme zoom or viewport resizes never crop or stretch the miniature view.
    const miniCv = miniPreviewCanvasRef.current;
    if (miniCv && showMiniPreview) {
      const mCtx = miniCv.getContext('2d');
      if (mCtx) {
        const mw = miniCv.width;
        const mh = miniCv.height;
        mCtx.clearRect(0, 0, mw, mh);
        let dw: number;
        let dh: number;
        if (miniPreviewScale === '1x') {
          dw = proj.width;
          dh = proj.height;
        } else if (miniPreviewScale === '2x') {
          dw = proj.width * 2;
          dh = proj.height * 2;
        } else {
          const fitS = Math.min(mw / proj.width, mh / proj.height);
          dw = Math.max(1, Math.round(proj.width * fitS));
          dh = Math.max(1, Math.round(proj.height * fitS));
        }
        const dx = Math.round((mw - dw) / 2);
        const dy = Math.round((mh - dh) / 2);
        mCtx.save();
        if (proj.background?.type === 'solid') {
          mCtx.fillStyle = proj.background.color || '#ffffff';
          mCtx.fillRect(dx, dy, dw, dh);
        } else if (proj.background?.type === 'gradient') {
          const rad = ((proj.background.angle || 135) * Math.PI) / 180;
          const cx = dx + dw / 2;
          const cy = dy + dh / 2;
          const gx = Math.cos(rad) * (dw / 2);
          const gy = Math.sin(rad) * (dh / 2);
          const grad = mCtx.createLinearGradient(cx - gx, cy - gy, cx + gx, cy + gy);
          grad.addColorStop(0, proj.background.color || '#1e293b');
          grad.addColorStop(1, proj.background.color2 || '#0f172a');
          mCtx.fillStyle = grad;
          mCtx.fillRect(dx, dy, dw, dh);
        } else {
          mCtx.fillStyle = rootStyles.getPropertyValue('--studio-checker-a').trim() || '#252936';
          mCtx.fillRect(dx, dy, dw, dh);
          mCtx.fillStyle = rootStyles.getPropertyValue('--studio-checker-b').trim() || '#1c202b';
          const chk = 6;
          for (let cy = dy; cy < dy + dh; cy += chk) {
            for (let cx = dx; cx < dx + dw; cx += chk) {
              if (((Math.floor((cx - dx) / chk) + Math.floor((cy - dy) / chk)) & 1) === 0) {
                mCtx.fillRect(cx, cy, Math.min(chk, dx + dw - cx), Math.min(chk, dy + dh - cy));
              }
            }
          }
        }
        mCtx.beginPath();
        mCtx.rect(dx, dy, dw, dh);
        mCtx.clip();
        mCtx.imageSmoothingEnabled = proj.renderMode === 'hd';
        for (const l of proj.layers) {
          if (!l.visible || l.isGroup) continue;
          const lc = layerCanvasesRef.current[l.id];
          if (!lc) continue;
          mCtx.save();
          mCtx.globalAlpha = Math.max(0, Math.min(1, l.opacity ?? 1));
          mCtx.drawImage(lc, 0, 0, proj.width, proj.height, dx, dy, dw, dh);
          mCtx.restore();
        }
        mCtx.restore();
      }
    }
  };

  // Screen <-> Canvas coords
  const screenToCanvas = useCallback(
    (clientX: number, clientY: number): Point => {
      const cv = displayCanvasRef.current;
      if (!cv) return { x: 0, y: 0 };
      const r = cv.getBoundingClientRect();
      const { scale, offsetX, offsetY } = viewRef.current;
      let x = (clientX - r.left - offsetX) / scale;
      const y = (clientY - r.top - offsetY) / scale;
      if (mirrorView) x = projectRef.current.width - x;
      return { x, y };
    },
    [mirrorView]
  );

  // Maps screen coords into the active layer's local bitmap space (inverting active Keyframe transform if needed)
  const screenToActiveLayerCanvas = useCallback(
    (clientX: number, clientY: number): Point => {
      const canvasPt = screenToCanvas(clientX, clientY);
      const proj = projectRef.current;
      if (proj.type !== 'keyframe') return canvasPt;
      const layer = proj.layers[activeLayerIdxRef.current];
      if (!layer || layer.isGroup) return canvasPt;
      const tr = proj.keyframeTracks?.[layer.id];
      const tf = evaluateLayerTrackAtTime(tr, playheadTimeRef.current);
      const ax = (tr?.anchorX ?? 0.5) * proj.width;
      const ay = (tr?.anchorY ?? 0.5) * proj.height;
      return mapKeyframeCanvasToLocal(canvasPt.x, canvasPt.y, ax, ay, tf);
    },
    [screenToCanvas]
  );

  // Undo / Redo (lossless dirty-rect compaction + RAM byte budget)
  const pushUndo = useCallback((label: string) => {
    const proj = projectRef.current;
    const l = proj.layers[activeLayerIdxRef.current];
    if (!l || l.isGroup) return;
    const cv = layerCanvasesRef.current[l.id];
    if (!cv) return;
    invalidateLayerFXCache(cv);
    try {
      const img = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height);
      const stack = undoStackRef.current;
      // Compact previous uncompacted entry for the same layer using this fresh snapshot (zero extra readback!)
      if (stack.length > 0) {
        const prev = stack[stack.length - 1];
        if (!prev.compacted && prev.layerId === l.id) {
          const compacted = compactUndoEntry(prev, img);
          if (compacted === null) {
            stack.pop();
          } else {
            stack[stack.length - 1] = compacted;
          }
        }
      }
      stack.push(createFullUndoEntry(l.id, img, label));
      redoStackRef.current = [];
      trimUndoStacks(stack, redoStackRef.current);
    } catch {
      // Ignore
    }
  }, []);

  const handleUndo = useCallback(() => {
    const entry = undoStackRef.current.pop();
    if (!entry) return onShowToast('Nada que deshacer');
    const cv = layerCanvasesRef.current[entry.layerId];
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    const currentPatch = ctx.getImageData(entry.x, entry.y, entry.w, entry.h);
    redoStackRef.current.push({
      layerId: entry.layerId,
      x: entry.x,
      y: entry.y,
      w: entry.w,
      h: entry.h,
      img: currentPatch,
      bytes: currentPatch.data.byteLength,
      compacted: entry.compacted,
      label: entry.label,
    });
    ctx.putImageData(entry.img, entry.x, entry.y);
    trimUndoStacks(undoStackRef.current, redoStackRef.current);
    invalidateLayerFXCache(cv);
    markDirty();
    commitFrameToProject();
  }, [commitFrameToProject, markDirty, onShowToast]);

  const handleRedo = useCallback(() => {
    const entry = redoStackRef.current.pop();
    if (!entry) return onShowToast('Nada que rehacer');
    const cv = layerCanvasesRef.current[entry.layerId];
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    const currentPatch = ctx.getImageData(entry.x, entry.y, entry.w, entry.h);
    undoStackRef.current.push({
      layerId: entry.layerId,
      x: entry.x,
      y: entry.y,
      w: entry.w,
      h: entry.h,
      img: currentPatch,
      bytes: currentPatch.data.byteLength,
      compacted: entry.compacted,
      label: entry.label,
    });
    ctx.putImageData(entry.img, entry.x, entry.y);
    trimUndoStacks(undoStackRef.current, redoStackRef.current);
    invalidateLayerFXCache(cv);
    markDirty();
    commitFrameToProject();
  }, [commitFrameToProject, markDirty, onShowToast]);

  // Eyedropper (reuses a single 1x1 scratch canvas)
  const pickColorAt = useCallback(
    (px: number, py: number, toSecondary = false) => {
      const proj = projectRef.current;
      if (px < 0 || py < 0 || px >= proj.width || py >= proj.height) return;
      const tmp = eyedropperScratchRef.current;
      if (tmp.width !== 1 || tmp.height !== 1) {
        tmp.width = 1;
        tmp.height = 1;
      }
      const tx = tmp.getContext('2d')!;
      tx.clearRect(0, 0, 1, 1);
      for (const l of proj.layers) {
        if (!l.visible || l.isGroup) continue;
        const lc = layerCanvasesRef.current[l.id];
        if (lc) tx.drawImage(lc, px, py, 1, 1, 0, 0, 1, 1);
      }
      const p = tx.getImageData(0, 0, 1, 1).data;
      if (p[3] > 0) {
        const hex = rgbToHex(p[0], p[1], p[2]);
        if (toSecondary) setSecondaryColor(hex);
        else {
          setPrimaryColor(hex);
          onAddRecentColor(hex);
        }
        onShowToast(`Color ${hex.toUpperCase()}`);
      }
    },
    [onAddRecentColor, onShowToast]
  );

  // Transform helpers
  const startTransformTool = useCallback(() => {
    const proj = projectRef.current;
    const l = proj.layers[activeLayerIdxRef.current];
    if (!l || l.isGroup || l.locked) return onShowToast('Selecciona una capa desbloqueada');
    const c = layerCanvasesRef.current[l.id];
    if (!c) return;
    const box = selectionRectRef.current
      ? { ...selectionRectRef.current }
      : computeContentBBox(
          c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data,
          c.width,
          c.height,
          1
        );
    if (!box) return onShowToast('Capa vacía');

    pushUndo('Transformación');
    const sub = document.createElement('canvas');
    sub.width = box.w;
    sub.height = box.h;
    sub.getContext('2d')!.drawImage(c, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
    c.getContext('2d')!.clearRect(box.x, box.y, box.w, box.h);

    transformStateRef.current = {
      layerId: l.id,
      sub,
      cx: box.x + box.w / 2,
      cy: box.y + box.h / 2,
      w: box.w,
      h: box.h,
      angle: 0,
      flipH: 1,
      flipV: 1,
      dragMode: null,
      startPt: null,
      initBox: null,
    };
    setTransformActiveUi(true);
    setCurrentTool('transform');
    markDirty();
  }, [markDirty, onShowToast, pushUndo]);

  const commitTransform = useCallback(() => {
    const ts = transformStateRef.current;
    if (!ts) return;
    const c = layerCanvasesRef.current[ts.layerId];
    if (c) {
      const ctx = c.getContext('2d')!;
      if (warpModeEnabled && ts.warpCorners) {
        const subCtx = ts.sub.getContext('2d')!;
        const srcImg = subCtx.getImageData(0, 0, ts.sub.width, ts.sub.height);
        const warped = warpQuadRGBA(
          srcImg.data,
          ts.sub.width,
          ts.sub.height,
          c.width,
          c.height,
          ts.warpCorners,
          projectRef.current.renderMode === 'pixel'
        );
        const tmp = document.createElement('canvas');
        tmp.width = c.width;
        tmp.height = c.height;
        tmp.getContext('2d')!.putImageData(
          new ImageData(new Uint8ClampedArray(warped), c.width, c.height),
          0,
          0
        );
        ctx.drawImage(tmp, 0, 0);
      } else if (rotSpriteEnabled && Math.abs(ts.angle) > 1e-3 && ts.sub.width * ts.sub.height <= 320 * 320) {
        const angleDeg = (ts.angle * 180) / Math.PI;
        const pad = Math.ceil(Math.hypot(ts.w, ts.h)) + 4;
        const tmp = document.createElement('canvas');
        tmp.width = pad;
        tmp.height = pad;
        const tctx = tmp.getContext('2d')!;
        tctx.drawImage(
          ts.sub,
          (pad - ts.sub.width) / 2,
          (pad - ts.sub.height) / 2
        );
        const srcImg = tctx.getImageData(0, 0, pad, pad);
        const rotated = rotSpriteRGBA(
          srcImg.data,
          pad,
          pad,
          angleDeg,
          ts.w / Math.max(1, ts.sub.width),
          ts.h / Math.max(1, ts.sub.height),
          ts.flipH < 0,
          ts.flipV < 0
        );
        const outTmp = document.createElement('canvas');
        outTmp.width = pad;
        outTmp.height = pad;
        outTmp.getContext('2d')!.putImageData(
          new ImageData(new Uint8ClampedArray(rotated), pad, pad),
          0,
          0
        );
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(outTmp, Math.round(ts.cx - pad / 2), Math.round(ts.cy - pad / 2));
        ctx.restore();
      } else {
        ctx.save();
        ctx.imageSmoothingEnabled = projectRef.current.renderMode === 'hd';
        ctx.translate(ts.cx, ts.cy);
        ctx.rotate(ts.angle);
        ctx.scale(ts.flipH, ts.flipV);
        ctx.drawImage(ts.sub, -ts.w / 2, -ts.h / 2, ts.w, ts.h);
        ctx.restore();
      }
    }
    transformStateRef.current = null;
    selectionRectRef.current = null;
    setSelectionRectUi(null);
    setTransformActiveUi(false);
    setWarpModeEnabled(false);
    setCurrentTool('brush');
    markDirty();
    commitFrameToProject();
  }, [commitFrameToProject, markDirty, rotSpriteEnabled, warpModeEnabled]);

  const cancelTransform = useCallback(() => {
    if (!transformStateRef.current) return;
    transformStateRef.current = null;
    setTransformActiveUi(false);
    setCurrentTool('brush');
    handleUndo();
    markDirty();
  }, [handleUndo, markDirty]);

  // Pointer Events on Canvas (LEFT CLICK = Draw/Tool, RIGHT CLICK / MIDDLE CLICK = Pan!)
  const updateBrushCursorOverlay = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cur = brushCursorRef.current;
    const cv = displayCanvasRef.current;
    if (!cur || !cv) return;
    if ((currentTool !== 'brush' && currentTool !== 'eraser') || e.pointerType === 'touch') {
      cur.style.display = 'none';
      return;
    }
    const r = cv.getBoundingClientRect();
    const pt = screenToCanvas(e.clientX, e.clientY);
    if (pt.x < 0 || pt.y < 0 || pt.x > project.width || pt.y > project.height) {
      cur.style.display = 'none';
      return;
    }
    const d = Math.min(4096, Math.max(4, getBufferBrushSize() * viewRef.current.scale));
    cur.style.display = 'block';
    cur.style.left = `${e.clientX - r.left}px`;
    cur.style.top = `${e.clientY - r.top}px`;
    cur.style.width = `${d}px`;
    cur.style.height = `${d}px`;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPlaying) return;
    const cv = displayCanvasRef.current;
    if (!cv) return;
    try {
      cv.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (e.pointerType === 'touch') {
      if (activePointersRef.current.size === 1) {
        touchGestureRef.current = {
          active: true,
          startTs: performance.now(),
          maxPointers: 1,
          maxTravel: 0,
          starts: new Map([[e.pointerId, { x: e.clientX, y: e.clientY }]]),
        };
        touchPreSnapshotRef.current = null;
      } else {
        touchGestureRef.current.maxPointers = Math.max(
          touchGestureRef.current.maxPointers,
          activePointersRef.current.size
        );
        touchGestureRef.current.starts.set(e.pointerId, { x: e.clientX, y: e.clientY });

        // Revert any accidental preliminary single-finger dot when user places 2nd/3rd finger
        const snap = touchPreSnapshotRef.current;
        if (snap) {
          const cvRestore = layerCanvasesRef.current[snap.layerId];
          if (cvRestore) cvRestore.getContext('2d')!.putImageData(snap.img, 0, 0);
          if (snap.undoAdded && undoStackRef.current.length > 0) {
            undoStackRef.current.pop();
          }
          redoStackRef.current = snap.redoCopy;
          if (snap.previewClear) {
            previewCanvasRef.current
              .getContext('2d')!
              .clearRect(0, 0, previewCanvasRef.current.width, previewCanvasRef.current.height);
          }
          touchPreSnapshotRef.current = null;
          isDrawingRef.current = false;
          markDirty();
        }
      }
    }

    // RIGHT CLICK (button 2) or MIDDLE CLICK (button 1) or TWO+ FINGERS or HAND TOOL -> PAN!
    if (
      e.button === 2 ||
      e.button === 1 ||
      activePointersRef.current.size >= 2 ||
      currentTool === 'hand'
    ) {
      e.preventDefault();
      isDrawingRef.current = false;
      isPanningRef.current = true;
      panButtonRef.current = e.button;
      setIsRightPanningUi(true);

      const pts = Array.from(activePointersRef.current.values());
      if (pts.length >= 2) {
        lastPinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        lastPinchCenterRef.current = {
          x: (pts[0].x + pts[1].x) / 2,
          y: (pts[0].y + pts[1].y) / 2,
        };
      } else {
        lastPinchCenterRef.current = { x: e.clientX, y: e.clientY };
      }
      return;
    }

    // Only LEFT CLICK (button 0) or Touch/Pen executes tools
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const pt = screenToCanvas(e.clientX, e.clientY);
    setCursorCoords(
      bufferToLogicalCoord(pt.x, pt.y, project.width, project.height, project.origW, project.origH)
    );

    // Alt + Left Click quick eyedropper
    if (e.altKey) {
      pickColorAt(Math.floor(pt.x), Math.floor(pt.y), false);
      return;
    }

    // Perspective guide handles
    if (perspectiveMode > 0) {
      for (let i = 0; i < perspectiveMode; i++) {
        const vx = perspPtsRef.current[i].x * project.width;
        const vy = perspPtsRef.current[i].y * project.height;
        if (Math.hypot(pt.x - vx, pt.y - vy) < 18 / viewRef.current.scale) {
          draggingPerspIdxRef.current = i;
          return;
        }
      }
    }

    // Active transform drag (standard box or 4-corner Warp quad)
    const ts = transformStateRef.current;
    if (ts) {
      if (warpModeEnabled && ts.warpCorners) {
        const wc = ts.warpCorners;
        const warpHandles: { id: 'tl' | 'tr' | 'br' | 'bl'; p: Point }[] = [
          { id: 'tl', p: wc.tl },
          { id: 'tr', p: wc.tr },
          { id: 'br', p: wc.br },
          { id: 'bl', p: wc.bl },
        ];
        const hitW = warpHandles.find(
          (h) => Math.hypot(pt.x - h.p.x, pt.y - h.p.y) < 18 / viewRef.current.scale
        );
        ts.dragMode = hitW ? `warp:${hitW.id}` : 'move';
        ts.startPt = pt;
        ts.initBox = { cx: ts.cx, cy: ts.cy, w: ts.w, h: ts.h, angle: ts.angle };
        isDrawingRef.current = true;
        return;
      }
      const hw = ts.w / 2;
      const hh = ts.h / 2;
      const co = Math.cos(ts.angle);
      const si = Math.sin(ts.angle);
      const corners = [
        { id: 'tl', x: -hw, y: -hh },
        { id: 'tr', x: hw, y: -hh },
        { id: 'br', x: hw, y: hh },
        { id: 'bl', x: -hw, y: hh },
        { id: 'rot', x: 0, y: -hh - 22 / viewRef.current.scale },
      ].map((c) => ({
        id: c.id,
        x: ts.cx + c.x * co - c.y * si,
        y: ts.cy + c.x * si + c.y * co,
      }));
      const hit = corners.find(
        (c) => Math.hypot(pt.x - c.x, pt.y - c.y) < 16 / viewRef.current.scale
      );
      ts.dragMode = hit ? hit.id : 'move';
      ts.startPt = pt;
      ts.initBox = { cx: ts.cx, cy: ts.cy, w: ts.w, h: ts.h, angle: ts.angle };
      isDrawingRef.current = true;
      return;
    }

    // Cutout-to-Keyframe Freehand Trace Mode
    if (kfCutoutMode) {
      isDrawingRef.current = true;
      kfCutoutRawPtsRef.current = [pt];
      kfCutoutContourRef.current = [];
      kfCutoutBBoxRef.current = null;
      setKfCutoutPreview(null);
      markDirty();
      return;
    }

    // Interactive Luz (Sun / Light) source drag
    if (currentTool === 'light') {
      isDraggingLightRef.current = true;
      updateActiveLightConfig((prev) => ({
        ...prev,
        x: Math.round(pt.x),
        y: Math.round(pt.y),
      }));
      markDirty();
      return;
    }

    const layer = project.layers[activeLayerIndex];
    if (!layer || layer.isGroup || layer.locked) {
      onShowToast(layer?.isGroup ? 'Selecciona una capa dentro del grupo' : 'Capa bloqueada');
      return;
    }
    const ac = layerCanvasesRef.current[layer.id];
    if (!ac) return;

    // Interactive Keyframe Gizmo drag when Move tool is active in Keyframe mode
    // (always allowed even if allowDraw === false so users can animate without accidentally drawing!)
    if (project.type === 'keyframe' && currentTool === 'move') {
      const tr = project.keyframeTracks?.[layer.id];
      const tf = evaluateLayerTrackAtTime(tr, playheadTimeRef.current);
      const ax = (tr?.anchorX ?? 0.5) * project.width;
      const ay = (tr?.anchorY ?? 0.5) * project.height;
      const pivotCanvasPt = { x: ax + tf.x, y: ay + tf.y };
      const rotHandle = mapLocalToKeyframeCanvas(
        project.width / 2,
        -26 / Math.max(0.25, viewRef.current.scale),
        ax,
        ay,
        tf
      );
      const cornerPts = [
        mapLocalToKeyframeCanvas(0, 0, ax, ay, tf),
        mapLocalToKeyframeCanvas(project.width, 0, ax, ay, tf),
        mapLocalToKeyframeCanvas(project.width, project.height, ax, ay, tf),
        mapLocalToKeyframeCanvas(0, project.height, ax, ay, tf),
      ];
      const hitTol = 18 / Math.max(0.2, viewRef.current.scale);
      const mode: 'move' | 'scale' | 'rotate' =
        Math.hypot(pt.x - rotHandle.x, pt.y - rotHandle.y) <= hitTol
          ? 'rotate'
          : cornerPts.some((cp) => Math.hypot(pt.x - cp.x, pt.y - cp.y) <= hitTol)
            ? 'scale'
            : 'move';

      keyframeDragRef.current = {
        layerId: layer.id,
        mode,
        startPt: pt,
        initTransform: { ...tf },
        pivotCanvasPt,
        startDist: Math.max(8, Math.hypot(pt.x - pivotCanvasPt.x, pt.y - pivotCanvasPt.y)),
        startAngle: Math.atan2(pt.y - pivotCanvasPt.y, pt.x - pivotCanvasPt.x),
      };
      isDrawingRef.current = true;
      return;
    }

    if (currentTool === 'eyedropper') {
      pickColorAt(Math.floor(pt.x), Math.floor(pt.y), false);
      setCurrentTool('brush');
      return;
    }

    // Per-layer "Permitir Dibujar / No Permitir Dibujar" guard
    const isMutatingTool =
      currentTool === 'brush' ||
      currentTool === 'eraser' ||
      currentTool === 'bucket' ||
      currentTool === 'gradient' ||
      currentTool === 'smudge' ||
      currentTool === 'line' ||
      currentTool === 'rect' ||
      currentTool === 'circle' ||
      currentTool === 'text';
    if (isMutatingTool && layer.allowDraw === false) {
      onShowToast(`Dibujo desactivado en "${layer.name}" — activa el lápiz para dibujar`);
      return;
    }

    // Convert pointer coords into the active layer's local bitmap space (supports Keyframe transform!)
    const localPt = screenToActiveLayerCanvas(e.clientX, e.clientY);

    if (currentTool === 'bucket') {
      pushUndo('Bote de pintura');
      const ctx = ac.getContext('2d')!;
      const img = ctx.getImageData(0, 0, ac.width, ac.height);
      const before = bucketFillMode === 'gradient' || bucketExpand > 0 ? new Uint8ClampedArray(img.data) : null;
      const rgb = hexToRgb(primaryColor);
      const changed = computeFloodFillPixels(
        img.data,
        ac.width,
        ac.height,
        Math.floor(localPt.x),
        Math.floor(localPt.y),
        rgb.r,
        rgb.g,
        rgb.b,
        Math.round(brushOpacity * 255),
        bucketTolerance
      );
      if (changed) {
        if (before && (bucketFillMode === 'gradient' || bucketExpand > 0)) {
          const w = ac.width;
          const h = ac.height;
          const mask = new Uint8Array(w * h);
          let minX = w;
          let minY = h;
          let maxX = 0;
          let maxY = 0;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const idx = (y * w + x) * 4;
              if (
                img.data[idx] !== before[idx] ||
                img.data[idx + 1] !== before[idx + 1] ||
                img.data[idx + 2] !== before[idx + 2] ||
                img.data[idx + 3] !== before[idx + 3]
              ) {
                mask[y * w + x] = 1;
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
              }
            }
          }
          // Expand fill mask outward by bucketExpand pixels to eliminate white halo seams
          if (bucketExpand > 0) {
            const expanded = new Uint8Array(mask);
            const r = Math.min(3, Math.max(0, bucketExpand));
            for (let y = Math.max(0, minY - r); y <= Math.min(h - 1, maxY + r); y++) {
              for (let x = Math.max(0, minX - r); x <= Math.min(w - 1, maxX + r); x++) {
                if (mask[y * w + x]) continue;
                let hit = false;
                for (let dy = -r; dy <= r && !hit; dy++) {
                  const ny = y + dy;
                  if (ny < 0 || ny >= h) continue;
                  for (let dx = -r; dx <= r; dx++) {
                    const nx = x + dx;
                    if (nx < 0 || nx >= w) continue;
                    if (mask[ny * w + nx]) {
                      hit = true;
                      break;
                    }
                  }
                }
                if (hit) {
                  expanded[y * w + x] = 1;
                  const idx = (y * w + x) * 4;
                  img.data[idx] = rgb.r;
                  img.data[idx + 1] = rgb.g;
                  img.data[idx + 2] = rgb.b;
                  img.data[idx + 3] = Math.round(brushOpacity * 255);
                }
              }
            }
            for (let i = 0; i < expanded.length; i++) mask[i] = expanded[i];
          }
          if (bucketFillMode === 'gradient') {
            const rgb2 = hexToRgb(secondaryColor);
            const spanY = Math.max(1, maxY - minY);
            const spanX = Math.max(1, maxX - minX);
            for (let y = minY; y <= maxY; y++) {
              for (let x = minX; x <= maxX; x++) {
                if (!mask[y * w + x]) continue;
                const t = ((y - minY) / spanY) * 0.72 + ((x - minX) / spanX) * 0.28;
                const idx = (y * w + x) * 4;
                img.data[idx] = Math.round(rgb.r + (rgb2.r - rgb.r) * t);
                img.data[idx + 1] = Math.round(rgb.g + (rgb2.g - rgb.g) * t);
                img.data[idx + 2] = Math.round(rgb.b + (rgb2.b - rgb.b) * t);
                img.data[idx + 3] = Math.round(brushOpacity * 255);
              }
            }
          }
        }
        ctx.putImageData(img, 0, 0);
        markDirty();
        commitFrameToProject();
      }
      return;
    }

    if (currentTool === 'wand') {
      const data = ac.getContext('2d')!.getImageData(0, 0, ac.width, ac.height).data;
      const bb = computeMagicWandBBox(
        data,
        ac.width,
        ac.height,
        Math.floor(pt.x),
        Math.floor(pt.y),
        bucketTolerance
      );
      if (bb) {
        selectionRectRef.current = bb;
        lassoPtsRef.current = [];
        setSelectionRectUi(bb);
      }
      markDirty();
      return;
    }

    if (currentTool === 'text') {
      setTextModalOpen({ x: Math.round(localPt.x), y: Math.round(localPt.y) });
      return;
    }

    if (currentTool === 'bubble') {
      if (bubbleEditor) {
        const hitDist = 18 / viewRef.current.scale;
        if (Math.hypot(localPt.x - bubbleEditor.tailX, localPt.y - bubbleEditor.tailY) < hitDist) {
          bubbleDragRef.current = { mode: 'tail', sx: localPt.x, sy: localPt.y, ox: bubbleEditor.tailX, oy: bubbleEditor.tailY };
          return;
        }
        if (
          localPt.x >= bubbleEditor.x &&
          localPt.x <= bubbleEditor.x + bubbleEditor.w &&
          localPt.y >= bubbleEditor.y &&
          localPt.y <= bubbleEditor.y + bubbleEditor.h
        ) {
          bubbleDragRef.current = { mode: 'body', sx: localPt.x, sy: localPt.y, ox: bubbleEditor.x, oy: bubbleEditor.y };
          return;
        }
      }
      const bw = Math.max(24, Math.round(project.width * 0.42));
      const bh = Math.max(16, Math.round(project.height * 0.24));
      const bx = Math.round(Math.max(2, Math.min(project.width - bw - 2, localPt.x - bw / 2)));
      const by = Math.round(Math.max(2, Math.min(project.height - bh - 2, localPt.y - bh / 2)));
      setBubbleEditor({
        x: bx,
        y: by,
        w: bw,
        h: bh,
        tailX: Math.round(bx + bw * 0.35),
        tailY: Math.round(Math.min(project.height - 2, by + bh + Math.max(6, bh * 0.35))),
        text: '¡Hola!',
        style: 'normal',
        fontStyle: project.renderMode === 'pixel' ? 'pixel' : 'comic',
        fontSize: Math.max(7, Math.round(Math.min(bw, bh) * 0.28)),
        strokeWidth: Math.max(1, Math.round(project.width / 128)),
        fillColor: '#ffffff',
        strokeColor: '#0f172a',
        textColor: '#0f172a',
      });
      markDirty();
      return;
    }

    if (currentTool === 'stamp') {
      const targetStamp = allStamps.find((s) => s.id === selectedStampId) || allStamps[0];
      if (targetStamp) {
        handleStampAt(targetStamp, localPt.x, localPt.y);
      }
      return;
    }

    if (currentTool === 'arrow') {
      if (editableShape && editableShape.kind === 'arrow') {
        const hitDist = 18 / viewRef.current.scale;
        if (Math.hypot(localPt.x - editableShape.x0, localPt.y - editableShape.y0) < hitDist) {
          shapeNodeDragRef.current = 'p0';
          return;
        }
        if (Math.hypot(localPt.x - editableShape.x1, localPt.y - editableShape.y1) < hitDist) {
          shapeNodeDragRef.current = 'p1';
          return;
        }
      }
      const len = Math.max(12, Math.round(Math.min(project.width, project.height) * 0.26));
      setEditableShape({
        kind: 'arrow',
        x0: Math.round(Math.max(2, localPt.x - len / 2)),
        y0: Math.round(Math.max(2, localPt.y + len / 4)),
        x1: Math.round(Math.min(project.width - 2, localPt.x + len / 2)),
        y1: Math.round(Math.max(2, localPt.y - len / 4)),
        strokeWidth: Math.max(1, Math.round(getBufferBrushSize())),
        cornerRadius: 0,
        filled: shapeFilled,
        crisp: shapePixelCrisp,
        strokeColor: primaryColor,
        fillColor: secondaryColor,
        arrowHeadSize: Math.max(6, Math.min(project.width, project.height) * 0.1),
      });
      markDirty();
      return;
    }

    if (currentTool === 'lasso') {
      isDrawingRef.current = true;
      lassoPtsRef.current = [localPt];
      selectionRectRef.current = null;
      setSelectionRectUi(null);
      markDirty();
      return;
    }

    const effectiveBrush =
      currentTool === 'eraser' && !isEraserBrush(currentBrush)
        ? 'softeraser'
        : currentBrush;

    if (e.pointerType === 'touch' && activePointersRef.current.size === 1) {
      try {
        // Reuse the snapshot just captured by pushUndo instead of allocating a duplicate full ImageData buffer
        const topBefore = undoStackRef.current[undoStackRef.current.length - 1];
        const redoCopy = [...redoStackRef.current];
        pushUndo(currentTool);
        const topAfter = undoStackRef.current[undoStackRef.current.length - 1];
        if (topAfter && topAfter !== topBefore && topAfter.layerId === layer.id) {
          touchPreSnapshotRef.current = {
            layerId: layer.id,
            img: topAfter.img,
            undoAdded: true,
            redoCopy,
            previewClear: effectiveBrush === 'pixelperfect',
          };
        } else {
          touchPreSnapshotRef.current = null;
        }
      } catch {
        pushUndo(currentTool);
      }
    } else {
      pushUndo(currentTool);
    }

    isDrawingRef.current = true;
    lastRawPtRef.current = localPt;
    lastMidPtRef.current = localPt;
    shapeStartPtRef.current = localPt;
    lastMoveTsRef.current = e.timeStamp || performance.now();
    strokeWidthScaleRef.current = 1;
    hueStepRef.current = 0;
    strokeDistCarryRef.current.dist = 0;

    if (currentTool === 'brush' || currentTool === 'eraser') {
      if (effectiveBrush === 'pixelperfect') {
        pixelPerfectRawPtsRef.current = [{ x: Math.floor(localPt.x), y: Math.floor(localPt.y) }];
        const pctx = previewCanvasRef.current.getContext('2d')!;
        pctx.clearRect(0, 0, previewCanvasRef.current.width, previewCanvasRef.current.height);
        stampBrushPoint(pctx, Math.floor(localPt.x), Math.floor(localPt.y), {
          brushId: 'pixelperfect',
          size: getBufferBrushSize(),
          color: primaryColor,
          opacity: brushOpacity,
          alphaLock: layer.alphaLock,
          symmetry: symmetryMode,
          canvasWidth: project.width,
          canvasHeight: project.height,
        });
      } else {
        const stampOptsDown = {
          brushId: effectiveBrush,
          size: getBufferBrushSize(),
          color: primaryColor,
          opacity: brushOpacity,
          alphaLock: layer.alphaLock,
          symmetry: symmetryMode,
          canvasWidth: project.width,
          canvasHeight: project.height,
          scatter: scatterLevel,
          hueShiftStep: hueStepRef.current,
        };
        stampBrushPoint(ac.getContext('2d')!, localPt.x, localPt.y, stampOptsDown);
        if (symAxisEnabled) {
          const m = reflectPointAcrossAxis(
            localPt.x,
            localPt.y,
            project.width / 2,
            project.height / 2,
            symAxisAngle
          );
          stampBrushPoint(ac.getContext('2d')!, m.x, m.y, { ...stampOptsDown, symmetry: 'OFF' });
        }
      }
      markDirty();
    } else if (currentTool === 'move') {
      const snap = document.createElement('canvas');
      snap.width = ac.width;
      snap.height = ac.height;
      snap.getContext('2d')!.drawImage(ac, 0, 0);
      moveSnapshotRef.current = snap;
      moveStartPtRef.current = localPt;
    } else if (currentTool === 'smudge') {
      lastSmudgePtRef.current = localPt;
      lastSmudgeColorRef.current = sampleAverageColor(
        ac,
        localPt.x,
        localPt.y,
        Math.max(1, getBufferBrushSize())
      );
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (e.pointerType === 'touch' && touchGestureRef.current.active) {
      const startPt = touchGestureRef.current.starts.get(e.pointerId);
      if (startPt) {
        const dist = Math.hypot(e.clientX - startPt.x, e.clientY - startPt.y);
        if (dist > touchGestureRef.current.maxTravel) {
          touchGestureRef.current.maxTravel = dist;
        }
      }
    }
    updateBrushCursorOverlay(e);

    const pt = screenToCanvas(e.clientX, e.clientY);
    const nowTs = performance.now();
    if (nowTs - lastCoordUpdateTsRef.current >= 50) {
      if (pt.x >= 0 && pt.y >= 0 && pt.x < project.width && pt.y < project.height) {
        const nextCoord = bufferToLogicalCoord(
          pt.x,
          pt.y,
          project.width,
          project.height,
          project.origW,
          project.origH
        );
        const prevCoord = lastCursorCoordRef.current;
        if (!prevCoord || prevCoord.x !== nextCoord.x || prevCoord.y !== nextCoord.y) {
          lastCursorCoordRef.current = nextCoord;
          lastCoordUpdateTsRef.current = nowTs;
          setCursorCoords(nextCoord);
        }
      } else if (lastCursorCoordRef.current !== null) {
        lastCursorCoordRef.current = null;
        lastCoordUpdateTsRef.current = nowTs;
        setCursorCoords(null);
      }
    }

    if (draggingPerspIdxRef.current >= 0) {
      perspPtsRef.current[draggingPerspIdxRef.current] = {
        x: pt.x / project.width,
        y: pt.y / project.height,
      };
      markDirty();
      return;
    }

    if (bubbleDragRef.current && bubbleEditor) {
      const bd = bubbleDragRef.current;
      const localPt = screenToActiveLayerCanvas(e.clientX, e.clientY);
      const dx = localPt.x - bd.sx;
      const dy = localPt.y - bd.sy;
      setBubbleEditor((prev) =>
        prev
          ? bd.mode === 'tail'
            ? { ...prev, tailX: Math.round(bd.ox + dx), tailY: Math.round(bd.oy + dy) }
            : {
                ...prev,
                x: Math.round(bd.ox + dx),
                y: Math.round(bd.oy + dy),
                tailX: Math.round(prev.tailX + (Math.round(bd.ox + dx) - prev.x)),
                tailY: Math.round(prev.tailY + (Math.round(bd.oy + dy) - prev.y)),
              }
          : null
      );
      markDirty();
      return;
    }

    if (shapeNodeDragRef.current && editableShape) {
      const localPt = screenToActiveLayerCanvas(e.clientX, e.clientY);
      const which = shapeNodeDragRef.current;
      setEditableShape((prev) =>
        prev
          ? which === 'p0'
            ? { ...prev, x0: Math.round(localPt.x), y0: Math.round(localPt.y) }
            : { ...prev, x1: Math.round(localPt.x), y1: Math.round(localPt.y) }
          : null
      );
      markDirty();
      return;
    }

    // Panning (Right Click / Middle Click / Pinch / Hand Tool)
    if (isPanningRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      if (pts.length === 2) {
        const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const c = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        if (lastPinchCenterRef.current) {
          viewRef.current.offsetX += c.x - lastPinchCenterRef.current.x;
          viewRef.current.offsetY += c.y - lastPinchCenterRef.current.y;
        }
        if (lastPinchDistRef.current > 0 && d > 0) {
          zoomAtPoint(c.x, c.y, d / lastPinchDistRef.current);
        }
        lastPinchDistRef.current = d;
        lastPinchCenterRef.current = c;
      } else if (lastPinchCenterRef.current) {
        viewRef.current.offsetX += e.clientX - lastPinchCenterRef.current.x;
        viewRef.current.offsetY += e.clientY - lastPinchCenterRef.current.y;
        lastPinchCenterRef.current = { x: e.clientX, y: e.clientY };
      }
      setViewOffsetDisplay({
        x: Math.round(viewRef.current.offsetX),
        y: Math.round(viewRef.current.offsetY),
      });
      markDirty();
      return;
    }

    if (!isDrawingRef.current) return;

    if (kfCutoutMode) {
      kfCutoutRawPtsRef.current.push(pt);
      markDirty();
      return;
    }

    // Interactive Keyframe Gizmo drag (position / scale / rotation)
    const kfDrag = keyframeDragRef.current;
    if (kfDrag) {
      const init = kfDrag.initTransform;
      let nextTf: KeyframeTransform = { ...init };
      if (kfDrag.mode === 'move') {
        nextTf = {
          ...init,
          x: Math.round(init.x + (pt.x - kfDrag.startPt.x)),
          y: Math.round(init.y + (pt.y - kfDrag.startPt.y)),
        };
      } else if (kfDrag.mode === 'rotate') {
        const curAng = Math.atan2(
          pt.y - kfDrag.pivotCanvasPt.y,
          pt.x - kfDrag.pivotCanvasPt.x
        );
        const deltaDeg = ((curAng - kfDrag.startAngle) * 180) / Math.PI;
        nextTf = {
          ...init,
          rotation: Math.round(init.rotation + deltaDeg),
        };
      } else {
        const curDist = Math.hypot(
          pt.x - kfDrag.pivotCanvasPt.x,
          pt.y - kfDrag.pivotCanvasPt.y
        );
        const ratio = clampNum(curDist / kfDrag.startDist, 0.1, 4);
        nextTf = {
          ...init,
          scaleX: Math.round(init.scaleX * ratio * 100) / 100,
          scaleY: Math.round(init.scaleY * ratio * 100) / 100,
        };
      }
      const existingTracks = projectRef.current.keyframeTracks || {};
      const nextTrack = upsertKeyframeAtTime(
        existingTracks[kfDrag.layerId],
        playheadTimeRef.current,
        nextTf
      );
      onUpdateProject({
        ...projectRef.current,
        keyframeTracks: { ...existingTracks, [kfDrag.layerId]: nextTrack },
      });
      markDirty();
      return;
    }

    const ts = transformStateRef.current;
    if (ts && ts.initBox && ts.startPt) {
      const ib = ts.initBox;
      if (warpModeEnabled && ts.warpCorners && ts.dragMode?.startsWith('warp:')) {
        const key = ts.dragMode.slice(5) as keyof WarpQuadCorners;
        ts.warpCorners = { ...ts.warpCorners, [key]: { x: pt.x, y: pt.y } };
      } else if (ts.dragMode === 'move') {
        const dx = pt.x - ts.startPt.x;
        const dy = pt.y - ts.startPt.y;
        ts.cx = ib.cx + dx;
        ts.cy = ib.cy + dy;
        if (warpModeEnabled && ts.warpCorners) {
          const hw = ts.w / 2;
          const hh = ts.h / 2;
          ts.warpCorners = {
            tl: { x: ts.cx - hw, y: ts.cy - hh },
            tr: { x: ts.cx + hw, y: ts.cy - hh },
            br: { x: ts.cx + hw, y: ts.cy + hh },
            bl: { x: ts.cx - hw, y: ts.cy + hh },
          };
        }
      } else if (ts.dragMode === 'rot') {
        ts.angle = Math.atan2(pt.y - ts.cy, pt.x - ts.cx) + Math.PI / 2;
      } else {
        ts.w = Math.max(4, Math.abs(pt.x - ts.cx) * 2);
        ts.h = Math.max(4, Math.abs(pt.y - ts.cy) * 2);
      }
      markDirty();
      return;
    }

    if (currentTool === 'lasso') {
      lassoPtsRef.current.push(pt);
      markDirty();
      return;
    }

    if (isDraggingLightRef.current && currentTool === 'light') {
      updateActiveLightConfig((prev) => ({
        ...prev,
        x: Math.round(pt.x),
        y: Math.round(pt.y),
      }));
      markDirty();
      return;
    }

    const layer = project.layers[activeLayerIndex];
    if (!layer) return;
    const ac = layerCanvasesRef.current[layer.id];
    if (!ac) return;

    const localPt = screenToActiveLayerCanvas(e.clientX, e.clientY);

    const effectiveBrush =
      currentTool === 'eraser' && !isEraserBrush(currentBrush)
        ? 'softeraser'
        : currentBrush;

    if (currentTool === 'brush' || currentTool === 'eraser') {
      if (effectiveBrush === 'pixelperfect') {
        const last = pixelPerfectRawPtsRef.current[pixelPerfectRawPtsRef.current.length - 1];
        const curr = { x: Math.floor(localPt.x), y: Math.floor(localPt.y) };
        if (last) {
          const bres = bresenhamLine(last.x, last.y, curr.x, curr.y);
          for (let i = 1; i < bres.length; i++) {
            pixelPerfectRawPtsRef.current.push(bres[i]);
          }
        } else {
          pixelPerfectRawPtsRef.current.push(curr);
        }
        const cleanPts = filterPixelPerfectPoints(pixelPerfectRawPtsRef.current);
        const pctx = previewCanvasRef.current.getContext('2d')!;
        pctx.clearRect(0, 0, previewCanvasRef.current.width, previewCanvasRef.current.height);
        const spacingStride =
          brushSpacing >= 100 ? 1 : Math.max(1, Math.round(100 / clampBrushSpacing(brushSpacing)));
        for (let i = 0; i < cleanPts.length; i += spacingStride) {
          const p = cleanPts[i];
          stampBrushPoint(pctx, p.x, p.y, {
            brushId: 'pixelperfect',
            size: getBufferBrushSize(),
            color: primaryColor,
            opacity: brushOpacity,
            alphaLock: layer.alphaLock,
            symmetry: symmetryMode,
            canvasWidth: project.width,
            canvasHeight: project.height,
          });
        }
        markDirty();
        return;
      }

      const now = e.timeStamp || performance.now();
      const tau = smoothStrokes ? stabilizerLevel * 14 : 0;
      const al =
        tau > 0 ? Math.max(0.12, 1 - Math.exp(-Math.max(1, now - lastMoveTsRef.current) / tau)) : 1;
      const prevRaw = lastRawPtRef.current || localPt;
      const prevMid = lastMidPtRef.current || localPt;
      const sp = {
        x: prevRaw.x + (localPt.x - prevRaw.x) * al,
        y: prevRaw.y + (localPt.y - prevRaw.y) * al,
      };
      const mid = { x: (prevRaw.x + sp.x) / 2, y: (prevRaw.y + sp.y) / 2 };

      const EXPRESSIVE_TAPER_BRUSHES = new Set([
        'brushpen',
        'gpen',
        'mangaink',
        'nibquill',
        'sumitip',
        'silkink',
        'finebrush',
        'reedpen',
        'brushstroke',
        'splitpen',
        'inkbrush',
      ]);
      if (EXPRESSIVE_TAPER_BRUSHES.has(effectiveBrush)) {
        let tgt = 1;
        if (e.pressure && e.pressure > 0 && e.pointerType !== 'mouse') {
          tgt = 0.34 + e.pressure * 1.12;
        } else {
          const dtMs = Math.max(4, now - lastMoveTsRef.current);
          const distPx = Math.hypot(localPt.x - prevRaw.x, localPt.y - prevRaw.y);
          const speedPx = distPx / (dtMs / 16.67);
          tgt = computeVelocityWidthScale(speedPx, effectiveBrush === 'brushpen' ? 0.36 : 0.48, 1.16);
        }
        strokeWidthScaleRef.current += (tgt - strokeWidthScaleRef.current) * 0.38;
      } else {
        strokeWidthScaleRef.current = 1;
      }

      hueStepRef.current += 4;
      const strokeOptsMove = {
        brushId: effectiveBrush,
        size: getBufferBrushSize(),
        color: primaryColor,
        opacity: brushOpacity,
        alphaLock: layer.alphaLock,
        symmetry: symmetryMode,
        canvasWidth: project.width,
        canvasHeight: project.height,
        widthScale: strokeWidthScaleRef.current,
        scatter: scatterLevel,
        hueShiftStep: hueStepRef.current,
        spacing: brushSpacing,
      };
      drawQuadraticSmooth(
        ac.getContext('2d')!,
        prevMid,
        prevRaw,
        mid,
        strokeOptsMove,
        0.22,
        strokeDistCarryRef.current
      );
      if (symAxisEnabled) {
        const axCx = project.width / 2;
        const axCy = project.height / 2;
        const mPrevMid = reflectPointAcrossAxis(prevMid.x, prevMid.y, axCx, axCy, symAxisAngle);
        const mPrevRaw = reflectPointAcrossAxis(prevRaw.x, prevRaw.y, axCx, axCy, symAxisAngle);
        const mMid = reflectPointAcrossAxis(mid.x, mid.y, axCx, axCy, symAxisAngle);
        drawQuadraticSmooth(
          ac.getContext('2d')!,
          mPrevMid,
          mPrevRaw,
          mMid,
          { ...strokeOptsMove, symmetry: 'OFF' },
          0.22
        );
      }

      lastRawPtRef.current = sp;
      lastMidPtRef.current = mid;
      lastMoveTsRef.current = now;
      markDirty();
      return;
    }

    if (currentTool === 'move' && moveSnapshotRef.current && moveStartPtRef.current) {
      const x = ac.getContext('2d')!;
      x.clearRect(0, 0, ac.width, ac.height);
      x.drawImage(
        moveSnapshotRef.current,
        Math.round(localPt.x - moveStartPtRef.current.x),
        Math.round(localPt.y - moveStartPtRef.current.y)
      );
      markDirty();
      return;
    }

    if (currentTool === 'smudge' && lastSmudgePtRef.current) {
      lastSmudgeColorRef.current = smudgeStrokeStep(
        ac.getContext('2d')!,
        ac,
        lastSmudgePtRef.current,
        localPt,
        lastSmudgeColorRef.current,
        getBufferBrushSize(),
        brushOpacity,
        smudgeStrength,
        smudgeMode
      );
      lastSmudgePtRef.current = localPt;
      markDirty();
      return;
    }

    // Shape / Selection previews
    const pctx = previewCanvasRef.current.getContext('2d')!;
    pctx.clearRect(0, 0, previewCanvasRef.current.width, previewCanvasRef.current.height);
    const startPt = shapeStartPtRef.current;
    if (!startPt) return;

    const stampOpts = {
      brushId: currentBrush,
      size: getBufferBrushSize(),
      color: primaryColor,
      opacity: brushOpacity,
      alphaLock: false,
      symmetry: symmetryMode,
      canvasWidth: project.width,
      canvasHeight: project.height,
      spacing: brushSpacing,
    };

    let shapePt = localPt;
    if (currentTool === 'line' && perspectiveMode > 0 && snapToPerspective) {
      const vps = perspPtsRef.current
        .slice(0, perspectiveMode)
        .map((vp) => ({ x: vp.x * project.width, y: vp.y * project.height }));
      shapePt = snapLineToVanishingPoint(startPt.x, startPt.y, localPt.x, localPt.y, vps, 16);
    }
    if (e.shiftKey) {
      if (currentTool === 'line') {
        const dx = localPt.x - startPt.x;
        const dy = localPt.y - startPt.y;
        const dist = Math.hypot(dx, dy);
        const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
        shapePt = { x: startPt.x + Math.cos(angle) * dist, y: startPt.y + Math.sin(angle) * dist };
      } else if (currentTool === 'rect' || currentTool === 'circle' || currentTool === 'select') {
        const side = Math.max(Math.abs(localPt.x - startPt.x), Math.abs(localPt.y - startPt.y));
        shapePt = {
          x: startPt.x + (localPt.x >= startPt.x ? side : -side),
          y: startPt.y + (localPt.y >= startPt.y ? side : -side),
        };
      }
    }

    if (currentTool === 'line') {
      if (shapePixelCrisp && !shapeDashed) {
        const pts = bresenhamLine(startPt.x, startPt.y, shapePt.x, shapePt.y);
        const s = Math.max(1, Math.round(getBufferBrushSize()));
        pctx.save();
        pctx.imageSmoothingEnabled = false;
        pctx.globalAlpha = brushOpacity;
        pctx.fillStyle = primaryColor;
        const half = Math.floor(s / 2);
        for (const ptPx of pts) {
          pctx.fillRect(ptPx.x - half, ptPx.y - half, s, s);
        }
        pctx.restore();
      } else if (shapeDashed) {
        const bufSz = getBufferBrushSize();
        pctx.save();
        pctx.globalAlpha = brushOpacity;
        pctx.strokeStyle = primaryColor;
        pctx.lineWidth = Math.max(1, bufSz);
        pctx.lineCap = 'round';
        pctx.setLineDash([Math.max(4, bufSz * 2.4), Math.max(4, bufSz * 1.6)]);
        pctx.beginPath();
        pctx.moveTo(startPt.x, startPt.y);
        pctx.lineTo(shapePt.x, shapePt.y);
        pctx.stroke();
        pctx.restore();
      } else {
        drawBrushLine(pctx, startPt.x, startPt.y, shapePt.x, shapePt.y, stampOpts);
      }
    } else if (currentTool === 'rect') {
      const x0 = Math.min(startPt.x, shapePt.x);
      const y0 = Math.min(startPt.y, shapePt.y);
      const x1 = Math.max(startPt.x, shapePt.x);
      const y1 = Math.max(startPt.y, shapePt.y);
      if (shapePixelCrisp && !shapeDashed) {
        const pts = rasterizePixelRect(x0, y0, x1, y1, shapeFilled);
        const s = shapeFilled ? 1 : Math.max(1, Math.round(getBufferBrushSize()));
        const half = Math.floor(s / 2);
        pctx.save();
        pctx.imageSmoothingEnabled = false;
        pctx.globalAlpha = brushOpacity;
        pctx.fillStyle = primaryColor;
        if (shapeFilled) {
          pctx.fillRect(
            Math.floor(x0),
            Math.floor(y0),
            Math.max(1, Math.floor(x1) - Math.floor(x0) + 1),
            Math.max(1, Math.floor(y1) - Math.floor(y0) + 1)
          );
        } else {
          for (const ptPx of pts) {
            pctx.fillRect(ptPx.x - half, ptPx.y - half, s, s);
          }
        }
        pctx.restore();
      } else if (shapeFilled) {
        pctx.save();
        pctx.globalAlpha = brushOpacity;
        pctx.fillStyle = primaryColor;
        pctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        pctx.restore();
      } else if (shapeDashed) {
        const bufSz = getBufferBrushSize();
        pctx.save();
        pctx.globalAlpha = brushOpacity;
        pctx.strokeStyle = primaryColor;
        pctx.lineWidth = Math.max(1, bufSz);
        pctx.setLineDash([Math.max(4, bufSz * 2.4), Math.max(4, bufSz * 1.6)]);
        pctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
        pctx.restore();
      } else {
        drawBrushLine(pctx, x0, y0, x1, y0, stampOpts);
        drawBrushLine(pctx, x1, y0, x1, y1, stampOpts);
        drawBrushLine(pctx, x1, y1, x0, y1, stampOpts);
        drawBrushLine(pctx, x0, y1, x0, y0, stampOpts);
      }
    } else if (currentTool === 'circle') {
      const cx = (startPt.x + shapePt.x) / 2;
      const cy = (startPt.y + shapePt.y) / 2;
      const rx = Math.abs(shapePt.x - startPt.x) / 2;
      const ry = Math.abs(shapePt.y - startPt.y) / 2;
      if (shapePixelCrisp && !shapeDashed) {
        pctx.save();
        pctx.imageSmoothingEnabled = false;
        pctx.globalAlpha = brushOpacity;
        pctx.fillStyle = primaryColor;
        if (shapeFilled) {
          const irx = Math.max(0.5, rx);
          const iry = Math.max(0.5, ry);
          const minY = Math.floor(cy - iry);
          const maxY = Math.ceil(cy + iry);
          const minX = Math.floor(cx - irx);
          const maxX = Math.ceil(cx + irx);
          for (let py = minY; py <= maxY; py++) {
            const ny = (py + 0.5 - cy) / iry;
            if (ny * ny > 1) continue;
            for (let px = minX; px <= maxX; px++) {
              const nx = (px + 0.5 - cx) / irx;
              if (nx * nx + ny * ny <= 1) {
                pctx.fillRect(px, py, 1, 1);
              }
            }
          }
        } else {
          const pts = midpointEllipseOutline(cx, cy, rx, ry);
          const s = Math.max(1, Math.round(getBufferBrushSize()));
          const half = Math.floor(s / 2);
          for (const ptPx of pts) {
            pctx.fillRect(ptPx.x - half, ptPx.y - half, s, s);
          }
        }
        pctx.restore();
      } else if (shapeFilled) {
        pctx.save();
        pctx.globalAlpha = brushOpacity;
        pctx.fillStyle = primaryColor;
        pctx.beginPath();
        pctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
        pctx.fill();
        pctx.restore();
      } else if (shapeDashed) {
        const bufSz = getBufferBrushSize();
        pctx.save();
        pctx.globalAlpha = brushOpacity;
        pctx.strokeStyle = primaryColor;
        pctx.lineWidth = Math.max(1, bufSz);
        pctx.setLineDash([Math.max(4, bufSz * 2.4), Math.max(4, bufSz * 1.6)]);
        pctx.beginPath();
        pctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
        pctx.stroke();
        pctx.restore();
      } else {
        const segs =
          brushSpacing >= 100
            ? 64
            : Math.max(2, Math.round(64 * (clampBrushSpacing(brushSpacing) / 100)));
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          stampBrushPoint(pctx, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, stampOpts);
        }
      }
    } else if (currentTool === 'gradient') {
      if (gradientDitherMode !== 'smooth') {
        const pw = previewCanvasRef.current.width;
        const ph = previewCanvasRef.current.height;
        const img = pctx.createImageData(pw, ph);
        renderDitheredGradientBuffer(
          img.data,
          pw,
          ph,
          startPt.x,
          startPt.y,
          pt.x,
          pt.y,
          hexToRgb(primaryColor),
          hexToRgb(secondaryColor),
          gradientDitherMode,
          Math.round(brushOpacity * 255)
        );
        pctx.putImageData(img, 0, 0);
      } else {
        const g = pctx.createLinearGradient(startPt.x, startPt.y, pt.x, pt.y);
        g.addColorStop(0, primaryColor);
        g.addColorStop(1, secondaryColor);
        pctx.save();
        pctx.globalAlpha = brushOpacity;
        pctx.fillStyle = g;
        pctx.fillRect(0, 0, previewCanvasRef.current.width, previewCanvasRef.current.height);
        pctx.restore();
      }
    } else if (currentTool === 'select') {
      const x = Math.max(0, Math.floor(Math.min(startPt.x, shapePt.x)));
      const y = Math.max(0, Math.floor(Math.min(startPt.y, shapePt.y)));
      const x2 = Math.min(project.width, Math.ceil(Math.max(startPt.x, shapePt.x)));
      const y2 = Math.min(project.height, Math.ceil(Math.max(startPt.y, shapePt.y)));
      selectionRectRef.current = { x, y, w: Math.max(1, x2 - x), h: Math.max(1, y2 - y) };
    }
    markDirty();
  };

  const handleCanvasPointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size === 0) {
      isPanningRef.current = false;
      isDrawingRef.current = false;
      panButtonRef.current = -1;
      lastPinchDistRef.current = 0;
      lastPinchCenterRef.current = null;
      touchGestureRef.current.active = false;
      touchPreSnapshotRef.current = null;
      setIsRightPanningUi(false);
    }
    draggingPerspIdxRef.current = -1;
    bubbleDragRef.current = null;
    shapeNodeDragRef.current = null;
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size === 0) {
      isPanningRef.current = false;
      panButtonRef.current = -1;
      lastPinchDistRef.current = 0;
      lastPinchCenterRef.current = null;
      setIsRightPanningUi(false);

      if (e.pointerType === 'touch' && touchGestureRef.current.active) {
        const tg = touchGestureRef.current;
        const action = classifyMultiFingerTap(
          tg.maxPointers,
          performance.now() - tg.startTs,
          tg.maxTravel
        );
        tg.active = false;
        touchPreSnapshotRef.current = null;
        if (action === 'undo') {
          isDrawingRef.current = false;
          handleUndo();
          return;
        }
        if (action === 'redo') {
          isDrawingRef.current = false;
          handleRedo();
          return;
        }
      } else {
        touchGestureRef.current.active = false;
        touchPreSnapshotRef.current = null;
      }
    }
    draggingPerspIdxRef.current = -1;
    if (bubbleDragRef.current) {
      bubbleDragRef.current = null;
      return;
    }
    if (shapeNodeDragRef.current) {
      shapeNodeDragRef.current = null;
      return;
    }
    if (isDraggingLightRef.current) {
      isDraggingLightRef.current = false;
      markDirty();
      return;
    }

    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    strokeWidthScaleRef.current = 1;

    if (kfCutoutMode) {
      const pts = kfCutoutRawPtsRef.current;
      if (pts.length > 2) {
        runSmartCutoutExtraction(pts);
      } else {
        markDirty();
      }
      return;
    }

    if (keyframeDragRef.current) {
      keyframeDragRef.current = null;
      markDirty();
      return;
    }

    if (transformStateRef.current) return;

    if (currentTool === 'lasso' && lassoPtsRef.current.length > 2) {
      let minX = project.width;
      let minY = project.height;
      let maxX = 0;
      let maxY = 0;
      for (const p of lassoPtsRef.current) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
      const bb = {
        x: Math.max(0, Math.floor(minX)),
        y: Math.max(0, Math.floor(minY)),
        w: Math.max(1, Math.ceil(maxX - minX)),
        h: Math.max(1, Math.ceil(maxY - minY)),
      };
      selectionRectRef.current = bb;
      setSelectionRectUi(bb);
      markDirty();
      return;
    }

    const layer = project.layers[activeLayerIndex];
    const ac = layer ? layerCanvasesRef.current[layer.id] : null;
    if (
      ac &&
      (currentTool === 'line' ||
        currentTool === 'rect' ||
        currentTool === 'circle' ||
        currentTool === 'gradient' ||
        ((currentTool === 'brush' || currentTool === 'eraser') &&
          currentBrush === 'pixelperfect'))
    ) {
      const ctx = ac.getContext('2d')!;
      ctx.save();
      if (layer.alphaLock) ctx.globalCompositeOperation = 'source-atop';
      ctx.drawImage(previewCanvasRef.current, 0, 0);
      ctx.restore();
      previewCanvasRef.current
        .getContext('2d')!
        .clearRect(0, 0, previewCanvasRef.current.width, previewCanvasRef.current.height);
    }

    pixelPerfectRawPtsRef.current = [];
    moveSnapshotRef.current = null;
    lastSmudgePtRef.current = null;
    lastSmudgeColorRef.current = null;

    if (currentTool === 'select' && selectionRectRef.current) {
      setSelectionRectUi(selectionRectRef.current);
    }

    if (currentTool === 'brush') {
      onAddRecentColor(primaryColor);
    }

    markDirty();
    commitFrameToProject();
  };

  // v0.61 Reusable Stamps, Speech Bubbles, Editable Shapes, Linked Instances, Hierarchy & Animated Particles
  const handleStampAt = useCallback(
    (stamp: StampItem, cx: number, cy: number) => {
      const proj = projectRef.current;
      const layer = proj.layers[activeLayerIdxRef.current];
      if (!layer || layer.isGroup || layer.locked) {
        return onShowToast('Selecciona una capa desbloqueada para estampar');
      }
      const ac = layerCanvasesRef.current[layer.id];
      if (!ac) return;
      const img = new Image();
      img.onload = () => {
        pushUndo(`Sello (${stamp.name})`);
        const ctx = ac.getContext('2d')!;
        const w = Math.max(1, img.width * stampScale);
        const h = Math.max(1, img.height * stampScale);
        ctx.save();
        ctx.imageSmoothingEnabled = proj.renderMode === 'hd';
        ctx.translate(cx, cy);
        if (stampRotation !== 0) ctx.rotate((stampRotation * Math.PI) / 180);
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.restore();
        markDirty();
        commitFrameToProject();
        onShowToast(`Sello «${stamp.name}» estampado`);
      };
      img.src = stamp.dataUrl;
    },
    [commitFrameToProject, markDirty, onShowToast, pushUndo, stampRotation, stampScale]
  );

  const handleSaveCurrentLayerAsStamp = useCallback(
    (name: string) => {
      const proj = projectRef.current;
      const layer = proj.layers[activeLayerIdxRef.current];
      if (!layer || layer.isGroup) return;
      const ac = layerCanvasesRef.current[layer.id];
      if (!ac) return;
      const bbox = computeContentBBox(
        ac.getContext('2d')!.getImageData(0, 0, ac.width, ac.height).data,
        ac.width,
        ac.height,
        1
      );
      if (!bbox) return onShowToast('La capa está vacía');
      const out = document.createElement('canvas');
      out.width = bbox.w;
      out.height = bbox.h;
      out.getContext('2d')!.drawImage(ac, bbox.x, bbox.y, bbox.w, bbox.h, 0, 0, bbox.w, bbox.h);
      const item: StampItem = {
        id: 'ustamp_' + Date.now(),
        name,
        category: 'Mis Sellos',
        width: bbox.w,
        height: bbox.h,
        dataUrl: out.toDataURL('image/png'),
        builtIn: false,
      };
      const next = [item, ...userStamps];
      setUserStamps(next);
      saveUserStamps(next);
      setSelectedStampId(item.id);
      onShowToast(`Sello guardado: ${name}`);
    },
    [onShowToast, userStamps]
  );

  const handleDeleteUserStamp = useCallback(
    (id: string) => {
      const next = userStamps.filter((s) => s.id !== id);
      setUserStamps(next);
      saveUserStamps(next);
      if (selectedStampId === id) setSelectedStampId(null);
      onShowToast('Sello eliminado');
    },
    [onShowToast, selectedStampId, userStamps]
  );

  const handleCommitBubble = useCallback(() => {
    if (!bubbleEditor) return;
    const proj = projectRef.current;
    const layer = proj.layers[activeLayerIdxRef.current];
    if (!layer || layer.isGroup || layer.locked) return;
    const ac = layerCanvasesRef.current[layer.id];
    if (!ac) return;
    pushUndo('Globo de diálogo');
    const ctx = ac.getContext('2d')!;
    renderSpeechBubbleToCtx(ctx, bubbleEditor);
    setBubbleEditor(null);
    markDirty();
    commitFrameToProject();
    onShowToast('Globo fijado en la capa');
  }, [bubbleEditor, commitFrameToProject, markDirty, onShowToast, pushUndo]);

  const handleCommitEditableShape = useCallback(() => {
    if (!editableShape) return;
    const proj = projectRef.current;
    const layer = proj.layers[activeLayerIdxRef.current];
    if (!layer || layer.isGroup || layer.locked) return;
    const ac = layerCanvasesRef.current[layer.id];
    if (!ac) return;
    pushUndo('Forma geométrica');
    const ctx = ac.getContext('2d')!;
    renderEditableShapeToCtx(ctx, editableShape);
    setEditableShape(null);
    markDirty();
    commitFrameToProject();
    onShowToast('Forma fijada en la capa');
  }, [commitFrameToProject, editableShape, markDirty, onShowToast, pushUndo]);

  const handleCreateLinkedInstance = useCallback(
    (masterIdx: number) => {
      const proj = projectRef.current;
      const master = proj.layers[masterIdx];
      if (!master || master.isGroup) return;
      const newLayer: Layer = {
        id: 'l_inst_' + Date.now(),
        name: `${master.name} (Copia vinculada)`,
        visible: true,
        opacity: master.opacity,
        blend: master.blend,
        locked: false,
        allowDraw: false,
        receiveLight: master.receiveLight,
        alphaLock: false,
        clipped: false,
        linkMasterId: master.linkMasterId || master.id,
        linkOffsetX: Math.round(proj.width * 0.14),
        linkOffsetY: Math.round(proj.height * 0.06),
        effects: createDefaultLayerEffects(),
      };
      const blank = document.createElement('canvas');
      blank.width = proj.width;
      blank.height = proj.height;
      layerCanvasesRef.current[newLayer.id] = blank;
      const nextLayers = [...proj.layers, newLayer];
      onUpdateProject({ ...proj, layers: nextLayers, updatedAt: Date.now() });
      setActiveLayerIndex(nextLayers.length - 1);
      markDirty();
      onShowToast('Instancia vinculada creada (edita la capa maestra)');
    },
    [markDirty, onShowToast, onUpdateProject]
  );

  const handleUpdateLayerMeta = useCallback(
    (idx: number, patch: Partial<Layer>) => {
      const proj = projectRef.current;
      const nextLayers = proj.layers.map((l, i) => (i === idx ? { ...l, ...patch } : l));
      onUpdateProject({ ...proj, layers: nextLayers, updatedAt: Date.now() });
      markDirty();
    },
    [markDirty, onUpdateProject]
  );

  const handleAddParticleLayer = useCallback(
    (kind: ParticleEmitterKind) => {
      const proj = projectRef.current;
      const names: Record<ParticleEmitterKind, string> = {
        fire: 'Emisor Fuego',
        rain: 'Emisor Lluvia',
        sparks: 'Emisor Chispas',
        snow: 'Emisor Nieve',
        petals: 'Emisor Pétalos',
        bubbles: 'Emisor Burbujas',
        spotlight: 'Foco Animado',
      };
      const newLayer: Layer = {
        id: 'l_pt_' + Date.now(),
        name: names[kind],
        visible: true,
        opacity: 1,
        blend: 'source-over',
        locked: false,
        allowDraw: false,
        alphaLock: false,
        clipped: false,
        particleEmitter: createDefaultParticleEmitter(kind),
        effects: createDefaultLayerEffects(),
      };
      const blank = document.createElement('canvas');
      blank.width = proj.width;
      blank.height = proj.height;
      layerCanvasesRef.current[newLayer.id] = blank;
      const nextLayers = [...proj.layers, newLayer];
      onUpdateProject({ ...proj, layers: nextLayers, updatedAt: Date.now() });
      setActiveLayerIndex(nextLayers.length - 1);
      markDirty();
      onShowToast(`${names[kind]} añadido`);
    },
    [markDirty, onShowToast, onUpdateProject]
  );

  // Selection Operations
  const fillSelectionWithColor = () => {
    const sr = selectionRectRef.current;
    const layer = project.layers[activeLayerIndex];
    if (!sr || !layer || layer.locked || layer.isGroup) return;
    const ac = layerCanvasesRef.current[layer.id];
    if (!ac) return;
    pushUndo('Rellenar selección');
    const ctx = ac.getContext('2d')!;
    ctx.save();
    ctx.globalAlpha = brushOpacity;
    ctx.fillStyle = primaryColor;
    ctx.fillRect(sr.x, sr.y, sr.w, sr.h);
    ctx.restore();
    markDirty();
    commitFrameToProject();
  };

  const flipSelection = (axis: 'h' | 'v') => {
    const sr = selectionRectRef.current;
    const layer = project.layers[activeLayerIndex];
    if (!sr || !layer || layer.locked || layer.isGroup) return;
    const ac = layerCanvasesRef.current[layer.id];
    if (!ac) return;
    pushUndo(`Voltear selección ${axis.toUpperCase()}`);
    const sub = document.createElement('canvas');
    sub.width = sr.w;
    sub.height = sr.h;
    sub.getContext('2d')!.drawImage(ac, sr.x, sr.y, sr.w, sr.h, 0, 0, sr.w, sr.h);
    const ctx = ac.getContext('2d')!;
    ctx.clearRect(sr.x, sr.y, sr.w, sr.h);
    ctx.save();
    ctx.translate(sr.x + (axis === 'h' ? sr.w : 0), sr.y + (axis === 'v' ? sr.h : 0));
    ctx.scale(axis === 'h' ? -1 : 1, axis === 'v' ? -1 : 1);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();
    markDirty();
    commitFrameToProject();
  };

  const clearSelectionPixels = () => {
    const sr = selectionRectRef.current;
    const layer = project.layers[activeLayerIndex];
    if (!sr || !layer || layer.locked || layer.isGroup) return;
    const ac = layerCanvasesRef.current[layer.id];
    if (!ac) return;
    pushUndo('Limpiar selección');
    ac.getContext('2d')!.clearRect(sr.x, sr.y, sr.w, sr.h);
    markDirty();
    commitFrameToProject();
  };

  // Layer Management Handlers
  const handleAddLayer = () => {
    const updated = commitFrameToProject();
    const id = 'layer_' + Date.now();
    const newLayer: Layer = {
      id,
      name: `Capa ${updated.layers.length + 1}`,
      visible: true,
      opacity: 1,
      blend: 'source-over',
      locked: false,
      alphaLock: false,
      clipped: false,
      effects: createDefaultLayerEffects(),
    };
    const c = document.createElement('canvas');
    c.width = updated.width;
    c.height = updated.height;
    layerCanvasesRef.current[id] = c;

    const layers = [...updated.layers, newLayer];
    const frames = updated.frames.map((f) => ({
      ...f,
      layerData: { ...f.layerData, [id]: null },
    }));
    onUpdateProject({ ...updated, layers, frames });
    setActiveLayerIndex(layers.length - 1);
    refreshLayerThumbnails();
    markDirty();
  };

  const handleApplyLight = (asNewLayer: boolean) => {
    const updated = commitFrameToProject();
    const lc = lightConfigRef.current;
    const presetLabel = getLightPreset(lc.preset).label;
    const activeLayer = updated.layers[activeLayerIdxRef.current];

    if (asNewLayer) {
      const id = 'layer_light_' + Date.now();
      const newLayer: Layer = {
        id,
        name: `Luz · ${presetLabel}`,
        visible: true,
        opacity: 0.95,
        blend: 'source-over',
        locked: false,
        allowDraw: false,
        receiveLight: false,
        lightConfig: { ...lc },
        alphaLock: false,
        clipped: false,
        effects: createDefaultLayerEffects(),
      };
      const c = document.createElement('canvas');
      c.width = updated.width;
      c.height = updated.height;
      layerCanvasesRef.current[id] = c;
      const layers = [...updated.layers, newLayer];
      const frames = updated.frames.map((f) => ({
        ...f,
        layerData: {
          ...f.layerData,
          [id]: null,
        },
      }));
      onUpdateProject({ ...updated, layers, frames });
      setActiveLayerIndex(layers.length - 1);
      refreshLayerThumbnails();
      setCurrentTool('brush');
      markDirty();
      onShowToast(`Capa de luz dinámica "${newLayer.name}" creada`);
    } else {
      if (!activeLayer || activeLayer.isGroup || activeLayer.locked || activeLayer.lightConfig) {
        onShowToast('Selecciona una capa de dibujo desbloqueada');
        return;
      }
      if (activeLayer.allowDraw === false) {
        onShowToast(`Dibujo desactivado en "${activeLayer.name}"`);
        return;
      }
      const ac = layerCanvasesRef.current[activeLayer.id];
      if (!ac) return;
      pushUndo(`Aplicar Luz (${presetLabel})`);
      const ctx = ac.getContext('2d')!;
      renderLightEffectOnCanvas(ctx, ac, lc, {
        includeShadowOnLayer: true,
        drawIntoSeparateLightLayer: false,
        timeSec: playheadTimeRef.current,
      });
      refreshLayerThumbnails();
      setCurrentTool('brush');
      markDirty();
      commitFrameToProject();
      onShowToast(`Luz (${presetLabel}) aplicada a "${activeLayer.name}"`);
    }
  };

  const handleAddGroup = () => {
    const updated = commitFrameToProject();
    const id = 'group_' + Date.now();
    const newGroup: Layer = {
      id,
      name: 'Carpeta',
      visible: true,
      opacity: 1,
      blend: 'source-over',
      locked: false,
      alphaLock: false,
      clipped: false,
      isGroup: true,
      collapsed: false,
      effects: createDefaultLayerEffects(),
    };
    const layers = [...updated.layers, newGroup];
    onUpdateProject({ ...updated, layers });
    setActiveLayerIndex(layers.length - 1);
    markDirty();
  };

  const handleDuplicateLayer = (idx: number, offset = false) => {
    const updated = commitFrameToProject();
    const src = updated.layers[idx];
    if (!src || src.isGroup) return;
    const nid = 'layer_' + Date.now();
    const cloned: Layer = {
      ...src,
      id: nid,
      name: offset ? `${src.name} +↗` : `${src.name} copia`,
      effects: src.effects ? JSON.parse(JSON.stringify(src.effects)) : createDefaultLayerEffects(),
    };

    const srcCanvas = layerCanvasesRef.current[src.id];
    const c = document.createElement('canvas');
    c.width = updated.width;
    c.height = updated.height;
    const offPx = offset ? Math.max(2, Math.round(Math.min(updated.width, updated.height) * 0.04)) : 0;
    if (srcCanvas) c.getContext('2d')!.drawImage(srcCanvas, offPx, offPx);
    layerCanvasesRef.current[nid] = c;

    const layers = [...updated.layers];
    layers.splice(idx + 1, 0, cloned);
    const dataUrl = c.toDataURL('image/png');
    const frames = updated.frames.map((f, fi) => ({
      ...f,
      layerData: {
        ...f.layerData,
        [nid]: fi === activeFrameIndex ? dataUrl : f.layerData[src.id] || null,
      },
    }));
    onUpdateProject({ ...updated, layers, frames });
    setActiveLayerIndex(idx + 1);
    refreshLayerThumbnails();
    markDirty();
  };

  const handleDeleteLayer = (idx: number) => {
    const nonGroupCount = project.layers.filter((l) => !l.isGroup).length;
    const target = project.layers[idx];
    if (!target.isGroup && nonGroupCount <= 1) {
      return onShowToast('Mínimo 1 capa de dibujo');
    }
    const layers = project.layers
      .filter((_, i) => i !== idx)
      .map((l) => (target.isGroup && l.groupId === target.id ? { ...l, groupId: null } : l));
    delete layerCanvasesRef.current[target.id];
    const frames = project.frames.map((f) => {
      const ld = { ...f.layerData };
      delete ld[target.id];
      return { ...f, layerData: ld };
    });
    onUpdateProject({ ...project, layers, frames });
    setActiveLayerIndex(Math.max(0, Math.min(activeLayerIndex, layers.length - 1)));
    markDirty();
  };

  const handleToggleGroupAssign = (idx: number) => {
    const layer = project.layers[idx];
    if (!layer || layer.isGroup) return;
    if (layer.groupId) {
      const layers = project.layers.map((l, i) => (i === idx ? { ...l, groupId: null } : l));
      onUpdateProject({ ...project, layers });
      markDirty();
      return;
    }
    let nearestGroup = null as Layer | null;
    for (let i = idx + 1; i < project.layers.length; i++) {
      if (project.layers[i].isGroup) {
        nearestGroup = project.layers[i];
        break;
      }
    }
    if (!nearestGroup) {
      nearestGroup = project.layers.find((l) => l.isGroup) || null;
    }
    if (!nearestGroup) return onShowToast('Crea primero una carpeta de grupo');
    const layers = project.layers.map((l, i) =>
      i === idx ? { ...l, groupId: nearestGroup!.id } : l
    );
    onUpdateProject({ ...project, layers });
    markDirty();
    onShowToast(`Asignado a "${nearestGroup.name}"`);
  };

  const handleMoveLayer = (idx: number, delta: number) => {
    const tgt = idx + delta;
    if (tgt < 0 || tgt >= project.layers.length) return;
    const layers = [...project.layers];
    [layers[idx], layers[tgt]] = [layers[tgt], layers[idx]];
    onUpdateProject({ ...project, layers });
    if (activeLayerIndex === idx) setActiveLayerIndex(tgt);
    else if (activeLayerIndex === tgt) setActiveLayerIndex(idx);
    markDirty();
  };

  const handleMergeDown = (idx: number) => {
    if (idx <= 0) return;
    const up = project.layers[idx];
    const dn = project.layers[idx - 1];
    if (up.isGroup || dn.isGroup || up.locked || dn.locked) {
      return onShowToast('No se puede combinar esta capa');
    }
    const upCv = layerCanvasesRef.current[up.id];
    const dnCv = layerCanvasesRef.current[dn.id];
    if (!upCv || !dnCv) return;

    const dnCtx = dnCv.getContext('2d')!;
    dnCtx.save();
    dnCtx.globalAlpha = up.opacity;
    dnCtx.globalCompositeOperation = (up.blend || 'source-over') as GlobalCompositeOperation;
    dnCtx.drawImage(renderLayerWithFX(upCv, up.effects), 0, 0);
    dnCtx.restore();

    delete layerCanvasesRef.current[up.id];
    const layers = project.layers.filter((_, i) => i !== idx);
    const updated = { ...project, layers };
    onUpdateProject(updated);
    setActiveLayerIndex(idx - 1);
    markDirty();
    setTimeout(() => commitFrameToProject(), 0);
    onShowToast('Capas combinadas');
  };

  const handleFlattenVisible = () => {
    const visLayers = project.layers.filter((l) => !l.isGroup && l.visible);
    if (visLayers.length <= 1) return onShowToast('Ya hay una sola capa visible');
    const flat = document.createElement('canvas');
    flat.width = project.width;
    flat.height = project.height;
    const fx = flat.getContext('2d')!;
    for (const l of visLayers) {
      const lc = layerCanvasesRef.current[l.id];
      if (!lc) continue;
      fx.save();
      fx.globalAlpha = l.opacity;
      fx.globalCompositeOperation = (l.blend || 'source-over') as GlobalCompositeOperation;
      fx.drawImage(renderLayerWithFX(lc, l.effects), 0, 0);
      fx.restore();
    }
    const nid = 'flat_' + Date.now();
    layerCanvasesRef.current = { [nid]: flat };
    const newLayer: Layer = {
      id: nid,
      name: 'Acoplada',
      visible: true,
      opacity: 1,
      blend: 'source-over',
      locked: false,
      alphaLock: false,
      clipped: false,
      effects: createDefaultLayerEffects(),
    };
    const dataUrl = flat.toDataURL('image/png');
    const frames = project.frames.map((f, fi) => ({
      ...f,
      layerData: { [nid]: fi === activeFrameIndex ? dataUrl : null },
    }));
    onUpdateProject({ ...project, layers: [newLayer], frames });
    setActiveLayerIndex(0);
    refreshLayerThumbnails();
    markDirty();
    onShowToast('Capas visibles acopladas');
  };

  const handleBakeEffects = () => {
    const l = project.layers[activeLayerIndex];
    if (!l || l.isGroup || !l.effects) return;
    const c = layerCanvasesRef.current[l.id];
    if (!c) return;
    pushUndo('Rasterizar FX');
    const rendered = renderLayerWithFX(c, l.effects);
    const out = document.createElement('canvas');
    out.width = c.width;
    out.height = c.height;
    out.getContext('2d')!.drawImage(rendered, 0, 0);
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    c.getContext('2d')!.drawImage(out, 0, 0);

    const layers = project.layers.map((item, i) =>
      i === activeLayerIndex ? { ...item, effects: createDefaultLayerEffects() } : item
    );
    onUpdateProject({ ...project, layers });
    markDirty();
    commitFrameToProject();
    onShowToast('Efectos FX rasterizados en la capa');
  };

  // Timeline / Animation Playback (60fps smooth NLE scrubber for Keyframes + Cel frame interval)
  useEffect(() => {
    if (!isPlaying) return;
    const proj = projectRef.current;
    if (proj.type === 'keyframe') {
      let rafId = 0;
      let lastTs = performance.now();
      let lastUiSync = 0;
      let dir = 1;
      const dur = Math.max(0.5, proj.keyframeDurationSec || 4);

      const step = (now: number) => {
        const dt = Math.min(0.1, (now - lastTs) / 1000);
        lastTs = now;
        let t = playheadTimeRef.current + dt * dir;
        if (playMode === 'pingpong') {
          if (t >= dur) {
            t = dur;
            dir = -1;
          } else if (t <= 0) {
            t = 0;
            dir = 1;
          }
        } else if (t >= dur) {
          t = t % dur;
        }
        playheadTimeRef.current = t;
        markDirty();
        if (now - lastUiSync >= 32) {
          lastUiSync = now;
          setPlayheadTime(t);
        }
        rafId = requestAnimationFrame(step);
      };
      rafId = requestAnimationFrame(step);
      return () => {
        cancelAnimationFrame(rafId);
        setPlayheadTime(playheadTimeRef.current);
      };
    }

    let tick = 0;
    let dir = 1;
    const id = window.setInterval(() => {
      const curProj = projectRef.current;
      const n = curProj.frames.length;
      if (n <= 1) return;
      const curIdx = activeFrameIdxRef.current;
      tick++;
      if (tick < (curProj.frames[curIdx]?.duration || 1)) return;
      tick = 0;

      let nextIdx = (curIdx + 1) % n;
      if (playMode === 'pingpong') {
        nextIdx = curIdx + dir;
        if (nextIdx >= n) {
          dir = -1;
          nextIdx = Math.max(0, n - 2);
        } else if (nextIdx < 0) {
          dir = 1;
          nextIdx = Math.min(n - 1, 1);
        }
      }
      setActiveFrameIndex(nextIdx);
      loadFrameCanvases(curProj, nextIdx);
    }, 1000 / playFps);

    return () => clearInterval(id);
  }, [isPlaying, playFps, playMode, loadFrameCanvases, markDirty]);

  useEffect(() => {
    markDirty();
  }, [isPlaying, showMiniPreview, miniPreviewScale, markDirty]);

  // Sync audio guide playback with timeline Play / Stop
  useEffect(() => {
    const audio = audioElRef.current;
    if (!audio || !audioGuide) return;
    audio.volume = audioGuide.muted ? 0 : audioGuide.volume;
    if (isPlaying) {
      audio.currentTime = 0;
      audio.play().catch(() => {
        // Ignore autoplay restriction errors
      });
    } else {
      audio.pause();
    }
  }, [isPlaying, audioGuide]);

  const handleImportAudioGuide = async (file: File) => {
    try {
      if (audioGuide?.url) URL.revokeObjectURL(audioGuide.url);
      const url = URL.createObjectURL(file);
      const buf = await file.arrayBuffer();
      let durationSec = 0;
      let peaks: number[] = Array.from({ length: 48 }, () => 0.35);
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ac = new AudioCtx();
        const decoded = await ac.decodeAudioData(buf);
        durationSec = decoded.duration;
        const ch = decoded.getChannelData(0);
        const bars = 48;
        const blockSize = Math.max(1, Math.floor(ch.length / bars));
        peaks = [];
        for (let i = 0; i < bars; i++) {
          let max = 0;
          const start = i * blockSize;
          const end = Math.min(ch.length, start + blockSize);
          for (let j = start; j < end; j += Math.max(1, Math.floor(blockSize / 64))) {
            const v = Math.abs(ch[j]);
            if (v > max) max = v;
          }
          peaks.push(Math.min(1, max));
        }
        await ac.close();
      } catch {
        // Fallback waveform if decoding fails on unusual codec
      }
      setAudioGuide({
        name: file.name,
        url,
        durationSec: durationSec || 4,
        volume: 0.85,
        muted: false,
        peaks,
      });
      onShowToast(`Audio guía cargado: ${file.name}`);
    } catch {
      onShowToast('No se pudo cargar el archivo de audio');
    }
  };

  const handleAutoOutline = () => {
    const layer = project.layers[activeLayerIndex];
    if (!layer || layer.isGroup) return;
    const ac = layerCanvasesRef.current[layer.id];
    if (!ac) return;
    if (layer.locked) return onShowToast('La capa está bloqueada');
    pushUndo('Contorno 1px');
    const ctx = ac.getContext('2d')!;
    const img = ctx.getImageData(0, 0, ac.width, ac.height);
    const { r, g, b } = hexToRgb(primaryColor);
    const added = applyPixelOutline(img.data, ac.width, ac.height, r, g, b, 255, 20);
    if (added === 0) {
      return onShowToast('Dibuja algo en la capa para añadir contorno');
    }
    ctx.putImageData(img, 0, 0);
    commitFrameToProject();
    refreshLayerThumbnails();
    markDirty();
    onShowToast(`Contorno 1 px aplicado (${added} px)`);
  };

  const handleToggleLeftHanded = () => {
    setLeftHandedMode((prev) => {
      const next = !prev;
      saveLeftHandedMode(next);
      onShowToast(next ? 'Modo zurdo activado' : 'Modo diestro activado');
      return next;
    });
  };

  const switchFrame = (idx: number) => {
    if (idx === activeFrameIndex || idx < 0 || idx >= project.frames.length) return;
    if (filterSnapshotRef.current) {
      const l = project.layers[activeLayerIndex];
      const c = l ? layerCanvasesRef.current[l.id] : null;
      if (c) {
        c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
        c.getContext('2d')!.drawImage(filterSnapshotRef.current, 0, 0);
      }
      filterSnapshotRef.current = null;
    }
    if (transformStateRef.current) commitTransform();
    const updated = commitFrameToProject();
    undoStackRef.current = [];
    redoStackRef.current = [];
    setActiveFrameIndex(idx);
    loadFrameCanvases(updated, idx);
  };

  const handleAddFrame = () => {
    const updated = commitFrameToProject();
    const data: Record<string, string | null> = {};
    updated.layers.forEach((l) => {
      if (!l.isGroup) data[l.id] = null;
    });
    const frames = [...updated.frames];
    frames.splice(activeFrameIndex + 1, 0, {
      id: 'f_' + Date.now(),
      duration: 1,
      layerData: data,
    });
    const nextProj = { ...updated, frames };
    onUpdateProject(nextProj);
    const nextIdx = activeFrameIndex + 1;
    setActiveFrameIndex(nextIdx);
    loadFrameCanvases(nextProj, nextIdx);
    refreshFrameThumbnails(nextProj);
  };

  const handleDuplicateFrame = () => {
    const updated = commitFrameToProject();
    const src = updated.frames[activeFrameIndex];
    const frames = [...updated.frames];
    frames.splice(activeFrameIndex + 1, 0, {
      id: 'f_' + Date.now(),
      duration: src.duration || 1,
      layerData: { ...src.layerData },
    });
    const nextProj = { ...updated, frames };
    onUpdateProject(nextProj);
    const nextIdx = activeFrameIndex + 1;
    setActiveFrameIndex(nextIdx);
    loadFrameCanvases(nextProj, nextIdx);
    refreshFrameThumbnails(nextProj);
  };

  const handleAddTweenFrame = async () => {
    if (project.frames.length < 2) return onShowToast('Necesitas al menos 2 fotogramas');
    const updated = commitFrameToProject();
    const f1 = updated.frames[activeFrameIndex];
    const f2 = updated.frames[(activeFrameIndex + 1) % updated.frames.length];
    const nd: Record<string, string | null> = {};

    for (const l of updated.layers) {
      if (l.isGroup) continue;
      const c = document.createElement('canvas');
      c.width = updated.width;
      c.height = updated.height;
      const x = c.getContext('2d')!;
      if (f1.layerData[l.id]) {
        x.globalAlpha = 0.5;
        x.drawImage(await loadImageAsync(f1.layerData[l.id]!), 0, 0);
      }
      if (f2.layerData[l.id]) {
        x.globalAlpha = 0.5;
        x.drawImage(await loadImageAsync(f2.layerData[l.id]!), 0, 0);
      }
      nd[l.id] = c.toDataURL('image/png');
    }

    const frames = [...updated.frames];
    frames.splice(activeFrameIndex + 1, 0, {
      id: 'tw_' + Date.now(),
      duration: 1,
      layerData: nd,
    });
    const nextProj = { ...updated, frames };
    onUpdateProject(nextProj);
    const nextIdx = activeFrameIndex + 1;
    setActiveFrameIndex(nextIdx);
    loadFrameCanvases(nextProj, nextIdx);
    refreshFrameThumbnails(nextProj);
    onShowToast('Fotograma intermedio generado');
  };

  // Animation preview modal playback
  useEffect(() => {
    if (!animPreviewOpen || !animPreviewPlaying || animPreviewFrames.length === 0) return;
    const id = window.setInterval(() => {
      setAnimPreviewIdx((prev) => (prev + 1) % animPreviewFrames.length);
    }, 1000 / playFps);
    return () => clearInterval(id);
  }, [animPreviewOpen, animPreviewPlaying, animPreviewFrames.length, playFps]);

  const animPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = animPreviewCanvasRef.current;
    const frameCv = animPreviewFrames[animPreviewIdx];
    if (!cv || !frameCv) return;
    cv.width = frameCv.width;
    cv.height = frameCv.height;
    cv.getContext('2d')!.drawImage(frameCv, 0, 0);
  }, [animPreviewFrames, animPreviewIdx]);

  // Export Actions
  const getEffectiveExportBg = (): BackgroundConfig => {
    if (exportBgMode === 'transparent') {
      return { type: 'transparent', color: '#ffffff', color2: '#4a90d9', angle: 135, presetId: 'transparent' };
    }
    if (exportBgMode === 'white') {
      return { type: 'solid', color: '#ffffff', color2: '#ffffff', angle: 135, presetId: 'white' };
    }
    if (exportBgMode === 'black') {
      return { type: 'solid', color: '#000000', color2: '#000000', angle: 135, presetId: 'black' };
    }
    return project.bgOptions.includeInExport
      ? project.background
      : { type: 'transparent', color: '#ffffff', color2: '#4a90d9', angle: 135, presetId: 'transparent' };
  };

  const triggerDownload = (url: string, name: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const safeName = (project.name || 'pixelanim').replace(/[^a-zA-Z0-9_-]/g, '_');

  // Keyframe Inspector & Timeline Mutators
  const activeLayerObj = project.layers[activeLayerIndex];
  const activeKeyframeTrack = activeLayerObj
    ? project.keyframeTracks?.[activeLayerObj.id]
    : undefined;
  const activeEvaluatedTransform = useMemo(
    () => evaluateLayerTrackAtTime(activeKeyframeTrack, playheadTime),
    [activeKeyframeTrack, playheadTime]
  );
  const activeKeyframeAtTime = useMemo(
    () => findNearestKeyframeAtTime(activeKeyframeTrack, playheadTime),
    [activeKeyframeTrack, playheadTime]
  );

  const handleKeyframeTransformChange = (nextTf: KeyframeTransform) => {
    if (!activeLayerObj || activeLayerObj.isGroup) return;
    const tracks = project.keyframeTracks || {};
    const existingTrack = tracks[activeLayerObj.id];
    const shouldWrite =
      autoKeyframe ||
      !existingTrack ||
      existingTrack.keyframes.length === 0 ||
      Boolean(findNearestKeyframeAtTime(existingTrack, playheadTimeRef.current));
    if (!shouldWrite) {
      onShowToast('Activa Auto-Key o pulsa + Key para fijar este cambio');
      return;
    }
    const updatedTrack = upsertKeyframeAtTime(
      existingTrack,
      playheadTimeRef.current,
      nextTf
    );
    onUpdateProject({
      ...project,
      keyframeTracks: { ...tracks, [activeLayerObj.id]: updatedTrack },
      updatedAt: Date.now(),
    });
    markDirty();
  };

  const handleAddOrUpdateKeyframe = () => {
    if (!activeLayerObj || activeLayerObj.isGroup) return;
    const tracks = project.keyframeTracks || {};
    const curTf = evaluateLayerTrackAtTime(tracks[activeLayerObj.id], playheadTimeRef.current);
    const updatedTrack = upsertKeyframeAtTime(
      tracks[activeLayerObj.id],
      playheadTimeRef.current,
      curTf
    );
    const created = findNearestKeyframeAtTime(updatedTrack, playheadTimeRef.current);
    if (created) setSelectedKeyframeId(created.id);
    onUpdateProject({
      ...project,
      keyframeTracks: { ...tracks, [activeLayerObj.id]: updatedTrack },
      updatedAt: Date.now(),
    });
    onShowToast(`Keyframe fijado en ${playheadTimeRef.current.toFixed(2)}s`);
    markDirty();
  };

  const handleDeleteKeyframe = (layerId: string, kfId: string) => {
    const tracks = project.keyframeTracks || {};
    const updatedTrack = removeKeyframeById(tracks[layerId], kfId);
    if (selectedKeyframeId === kfId) setSelectedKeyframeId(null);
    onUpdateProject({
      ...project,
      keyframeTracks: { ...tracks, [layerId]: updatedTrack },
      updatedAt: Date.now(),
    });
    markDirty();
    onShowToast('Keyframe eliminado');
  };

  const handleMoveKeyframeTime = (layerId: string, kfId: string, nextTimeSec: number) => {
    const dur = Math.max(0.5, project.keyframeDurationSec || 4);
    const tracks = project.keyframeTracks || {};
    const updatedTrack = updateKeyframeTimeById(tracks[layerId], kfId, nextTimeSec, dur);
    onUpdateProject({
      ...project,
      keyframeTracks: { ...tracks, [layerId]: updatedTrack },
      updatedAt: Date.now(),
    });
    seekPlayheadTime(nextTimeSec);
  };

  const handleChangeAnchor = (ax: number, ay: number) => {
    if (!activeLayerObj || activeLayerObj.isGroup) return;
    const tracks = project.keyframeTracks || {};
    const base = tracks[activeLayerObj.id]
      ? { ...tracks[activeLayerObj.id] }
      : createDefaultLayerKeyframeTrack();
    base.anchorX = ax;
    base.anchorY = ay;
    onUpdateProject({
      ...project,
      keyframeTracks: { ...tracks, [activeLayerObj.id]: base },
      updatedAt: Date.now(),
    });
    markDirty();
  };

  const handleChangeKeyframeEasing = (easing: KeyframeEasing) => {
    if (!activeLayerObj || activeLayerObj.isGroup) return;
    const tracks = project.keyframeTracks || {};
    const curTf = evaluateLayerTrackAtTime(tracks[activeLayerObj.id], playheadTimeRef.current);
    const updatedTrack = upsertKeyframeAtTime(
      tracks[activeLayerObj.id],
      playheadTimeRef.current,
      curTf,
      easing
    );
    onUpdateProject({
      ...project,
      keyframeTracks: { ...tracks, [activeLayerObj.id]: updatedTrack },
      updatedAt: Date.now(),
    });
    markDirty();
  };

  const handleResetKeyframeTransform = () => {
    handleKeyframeTransformChange(createDefaultKeyframeTransform());
  };

  const handleApplyMotionPreset = (preset: MotionPresetId) => {
    if (!activeLayerObj || activeLayerObj.isGroup) return;
    const tracks = project.keyframeTracks || {};
    const dur = Math.max(1, project.keyframeDurationSec || 4);
    const updatedTrack = applyMotionPresetToTrack(
      preset,
      dur,
      project.width,
      tracks[activeLayerObj.id]
    );
    onUpdateProject({
      ...project,
      keyframeTracks: { ...tracks, [activeLayerObj.id]: updatedTrack },
      updatedAt: Date.now(),
    });
    seekPlayheadTime(0);
    onShowToast('Preset de movimiento aplicado');
  };

  const handleReverseTrack = () => {
    if (!activeLayerObj || activeLayerObj.isGroup) return;
    const tracks = project.keyframeTracks || {};
    const dur = Math.max(0.5, project.keyframeDurationSec || 4);
    const updatedTrack = reverseLayerTrack(tracks[activeLayerObj.id], dur);
    onUpdateProject({
      ...project,
      keyframeTracks: { ...tracks, [activeLayerObj.id]: updatedTrack },
      updatedAt: Date.now(),
    });
    markDirty();
    onShowToast('Pista invertida');
  };

  const handleCloseTrackLoop = () => {
    if (!activeLayerObj || activeLayerObj.isGroup) return;
    const tracks = project.keyframeTracks || {};
    const dur = Math.max(0.5, project.keyframeDurationSec || 4);
    const updatedTrack = closeTrackLoop(tracks[activeLayerObj.id], dur);
    onUpdateProject({
      ...project,
      keyframeTracks: { ...tracks, [activeLayerObj.id]: updatedTrack },
      updatedAt: Date.now(),
    });
    markDirty();
    onShowToast('Bucle perfecto cerrado');
  };

  const handleMirrorTrackX = () => {
    if (!activeLayerObj || activeLayerObj.isGroup) return;
    const tracks = project.keyframeTracks || {};
    const updatedTrack = mirrorTrackX(tracks[activeLayerObj.id]);
    onUpdateProject({
      ...project,
      keyframeTracks: { ...tracks, [activeLayerObj.id]: updatedTrack },
      updatedAt: Date.now(),
    });
    markDirty();
    onShowToast('Pista espejada en X');
  };

  const handleStretchTrack = (factor: number) => {
    if (!activeLayerObj || activeLayerObj.isGroup) return;
    const tracks = project.keyframeTracks || {};
    const dur = Math.max(0.5, project.keyframeDurationSec || 4);
    const updatedTrack = stretchLayerTrack(tracks[activeLayerObj.id], factor, dur);
    onUpdateProject({
      ...project,
      keyframeTracks: { ...tracks, [activeLayerObj.id]: updatedTrack },
      updatedAt: Date.now(),
    });
    markDirty();
    onShowToast(factor < 1 ? 'Pista acelerada (0.5×)' : 'Pista ralentizada (2×)');
  };

  const handleClearTrack = () => {
    if (!activeLayerObj || activeLayerObj.isGroup) return;
    const tracks = project.keyframeTracks || {};
    const updatedTrack = clearLayerTrack(tracks[activeLayerObj.id]);
    onUpdateProject({
      ...project,
      keyframeTracks: { ...tracks, [activeLayerObj.id]: updatedTrack },
      updatedAt: Date.now(),
    });
    markDirty();
    onShowToast('Keyframes de capa limpiados');
  };

  const handleCopyKeyframe = () => {
    if (!activeLayerObj || activeLayerObj.isGroup) return;
    setCopiedKeyframeTf({ ...activeEvaluatedTransform });
    onShowToast('Keyframe copiado');
  };

  const handlePasteKeyframe = () => {
    if (!copiedKeyframeTf || !activeLayerObj || activeLayerObj.isGroup) return;
    const tracks = project.keyframeTracks || {};
    const updatedTrack = upsertKeyframeAtTime(
      tracks[activeLayerObj.id],
      playheadTimeRef.current,
      { ...copiedKeyframeTf }
    );
    onUpdateProject({
      ...project,
      keyframeTracks: { ...tracks, [activeLayerObj.id]: updatedTrack },
      updatedAt: Date.now(),
    });
    markDirty();
    onShowToast(`Keyframe pegado en ${playheadTimeRef.current.toFixed(2)}s`);
  };

  const handleDuplicateKeyframeForward = () => {
    if (!activeLayerObj || activeLayerObj.isGroup) return;
    const dur = Math.max(0.5, project.keyframeDurationSec || 4);
    const nextT = Math.min(dur, Math.round((playheadTimeRef.current + 0.5) * 100) / 100);
    const tracks = project.keyframeTracks || {};
    const updatedTrack = upsertKeyframeAtTime(
      tracks[activeLayerObj.id],
      nextT,
      { ...activeEvaluatedTransform }
    );
    const created = findNearestKeyframeAtTime(updatedTrack, nextT);
    if (created) setSelectedKeyframeId(created.id);
    onUpdateProject({
      ...project,
      keyframeTracks: { ...tracks, [activeLayerObj.id]: updatedTrack },
      updatedAt: Date.now(),
    });
    seekPlayheadTime(nextT);
    onShowToast(`Keyframe duplicado en ${nextT.toFixed(2)}s`);
  };

  // Smart Lasso Cutout -> Export to Keyframe Helpers
  const buildCutoutSourceCanvas = (sourceMode: 'all' | 'layer'): HTMLCanvasElement => {
    const out = document.createElement('canvas');
    out.width = Math.max(1, project.width);
    out.height = Math.max(1, project.height);
    const ctx = out.getContext('2d')!;
    ctx.imageSmoothingEnabled = project.renderMode === 'hd';

    if (sourceMode === 'layer') {
      const al = project.layers[activeLayerIndex];
      const ac = al && !al.isGroup ? layerCanvasesRef.current[al.id] : null;
      if (al && ac) {
        ctx.drawImage(renderLayerWithFX(ac, al.effects), 0, 0);
      }
      return out;
    }

    const groupVis = new Map<string, boolean>();
    const groupOp = new Map<string, number>();
    for (const l of project.layers) {
      if (l.isGroup) {
        groupVis.set(l.id, l.visible);
        groupOp.set(l.id, l.opacity);
      }
    }

    let prevVisibleRaw: HTMLCanvasElement | null = null;
    for (const l of project.layers) {
      if (l.isGroup || !l.visible) continue;
      if (l.groupId && groupVis.get(l.groupId) === false) continue;
      const lc = layerCanvasesRef.current[l.id];
      if (!lc) continue;
      const rendered = renderLayerWithFX(lc, l.effects);
      const gOp = l.groupId ? (groupOp.get(l.groupId) ?? 1) : 1;

      ctx.save();
      ctx.globalAlpha = l.opacity * gOp;
      ctx.globalCompositeOperation = (l.blend || 'source-over') as GlobalCompositeOperation;
      if (l.clipped && prevVisibleRaw) {
        const scratch = document.createElement('canvas');
        scratch.width = out.width;
        scratch.height = out.height;
        const sx = scratch.getContext('2d')!;
        sx.drawImage(rendered, 0, 0);
        sx.globalCompositeOperation = 'destination-in';
        sx.drawImage(prevVisibleRaw, 0, 0);
        ctx.drawImage(scratch, 0, 0);
      } else {
        ctx.drawImage(rendered, 0, 0);
        prevVisibleRaw = lc;
      }
      ctx.restore();
    }
    return out;
  };

  const runSmartCutoutExtraction = (
    pts: Point[],
    smartSnapOverride?: boolean,
    sourceOverride?: 'all' | 'layer'
  ) => {
    const useSmart = smartSnapOverride ?? kfCutoutSmartSnap;
    const srcMode = sourceOverride ?? kfCutoutSource;
    const srcCanvas = buildCutoutSourceCanvas(srcMode);
    const res = extractCanvasCutout(srcCanvas, pts, { smartAutoFit: useSmart });
    if (!res) {
      kfCutoutContourRef.current = [];
      kfCutoutBBoxRef.current = null;
      setKfCutoutPreview(null);
      markDirty();
      onShowToast('No se encontraron píxeles dibujados dentro del trazo');
      return;
    }
    kfCutoutContourRef.current = res.contourPts;
    kfCutoutBBoxRef.current = res.bbox;
    setKfCutoutPreview(res);
    markDirty();
  };

  const selectWholeCanvasForCutout = () => {
    const pts: Point[] = [
      { x: 0, y: 0 },
      { x: project.width, y: 0 },
      { x: project.width, y: project.height },
      { x: 0, y: project.height },
    ];
    kfCutoutRawPtsRef.current = pts;
    runSmartCutoutExtraction(pts);
  };

  const enterCutoutToKeyframeMode = () => {
    if (isKeyframeMode) return;
    if (transformStateRef.current) commitTransform();
    commitFrameToProject();
    setExportModalOpen(false);
    setMobilePanel('none');
    selectionRectRef.current = null;
    lassoPtsRef.current = [];
    setSelectionRectUi(null);
    kfCutoutRawPtsRef.current = [];
    kfCutoutContourRef.current = [];
    kfCutoutBBoxRef.current = null;
    setKfCutoutPreview(null);
    setKfCutoutMode(true);
    markDirty();
    onShowToast('Traza alrededor de lo que quieras exportar a Keyframe');
  };

  const exitCutoutToKeyframeMode = useCallback(() => {
    setKfCutoutMode(false);
    setKfCutoutPreview(null);
    kfCutoutRawPtsRef.current = [];
    kfCutoutContourRef.current = [];
    kfCutoutBBoxRef.current = null;
    markDirty();
  }, [markDirty]);

  const handleExportAnimatedGif = async () => {
    const updated = commitFrameToProject();
    onShowToast('Generando GIF89a animado...');
    const overrideBg = getEffectiveExportBg();
    const gifFrames = [];
    let gifW = updated.width;
    let gifH = updated.height;

    if (updated.type === 'keyframe') {
      const dur = updated.keyframeDurationSec || 4;
      const gifFps = Math.min(20, updated.keyframeFps || 20);
      const count = Math.max(2, Math.round(dur * gifFps));
      const delayCs = Math.max(2, Math.round(100 / gifFps));
      for (let i = 0; i < count; i++) {
        const t = count <= 1 ? 0 : (i / (count - 1)) * dur;
        const cv = await renderCompositeProjectFrame(updated, activeFrameIndex, exportScale, {
          overrideBg,
          maxDim: 1280,
          timeSec: t,
        });
        gifW = cv.width;
        gifH = cv.height;
        const rgba = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data;
        gifFrames.push({ rgba, delayCs });
      }
    } else {
      for (let i = 0; i < updated.frames.length; i++) {
        const cv = await renderCompositeProjectFrame(updated, i, exportScale, {
          overrideBg,
          maxDim: 4096,
        });
        gifW = cv.width;
        gifH = cv.height;
        const rgba = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data;
        const delayCs = Math.round(((updated.frames[i].duration || 1) * 100) / playFps);
        gifFrames.push({ rgba, delayCs });
      }
    }

    const bytes = encodeAnimatedGif(gifW, gifH, gifFrames);
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'image/gif' });
    triggerDownload(URL.createObjectURL(blob), `${safeName}.gif`);
    setExportModalOpen(false);
    onShowToast('GIF animado descargado');
  };

  const handleExportVideo = async () => {
    const updated = commitFrameToProject();
    if (typeof MediaRecorder === 'undefined') {
      return onShowToast('Tu navegador no soporta grabación de video .WEBM');
    }
    onShowToast('Renderizando video .WEBM...');
    const overrideBg = getEffectiveExportBg();
    const isKf = updated.type === 'keyframe';
    const fps = isKf ? Math.min(30, updated.keyframeFps || 30) : Math.max(1, playFps);
    const dur = isKf
      ? Math.max(1, updated.keyframeDurationSec || 4)
      : Math.max(0.5, updated.frames.length / fps);
    const totalFrames = Math.max(2, Math.round(dur * fps));

    const first = await renderCompositeProjectFrame(updated, 0, exportScale, {
      overrideBg,
      maxDim: 1920,
      timeSec: isKf ? 0 : undefined,
    });
    const recCanvas = document.createElement('canvas');
    recCanvas.width = first.width;
    recCanvas.height = first.height;
    const rCtx = recCanvas.getContext('2d')!;
    rCtx.drawImage(first, 0, 0);

    const stream = recCanvas.captureStream(fps);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<void>((resolve) => {
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        triggerDownload(URL.createObjectURL(blob), `${safeName}.webm`);
        resolve();
      };
    });

    recorder.start();
    const frameIntervalMs = 1000 / fps;
    for (let i = 0; i < totalFrames; i++) {
      const t = (i / Math.max(1, totalFrames - 1)) * dur;
      const frameIdx = isKf
        ? activeFrameIndex
        : Math.min(updated.frames.length - 1, Math.floor((i / totalFrames) * updated.frames.length));
      const cv = await renderCompositeProjectFrame(updated, frameIdx, exportScale, {
        overrideBg,
        maxDim: 1920,
        timeSec: isKf ? t : undefined,
      });
      rCtx.clearRect(0, 0, recCanvas.width, recCanvas.height);
      rCtx.drawImage(cv, 0, 0);
      await new Promise((r) => setTimeout(r, frameIntervalMs));
    }
    recorder.stop();
    await donePromise;
    setExportModalOpen(false);
    onShowToast('Video .WEBM descargado');
  };

  // Crop to content implementation (crops ALL frames cleanly!)
  const handleCropToContent = async () => {
    const updated = commitFrameToProject();
    const comp = document.createElement('canvas');
    comp.width = updated.width;
    comp.height = updated.height;
    const cx = comp.getContext('2d')!;
    for (const l of updated.layers) {
      if (l.isGroup || !l.visible) continue;
      const lc = layerCanvasesRef.current[l.id];
      if (lc) cx.drawImage(lc, 0, 0);
    }
    const box = computeContentBBox(
      cx.getImageData(0, 0, comp.width, comp.height).data,
      comp.width,
      comp.height,
      1
    );
    if (!box) return onShowToast('El lienzo está vacío');

    for (const l of updated.layers) {
      if (l.isGroup) continue;
      const lc = layerCanvasesRef.current[l.id];
      if (!lc) continue;
      const trimmed = document.createElement('canvas');
      trimmed.width = box.w;
      trimmed.height = box.h;
      const tx = trimmed.getContext('2d')!;
      tx.imageSmoothingEnabled = updated.renderMode === 'hd';
      tx.drawImage(lc, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
      layerCanvasesRef.current[l.id] = trimmed;
    }

    const nextFrames = [];
    for (let fi = 0; fi < updated.frames.length; fi++) {
      const fr = updated.frames[fi];
      const ld: Record<string, string | null> = {};
      if (fi === activeFrameIndex) {
        for (const l of updated.layers) {
          if (!l.isGroup && layerCanvasesRef.current[l.id]) {
            ld[l.id] = layerCanvasesRef.current[l.id].toDataURL('image/png');
          }
        }
      } else {
        for (const l of updated.layers) {
          if (l.isGroup) continue;
          const url = fr.layerData[l.id];
          if (!url) {
            ld[l.id] = null;
            continue;
          }
          const im = await loadImageAsync(url);
          const trimmed = document.createElement('canvas');
          trimmed.width = box.w;
          trimmed.height = box.h;
          const tx = trimmed.getContext('2d')!;
          tx.imageSmoothingEnabled = updated.renderMode === 'hd';
          tx.drawImage(im, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
          ld[l.id] = trimmed.toDataURL('image/png');
        }
      }
      nextFrames.push({ ...fr, layerData: ld });
    }

    const nextOrigW = Math.max(1, Math.round(box.w * (updated.origW / Math.max(1, updated.width))));
    const nextOrigH = Math.max(1, Math.round(box.h * (updated.origH / Math.max(1, updated.height))));

    const croppedProj: Project = {
      ...updated,
      origW: nextOrigW,
      origH: nextOrigH,
      width: box.w,
      height: box.h,
      frames: nextFrames,
    };
    previewCanvasRef.current.width = box.w;
    previewCanvasRef.current.height = box.h;
    onUpdateProject(croppedProj);
    fitCanvasToScreen();
    refreshLayerThumbnails();
    refreshFrameThumbnails(croppedProj);
    onShowToast(`Recortado a ${formatDimensionsPair(nextOrigW, nextOrigH)}px`);
  };

  const handleResizeCanvas = async (nw: number, nh: number) => {
    const updated = commitFrameToProject();
    const { width: tw, height: th } = computeSafeWorkingDimensions(nw, nh, updated.renderMode);

    const nextFrames = [];
    for (const fr of updated.frames) {
      const ld: Record<string, string | null> = {};
      for (const l of updated.layers) {
        if (l.isGroup) continue;
        const url = fr.layerData[l.id];
        if (!url) {
          ld[l.id] = null;
          continue;
        }
        const im = await loadImageAsync(url);
        const c = document.createElement('canvas');
        c.width = tw;
        c.height = th;
        const ctx = c.getContext('2d')!;
        ctx.imageSmoothingEnabled = updated.renderMode === 'hd';
        ctx.drawImage(im, 0, 0, tw, th);
        ld[l.id] = c.toDataURL('image/png');
      }
      nextFrames.push({ ...fr, layerData: ld });
    }

    const nextProj: Project = {
      ...updated,
      origW: nw,
      origH: nh,
      width: tw,
      height: th,
      frames: nextFrames,
    };
    previewCanvasRef.current.width = tw;
    previewCanvasRef.current.height = th;
    onUpdateProject(nextProj);
    loadFrameCanvases(nextProj, activeFrameIndex, () => {
      fitCanvasToScreen();
      refreshFrameThumbnails(nextProj);
    });
    onShowToast(`Redimensionado a ${formatDimensionsPair(nw, nh)}`);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && k === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && k === 't') {
        e.preventDefault();
        startTransformTool();
      } else if (k === 'b') setCurrentTool('brush');
      else if (k === 'e') setCurrentTool('eraser');
      else if (k === 'g') setCurrentTool('bucket');
      else if (k === 'o') {
        setLightConfig((prev) => ({
          ...prev,
          x: Math.round(projectRef.current.width * 0.22),
          y: Math.round(projectRef.current.height * 0.18),
        }));
        setCurrentTool('light');
      }
      else if (k === 'i') setCurrentTool('eyedropper');
      else if (k === 'm') setCurrentTool('select');
      else if (k === 'l') setCurrentTool('lasso');
      else if (k === 'w') setCurrentTool('wand');
      else if (k === 'h') setCurrentTool('hand');
      else if (k === 'v') {
        setMirrorView((v) => !v);
        markDirty();
      } else if (k === 'f') fitCanvasToScreen();
      else if (k === 'x') {
        const tmp = primaryColor;
        setPrimaryColor(secondaryColor);
        setSecondaryColor(tmp);
      } else if (k === '[') setBrushSize((s) => stepBrushSize(s, -1));
      else if (k === ']') setBrushSize((s) => stepBrushSize(s, 1));
      else if (e.key === 'Escape') {
        if (headerMoreOpen) {
          setHeaderMoreOpen(false);
        } else if (kfCutoutModeRef.current) {
          exitCutoutToKeyframeMode();
        } else if (currentTool === 'light') {
          setCurrentTool('brush');
        } else if (transformStateRef.current) {
          cancelTransform();
        } else if (selectionRectRef.current || lassoPtsRef.current.length > 0) {
          selectionRectRef.current = null;
          lassoPtsRef.current = [];
          setSelectionRectUi(null);
          markDirty();
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    cancelTransform,
    currentTool,
    exitCutoutToKeyframeMode,
    fitCanvasToScreen,
    handleRedo,
    handleUndo,
    headerMoreOpen,
    markDirty,
    primaryColor,
    secondaryColor,
    startTransformTool,
  ]);

  const activeBrushName = useMemo(
    () => BRUSHES.find((b) => b.id === currentBrush)?.name || 'Pincel',
    [currentBrush]
  );

  const activeToolName = useMemo(
    () => TOOLS.find((t) => t.id === currentTool)?.name || 'Herramienta',
    [currentTool]
  );

  // Shared Layer & Color Inspector Handlers (used by both desktop sidebar and mobile drawer)
  const handleToggleLayerVisibility = (i: number) => {
    const layers = project.layers.map((l, idx) =>
      idx === i ? { ...l, visible: !l.visible } : l
    );
    onUpdateProject({ ...project, layers });
    markDirty();
  };

  const handleSoloLayer = (i: number) => {
    const onlyThisVisible = project.layers.every((l, idx) =>
      l.isGroup ? true : idx === i ? l.visible : !l.visible
    );
    const layers = project.layers.map((l, idx) =>
      l.isGroup ? l : { ...l, visible: onlyThisVisible ? true : idx === i }
    );
    onUpdateProject({ ...project, layers });
    markDirty();
  };

  const handleToggleLayerLock = (i: number) => {
    const layers = project.layers.map((l, idx) =>
      idx === i ? { ...l, locked: !l.locked } : l
    );
    onUpdateProject({ ...project, layers });
  };

  const handleToggleAllowDraw = (i: number) => {
    const target = project.layers[i];
    if (!target || target.isGroup) return;
    const nextAllow = target.allowDraw === false ? true : false;
    const layers = project.layers.map((l, idx) =>
      idx === i ? { ...l, allowDraw: nextAllow } : l
    );
    onUpdateProject({ ...project, layers });
    onShowToast(
      nextAllow
        ? `Dibujo permitido en "${target.name}"`
        : `Dibujo bloqueado en "${target.name}" (solo mover/animar)`
    );
  };

  const updateActiveLightConfig = (updater: (prev: LightConfig) => LightConfig) => {
    const next = updater(lightConfigRef.current);
    lightConfigRef.current = next;
    setLightConfig(next);
    const curProj = projectRef.current;
    const curLayer = curProj.layers[activeLayerIdxRef.current];
    if (curLayer && curLayer.lightConfig) {
      const layers = curProj.layers.map((l, idx) =>
        idx === activeLayerIdxRef.current ? { ...l, lightConfig: { ...next } } : l
      );
      const updatedProj = { ...curProj, layers };
      projectRef.current = updatedProj;
      onUpdateProject(updatedProj);
    }
    markDirty();
  };

  const handleToggleReceiveLight = (i: number) => {
    const curProj = projectRef.current;
    const target = curProj.layers[i];
    if (!target || target.isGroup || target.lightConfig) return;
    const nextReceive = target.receiveLight === false ? true : false;
    const layers = curProj.layers.map((l, idx) =>
      idx === i ? { ...l, receiveLight: nextReceive } : l
    );
    const updatedProj = { ...curProj, layers };
    projectRef.current = updatedProj;
    onUpdateProject(updatedProj);
    markDirty();
    const hasLightLayer = layers.some((l) => Boolean(l.lightConfig) && l.visible);
    if (nextReceive && !hasLightLayer && currentTool !== 'light') {
      onShowToast(`Luz encendida en "${target.name}" · Pulsa Luz (O) o + Capa de Luz para verla`);
    } else {
      onShowToast(
        nextReceive
          ? `Luz encendida en "${target.name}"`
          : `Luz apagada en "${target.name}" (no interactúa)`
      );
    }
  };

  const handleToggleLayerCollapse = (i: number) => {
    const layers = project.layers.map((l, idx) =>
      idx === i ? { ...l, collapsed: !l.collapsed } : l
    );
    onUpdateProject({ ...project, layers });
  };

  const handleToggleAlphaLock = () => {
    const layers = project.layers.map((l, idx) =>
      idx === activeLayerIndex ? { ...l, alphaLock: !l.alphaLock } : l
    );
    onUpdateProject({ ...project, layers });
  };

  const handleToggleClipMask = () => {
    if (activeLayerIndex === 0) return onShowToast('La capa base no puede recortarse');
    const layers = project.layers.map((l, idx) =>
      idx === activeLayerIndex ? { ...l, clipped: !l.clipped } : l
    );
    onUpdateProject({ ...project, layers });
    markDirty();
  };

  const handleRenameLayer = (i: number, name: string) => {
    const layers = project.layers.map((l, idx) => (idx === i ? { ...l, name } : l));
    onUpdateProject({ ...project, layers });
  };

  const handleSetLayerOpacity = (op: number) => {
    const layers = project.layers.map((l, idx) =>
      idx === activeLayerIndex ? { ...l, opacity: op } : l
    );
    onUpdateProject({ ...project, layers });
    markDirty();
  };

  const handleSetLayerBlend = (blend: BlendMode) => {
    const layers = project.layers.map((l, idx) =>
      idx === activeLayerIndex ? { ...l, blend } : l
    );
    onUpdateProject({ ...project, layers });
    markDirty();
  };

  const handleUpdateLayerEffects = (effects: LayerEffects) => {
    const layers = project.layers.map((l, idx) =>
      idx === activeLayerIndex ? { ...l, effects } : l
    );
    onUpdateProject({ ...project, layers });
    markDirty();
  };

  const handleCopyLayerEffects = () => {
    const fx = project.layers[activeLayerIndex]?.effects;
    if (fx) {
      setCopiedEffects(JSON.parse(JSON.stringify(fx)));
      onShowToast('Efectos FX copiados');
    }
  };

  const handlePasteLayerEffects = () => {
    if (!copiedEffects) return;
    const layers = project.layers.map((l, idx) =>
      idx === activeLayerIndex
        ? { ...l, effects: JSON.parse(JSON.stringify(copiedEffects)) }
        : l
    );
    onUpdateProject({ ...project, layers });
    markDirty();
    onShowToast('Efectos FX pegados');
  };

  const handleClearLayerEffects = () => {
    const layers = project.layers.map((l, idx) =>
      idx === activeLayerIndex ? { ...l, effects: createDefaultLayerEffects() } : l
    );
    onUpdateProject({ ...project, layers });
    markDirty();
    onShowToast('Efectos FX eliminados');
  };

  const handleImportImageLayer = (file: File) => {
    const r = new FileReader();
    r.onload = (ev) => {
      const im = new Image();
      im.onload = () => {
        const updated = commitFrameToProject();
        const id = 'layer_' + Date.now();
        const c = document.createElement('canvas');
        c.width = updated.width;
        c.height = updated.height;
        const sc = Math.min(c.width / im.width, c.height / im.height);
        c.getContext('2d')!.drawImage(
          im,
          (c.width - im.width * sc) / 2,
          (c.height - im.height * sc) / 2,
          im.width * sc,
          im.height * sc
        );
        layerCanvasesRef.current[id] = c;
        const u = c.toDataURL('image/png');
        const newLayer: Layer = {
          id,
          name: file.name.slice(0, 20),
          visible: true,
          opacity: 1,
          blend: 'source-over',
          locked: false,
          alphaLock: false,
          clipped: false,
          effects: createDefaultLayerEffects(),
        };
        const layers = [...updated.layers, newLayer];
        const frames = updated.frames.map((fr, fi) => ({
          ...fr,
          layerData: {
            ...fr.layerData,
            [id]: fi === activeFrameIndex ? u : null,
          },
        }));
        onUpdateProject({ ...updated, layers, frames });
        setActiveLayerIndex(layers.length - 1);
        refreshLayerThumbnails();
        markDirty();
      };
      im.src = String(ev.target?.result || '');
    };
    r.readAsDataURL(file);
  };

  const handleApplyQuickTransform = (
    type: 'flipH' | 'flipV' | 'rot90' | 'gray' | 'invert' | 'sharpen'
  ) => {
    const l = project.layers[activeLayerIndex];
    if (!l || l.isGroup || l.locked) return onShowToast('Capa bloqueada');
    const c = layerCanvasesRef.current[l.id];
    if (!c) return;
    pushUndo(type);
    const ctx = c.getContext('2d')!;
    const tmp = document.createElement('canvas');
    tmp.width = c.width;
    tmp.height = c.height;
    tmp.getContext('2d')!.drawImage(c, 0, 0);

    if (type === 'flipH') {
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.save();
      ctx.translate(c.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(tmp, 0, 0);
      ctx.restore();
    } else if (type === 'flipV') {
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.save();
      ctx.translate(0, c.height);
      ctx.scale(1, -1);
      ctx.drawImage(tmp, 0, 0);
      ctx.restore();
    } else if (type === 'rot90') {
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.save();
      ctx.translate(c.width / 2, c.height / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(tmp, -c.width / 2, -c.height / 2);
      ctx.restore();
    } else if (type === 'sharpen') {
      applySharpenFilter(c);
    } else {
      const img = ctx.getImageData(0, 0, c.width, c.height);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        if (type === 'gray') {
          const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          d[i] = d[i + 1] = d[i + 2] = g;
        } else {
          d[i] = 255 - d[i];
          d[i + 1] = 255 - d[i + 1];
          d[i + 2] = 255 - d[i + 2];
        }
      }
      ctx.putImageData(img, 0, 0);
    }
    markDirty();
    commitFrameToProject();
  };

  const handlePreviewLiveFilter = ({
    bright,
    contrast,
    hue,
    sat,
    blur,
  }: {
    bright: number;
    contrast: number;
    hue: number;
    sat: number;
    blur: number;
  }) => {
    const l = project.layers[activeLayerIndex];
    if (!l || l.isGroup || l.locked) return;
    const c = layerCanvasesRef.current[l.id];
    if (!c) return;
    if (!filterSnapshotRef.current) {
      const snap = document.createElement('canvas');
      snap.width = c.width;
      snap.height = c.height;
      snap.getContext('2d')!.drawImage(c, 0, 0);
      filterSnapshotRef.current = snap;
    }
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.filter = `brightness(${bright}%) contrast(${contrast}%) hue-rotate(${hue}deg) saturate(${sat}%) blur(${blur}px)`;
    ctx.drawImage(filterSnapshotRef.current, 0, 0);
    ctx.restore();
    markDirty();
  };

  const handleApplyLiveFilter = () => {
    const l = project.layers[activeLayerIndex];
    if (!l || !filterSnapshotRef.current) return;
    const c = layerCanvasesRef.current[l.id];
    if (!c) return;
    const cur = document.createElement('canvas');
    cur.width = c.width;
    cur.height = c.height;
    cur.getContext('2d')!.drawImage(c, 0, 0);

    c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    c.getContext('2d')!.drawImage(filterSnapshotRef.current, 0, 0);
    pushUndo('Ajustes de color');
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    c.getContext('2d')!.drawImage(cur, 0, 0);
    filterSnapshotRef.current = null;
    markDirty();
    commitFrameToProject();
    onShowToast('Ajustes aplicados');
  };

  const handleCancelLiveFilter = () => {
    const l = project.layers[activeLayerIndex];
    if (filterSnapshotRef.current && l && layerCanvasesRef.current[l.id]) {
      const c = layerCanvasesRef.current[l.id];
      c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
      c.getContext('2d')!.drawImage(filterSnapshotRef.current, 0, 0);
      markDirty();
    }
    filterSnapshotRef.current = null;
  };

  const handleSelectLayer = (idx: number) => {
    if (idx !== activeLayerIndex && filterSnapshotRef.current) {
      handleCancelLiveFilter();
    }
    setActiveLayerIndex(idx);
    const clickedLayer = projectRef.current.layers[idx];
    if (clickedLayer && clickedLayer.lightConfig) {
      const cfgCopy = { ...clickedLayer.lightConfig };
      lightConfigRef.current = cfgCopy;
      setLightConfig(cfgCopy);
      setCurrentTool('light');
    }
  };

  const handleToggleRenderMode = () => {
    const nextMode = project.renderMode === 'pixel' ? 'hd' : 'pixel';
    onUpdateProject({ ...project, renderMode: nextMode });
    if (nextMode === 'pixel') {
      setSmoothStrokes(false);
    } else {
      setSmoothStrokes(true);
    }
    markDirty();
    onShowToast(
      nextMode === 'pixel'
        ? 'Cambiado a Apartado Pixel Art (1–100K)'
        : 'Cambiado a Apartado Normal HD'
    );
  };

  const handleApplySpecialFilter = (
    type: 'posterize' | 'grain' | 'chromatic' | 'pixelate' | 'vignette' | 'duotone' | 'despeckle' | 'quantize',
    param: number
  ) => {
    const l = project.layers[activeLayerIndex];
    if (!l || l.isGroup || l.locked) return onShowToast('Capa bloqueada');
    const c = layerCanvasesRef.current[l.id];
    if (!c) return;
    pushUndo(type);
    if (type === 'posterize') applyPosterize(c, param);
    else if (type === 'grain') applyFilmGrain(c, param);
    else if (type === 'chromatic') applyChromaticAberration(c, param);
    else if (type === 'pixelate') applyPixelateFilter(c, param);
    else {
      const ctx = c.getContext('2d');
      if (ctx) {
        const img = ctx.getImageData(0, 0, c.width, c.height);
        if (type === 'vignette') {
          applyVignetteRGBA(img.data, c.width, c.height, param / 100);
          ctx.putImageData(img, 0, 0);
          markDirty();
          commitFrameToProject();
          return onShowToast('Viñeta aplicada');
        }
        if (type === 'duotone') {
          const dRgb = hexToRgb(primaryColor);
          const lRgb = hexToRgb(secondaryColor);
          applyDuotoneRGBA(
            img.data,
            c.width,
            c.height,
            [dRgb.r, dRgb.g, dRgb.b],
            [lRgb.r, lRgb.g, lRgb.b],
            param / 100
          );
          ctx.putImageData(img, 0, 0);
          markDirty();
          commitFrameToProject();
          return onShowToast('Duotono aplicado');
        }
        if (type === 'despeckle') {
          const removed = despeckleOrphansRGBA(img.data, c.width, c.height, param || 16);
          ctx.putImageData(img, 0, 0);
          markDirty();
          commitFrameToProject();
          return onShowToast(`Huérfanos limpiados: ${removed} px`);
        }
        if (type === 'quantize') {
          const count = quantizePaletteRGBA(img.data, c.width, c.height, param);
          ctx.putImageData(img, 0, 0);
          markDirty();
          commitFrameToProject();
          return onShowToast(`Paleta reducida a ${count} colores`);
        }
      }
    }
    markDirty();
    commitFrameToProject();
    onShowToast('Filtro aplicado');
  };

  const handleChangePrimaryColor = (hex: string, commit?: boolean) => {
    setPrimaryColor(hex);
    if (commit) onAddRecentColor(hex);
  };

  const handleSwapPrimarySecondaryColors = () => {
    const tmp = primaryColor;
    setPrimaryColor(secondaryColor);
    setSecondaryColor(tmp);
  };

  const handleAddColorToPaletteWithToast = (hex: string) => {
    onAddPaletteColor(hex);
    onShowToast('Color guardado en paleta');
  };

  const handleExtractPaletteFromImage = (file: File) => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      const maxDim = 96;
      const scale = Math.min(1, maxDim / Math.max(im.width, im.height));
      c.width = Math.max(1, Math.round(im.width * scale));
      c.height = Math.max(1, Math.round(im.height * scale));
      const ctx = c.getContext('2d')!;
      ctx.drawImage(im, 0, 0, c.width, c.height);
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      const colors = extractDominantPalette(data, 12, 26);
      colors.forEach((hex) => onAddPaletteColor(hex));
      if (onSavePaletteCollection && colors.length > 0) {
        const cleanName = file.name.replace(/\.[^/.]+$/, '').slice(0, 22) || 'Imagen';
        onSavePaletteCollection(`Img · ${cleanName}`, colors);
      }
      onShowToast(`Paleta de ${colors.length} colores creada y guardada`);
    };
    im.src = URL.createObjectURL(file);
  };

  const handleOpenStats = async () => {
    const updated = commitFrameToProject();
    const comp = await renderCompositeProjectFrame(updated, activeFrameIndex, 1, {
      includeBg: false,
    });
    const d = comp.getContext('2d')!.getImageData(0, 0, comp.width, comp.height).data;
    const cnt = new Map<string, number>();
    let op = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 16) continue;
      op++;
      const h = rgbToHex(d[i], d[i + 1], d[i + 2]);
      cnt.set(h, (cnt.get(h) || 0) + 1);
    }
    setStatsData({
      colors: cnt.size,
      pixels: op,
      topColors: Array.from(cnt.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12)
        .map(([h]) => h),
    });
    setStatsOpen(true);
  };

  return (
    <div className="flex h-full w-full flex-col bg-[var(--studio-bg)] select-none">
      {/* TOP HEADER BAR */}
      <header
        className={`relative z-40 flex shrink-0 items-center justify-between gap-2 border-b px-2.5 sm:px-4 ${
          isMobileUI
            ? 'border-white/10 bg-[var(--studio-panel)]/95 py-1.5 backdrop-blur-xl'
            : 'border-white/[0.07] bg-[var(--studio-panel)]/95 py-2.5 backdrop-blur-xl'
        }`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
          <button
            type="button"
            onClick={async () => {
              if (transformStateRef.current) commitTransform();
              const updated = commitFrameToProject();
              const thumb = (
                await renderCompositeProjectFrame(updated, 0, 1, { maxDim: 400 })
              ).toDataURL('image/png');
              onReturnToGallery(thumb);
            }}
            aria-label="Volver a Galería"
            className="flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 sm:px-2.5 py-1.5 text-xs font-semibold text-gray-200 hover:bg-[var(--studio-hover)] shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {!isMobileUI && <span className="hidden sm:inline">Galería</span>}
          </button>

          {renamingTitle ? (
            <input
              type="text"
              autoFocus
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => {
                if (titleDraft.trim()) onUpdateProject({ ...project, name: titleDraft.trim() });
                setRenamingTitle(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (titleDraft.trim()) onUpdateProject({ ...project, name: titleDraft.trim() });
                  setRenamingTitle(false);
                }
              }}
              className="w-32 sm:w-40 rounded border border-[var(--studio-accent)] bg-[var(--studio-bg)] px-2 py-1 text-xs font-bold text-white outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setTitleDraft(project.name);
                setRenamingTitle(true);
              }}
              className="hidden sm:block min-w-0 text-left"
              title="Clic para renombrar"
            >
              <div
                className={`truncate text-xs font-bold text-white ${
                  isMobileUI ? 'max-w-[84px]' : 'max-w-[116px] sm:max-w-[220px]'
                }`}
              >
                {project.name}
              </div>
              <div
                className={`truncate whitespace-nowrap font-mono text-[10px] text-[var(--studio-muted)] ${
                  isMobileUI ? 'max-w-[84px]' : 'max-w-[116px] sm:max-w-none'
                }`}
              >
                {formatDimensionsPair(project.origW, project.origH)}
                {!isMobileUI && <span className="hidden sm:inline"> · v0.83</span>}
              </div>
            </button>
          )}

          {isKeyframeMode ? (
            !isMobileUI && (
              <span className="hidden md:inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-300 whitespace-nowrap shrink-0">
                <Clapperboard className="h-3 w-3" />
                Keyframes
              </span>
            )
          ) : (
            !isMobileUI && (
            <button
              type="button"
              onClick={handleToggleRenderMode}
              title="Cambiar entre Apartado Pixel Art (1–100K) y Normal HD"
              aria-label={`Modo actual: ${project.renderMode === 'pixel' ? 'Pixel Art' : 'Normal HD'}`}
              className={`hidden md:inline-flex items-center rounded-md border px-2 py-1 text-[10px] font-bold whitespace-nowrap shrink-0 transition ${
                project.renderMode === 'pixel'
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                  : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
              }`}
            >
              {project.renderMode === 'pixel' ? 'Pixel Art' : 'Normal HD'}
            </button>
            )
          )}
        </div>

        {/* Center Undo/Redo & Canvas Assists */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto sm:overflow-visible min-w-0">
          <button
            type="button"
            onClick={handleUndo}
            aria-label="Deshacer"
            title="Deshacer (Ctrl+Z)"
            className="rounded-lg border border-white/[0.08] bg-white/[0.04] p-1.5 text-gray-200 transition hover:bg-white/[0.08] shrink-0"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            aria-label="Rehacer"
            title="Rehacer (Ctrl+Y)"
            className="rounded-lg border border-white/[0.08] bg-white/[0.04] p-1.5 text-gray-200 transition hover:bg-white/[0.08] shrink-0"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              const modes: SymmetryMode[] = ['OFF', 'X', 'Y', 'XY', 'RAD4', 'RAD6', 'RAD8'];
              const next = modes[(modes.indexOf(symmetryMode) + 1) % modes.length];
              setSymmetryMode(next);
              markDirty();
            }}
            className={`rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-semibold whitespace-nowrap shrink-0 transition ${
              symmetryMode !== 'OFF'
                ? 'border-[var(--studio-accent)]/70 bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                : 'border-white/[0.08] bg-white/[0.04] text-gray-200 hover:bg-white/[0.08]'
            }`}
          >
            {isMobileUI ? (
              'Sim: '
            ) : (
              <>
                <span className="hidden sm:inline">Simetría: </span>
                <span className="sm:hidden">Sim: </span>
              </>
            )}
            {symmetryMode}
          </button>

          {!isMobileUI && (
            <div className="relative flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setHeaderMoreOpen((v) => !v)}
                aria-label="Más opciones de vista"
                title="Mosaico, Tercios, Perspectiva, Referencia, Estadísticas y Atajos"
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
                  headerMoreOpen
                    ? 'border-[var(--studio-accent)]/60 bg-[var(--studio-accent)]/15 text-white'
                    : 'border-white/[0.08] bg-white/[0.04] text-gray-300 hover:text-white'
                }`}
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Vista</span>
              </button>

              {headerMoreOpen && (
                <>
                  {createPortal(
                    <div
                      className="fixed inset-0 z-[35]"
                      onClick={() => setHeaderMoreOpen(false)}
                    />,
                    document.body
                  )}
                  <div className="studio-scroll absolute right-0 top-10 z-[60] flex max-h-[75dvh] w-60 flex-col gap-1 overflow-y-auto rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)]/98 p-2 shadow-2xl backdrop-blur-xl">
                    <div className="px-2 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--studio-muted)]">
                      Lienzo y guías
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowPixelGrid((g) => !g);
                        markDirty();
                      }}
                      className={`flex items-center justify-between rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                        showPixelGrid ? 'bg-[var(--studio-accent)]/20 text-[var(--studio-text)]' : 'text-[var(--studio-muted)] hover:bg-[var(--studio-hover)] hover:text-[var(--studio-text)]'
                      }`}
                    >
                      <span>Rejilla de píxeles</span>
                      <span className="font-mono text-[10px]">{showPixelGrid ? 'ON' : 'OFF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMirrorView((m) => !m);
                        markDirty();
                      }}
                      className={`flex items-center justify-between rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                        mirrorView ? 'bg-amber-400/20 text-amber-200' : 'text-[var(--studio-muted)] hover:bg-[var(--studio-hover)] hover:text-[var(--studio-text)]'
                      }`}
                    >
                      <span>Espejo horizontal (V)</span>
                      <span className="font-mono text-[10px]">{mirrorView ? 'ON' : 'OFF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTileMode((t) => !t);
                        markDirty();
                      }}
                      className={`flex items-center justify-between rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                        tileMode ? 'bg-[var(--studio-accent)]/20 text-[var(--studio-text)]' : 'text-[var(--studio-muted)] hover:bg-[var(--studio-hover)] hover:text-[var(--studio-text)]'
                      }`}
                    >
                      <span>Mosaico 3×3</span>
                      <span className="font-mono text-[10px]">{tileMode ? 'ON' : 'OFF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowThirds((t) => !t);
                        markDirty();
                      }}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                        showThirds ? 'bg-[var(--studio-accent)]/20 text-white' : 'text-gray-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span>Guías de Tercios</span>
                      <span className="font-mono text-[10px]">{showThirds ? 'ON' : 'OFF'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-perspective-mode"
                      onClick={() => {
                        setPerspectiveMode((p) => ((p + 1) % 4) as 0 | 1 | 2 | 3);
                        markDirty();
                      }}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                        perspectiveMode > 0 ? 'bg-amber-400/20 text-amber-200' : 'text-gray-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span>Perspectiva</span>
                      <span className="font-mono text-[10px]">
                        {perspectiveMode > 0 ? `${perspectiveMode}P` : 'OFF'}
                      </span>
                    </button>
                    {perspectiveMode > 0 && (
                      <button
                        type="button"
                        data-testid="btn-snap-perspective"
                        onClick={() => setSnapToPerspective((v) => !v)}
                        className={`flex items-center justify-between rounded-xl px-3 py-1.5 text-[11px] font-medium transition ${
                          snapToPerspective ? 'bg-amber-400/15 text-amber-200' : 'text-gray-400 hover:bg-white/[0.06]'
                        }`}
                      >
                        <span>Imán Perspectiva</span>
                        <span className="font-mono text-[10px]">{snapToPerspective ? 'ON' : 'OFF'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="btn-sym-axis"
                      onClick={() => {
                        setSymAxisEnabled((v) => !v);
                        markDirty();
                      }}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                        symAxisEnabled ? 'bg-emerald-500/20 text-emerald-200' : 'text-gray-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span>Eje Espejo Rotable</span>
                      <span className="font-mono text-[10px]">{symAxisEnabled ? `${symAxisAngle}°` : 'OFF'}</span>
                    </button>
                    {symAxisEnabled && (
                      <label className="flex items-center gap-2 px-3 py-1 text-[10px] text-emerald-200">
                        <span className="w-10 shrink-0 font-mono">{symAxisAngle}°</span>
                        <input
                          type="range"
                          min={0}
                          max={180}
                          value={symAxisAngle}
                          onChange={(e) => {
                            setSymAxisAngle(parseInt(e.target.value, 10));
                            markDirty();
                          }}
                          className="w-full"
                        />
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowMiniPreview((v) => !v);
                        setHeaderMoreOpen(false);
                      }}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                        showMiniPreview ? 'bg-[var(--studio-accent)]/20 text-white' : 'text-gray-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span>Miniatura 1:1 en vivo</span>
                      <span className="font-mono text-[10px]">{showMiniPreview ? 'ON' : 'OFF'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-menu-toggle-brush-studio"
                      onClick={() => {
                        toggleBrushStudioOpen();
                        setHeaderMoreOpen(false);
                      }}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                        brushStudioOpen
                          ? 'bg-[var(--studio-accent)]/20 text-white'
                          : 'text-gray-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span>Estudio de Pinceles</span>
                      <span className="font-mono text-[10px]">
                        {brushStudioOpen ? 'ON' : 'OFF'}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-toggle-quick-strip"
                      onClick={() => {
                        setShowQuickBrushStrip((v) => {
                          const next = !v;
                          try {
                            localStorage.setItem('pixelanim_quick_strip', next ? '1' : '0');
                          } catch {
                            // ignore storage errors
                          }
                          return next;
                        });
                        setHeaderMoreOpen(false);
                      }}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                        showQuickBrushStrip
                          ? 'bg-[var(--studio-accent)]/20 text-white'
                          : 'text-gray-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span>Barra rápida lateral</span>
                      <span className="font-mono text-[10px]">
                        {showQuickBrushStrip ? 'ON' : 'OFF'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleToggleLeftHanded();
                        setHeaderMoreOpen(false);
                      }}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                        leftHandedMode ? 'bg-amber-400/20 text-amber-200' : 'text-gray-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span>Modo Zurdo</span>
                      <span className="font-mono text-[10px]">{leftHandedMode ? 'ON' : 'OFF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCleanMode((v) => !v);
                        setHeaderMoreOpen(false);
                      }}
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-gray-300 hover:bg-white/[0.06]"
                    >
                      <span>Pantalla Limpia</span>
                      <span className="font-mono text-[10px]">{cleanMode ? 'ON' : 'OFF'}</span>
                    </button>
                    <div className="my-1 border-t border-white/[0.07]" />
                    <label className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-gray-300 hover:bg-white/[0.06] hover:text-white">
                      <ImageIcon className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                      <span>Cargar Referencia</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) {
                            setRefImgSrc(URL.createObjectURL(f));
                            setHeaderMoreOpen(false);
                          }
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      data-testid="btn-menu-extras-tools"
                      onClick={() => {
                        setHeaderMoreOpen(false);
                        setActiveToolSection('extras');
                      }}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-gray-300 hover:bg-white/[0.06] hover:text-white"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                      <span>Referencia, Zen y Timelapse</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHeaderMoreOpen(false);
                        handleOpenStats();
                      }}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-gray-300 hover:bg-white/[0.06] hover:text-white"
                    >
                      <BarChart3 className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                      <span>Estadísticas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHeaderMoreOpen(false);
                        setShortcutsOpen(true);
                      }}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-gray-300 hover:bg-white/[0.06] hover:text-white"
                    >
                      <HelpCircle className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                      <span>Controles y Atajos</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className={`flex items-center shrink-0 ${isMobileUI ? 'gap-1' : 'gap-1 sm:gap-2'}`}>
          <button
            type="button"
            onClick={() => setBgModalOpen(true)}
            title={`Fondo: ${bgDisplayName(project.background)}`}
            className={`flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] py-1.5 text-xs font-medium text-gray-200 transition hover:bg-white/[0.08] ${
              isMobileUI ? 'px-1.5' : 'px-2.5'
            }`}
          >
            <span
              className={`h-3.5 w-3.5 rounded border border-white/25 ${
                project.background.type === 'transparent' ? 'checker-bg' : ''
              }`}
              style={
                project.background.type === 'solid'
                  ? { backgroundColor: project.background.color }
                  : project.background.type === 'gradient'
                    ? {
                        background: `linear-gradient(${project.background.angle}deg, ${project.background.color}, ${project.background.color2})`,
                      }
                    : project.background.type === 'paper'
                      ? {
                          background: getPaperSheetMeta(project.background.paperStyle).previewBg,
                          backgroundColor: project.background.color,
                        }
                      : undefined
              }
            />
            {!isMobileUI && (
              <span className="hidden lg:inline">{bgDisplayName(project.background)}</span>
            )}
          </button>

          {!isMobileUI && (
            <button
              type="button"
              onClick={() => toggleBrushStudioOpen()}
              data-testid="btn-toggle-brush-studio"
              title={brushStudioOpen ? 'Ocultar Estudio de Pinceles' : 'Mostrar Estudio de Pinceles'}
              aria-label="Estudio de Pinceles"
              className={`hidden lg:inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
                brushStudioOpen
                  ? 'border-[var(--studio-accent)]/60 bg-[var(--studio-accent)]/15 text-white'
                  : 'border-white/[0.08] bg-white/[0.04] text-gray-300 hover:text-white'
              }`}
            >
              <Brush className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Pinceles</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setCleanMode((v) => !v)}
            data-testid="btn-clean-mode"
            title={cleanMode ? 'Mostrar paneles' : 'Modo pantalla limpia'}
            aria-label="Modo pantalla limpia"
            className={`rounded-lg border p-1.5 transition ${
              cleanMode
                ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                : 'border-white/[0.08] bg-white/[0.04] text-gray-300 hover:text-white'
            }`}
          >
            {cleanMode ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setTimelineVisible((v) => !v)}
            title="Mostrar / ocultar línea de tiempo"
            aria-label="Línea de tiempo"
            className={`rounded-lg border p-1.5 transition ${
              timelineVisible
                ? 'border-[var(--studio-accent)]/60 bg-[var(--studio-accent)]/15 text-white'
                : 'border-white/[0.08] bg-white/[0.04] text-gray-300 hover:text-white'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
          </button>

          {!isMobileUI && !isKeyframeMode && (
            <button
              type="button"
              onClick={enterCutoutToKeyframeMode}
              title="Recortar cualquier dibujo con trazo auto-ajustado y enviarlo a un proyecto Keyframe"
              aria-label="Exportar a Keyframe"
              className={`hidden sm:flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                kfCutoutMode
                  ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                  : 'border-amber-400/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
              }`}
            >
              <Scissors className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">A Keyframe</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              commitFrameToProject();
              setExportModalOpen(true);
            }}
            aria-label="Exportar"
            className={`flex items-center gap-1 rounded-lg bg-[var(--studio-accent)] py-1.5 text-xs font-bold text-[var(--studio-accent-fg)] hover:brightness-110 whitespace-nowrap ${
              isMobileUI ? 'px-2' : 'px-2 sm:px-3'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            {!isMobileUI && <span className="hidden sm:inline">Exportar</span>}
          </button>
        </div>
      </header>

      {/* MAIN 3-COLUMN WORKSPACE */}
      <div
        data-left-handed={leftHandedMode ? 'true' : 'false'}
        className={`relative flex min-h-0 flex-1 overflow-hidden ${
          leftHandedMode ? 'flex-row-reverse' : ''
        }`}
      >
        {/* LEFT TOOL RAIL */}
        <aside
          aria-label="Barra de herramientas"
          className={
            isMobileUI || cleanMode
              ? 'hidden'
              : `studio-scroll flex w-11 sm:w-12 shrink-0 flex-col items-center gap-1 overflow-y-auto bg-[var(--studio-panel)] py-1.5 sm:py-2 ${
                  leftHandedMode
                    ? 'border-l border-[var(--studio-border)]'
                    : 'border-r border-[var(--studio-border)]'
                }`
          }
        >
          {TOOLS.map((t) => {
            const isActive = currentTool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (t.id === 'transform') {
                    startTransformTool();
                    return;
                  }
                  if (transformStateRef.current) commitTransform();
                  setCurrentTool(t.id);
                }}
                aria-label={t.name}
                title={`${t.name}${t.shortcut ? ` (${t.shortcut})` : ''} — ${t.description}`}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition ${
                  isActive
                    ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                    : 'border-transparent text-gray-300 hover:bg-[var(--studio-surface)] hover:text-white'
                }`}
              >
                {TOOL_ICON_MAP[t.id] || <MousePointer className="h-4 w-4" />}
              </button>
            );
          })}

          <div className="my-1 w-6 border-t border-[var(--studio-border)]" />
          <button
            type="button"
            data-testid="btn-rail-draw-tools"
            onClick={() => setActiveToolSection('draw')}
            aria-label="Herramientas de Dibujo"
            title="Dibujo+: Licuar, Bézier, Clonar, Perspectiva, Reglas, Stylus y Creador de Pincel"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition ${
              liquifyActive || cloneStampActive || Boolean(adjBrushMode) || activeToolSection === 'draw'
                ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/20 text-[var(--studio-accent)]'
                : 'border-transparent text-gray-300 hover:bg-[var(--studio-surface)] hover:text-white'
            }`}
          >
            <Sparkles className="h-4 w-4" />
          </button>
          <button
            type="button"
            data-testid="btn-rail-pixel-tools"
            onClick={() => setActiveToolSection('pixel')}
            aria-label="Herramientas de Pixel Art"
            title="Pixel+: Tilemap 3×3, Subdivisión, Auto-Outline, Reemplazar Color, RotSprite y Auditor"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition ${
              tilemapPreview || activeToolSection === 'pixel'
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                : 'border-transparent text-gray-300 hover:bg-[var(--studio-surface)] hover:text-white'
            }`}
          >
            <Grid3X3 className="h-4 w-4" />
          </button>

          <div className="mt-auto flex flex-col items-center gap-1.5 pt-2 border-t border-[var(--studio-border)] w-full">
            <button
              type="button"
              onClick={() => {
                const tmp = primaryColor;
                setPrimaryColor(secondaryColor);
                setSecondaryColor(tmp);
              }}
              aria-label="Color activo (clic para intercambiar)"
              title="Color primario / secundario (X)"
              className="relative h-7 w-7"
            >
              <span
                className="absolute bottom-0 right-0 h-4 w-4 rounded-full border border-gray-900"
                style={{ backgroundColor: secondaryColor }}
              />
              <span
                className="absolute left-0 top-0 h-5 w-5 rounded-full border-2 border-white shadow"
                style={{ backgroundColor: primaryColor }}
              />
            </button>
          </div>
        </aside>

        {/* LEFT DOCKED BRUSH STUDIO (Desktop lg+, toggleable & floatable) */}
        <aside
          aria-label="Estudio de pinceles"
          data-testid="brush-studio-docked"
          className={`w-[288px] shrink-0 flex-col bg-[var(--studio-panel)] p-3.5 ${
            leftHandedMode ? 'border-l border-white/[0.07]' : 'border-r border-white/[0.07]'
          } ${
            isMobileUI || cleanMode || !brushStudioOpen || brushStudioMode !== 'docked'
              ? 'hidden'
              : 'hidden lg:flex'
          }`}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <h2 className="truncate text-xs font-bold text-white">Estudio de Pinceles</h2>
              <span className="shrink-0 font-mono text-[10px] text-[var(--studio-muted)]">
                {BRUSHES.length}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                data-testid="btn-float-brush-studio"
                onClick={() => setBrushStudioModePersist('floating')}
                title="Separar como ventana flotante"
                aria-label="Separar como ventana flotante"
                className="rounded-md p-1 text-[var(--studio-muted)] transition hover:bg-white/[0.08] hover:text-white"
              >
                <PictureInPicture2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                data-testid="btn-close-brush-studio"
                onClick={() => toggleBrushStudioOpen(false)}
                title="Ocultar Estudio de Pinceles"
                aria-label="Ocultar Estudio de Pinceles"
                className="rounded-md p-1 text-[var(--studio-muted)] transition hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <BrushStudioPanel
            renderMode={project.renderMode}
            currentTool={currentTool}
            currentBrush={currentBrush}
            favoriteBrushes={favoriteBrushes}
            brushSize={brushSize}
            brushOpacity={brushOpacity}
            brushSpacing={brushSpacing}
            stabilizer={stabilizerLevel}
            scatter={scatterLevel}
            bucketTolerance={bucketTolerance}
            smoothStrokes={smoothStrokes}
            shapeFilled={shapeFilled}
            onSelectBrush={(id) => {
              setCurrentBrush(id);
              setCurrentTool(isEraserBrush(id) ? 'eraser' : 'brush');
            }}
            onToggleFavorite={onToggleFavoriteBrush}
            onChangeSize={setBrushSize}
            onChangeOpacity={setBrushOpacity}
            onChangeSpacing={setBrushSpacing}
            onChangeStabilizer={setStabilizerLevel}
            onChangeScatter={setScatterLevel}
            onChangeBucketTolerance={setBucketTolerance}
            onToggleSmoothStrokes={() => setSmoothStrokes((s) => !s)}
            onToggleShapeFilled={() => setShapeFilled((s) => !s)}
            onOpenDrawTools={() => setActiveToolSection('draw')}
            onOpenPixelTools={() => setActiveToolSection('pixel')}
          />
        </aside>

        {/* CENTRAL INTERACTIVE VIEWPORT */}
        <main
          ref={viewportContainerRef}
          data-testid="canvas-viewport"
          data-zoom={viewZoomPct}
          data-offset-x={viewOffsetDisplay.x}
          data-offset-y={viewOffsetDisplay.y}
          data-tool={currentTool}
          data-brush={currentBrush}
          onContextMenu={(e) => e.preventDefault()}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('application/x-pixelanim-stamp')) {
              e.preventDefault();
            }
          }}
          onDrop={(e) => {
            const stampId = e.dataTransfer.getData('application/x-pixelanim-stamp');
            if (!stampId) return;
            e.preventDefault();
            const item = allStamps.find((s) => s.id === stampId);
            if (!item) return;
            const localPt = screenToActiveLayerCanvas(e.clientX, e.clientY);
            handleStampAt(item, localPt.x, localPt.y);
          }}
          className="relative min-w-0 flex-1 overflow-hidden bg-[var(--studio-bg)]"
        >
          <canvas
            ref={displayCanvasRef}
            data-testid="studio-canvas"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerCancel}
            onWheel={(e) => {
              e.preventDefault();
              zoomAtPoint(e.clientX, e.clientY, e.deltaY < 0 ? 1.15 : 0.87);
            }}
            className={`block h-full w-full touch-none ${
              isRightPanningUi || currentTool === 'hand'
                ? 'cursor-grabbing'
                : 'cursor-crosshair'
            }`}
          />

          {/* Brush Cursor Ring */}
          <div
            ref={brushCursorRef}
            className="pointer-events-none absolute z-20 hidden -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.65)]"
          />

          {/* Floating Vertical Quick Brush Strip (Size / Color / Opacity) */}
          {showQuickBrushStrip && !cleanMode && !kfCutoutMode && (
            <QuickBrushStrip
              brushSize={brushSize}
              brushOpacity={brushOpacity}
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              recentColors={recentColors}
              palette={palette}
              leftHanded={leftHandedMode}
              compact={isMobileUI}
              maxBrushSize={128}
              onChangeSize={setBrushSize}
              onChangeOpacity={setBrushOpacity}
              onChangeColor={handleChangePrimaryColor}
              onSwapColors={handleSwapPrimarySecondaryColors}
            />
          )}

          {/* Floating Draggable Brush Studio Window */}
          {brushStudioOpen && brushStudioMode === 'floating' && !isMobileUI && !cleanMode && (
            <div
              data-testid="brush-studio-window"
              style={{ left: brushStudioPos.x, top: brushStudioPos.y }}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerMove={(e) => e.stopPropagation()}
              onWheel={(e) => e.stopPropagation()}
              className="hidden lg:flex absolute z-30 h-[700px] max-h-[calc(100%-20px)] w-[308px] max-w-[calc(100%-20px)] flex-col overflow-hidden rounded-2xl border border-[var(--studio-accent)]/55 bg-[var(--studio-panel)]/95 p-3 shadow-2xl backdrop-blur-xl"
            >
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if ((e.target as HTMLElement).closest('button')) return;
                  brushStudioDragRef.current = {
                    sx: e.clientX,
                    sy: e.clientY,
                    ox: brushStudioPos.x,
                    oy: brushStudioPos.y,
                  };
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore synthetic pointer capture errors
                  }
                }}
                onPointerMove={(e) => {
                  const d = brushStudioDragRef.current;
                  if (!d) return;
                  e.stopPropagation();
                  const vp = viewportContainerRef.current?.getBoundingClientRect();
                  const maxX = vp ? Math.max(8, vp.width - 140) : 900;
                  const maxY = vp ? Math.max(8, vp.height - 80) : 600;
                  setBrushStudioPos({
                    x: Math.max(8, Math.min(maxX, d.ox + (e.clientX - d.sx))),
                    y: Math.max(8, Math.min(maxY, d.oy + (e.clientY - d.sy))),
                  });
                }}
                onPointerUp={(e) => {
                  if (brushStudioDragRef.current) {
                    brushStudioDragRef.current = null;
                    try {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    } catch {
                      // ignore release errors
                    }
                  }
                }}
                onPointerCancel={() => {
                  brushStudioDragRef.current = null;
                }}
                className="mb-2 flex cursor-move select-none items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1.5"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <Move className="h-3.5 w-3.5 shrink-0 text-[var(--studio-accent)]" />
                  <h2 className="truncate text-xs font-bold text-white">Estudio de Pinceles</h2>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--studio-muted)]">
                    {BRUSHES.length}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    data-testid="btn-dock-brush-studio"
                    onClick={() => setBrushStudioModePersist('docked')}
                    title="Acoplar al lateral"
                    aria-label="Acoplar al lateral"
                    className="rounded-md p-1 text-[var(--studio-muted)] transition hover:bg-white/[0.08] hover:text-white"
                  >
                    <PanelLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid="btn-close-brush-studio"
                    onClick={() => toggleBrushStudioOpen(false)}
                    title="Cerrar Estudio de Pinceles"
                    aria-label="Cerrar Estudio de Pinceles"
                    className="rounded-md p-1 text-[var(--studio-muted)] transition hover:bg-white/[0.08] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">
                <BrushStudioPanel
                  renderMode={project.renderMode}
                  currentTool={currentTool}
                  currentBrush={currentBrush}
                  favoriteBrushes={favoriteBrushes}
                  brushSize={brushSize}
                  brushOpacity={brushOpacity}
                  brushSpacing={brushSpacing}
                  stabilizer={stabilizerLevel}
                  scatter={scatterLevel}
                  bucketTolerance={bucketTolerance}
                  smoothStrokes={smoothStrokes}
                  shapeFilled={shapeFilled}
                  onSelectBrush={(id) => {
                    setCurrentBrush(id);
                    setCurrentTool(isEraserBrush(id) ? 'eraser' : 'brush');
                  }}
                  onToggleFavorite={onToggleFavoriteBrush}
                  onChangeSize={setBrushSize}
                  onChangeOpacity={setBrushOpacity}
                  onChangeSpacing={setBrushSpacing}
                  onChangeStabilizer={setStabilizerLevel}
                  onChangeScatter={setScatterLevel}
                  onChangeBucketTolerance={setBucketTolerance}
                  onToggleSmoothStrokes={() => setSmoothStrokes((s) => !s)}
                  onToggleShapeFilled={() => setShapeFilled((s) => !s)}
                  onOpenDrawTools={() => setActiveToolSection('draw')}
                  onOpenPixelTools={() => setActiveToolSection('pixel')}
                />
              </div>
            </div>
          )}

          {/* Keyframe Quick Draw Toggle Pill (always visible in Keyframe mode) */}
          {isKeyframeMode && activeLayerObj && !activeLayerObj.isGroup && !selectionRectUi && !transformActiveUi && currentTool !== 'light' && (
            <button
              type="button"
              onClick={() => handleToggleAllowDraw(activeLayerIndex)}
              data-testid="kf-draw-toggle"
              className={`absolute left-3 top-3 z-20 flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold shadow-lg backdrop-blur-md transition ${
                activeLayerObj.allowDraw === false
                  ? 'border-rose-400/60 bg-rose-950/80 text-rose-200 hover:bg-rose-900/80'
                  : 'border-emerald-400/50 bg-[var(--studio-panel)]/85 text-emerald-300 hover:border-emerald-300'
              }`}
            >
              {activeLayerObj.allowDraw === false ? (
                <>
                  <PencilOff className="h-3.5 w-3.5" />
                  Dibujo: OFF
                </>
              ) : (
                <>
                  <Pencil className="h-3.5 w-3.5" />
                  Dibujo: ON
                </>
              )}
            </button>
          )}

          {/* Selection Action Bar */}
          {selectionRectUi && !transformActiveUi && (
            <div className="no-scrollbar absolute left-1/2 top-2.5 z-20 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-1 sm:gap-1.5 overflow-x-auto whitespace-nowrap rounded-full border border-[var(--studio-border)] bg-[var(--studio-panel)]/95 px-2.5 sm:px-3 py-1.5 shadow-xl">
              <button
                type="button"
                onClick={startTransformTool}
                className="rounded-full px-2.5 py-1 text-xs font-bold text-amber-300 hover:bg-white/10"
              >
                Transformar
              </button>
              <button
                type="button"
                onClick={fillSelectionWithColor}
                className="rounded-full px-2.5 py-1 text-xs font-semibold text-[var(--studio-accent)] hover:bg-white/10"
              >
                Rellenar
              </button>
              <button
                type="button"
                onClick={() => flipSelection('h')}
                className="rounded-full px-2 py-1 text-xs font-semibold text-gray-200 hover:bg-white/10"
              >
                Voltear H
              </button>
              <button
                type="button"
                onClick={() => flipSelection('v')}
                className="rounded-full px-2 py-1 text-xs font-semibold text-gray-200 hover:bg-white/10"
              >
                Voltear V
              </button>
              <button
                type="button"
                onClick={clearSelectionPixels}
                className="rounded-full px-2 py-1 text-xs font-semibold text-red-400 hover:bg-red-500/15"
              >
                Limpiar
              </button>
              <button
                type="button"
                onClick={() => {
                  selectionRectRef.current = null;
                  lassoPtsRef.current = [];
                  setSelectionRectUi(null);
                  markDirty();
                }}
                className="rounded-full bg-[var(--studio-accent)] px-3 py-1 text-xs font-bold text-[var(--studio-accent-fg)]"
              >
                Listo
              </button>
            </div>
          )}

          {/* Transform Action Bar */}
          {transformActiveUi && (
            <div className="no-scrollbar absolute left-1/2 top-2.5 z-20 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-1 sm:gap-1.5 overflow-x-auto whitespace-nowrap rounded-full border border-amber-400/50 bg-[var(--studio-panel)]/95 px-2.5 sm:px-3 py-1.5 shadow-xl">
              <span className="px-1 text-xs font-bold text-amber-300">Transformar</span>
              <button
                type="button"
                onClick={() => {
                  if (transformStateRef.current) {
                    transformStateRef.current.flipH *= -1;
                    markDirty();
                  }
                }}
                className="rounded-full px-2 py-1 text-xs font-semibold text-gray-200 hover:bg-white/10"
              >
                Voltear H
              </button>
              <button
                type="button"
                onClick={() => {
                  if (transformStateRef.current) {
                    transformStateRef.current.flipV *= -1;
                    markDirty();
                  }
                }}
                className="rounded-full px-2 py-1 text-xs font-semibold text-gray-200 hover:bg-white/10"
              >
                Voltear V
              </button>
              <button
                type="button"
                data-testid="btn-rotsprite"
                onClick={() => {
                  setRotSpriteEnabled((v) => !v);
                  onShowToast(
                    !rotSpriteEnabled
                      ? 'RotSprite activado (bordes pixel nítidos)'
                      : 'Rotación estándar'
                  );
                }}
                className={`rounded-full px-2 py-1 text-xs font-semibold transition ${
                  rotSpriteEnabled
                    ? 'bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-400/60'
                    : 'text-gray-300 hover:bg-white/10'
                }`}
              >
                RotSprite
              </button>
              <button
                type="button"
                data-testid="btn-warp-mode"
                onClick={() => {
                  const ts = transformStateRef.current;
                  if (!ts) return;
                  const next = !warpModeEnabled;
                  setWarpModeEnabled(next);
                  if (next && !ts.warpCorners) {
                    const hw = ts.w / 2;
                    const hh = ts.h / 2;
                    ts.warpCorners = {
                      tl: { x: ts.cx - hw, y: ts.cy - hh },
                      tr: { x: ts.cx + hw, y: ts.cy - hh },
                      br: { x: ts.cx + hw, y: ts.cy + hh },
                      bl: { x: ts.cx - hw, y: ts.cy + hh },
                    };
                  }
                  markDirty();
                }}
                className={`rounded-full px-2 py-1 text-xs font-semibold transition ${
                  warpModeEnabled
                    ? 'bg-sky-500/25 text-sky-300 ring-1 ring-sky-400/60'
                    : 'text-gray-300 hover:bg-white/10'
                }`}
              >
                Warp 4P
              </button>
              <button
                type="button"
                onClick={() => {
                  if (transformStateRef.current) {
                    transformStateRef.current.angle += Math.PI / 2;
                    markDirty();
                  }
                }}
                className="flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-gray-200 hover:bg-white/10"
              >
                <RotateCw className="h-3 w-3" />
                90°
              </button>
              <button
                type="button"
                onClick={cancelTransform}
                className="rounded-full px-2.5 py-1 text-xs font-semibold text-red-400 hover:bg-red-500/15"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={commitTransform}
                className="rounded-full bg-[var(--studio-accent)] px-3 py-1 text-xs font-bold text-[var(--studio-accent-fg)]"
              >
                Aplicar
              </button>
            </div>
          )}

          {/* Smart Cutout-to-Keyframe Action HUD */}
          {kfCutoutMode && (
            <div
              data-testid="cutout-to-keyframe-bar"
              className="no-scrollbar absolute left-1/2 top-2.5 z-30 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-1.5 overflow-x-auto whitespace-nowrap rounded-xl border border-emerald-400/60 bg-[var(--studio-panel)]/95 px-3 py-2 shadow-2xl"
            >
              <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <Scissors className="h-3.5 w-3.5 shrink-0" />
                {kfCutoutPreview
                  ? `Recorte ${kfCutoutPreview.bbox.w}×${kfCutoutPreview.bbox.h}px`
                  : 'Traza alrededor de lo que quieras exportar'}
              </span>

              {kfCutoutPreview && (
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                  {kfCutoutPreview.autoModeUsed === 'bg-edge-snap'
                    ? 'Borde auto-ajustado'
                    : kfCutoutPreview.trimmedByAutoFit
                      ? 'Auto-ajustado'
                      : 'Trazo libre'}
                </span>
              )}

              <button
                type="button"
                onClick={() => {
                  const next = !kfCutoutSmartSnap;
                  setKfCutoutSmartSnap(next);
                  if (kfCutoutRawPtsRef.current.length > 2) {
                    runSmartCutoutExtraction(kfCutoutRawPtsRef.current, next, kfCutoutSource);
                  }
                }}
                className={`rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                  kfCutoutSmartSnap
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                    : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
                }`}
              >
                Auto-Ajuste: {kfCutoutSmartSnap ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = kfCutoutSource === 'all' ? 'layer' : 'all';
                  setKfCutoutSource(next);
                  if (kfCutoutRawPtsRef.current.length > 2) {
                    runSmartCutoutExtraction(kfCutoutRawPtsRef.current, kfCutoutSmartSnap, next);
                  }
                }}
                className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[11px] font-semibold text-gray-200 hover:bg-[var(--studio-hover)]"
              >
                Origen: {kfCutoutSource === 'all' ? 'Visible' : 'Capa'}
              </button>

              <button
                type="button"
                onClick={selectWholeCanvasForCutout}
                className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[11px] font-semibold text-sky-300 hover:bg-[var(--studio-hover)]"
              >
                Todo el lienzo
              </button>

              {kfCutoutPreview && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      kfCutoutRawPtsRef.current = [];
                      kfCutoutContourRef.current = [];
                      kfCutoutBBoxRef.current = null;
                      setKfCutoutPreview(null);
                      markDirty();
                    }}
                    className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[11px] font-semibold text-gray-200"
                  >
                    Rehacer
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportToKfModalOpen(true)}
                    className="rounded-lg bg-amber-400 px-3 py-1 text-xs font-extrabold text-slate-950 shadow hover:brightness-110"
                  >
                    Aceptar
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={exitCutoutToKeyframeMode}
                className="rounded-lg border border-red-500/40 bg-red-500/15 px-2.5 py-1 text-[11px] font-bold text-red-300 hover:bg-red-500/25"
              >
                Cancelar
              </button>
            </div>
          )}

          {/* Dynamic Smudge / Soften quick floating toolbar */}
          {currentTool === 'smudge' && !kfCutoutMode && (
            <div className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-[var(--studio-accent)]/60 bg-[var(--studio-panel)]/95 px-3 py-1.5 text-[11px] shadow-xl backdrop-blur">
              <div className="flex rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] p-0.5">
                <button
                  type="button"
                  onClick={() => setSmudgeMode('smudge')}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition ${
                    smudgeMode === 'smudge'
                      ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                      : 'text-[var(--studio-muted)] hover:text-white'
                  }`}
                >
                  Difuminar
                </button>
                <button
                  type="button"
                  onClick={() => setSmudgeMode('blur')}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition ${
                    smudgeMode === 'blur'
                      ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                      : 'text-[var(--studio-muted)] hover:text-white'
                  }`}
                >
                  Suavizar
                </button>
              </div>
              <label className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--studio-text)]">
                <span>Fuerza {Math.round(smudgeStrength * 100)}%</span>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={Math.round(smudgeStrength * 100)}
                  onChange={(e) => setSmudgeStrength(parseInt(e.target.value, 10) / 100)}
                  className="w-20"
                />
              </label>
            </div>
          )}

          {/* Interactive Luz (Sun / Volumetric Lighting) Compact Floating Bar */}
          {currentTool === 'light' && !kfCutoutMode && (
            <div className="absolute inset-x-1.5 top-1.5 z-20 flex flex-col gap-1 rounded-xl border border-amber-300/45 bg-[var(--studio-panel)]/95 px-2 py-1.5 text-[10px] shadow-2xl backdrop-blur-md sm:inset-x-auto sm:left-1/2 sm:top-2.5 sm:max-w-[97%] sm:-translate-x-1/2 sm:px-2.5 sm:py-1.5">
              {/* Row 1: Presets + Color + Sliders (horizontally scrollable on mobile) */}
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
                <div className="flex shrink-0 items-center gap-1 font-bold text-amber-200">
                  <Sun className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Luz</span>
                </div>
                <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-white/10 bg-black/30 p-0.5">
                  {LIGHT_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        updateActiveLightConfig((prev) => ({
                          ...prev,
                          preset: p.id as LightPresetId,
                          color: p.color,
                          shadowColor: p.shadowTint,
                          intensity: p.intensity,
                          radius: p.radius,
                          rays: p.rays,
                          shadowStrength: p.shadowStrength,
                          castShadow: p.castShadow,
                          dustMotes: p.dustMotes,
                          lensFlare: p.lensFlare,
                          ambientDarkness: p.ambientDarkness ?? 0,
                        }))
                      }
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition ${
                        lightConfig.preset === p.id
                          ? 'bg-amber-300 text-slate-950'
                          : 'text-[var(--studio-muted)] hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <input
                  type="color"
                  aria-label="Color de luz"
                  title="Color de la luz"
                  value={lightConfig.color}
                  onChange={(e) => updateActiveLightConfig((prev) => ({ ...prev, color: e.target.value }))}
                  className="h-5 w-6 shrink-0 cursor-pointer rounded border border-white/15 bg-transparent"
                />
                <input
                  type="color"
                  aria-label="Color de sombra"
                  title="Color de la sombra y ambiente"
                  value={lightConfig.shadowColor || '#17233f'}
                  onChange={(e) => updateActiveLightConfig((prev) => ({ ...prev, shadowColor: e.target.value }))}
                  className="h-5 w-6 shrink-0 cursor-pointer rounded border border-white/15 bg-transparent"
                />
                <label className="flex shrink-0 items-center gap-1 font-mono text-[10px] text-[var(--studio-text)]">
                  <span>Int {Math.round(lightConfig.intensity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={150}
                    value={Math.round(lightConfig.intensity * 100)}
                    onChange={(e) =>
                      updateActiveLightConfig((prev) => ({ ...prev, intensity: parseInt(e.target.value, 10) / 100 }))
                    }
                    className="w-12"
                  />
                </label>
                <label className="flex shrink-0 items-center gap-1 font-mono text-[10px] text-[var(--studio-text)]">
                  <span>Radio {Math.round(lightConfig.radius * 100)}%</span>
                  <input
                    type="range"
                    min={15}
                    max={150}
                    value={Math.round(lightConfig.radius * 100)}
                    onChange={(e) =>
                      updateActiveLightConfig((prev) => ({ ...prev, radius: parseInt(e.target.value, 10) / 100 }))
                    }
                    className="w-11"
                  />
                </label>
                <label className="flex shrink-0 items-center gap-1 font-mono text-[10px] text-[var(--studio-text)]">
                  <span>Sombra {Math.round(lightConfig.shadowStrength * 100)}%</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(lightConfig.shadowStrength * 100)}
                    onChange={(e) =>
                      updateActiveLightConfig((prev) => ({ ...prev, shadowStrength: parseInt(e.target.value, 10) / 100 }))
                    }
                    className="w-11"
                  />
                </label>
                <label className="flex shrink-0 items-center gap-1 font-mono text-[10px] text-[var(--studio-text)]">
                  <span>Borde {Math.round((lightConfig.rimStrength ?? 1) * 100)}%</span>
                  <input
                    type="range"
                    min={0}
                    max={150}
                    value={Math.round((lightConfig.rimStrength ?? 1) * 100)}
                    onChange={(e) =>
                      updateActiveLightConfig((prev) => ({ ...prev, rimStrength: parseInt(e.target.value, 10) / 100 }))
                    }
                    className="w-11"
                  />
                </label>
                <label className="flex shrink-0 items-center gap-1 font-mono text-[10px] text-[var(--studio-text)]">
                  <span>Amb. {Math.round((lightConfig.ambientDarkness ?? 0) * 100)}%</span>
                  <input
                    type="range"
                    min={0}
                    max={85}
                    value={Math.round((lightConfig.ambientDarkness ?? 0) * 100)}
                    onChange={(e) =>
                      updateActiveLightConfig((prev) => ({ ...prev, ambientDarkness: parseInt(e.target.value, 10) / 100 }))
                    }
                    className="w-11"
                  />
                </label>
                <button
                  type="button"
                  title="Restablecer iluminación al preajuste"
                  onClick={() =>
                    updateActiveLightConfig((prev) =>
                      createDefaultLightConfig(project.origW, project.origH, prev.preset)
                    )
                  }
                  className="shrink-0 rounded-md border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-bold text-[var(--studio-muted)] transition hover:text-white"
                >
                  ↺
                </button>
              </div>
              {/* Row 2: Effect Toggles + Per-Layer Chips + Actions */}
              <div className="no-scrollbar flex items-center gap-1 overflow-x-auto whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => updateActiveLightConfig((prev) => ({ ...prev, rays: !prev.rays }))}
                  className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold transition ${
                    lightConfig.rays
                      ? 'border-amber-300/60 bg-amber-300/20 text-amber-200'
                      : 'border-white/10 bg-white/5 text-[var(--studio-muted)]'
                  }`}
                >
                  Rayos
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateActiveLightConfig((prev) => ({ ...prev, castShadow: !(prev.castShadow ?? true) }))
                  }
                  className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold transition ${
                    lightConfig.castShadow ?? true
                      ? 'border-amber-300/60 bg-amber-300/20 text-amber-200'
                      : 'border-white/10 bg-white/5 text-[var(--studio-muted)]'
                  }`}
                >
                  Sombra Proy.
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateActiveLightConfig((prev) => ({ ...prev, lensFlare: !(prev.lensFlare ?? true) }))
                  }
                  className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold transition ${
                    lightConfig.lensFlare ?? true
                      ? 'border-amber-300/60 bg-amber-300/20 text-amber-200'
                      : 'border-white/10 bg-white/5 text-[var(--studio-muted)]'
                  }`}
                >
                  Destello
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateActiveLightConfig((prev) => ({ ...prev, dustMotes: !(prev.dustMotes ?? true) }))
                  }
                  className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold transition ${
                    lightConfig.dustMotes ?? true
                      ? 'border-amber-300/60 bg-amber-300/20 text-amber-200'
                      : 'border-white/10 bg-white/5 text-[var(--studio-muted)]'
                  }`}
                >
                  Polvo
                </button>
                {project.layers.filter((l) => !l.isGroup && !l.lightConfig).length >= 1 && (
                  <div className="flex shrink-0 items-center gap-1 rounded-md border border-amber-300/25 bg-black/25 px-1.5 py-0.5">
                    <span className="text-[9px] font-bold uppercase tracking-wide text-amber-200/80">
                      Capas:
                    </span>
                    {project.layers.map((l, idx) => {
                      if (l.isGroup || l.lightConfig) return null;
                      const active = l.receiveLight !== false;
                      return (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => handleToggleReceiveLight(idx)}
                          aria-pressed={active}
                          title={
                            active
                              ? `Luz encendida en "${l.name}" (clic para apagar)`
                              : `Luz apagada en "${l.name}" (clic para encender)`
                          }
                          className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold transition ${
                            active
                              ? 'border border-amber-200/80 bg-amber-300 text-slate-950 shadow-[0_0_8px_rgba(251,191,36,0.5)]'
                              : 'border border-white/10 bg-black/30 text-gray-500 line-through hover:text-gray-200'
                          }`}
                        >
                          <Sun className={`h-2.5 w-2.5 ${active ? 'text-slate-950' : 'text-gray-600'}`} />
                          {l.name.length > 9 ? l.name.slice(0, 9) + '…' : l.name}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="mx-0.5 h-4 w-px shrink-0 bg-white/15" />
                <button
                  type="button"
                  onClick={() => handleApplyLight(true)}
                  className="shrink-0 rounded-md bg-amber-300 px-2 py-0.5 text-[10px] font-bold text-slate-950 transition hover:bg-amber-200"
                >
                  + Capa de Luz
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyLight(false)}
                  className="shrink-0 rounded-md border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white transition hover:bg-white/20"
                >
                  Aplicar aquí
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentTool('brush')}
                  className="shrink-0 rounded-md border border-red-400/35 bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-300 hover:bg-red-500/25"
                >
                  Cerrar
                </button>
              </div>
            </div>
          )}

          {/* Upgraded Bucket Floating Bar (Solid vs Gradient + Expand) */}
          {currentTool === 'bucket' && !kfCutoutMode && (
            <div className="absolute left-1/2 top-3 z-20 flex max-w-[95%] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-xl border border-[var(--studio-accent)]/50 bg-[var(--studio-panel)]/95 px-3 py-1.5 text-[11px] shadow-xl backdrop-blur">
              <div className="flex rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] p-0.5">
                <button
                  type="button"
                  onClick={() => setBucketFillMode('solid')}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition ${
                    bucketFillMode === 'solid'
                      ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                      : 'text-[var(--studio-muted)] hover:text-white'
                  }`}
                >
                  Sólido
                </button>
                <button
                  type="button"
                  onClick={() => setBucketFillMode('gradient')}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition ${
                    bucketFillMode === 'gradient'
                      ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                      : 'text-[var(--studio-muted)] hover:text-white'
                  }`}
                >
                  Degradado
                </button>
              </div>
              <label className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--studio-text)]">
                <span>Exp. {bucketExpand}px</span>
                <input
                  type="range"
                  min={0}
                  max={3}
                  value={bucketExpand}
                  onChange={(e) => setBucketExpand(parseInt(e.target.value, 10))}
                  className="w-16"
                />
              </label>
              <label className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--studio-text)]">
                <span>Tol. {bucketTolerance}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={bucketTolerance}
                  onChange={(e) => setBucketTolerance(parseInt(e.target.value, 10))}
                  className="w-16"
                />
              </label>
            </div>
          )}

          {/* Upgraded Shape Tools Floating Bar (Pixel 1px / Fill / Dashed / Size) */}
          {(currentTool === 'line' || currentTool === 'rect' || currentTool === 'circle') && !kfCutoutMode && (
            <div className="absolute left-1/2 top-3 z-20 flex max-w-[95%] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-xl border border-[var(--studio-accent)]/50 bg-[var(--studio-panel)]/95 px-3 py-1.5 text-[11px] shadow-xl backdrop-blur">
              <button
                type="button"
                onClick={() => setShapePixelCrisp((v) => !v)}
                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                  shapePixelCrisp
                    ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                    : 'border-white/10 bg-white/5 text-[var(--studio-muted)] hover:text-white'
                }`}
                title="Trazar sin suavizado borroso para Pixel Art"
              >
                Nítido 1px
              </button>
              {currentTool !== 'line' && (
                <button
                  type="button"
                  onClick={() => setShapeFilled((v) => !v)}
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                    shapeFilled
                      ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                      : 'border-white/10 bg-white/5 text-[var(--studio-muted)] hover:text-white'
                  }`}
                >
                  Relleno
                </button>
              )}
              <button
                type="button"
                onClick={() => setShapeDashed((v) => !v)}
                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                  shapeDashed
                    ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                    : 'border-white/10 bg-white/5 text-[var(--studio-muted)] hover:text-white'
                }`}
              >
                Discontinuo
              </button>
              <label className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--studio-text)]">
                <span>Grosor {brushSize}px</span>
                <input
                  type="range"
                  min={0}
                  max={1000}
                  step={1}
                  value={Math.round(sizeToStripProgress(brushSize, QUICK_STRIP_MAX_SIZE) * 1000)}
                  onChange={(e) =>
                    setBrushSize(stripProgressToSize(parseInt(e.target.value, 10) / 1000, QUICK_STRIP_MAX_SIZE))
                  }
                  className="w-20"
                />
              </label>
              {currentTool !== 'line' && (
                <button
                  type="button"
                  data-testid="btn-open-editable-shape"
                  onClick={() => {
                    const padX = Math.round(project.width * 0.28);
                    const padY = Math.round(project.height * 0.28);
                    setEditableShape({
                      kind: currentTool === 'circle' ? 'circle' : 'rect',
                      x0: padX,
                      y0: padY,
                      x1: Math.max(padX + 10, project.width - padX),
                      y1: Math.max(padY + 10, project.height - padY),
                      strokeWidth: Math.max(1, Math.round(getBufferBrushSize())),
                      cornerRadius: currentTool === 'rect' ? 4 : 0,
                      filled: shapeFilled,
                      crisp: shapePixelCrisp,
                      strokeColor: primaryColor,
                      fillColor: secondaryColor,
                      arrowHeadSize: 8,
                    });
                    markDirty();
                  }}
                  className="rounded-md border border-sky-400/60 bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/30"
                >
                  Nodos editables
                </button>
              )}
            </div>
          )}

          {/* v0.61 Reusable Stamps & Sprites Panel */}
          {currentTool === 'stamp' && !kfCutoutMode && (
            <div
              className={`absolute top-3 z-20 ${
                showQuickBrushStrip && !cleanMode && !leftHandedMode
                  ? 'left-12 sm:left-14'
                  : 'left-3'
              }`}
            >
              <StampsPanel
                stamps={allStamps}
                selectedStampId={selectedStampId}
                stampScale={stampScale}
                stampRotation={stampRotation}
                onSelectStamp={(s) => setSelectedStampId(s.id)}
                onStampCenter={(s) =>
                  handleStampAt(s, project.width / 2, project.height / 2)
                }
                onChangeScale={setStampScale}
                onChangeRotation={setStampRotation}
                onSaveCurrentLayerAsStamp={handleSaveCurrentLayerAsStamp}
                onDeleteUserStamp={handleDeleteUserStamp}
                onClose={() => setCurrentTool('brush')}
              />
            </div>
          )}

          {/* v0.61 Speech Bubble Live Editor Bar */}
          {bubbleEditor && !transformActiveUi && !kfCutoutMode && (
            <div
              data-testid="bubble-editor-bar"
              className="no-scrollbar absolute left-1/2 top-3 z-20 flex max-w-[calc(100%-16px)] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-xl border border-amber-400/60 bg-[var(--studio-panel)]/95 px-2.5 py-2 text-[10px] shadow-2xl backdrop-blur"
            >
              <input
                type="text"
                value={bubbleEditor.text}
                onChange={(e) => {
                  setBubbleEditor({ ...bubbleEditor, text: e.target.value });
                  markDirty();
                }}
                placeholder="Texto del globo…"
                className="w-32 rounded-md border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[11px] text-white outline-none focus:border-amber-400"
              />
              <select
                value={bubbleEditor.style}
                onChange={(e) => {
                  setBubbleEditor({ ...bubbleEditor, style: e.target.value as BubbleStyle });
                  markDirty();
                }}
                className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1.5 py-1 text-[10px] text-white outline-none"
              >
                <option value="normal">Normal</option>
                <option value="thought">Pensamiento</option>
                <option value="shout">Grito</option>
                <option value="caption">Cartela Cómic</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  setBubbleEditor({
                    ...bubbleEditor,
                    fontStyle: (bubbleEditor.fontStyle === 'pixel' ? 'comic' : 'pixel') as BubbleFontStyle,
                  });
                  markDirty();
                }}
                className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 font-bold text-gray-200"
              >
                {bubbleEditor.fontStyle === 'pixel' ? 'Pixel' : 'Cómic'}
              </button>
              <label className="flex items-center gap-1 font-mono text-[var(--studio-muted)]">
                <span>Borde</span>
                <input
                  type="range"
                  min={1}
                  max={8}
                  value={bubbleEditor.strokeWidth}
                  onChange={(e) => {
                    setBubbleEditor({ ...bubbleEditor, strokeWidth: parseInt(e.target.value, 10) });
                    markDirty();
                  }}
                  className="w-12"
                />
              </label>
              <input
                type="color"
                title="Relleno del globo"
                value={bubbleEditor.fillColor}
                onChange={(e) => {
                  setBubbleEditor({ ...bubbleEditor, fillColor: e.target.value });
                  markDirty();
                }}
                className="h-5 w-5 cursor-pointer rounded border border-white/20 bg-transparent"
              />
              <input
                type="color"
                title="Borde del globo"
                value={bubbleEditor.strokeColor}
                onChange={(e) => {
                  setBubbleEditor({ ...bubbleEditor, strokeColor: e.target.value });
                  markDirty();
                }}
                className="h-5 w-5 cursor-pointer rounded border border-white/20 bg-transparent"
              />
              <input
                type="color"
                title="Color del texto"
                value={bubbleEditor.textColor}
                onChange={(e) => {
                  setBubbleEditor({ ...bubbleEditor, textColor: e.target.value });
                  markDirty();
                }}
                className="h-5 w-5 cursor-pointer rounded border border-white/20 bg-transparent"
              />
              <button
                type="button"
                onClick={() => {
                  setBubbleEditor(null);
                  markDirty();
                }}
                className="rounded-md px-2 py-1 font-semibold text-red-400 hover:bg-red-500/15"
              >
                Cancelar
              </button>
              <button
                type="button"
                data-testid="btn-commit-bubble"
                onClick={handleCommitBubble}
                className="rounded-md bg-[var(--studio-accent)] px-2.5 py-1 font-bold text-[var(--studio-accent-fg)]"
              >
                Fijar
              </button>
            </div>
          )}

          {/* v0.61 Editable Geometric Shape Live Bar */}
          {editableShape && !transformActiveUi && !kfCutoutMode && !bubbleEditor && (
            <div
              data-testid="editable-shape-bar"
              className="no-scrollbar absolute left-1/2 top-3 z-20 flex max-w-[calc(100%-16px)] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-xl border border-sky-400/60 bg-[var(--studio-panel)]/95 px-2.5 py-2 text-[10px] shadow-2xl backdrop-blur"
            >
              <select
                aria-label="Tipo de forma"
                value={editableShape.kind}
                onChange={(e) => {
                  const k = e.target.value as EditableShapeState['kind'];
                  setEditableShape({
                    ...editableShape,
                    kind: k,
                    points: k === 'star' ? editableShape.points || 5 : editableShape.points,
                    innerRatio: k === 'star' ? editableShape.innerRatio ?? 0.45 : editableShape.innerRatio,
                    sides: k === 'polygon' ? editableShape.sides || 6 : editableShape.sides,
                  });
                  markDirty();
                }}
                className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1.5 py-0.5 font-bold text-sky-300 outline-none"
              >
                <option value="rect">Rectángulo</option>
                <option value="circle">Círculo</option>
                <option value="star">Estrella</option>
                <option value="polygon">Polígono</option>
                <option value="arrow">Flecha</option>
              </select>
              {editableShape.kind !== 'arrow' && (
                <button
                  type="button"
                  onClick={() => {
                    setEditableShape({ ...editableShape, filled: !editableShape.filled });
                    markDirty();
                  }}
                  className={`rounded-md border px-2 py-0.5 font-bold ${
                    editableShape.filled
                      ? 'border-sky-400 bg-sky-500 text-slate-950'
                      : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
                  }`}
                >
                  Relleno
                </button>
              )}
              <label className="flex items-center gap-1 font-mono text-[var(--studio-muted)]">
                <span>Grosor {editableShape.strokeWidth}</span>
                <input
                  type="range"
                  min={1}
                  max={Math.max(24, Math.round(Math.min(project.width, project.height) * 0.2))}
                  value={editableShape.strokeWidth}
                  onChange={(e) => {
                    setEditableShape({
                      ...editableShape,
                      strokeWidth: parseInt(e.target.value, 10),
                    });
                    markDirty();
                  }}
                  className="w-14"
                />
              </label>
              {editableShape.kind === 'rect' && (
                <label className="flex items-center gap-1 font-mono text-[var(--studio-muted)]">
                  <span>Radio {editableShape.cornerRadius}</span>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    value={editableShape.cornerRadius}
                    onChange={(e) => {
                      setEditableShape({
                        ...editableShape,
                        cornerRadius: parseInt(e.target.value, 10),
                      });
                      markDirty();
                    }}
                    className="w-14"
                  />
                </label>
              )}
              {editableShape.kind === 'star' && (
                <>
                  <label className="flex items-center gap-1 font-mono text-[var(--studio-muted)]">
                    <span>Puntas {editableShape.points || 5}</span>
                    <input
                      type="range"
                      min={3}
                      max={12}
                      value={editableShape.points || 5}
                      onChange={(e) => {
                        setEditableShape({
                          ...editableShape,
                          points: parseInt(e.target.value, 10),
                        });
                        markDirty();
                      }}
                      className="w-12"
                    />
                  </label>
                  <label className="flex items-center gap-1 font-mono text-[var(--studio-muted)]">
                    <span>Int {Math.round((editableShape.innerRatio ?? 0.45) * 100)}%</span>
                    <input
                      type="range"
                      min={20}
                      max={80}
                      value={Math.round((editableShape.innerRatio ?? 0.45) * 100)}
                      onChange={(e) => {
                        setEditableShape({
                          ...editableShape,
                          innerRatio: parseInt(e.target.value, 10) / 100,
                        });
                        markDirty();
                      }}
                      className="w-12"
                    />
                  </label>
                </>
              )}
              {editableShape.kind === 'polygon' && (
                <label className="flex items-center gap-1 font-mono text-[var(--studio-muted)]">
                  <span>Lados {editableShape.sides || 6}</span>
                  <input
                    type="range"
                    min={3}
                    max={12}
                    value={editableShape.sides || 6}
                    onChange={(e) => {
                      setEditableShape({
                        ...editableShape,
                        sides: parseInt(e.target.value, 10),
                      });
                      markDirty();
                    }}
                    className="w-14"
                  />
                </label>
              )}
              {editableShape.kind === 'arrow' && (
                <label className="flex items-center gap-1 font-mono text-[var(--studio-muted)]">
                  <span>Punta {Math.round(editableShape.arrowHeadSize)}</span>
                  <input
                    type="range"
                    min={4}
                    max={48}
                    value={Math.round(editableShape.arrowHeadSize)}
                    onChange={(e) => {
                      setEditableShape({
                        ...editableShape,
                        arrowHeadSize: parseInt(e.target.value, 10),
                      });
                      markDirty();
                    }}
                    className="w-14"
                  />
                </label>
              )}
              <input
                type="color"
                title="Color de trazo"
                value={editableShape.strokeColor}
                onChange={(e) => {
                  setEditableShape({ ...editableShape, strokeColor: e.target.value });
                  markDirty();
                }}
                className="h-5 w-5 cursor-pointer rounded border border-white/20 bg-transparent"
              />
              {editableShape.kind !== 'arrow' && (
                <input
                  type="color"
                  title="Color de relleno"
                  value={editableShape.fillColor}
                  onChange={(e) => {
                    setEditableShape({ ...editableShape, fillColor: e.target.value });
                    markDirty();
                  }}
                  className="h-5 w-5 cursor-pointer rounded border border-white/20 bg-transparent"
                />
              )}
              <button
                type="button"
                onClick={() => {
                  setEditableShape(null);
                  markDirty();
                }}
                className="rounded-md px-2 py-1 font-semibold text-red-400 hover:bg-red-500/15"
              >
                Cancelar
              </button>
              <button
                type="button"
                data-testid="btn-commit-editable-shape"
                onClick={handleCommitEditableShape}
                className="rounded-md bg-[var(--studio-accent)] px-2.5 py-1 font-bold text-[var(--studio-accent-fg)]"
              >
                Fijar
              </button>
            </div>
          )}

          {/* Dithered Gradient Floating Bar */}
          {currentTool === 'gradient' && !kfCutoutMode && (
            <div
              data-testid="gradient-dither-bar"
              className="no-scrollbar absolute left-1/2 top-3 z-20 flex max-w-[calc(100%-16px)] -translate-x-1/2 flex-nowrap items-center gap-1 overflow-x-auto whitespace-nowrap rounded-xl border border-[var(--studio-accent)]/50 bg-[var(--studio-panel)]/95 px-2.5 py-1.5 text-[11px] shadow-xl backdrop-blur"
            >
              <span className="px-1 text-[10px] font-bold text-[var(--studio-muted)]">Degradado:</span>
              {(
                [
                  ['smooth', 'Suave'],
                  ['bayer4', 'Dither 4×4'],
                  ['bayer2', 'Dither 2×2'],
                  ['checker', '50%'],
                ] as const
              ).map(([modeId, label]) => (
                <button
                  key={modeId}
                  type="button"
                  onClick={() => setGradientDitherMode(modeId)}
                  className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                    gradientDitherMode === modeId
                      ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                      : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Floating Exit Pill when in Clean Screen (Zen) Mode */}
          {cleanMode && (
            <button
              type="button"
              onClick={() => setCleanMode(false)}
              className="absolute right-3 top-3 z-30 flex items-center gap-1.5 rounded-full border border-[var(--studio-accent)] bg-[var(--studio-panel)]/92 px-3 py-1.5 text-[11px] font-bold text-white shadow-xl backdrop-blur"
            >
              <Eye className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
              Mostrar paneles
            </button>
          )}

          {/* Floating Real-Time 1:1 / 2x Mini Preview */}
          {showMiniPreview && (
            <div
              data-testid="mini-preview-card"
              className="absolute bottom-14 left-3 z-20 flex flex-col overflow-hidden rounded-lg border border-[var(--studio-border)] bg-[var(--studio-panel)] shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[10px] font-bold text-[var(--studio-accent)]">
                <span>Vista 1:1</span>
                <div className="flex items-center gap-1">
                  {(['fit', '1x', '2x'] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setMiniPreviewScale(sc)}
                      className={`rounded px-1 font-mono text-[9px] ${
                        miniPreviewScale === sc
                          ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                          : 'bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                      }`}
                    >
                      {sc === 'fit' ? 'Fit' : sc}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowMiniPreview(false)}
                    aria-label="Cerrar miniatura 1:1"
                    className="rounded bg-[var(--studio-surface)] px-1 text-rose-400"
                  >
                    ×
                  </button>
                </div>
              </div>
              <div className="checker-bg flex items-center justify-center p-1">
                <canvas
                  ref={miniPreviewCanvasRef}
                  width={128}
                  height={96}
                  className="block h-[96px] w-[128px]"
                  style={{ imageRendering: project.renderMode === 'pixel' ? 'pixelated' : 'auto' }}
                />
              </div>
            </div>
          )}

          {/* Floating Reference Image Window (with click-to-eyedrop!) */}
          {refImgSrc && (
            <div
              className="absolute z-20 flex flex-col overflow-hidden rounded-lg border border-[var(--studio-border)] bg-[var(--studio-panel)] shadow-2xl"
              style={{ left: refPos.x, top: refPos.y, width: refSize }}
            >
              <div
                onPointerDown={(e) => {
                  if ((e.target as HTMLElement).tagName === 'BUTTON') return;
                  refDragRef.current = {
                    sx: e.clientX,
                    sy: e.clientY,
                    ox: refPos.x,
                    oy: refPos.y,
                  };
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (!refDragRef.current) return;
                  setRefPos({
                    x: Math.max(4, refDragRef.current.ox + (e.clientX - refDragRef.current.sx)),
                    y: Math.max(4, refDragRef.current.oy + (e.clientY - refDragRef.current.sy)),
                  });
                }}
                onPointerUp={() => {
                  refDragRef.current = null;
                }}
                className="flex cursor-move items-center justify-between border-b border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[10px] font-bold text-[var(--studio-accent)]"
              >
                <span className="flex items-center gap-1">
                  <Pipette className="h-3 w-3" />
                  Referencia
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="Fijar como referencia extra"
                    onClick={() => {
                      setPinnedRefs((prev) => [
                        ...prev,
                        {
                          id: 'pref_' + Date.now(),
                          src: refImgSrc,
                          x: refPos.x + 28,
                          y: refPos.y + 28,
                          size: refSize,
                          opacity: refOpacity,
                        },
                      ]);
                      onShowToast('Referencia fijada fuera de las capas exportables');
                    }}
                    className="rounded bg-[var(--studio-surface)] px-1.5 text-[9px] text-amber-300"
                  >
                    Fijar
                  </button>
                  <button
                    type="button"
                    onClick={() => setRefSize((s) => Math.max(90, s - 28))}
                    className="rounded bg-[var(--studio-surface)] px-1.5 text-white"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() => setRefSize((s) => Math.min(320, s + 28))}
                    className="rounded bg-[var(--studio-surface)] px-1.5 text-white"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => setRefImgSrc(null)}
                    className="rounded bg-[var(--studio-surface)] px-1.5 text-red-400"
                  >
                    ×
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2 border-b border-[var(--studio-border)] bg-[var(--studio-bg)]/80 px-2 py-0.5 text-[9px] text-[var(--studio-muted)]">
                <span>Opacidad {Math.round(refOpacity * 100)}%</span>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={refOpacity}
                  onChange={(e) => setRefOpacity(parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>
              <div className="checker-bg" style={{ opacity: refOpacity }}>
                <img
                  src={refImgSrc}
                  alt="Referencia"
                  title="Haz clic para capturar un color"
                  onLoad={(e) => {
                    const im = e.currentTarget;
                    if (!refPickCanvasRef.current) {
                      refPickCanvasRef.current = document.createElement('canvas');
                    }
                    const pc = refPickCanvasRef.current;
                    pc.width = im.naturalWidth || im.width || 1;
                    pc.height = im.naturalHeight || im.height || 1;
                    pc.getContext('2d')?.drawImage(im, 0, 0, pc.width, pc.height);
                  }}
                  onClick={(e) => {
                    const pc = refPickCanvasRef.current;
                    if (!pc) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const natW = pc.width;
                    const natH = pc.height;
                    const rx = Math.max(
                      0,
                      Math.min(natW - 1, Math.floor(((e.clientX - rect.left) / rect.width) * natW))
                    );
                    const ry = Math.max(
                      0,
                      Math.min(natH - 1, Math.floor(((e.clientY - rect.top) / rect.height) * natH))
                    );
                    const px = pc.getContext('2d')?.getImageData(rx, ry, 1, 1).data;
                    if (px && px[3] > 0) {
                      const hex = rgbToHex(px[0], px[1], px[2]);
                      setPrimaryColor(hex);
                      onAddRecentColor(hex);
                      onShowToast(`Color tomado: ${hex.toUpperCase()}`);
                    }
                  }}
                  className="max-h-52 w-full cursor-crosshair object-contain"
                />
              </div>
            </div>
          )}

          {/* Extra Pinned Non-Exportable Floating References */}
          {pinnedRefs.map((pr, idx) => (
            <div
              key={pr.id}
              data-testid={`pinned-ref-${idx}`}
              className="absolute z-20 flex flex-col overflow-hidden rounded-lg border border-amber-400/50 bg-[var(--studio-panel)] shadow-2xl"
              style={{ left: pr.x, top: pr.y, width: pr.size }}
            >
              <div
                onPointerDown={(e) => {
                  if ((e.target as HTMLElement).tagName === 'BUTTON') return;
                  pinnedRefDragRef.current = {
                    id: pr.id,
                    sx: e.clientX,
                    sy: e.clientY,
                    ox: pr.x,
                    oy: pr.y,
                  };
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  const d = pinnedRefDragRef.current;
                  if (!d || d.id !== pr.id) return;
                  setPinnedRefs((prev) =>
                    prev.map((item) =>
                      item.id === pr.id
                        ? {
                            ...item,
                            x: Math.max(4, d.ox + (e.clientX - d.sx)),
                            y: Math.max(4, d.oy + (e.clientY - d.sy)),
                          }
                        : item
                    )
                  );
                }}
                onPointerUp={() => {
                  pinnedRefDragRef.current = null;
                }}
                className="flex cursor-move items-center justify-between border-b border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[9px] font-bold text-amber-300"
              >
                <span>Ref #{idx + 1}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setPinnedRefs((prev) =>
                        prev.map((it) =>
                          it.id === pr.id ? { ...it, size: Math.max(80, it.size - 24) } : it
                        )
                      )
                    }
                    className="rounded bg-[var(--studio-surface)] px-1 text-white"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPinnedRefs((prev) =>
                        prev.map((it) =>
                          it.id === pr.id ? { ...it, size: Math.min(320, it.size + 24) } : it
                        )
                      )
                    }
                    className="rounded bg-[var(--studio-surface)] px-1 text-white"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => setPinnedRefs((prev) => prev.filter((it) => it.id !== pr.id))}
                    className="rounded bg-[var(--studio-surface)] px-1 text-red-400"
                  >
                    ×
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0.15}
                max={1}
                step={0.05}
                value={pr.opacity}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setPinnedRefs((prev) =>
                    prev.map((it) => (it.id === pr.id ? { ...it, opacity: val } : it))
                  );
                }}
                className="mx-2 my-0.5"
              />
              <img
                src={pr.src}
                alt={`Referencia fijada ${idx + 1}`}
                style={{ opacity: pr.opacity }}
                className="max-h-48 w-full object-contain"
              />
            </div>
          ))}

          {/* Floating Zoom Controls */}
          <div className="absolute bottom-9 right-2.5 sm:right-3 z-10 flex items-center gap-0.5 sm:gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-panel)]/92 p-1 shadow-lg">
            <button
              type="button"
              onClick={() => {
                const r = displayCanvasRef.current?.getBoundingClientRect();
                if (r) zoomAtPoint(r.left + r.width / 2, r.top + r.height / 2, 1.25);
              }}
              aria-label="Acercar zoom"
              className="rounded p-1.5 text-gray-200 hover:bg-[var(--studio-hover)]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const r = displayCanvasRef.current?.getBoundingClientRect();
                if (r) zoomAtPoint(r.left + r.width / 2, r.top + r.height / 2, 0.8);
              }}
              aria-label="Alejar zoom"
              className="rounded p-1.5 text-gray-200 hover:bg-[var(--studio-hover)]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={zoomTo100}
              className="rounded px-2 py-1 font-mono text-[10px] font-bold text-gray-200 hover:bg-[var(--studio-hover)]"
            >
              1:1
            </button>
            <button
              type="button"
              onClick={fitCanvasToScreen}
              aria-label="Ajustar a pantalla"
              title="Ajustar (F)"
              className="rounded p-1.5 text-gray-200 hover:bg-[var(--studio-hover)]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Bottom Status Bar */}
          <div className="absolute bottom-0 left-0 right-0 z-10 flex h-7 items-center justify-between gap-2 border-t border-[var(--studio-border)] bg-[var(--studio-panel)]/95 px-2.5 sm:px-3 font-mono text-[10px] sm:text-[11px] text-[var(--studio-muted)]">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 truncate">
              <span className="text-sky-300 shrink-0">
                {cursorCoords ? `X:${cursorCoords.x} Y:${cursorCoords.y}` : 'X:– Y:–'}
              </span>
              {selectionRectUi && (
                <span className="shrink-0">
                  Sel: {selectionRectUi.w}×{selectionRectUi.h}
                </span>
              )}
              <span className="truncate">
                {currentTool === 'brush' || currentTool === 'eraser'
                  ? `${activeBrushName} (${brushSize}px)`
                  : activeToolName}
              </span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {!isMobileUI && (
                <span className="hidden lg:inline">
                  Clic Izq: Pintar / Usar · Clic Der: Mover vista · Rueda: Zoom
                </span>
              )}
              <span className="font-bold text-white">
                {viewZoomPct}%{mirrorView ? ' · ESPEJO' : ''}
              </span>
            </div>
          </div>
        </main>

        {/* RIGHT STUDIO INSPECTOR (md+ screens) */}
        <aside
          aria-label="Panel de capas, keyframes y color"
          className={`w-[324px] shrink-0 flex-col bg-[var(--studio-panel)] p-3.5 ${
            leftHandedMode ? 'border-r border-white/[0.07]' : 'border-l border-white/[0.07]'
          } ${isMobileUI || cleanMode ? 'hidden' : 'hidden md:flex'}`}
        >
          <div
            className={`mb-2.5 grid gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] p-1 shrink-0 ${
              isKeyframeMode ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            <button
              type="button"
              onClick={() => setRightTab('layers')}
              className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-bold transition ${
                rightTab === 'layers'
                  ? 'bg-[var(--studio-surface)] text-white'
                  : 'text-[var(--studio-muted)] hover:text-white'
              }`}
            >
              <LayersIcon className="h-3.5 w-3.5" />
              Capas y FX
            </button>
            {isKeyframeMode && (
              <button
                type="button"
                onClick={() => setRightTab('keyframes')}
                className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-bold transition ${
                  rightTab === 'keyframes'
                    ? 'bg-amber-400/20 text-amber-300'
                    : 'text-[var(--studio-muted)] hover:text-white'
                }`}
              >
                <Diamond className="h-3.5 w-3.5" />
                Animar
              </button>
            )}
            <button
              type="button"
              onClick={() => setRightTab('color')}
              className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-bold transition ${
                rightTab === 'color'
                  ? 'bg-[var(--studio-surface)] text-white'
                  : 'text-[var(--studio-muted)] hover:text-white'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              Color
            </button>
          </div>

          <div className="min-h-0 flex-1">
            {rightTab === 'keyframes' && isKeyframeMode ? (
              <KeyframeInspectorPanel
                activeLayer={activeLayerObj}
                track={activeKeyframeTrack}
                currentTransform={activeEvaluatedTransform}
                activeKeyframe={activeKeyframeAtTime}
                playheadTime={playheadTime}
                canvasWidth={project.width}
                canvasHeight={project.height}
                autoKeyframe={autoKeyframe}
                hasCopiedKeyframe={Boolean(copiedKeyframeTf)}
                onChangeTransform={handleKeyframeTransformChange}
                onChangeAnchor={handleChangeAnchor}
                onChangeEasing={handleChangeKeyframeEasing}
                onAddOrUpdateKeyframe={handleAddOrUpdateKeyframe}
                onCopyKeyframe={handleCopyKeyframe}
                onPasteKeyframe={handlePasteKeyframe}
                onDuplicateKeyframeForward={handleDuplicateKeyframeForward}
                onDeleteActiveKeyframe={() =>
                  activeLayerObj &&
                  activeKeyframeAtTime &&
                  handleDeleteKeyframe(activeLayerObj.id, activeKeyframeAtTime.id)
                }
                onResetTransform={handleResetKeyframeTransform}
                onApplyMotionPreset={handleApplyMotionPreset}
                onReverseTrack={handleReverseTrack}
                onStretchTrack={handleStretchTrack}
                onCloseTrackLoop={handleCloseTrackLoop}
                onMirrorTrackX={handleMirrorTrackX}
                onClearTrack={handleClearTrack}
              />
            ) : rightTab === 'layers' ? (
              <LayersPanel
                layers={project.layers}
                activeLayerIndex={activeLayerIndex}
                layerThumbnails={layerThumbnails}
                copiedEffects={copiedEffects}
                onSelectLayer={handleSelectLayer}
                onAddLayer={handleAddLayer}
                onAddGroup={handleAddGroup}
                onDuplicateLayer={(i) => handleDuplicateLayer(i, false)}
                onDuplicateOffsetLayer={() => handleDuplicateLayer(activeLayerIndex, true)}
                onDeleteLayer={handleDeleteLayer}
                onMoveLayer={handleMoveLayer}
                onMergeDown={handleMergeDown}
                onFlattenVisible={handleFlattenVisible}
                onToggleVisibility={handleToggleLayerVisibility}
                onSoloLayer={handleSoloLayer}
                onToggleLock={handleToggleLayerLock}
                onToggleAllowDraw={handleToggleAllowDraw}
                onToggleReceiveLight={handleToggleReceiveLight}
                onToggleCollapse={handleToggleLayerCollapse}
                onToggleGroupAssign={handleToggleGroupAssign}
                onToggleAlphaLock={handleToggleAlphaLock}
                onToggleClipMask={handleToggleClipMask}
                onRenameLayer={handleRenameLayer}
                onSetOpacity={handleSetLayerOpacity}
                onSetBlend={handleSetLayerBlend}
                onUpdateEffects={handleUpdateLayerEffects}
                onCopyEffects={handleCopyLayerEffects}
                onPasteEffects={handlePasteLayerEffects}
                onBakeEffects={handleBakeEffects}
                onClearEffects={handleClearLayerEffects}
                onImportImageLayer={handleImportImageLayer}
                onApplyQuickTransform={handleApplyQuickTransform}
                onPreviewLiveFilter={handlePreviewLiveFilter}
                onApplyLiveFilter={handleApplyLiveFilter}
                onCancelLiveFilter={handleCancelLiveFilter}
                onApplySpecialFilter={handleApplySpecialFilter}
                onAutoOutline={handleAutoOutline}
                onTrimCanvas={handleCropToContent}
                onCreateLinkedInstance={handleCreateLinkedInstance}
                onUpdateLayerMeta={handleUpdateLayerMeta}
                onAddParticleLayer={handleAddParticleLayer}
                onOpenLayerTools={() => setActiveToolSection('layers')}
              />
            ) : (
              <ColorInspector
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
                recentColors={recentColors}
                palette={palette}
                savedPalettes={savedPalettes}
                onChangePrimary={handleChangePrimaryColor}
                onSwapColors={handleSwapPrimarySecondaryColors}
                onAddColorToPalette={handleAddColorToPaletteWithToast}
                onExtractPaletteFromImage={handleExtractPaletteFromImage}
                onSavePaletteCollection={onSavePaletteCollection}
                onDeletePaletteCollection={onDeletePaletteCollection}
                onLoadPaletteCollection={onLoadPaletteCollection}
              />
            )}
          </div>
        </aside>

        {/* MOBILE BOTTOM SHEET OVERLAY */}
        {mobilePanel !== 'none' && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobilePanel('none');
            }}
            className={`absolute inset-0 z-40 flex items-end bg-black/55 backdrop-blur-[2px] ${
              isMobileUI ? '' : 'lg:hidden'
            }`}
          >
            <div
              className={`flex w-full flex-col rounded-t-3xl border-t border-white/10 bg-[var(--studio-panel)]/95 p-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-xl ${
                mobilePanel === 'view' ? 'max-h-[92%]' : 'h-[92%] max-h-[95%]'
              }`}
            >
              <div className="mx-auto mb-2.5 h-1 w-11 rounded-full bg-white/25 shrink-0" />
              <div className="mb-2 flex items-center justify-between border-b border-[var(--studio-border)] pb-2 shrink-0">
                <span className="text-xs font-bold text-white">
                  {mobilePanel === 'brushes'
                    ? 'Estudio de Pinceles'
                    : mobilePanel === 'keyframes'
                      ? 'Propiedades Keyframe & Easing'
                      : mobilePanel === 'layers'
                        ? 'Capas y Efectos'
                        : mobilePanel === 'color'
                          ? 'Color y Paleta'
                          : 'Vista, Modo y Opciones'}
                </span>
                <button
                  type="button"
                  onClick={() => setMobilePanel('none')}
                  aria-label="Cerrar panel"
                  className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1.5 text-gray-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">
                {mobilePanel === 'keyframes' && isKeyframeMode && (
                  <KeyframeInspectorPanel
                    activeLayer={activeLayerObj}
                    track={activeKeyframeTrack}
                    currentTransform={activeEvaluatedTransform}
                    activeKeyframe={activeKeyframeAtTime}
                    playheadTime={playheadTime}
                    canvasWidth={project.width}
                    canvasHeight={project.height}
                    autoKeyframe={autoKeyframe}
                    hasCopiedKeyframe={Boolean(copiedKeyframeTf)}
                    onChangeTransform={handleKeyframeTransformChange}
                    onChangeAnchor={handleChangeAnchor}
                    onChangeEasing={handleChangeKeyframeEasing}
                    onAddOrUpdateKeyframe={handleAddOrUpdateKeyframe}
                    onCopyKeyframe={handleCopyKeyframe}
                    onPasteKeyframe={handlePasteKeyframe}
                    onDuplicateKeyframeForward={handleDuplicateKeyframeForward}
                    onDeleteActiveKeyframe={() =>
                      activeLayerObj &&
                      activeKeyframeAtTime &&
                      handleDeleteKeyframe(activeLayerObj.id, activeKeyframeAtTime.id)
                    }
                    onResetTransform={handleResetKeyframeTransform}
                    onApplyMotionPreset={handleApplyMotionPreset}
                    onReverseTrack={handleReverseTrack}
                    onStretchTrack={handleStretchTrack}
                    onCloseTrackLoop={handleCloseTrackLoop}
                    onMirrorTrackX={handleMirrorTrackX}
                    onClearTrack={handleClearTrack}
                  />
                )}
                {mobilePanel === 'brushes' && (
                  <BrushStudioPanel
                    renderMode={project.renderMode}
                    currentTool={currentTool}
                    currentBrush={currentBrush}
                    favoriteBrushes={favoriteBrushes}
                    brushSize={brushSize}
                    brushOpacity={brushOpacity}
                    brushSpacing={brushSpacing}
                    stabilizer={stabilizerLevel}
                    scatter={scatterLevel}
                    bucketTolerance={bucketTolerance}
                    smoothStrokes={smoothStrokes}
                    shapeFilled={shapeFilled}
                    onSelectBrush={(id) => {
                      setCurrentBrush(id);
                      setCurrentTool(isEraserBrush(id) ? 'eraser' : 'brush');
                      setMobilePanel('none');
                    }}
                    onToggleFavorite={onToggleFavoriteBrush}
                    onChangeSize={setBrushSize}
                    onChangeOpacity={setBrushOpacity}
                    onChangeSpacing={setBrushSpacing}
                    onChangeStabilizer={setStabilizerLevel}
                    onChangeScatter={setScatterLevel}
                    onChangeBucketTolerance={setBucketTolerance}
                    onToggleSmoothStrokes={() => setSmoothStrokes((s) => !s)}
                    onToggleShapeFilled={() => setShapeFilled((s) => !s)}
                    onOpenDrawTools={() => {
                      setMobilePanel('none');
                      setActiveToolSection('draw');
                    }}
                    onOpenPixelTools={() => {
                      setMobilePanel('none');
                      setActiveToolSection('pixel');
                    }}
                  />
                )}
                {mobilePanel === 'layers' && (
                  <LayersPanel
                    layers={project.layers}
                    activeLayerIndex={activeLayerIndex}
                    layerThumbnails={layerThumbnails}
                    copiedEffects={copiedEffects}
                    onSelectLayer={handleSelectLayer}
                    onAddLayer={handleAddLayer}
                    onAddGroup={handleAddGroup}
                    onDuplicateLayer={(i) => handleDuplicateLayer(i, false)}
                    onDuplicateOffsetLayer={() => handleDuplicateLayer(activeLayerIndex, true)}
                    onDeleteLayer={handleDeleteLayer}
                    onMoveLayer={handleMoveLayer}
                    onMergeDown={handleMergeDown}
                    onFlattenVisible={handleFlattenVisible}
                    onToggleVisibility={handleToggleLayerVisibility}
                    onSoloLayer={handleSoloLayer}
                    onToggleLock={handleToggleLayerLock}
                    onToggleAllowDraw={handleToggleAllowDraw}
                    onToggleReceiveLight={handleToggleReceiveLight}
                    onToggleCollapse={handleToggleLayerCollapse}
                    onToggleGroupAssign={handleToggleGroupAssign}
                    onToggleAlphaLock={handleToggleAlphaLock}
                    onToggleClipMask={handleToggleClipMask}
                    onRenameLayer={handleRenameLayer}
                    onSetOpacity={handleSetLayerOpacity}
                    onSetBlend={handleSetLayerBlend}
                    onUpdateEffects={handleUpdateLayerEffects}
                    onCopyEffects={handleCopyLayerEffects}
                    onPasteEffects={handlePasteLayerEffects}
                    onBakeEffects={handleBakeEffects}
                    onClearEffects={handleClearLayerEffects}
                    onImportImageLayer={handleImportImageLayer}
                    onApplyQuickTransform={handleApplyQuickTransform}
                    onPreviewLiveFilter={handlePreviewLiveFilter}
                    onApplyLiveFilter={handleApplyLiveFilter}
                    onCancelLiveFilter={handleCancelLiveFilter}
                    onApplySpecialFilter={handleApplySpecialFilter}
                    onAutoOutline={handleAutoOutline}
                    onTrimCanvas={handleCropToContent}
                    onCreateLinkedInstance={handleCreateLinkedInstance}
                    onUpdateLayerMeta={handleUpdateLayerMeta}
                    onAddParticleLayer={handleAddParticleLayer}
                    onOpenLayerTools={() => {
                      setMobilePanel('none');
                      setActiveToolSection('layers');
                    }}
                  />
                )}
                {mobilePanel === 'color' && (
                  <ColorInspector
                    primaryColor={primaryColor}
                    secondaryColor={secondaryColor}
                    recentColors={recentColors}
                    palette={palette}
                    savedPalettes={savedPalettes}
                    onChangePrimary={handleChangePrimaryColor}
                    onSwapColors={handleSwapPrimarySecondaryColors}
                    onAddColorToPalette={handleAddColorToPaletteWithToast}
                    onExtractPaletteFromImage={handleExtractPaletteFromImage}
                    onSavePaletteCollection={onSavePaletteCollection}
                    onDeletePaletteCollection={onDeletePaletteCollection}
                    onLoadPaletteCollection={onLoadPaletteCollection}
                  />
                )}
                {mobilePanel === 'view' && (
                  <div className="studio-scroll flex flex-col gap-3 overflow-y-auto pb-2">
                    <div className="flex items-center justify-between rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3">
                      <div>
                        <div className="text-xs font-bold text-white">Apartado del Lienzo</div>
                        <div className="text-[11px] text-[var(--studio-muted)]">
                          {project.renderMode === 'pixel'
                            ? 'Pixel Art (1–100K, nitidez exacta)'
                            : 'Normal HD (suavizado vectorial)'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleToggleRenderMode}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                          project.renderMode === 'pixel'
                            ? 'border-sky-500/50 bg-sky-500/20 text-sky-300'
                            : 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {project.renderMode === 'pixel' ? 'Pixel Art' : 'Normal HD'}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowPixelGrid((g) => !g);
                          markDirty();
                        }}
                        className={`flex min-h-[42px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                          showPixelGrid
                            ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/20 text-white'
                            : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
                        }`}
                      >
                        <Grid3X3 className="h-4 w-4" />
                        Rejilla: {showPixelGrid ? 'ON' : 'OFF'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMirrorView((m) => !m);
                          markDirty();
                        }}
                        className={`flex min-h-[42px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                          mirrorView
                            ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                            : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
                        }`}
                      >
                        <FlipHorizontal2 className="h-4 w-4" />
                        Espejo: {mirrorView ? 'ON' : 'OFF'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTileMode((t) => !t);
                          markDirty();
                        }}
                        className={`flex min-h-[42px] items-center justify-center rounded-lg border px-3 py-2 text-xs font-semibold ${
                          tileMode
                            ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/20 text-white'
                            : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
                        }`}
                      >
                        Mosaico 3×3: {tileMode ? 'ON' : 'OFF'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowThirds((t) => !t);
                          markDirty();
                        }}
                        className={`flex min-h-[42px] items-center justify-center rounded-lg border px-3 py-2 text-xs font-semibold ${
                          showThirds
                            ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/20 text-white'
                            : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
                        }`}
                      >
                        Tercios: {showThirds ? 'ON' : 'OFF'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPerspectiveMode((p) => ((p + 1) % 4) as 0 | 1 | 2 | 3);
                          markDirty();
                        }}
                        className={`flex min-h-[42px] items-center justify-center rounded-lg border px-3 py-2 font-mono text-xs font-semibold ${
                          perspectiveMode > 0
                            ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                            : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
                        }`}
                      >
                        {perspectiveMode > 0 ? `Persp ${perspectiveMode}P` : 'Perspectiva: OFF'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMobilePanel('none');
                          setBgModalOpen(true);
                        }}
                        className="flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3 py-2 text-xs font-semibold text-gray-200"
                      >
                        Fondo y Tamaño
                      </button>

                      <label className="flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3 py-2 text-xs font-semibold text-gray-200">
                        <ImageIcon className="h-4 w-4" />
                        Referencia
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) {
                              setRefImgSrc(URL.createObjectURL(f));
                              setMobilePanel('none');
                            }
                          }}
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => {
                          setShowMiniPreview((v) => !v);
                          setMobilePanel('none');
                        }}
                        className={`flex min-h-[42px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                          showMiniPreview
                            ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/20 text-white'
                            : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200'
                        }`}
                      >
                        Miniatura 1:1: {showMiniPreview ? 'ON' : 'OFF'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowQuickBrushStrip((v) => {
                            const next = !v;
                            try {
                              localStorage.setItem('pixelanim_quick_strip', next ? '1' : '0');
                            } catch {
                              // ignore storage errors
                            }
                            return next;
                          });
                          setMobilePanel('none');
                        }}
                        className={`flex min-h-[42px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                          showQuickBrushStrip
                            ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/20 text-white'
                            : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200'
                        }`}
                      >
                        Barra rápida: {showQuickBrushStrip ? 'ON' : 'OFF'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          handleToggleLeftHanded();
                          setMobilePanel('none');
                        }}
                        className={`flex min-h-[42px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                          leftHandedMode
                            ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                            : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200'
                        }`}
                      >
                        Modo Zurdo: {leftHandedMode ? 'ON' : 'OFF'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMobilePanel('none');
                          handleOpenStats();
                        }}
                        className="flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3 py-2 text-xs font-semibold text-gray-200"
                      >
                        <BarChart3 className="h-4 w-4" />
                        Estadísticas
                      </button>

                      <button
                        type="button"
                        data-testid="btn-mobile-extras-tools"
                        onClick={() => {
                          setMobilePanel('none');
                          setActiveToolSection('extras');
                        }}
                        className="col-span-2 flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[var(--studio-accent)]/45 bg-[var(--studio-accent)]/10 px-3 py-2 text-xs font-bold text-[var(--studio-accent)]"
                      >
                        <Sparkles className="h-4 w-4" />
                        Referencia, Zen, Comparador y Timelapse
                      </button>
                    </div>

                    {!isKeyframeMode && (
                      <button
                        type="button"
                        onClick={enterCutoutToKeyframeMode}
                        className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300"
                      >
                        <Scissors className="h-4 w-4" />
                        Exportar recorte a Keyframe
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setMobilePanel('none');
                        setShortcutsOpen(true);
                      }}
                      className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] px-3 py-2 text-xs font-semibold text-[var(--studio-accent)]"
                    >
                      <HelpCircle className="h-4 w-4" />
                      Ver gestos táctiles y atajos (v0.83)
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MOBILE STUDIO BOTTOM DOCK (2-Tier Frosted Bar) */}
      <nav
        aria-label="Dock rápido de estudio móvil"
        className={`flex shrink-0 flex-col border-t border-white/10 bg-[var(--studio-panel)]/95 backdrop-blur-xl shadow-[0_-8px_24px_rgba(0,0,0,0.35)] ${
          isMobileUI ? '' : 'lg:hidden'
        } ${timelineVisible ? '' : 'pb-[env(safe-area-inset-bottom)]'}`}
      >
        {/* Tier 1: Scrollable Tool Chips + Active Dual Color + Brush Size Stepper */}
        <div className="flex items-center gap-1.5 border-b border-white/10 px-2 py-1.5">
          <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
            {TOOLS.map((t) => {
              const isActive = currentTool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    if (t.id === 'transform') {
                      startTransformTool();
                      return;
                    }
                    if (transformStateRef.current) commitTransform();
                    setCurrentTool(t.id);
                  }}
                  aria-label={t.name}
                  title={t.name}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition active:scale-95 ${
                    isActive
                      ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm'
                      : 'border-white/5 bg-[var(--studio-surface)]/80 text-gray-200'
                  }`}
                >
                  {TOOL_ICON_MAP[t.id] || <MousePointer className="h-4 w-4" />}
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 pl-1 border-l border-white/10">
            <button
              type="button"
              onClick={() => {
                const tmp = primaryColor;
                setPrimaryColor(secondaryColor);
                setSecondaryColor(tmp);
              }}
              aria-label="Color activo (tocar para intercambiar)"
              className="relative h-8 w-8 shrink-0 rounded-xl border border-white/10 bg-black/25 active:scale-95"
            >
              <span
                className="absolute bottom-1 right-1 h-3.5 w-3.5 rounded-full border border-black/80"
                style={{ backgroundColor: secondaryColor }}
              />
              <span
                className="absolute left-1 top-1 h-4 w-4 rounded-full border-2 border-white shadow"
                style={{ backgroundColor: primaryColor }}
              />
            </button>

            <div className="flex items-center rounded-xl border border-white/10 bg-black/25 p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setBrushSize((s) => stepBrushSize(s, -1))}
                aria-label="Reducir tamaño de pincel"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-200 active:bg-white/10"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="min-w-[36px] whitespace-nowrap px-0.5 text-center font-mono text-[10px] font-bold text-[var(--studio-accent)]">
                {brushSize}px
              </span>
              <button
                type="button"
                onClick={() => setBrushSize((s) => stepBrushSize(s, 1))}
                aria-label="Aumentar tamaño de pincel"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-200 active:bg-white/10"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Tier 2: 5 Equal Thumb Tabs */}
        <div className="grid grid-cols-5 gap-1 px-1.5 py-1.5">
          {isKeyframeMode ? (
            <button
              type="button"
              onClick={() => setMobilePanel((p) => (p === 'keyframes' ? 'none' : 'keyframes'))}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition active:scale-95 ${
                mobilePanel === 'keyframes'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'text-amber-300 hover:bg-white/5'
              }`}
            >
              <Diamond className="h-4 w-4" />
              <span>Animar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={enterCutoutToKeyframeMode}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition active:scale-95 ${
                kfCutoutMode
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'text-amber-300 hover:bg-white/5'
              }`}
            >
              <Scissors className="h-4 w-4" />
              <span>Recorte</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobilePanel((p) => (p === 'brushes' ? 'none' : 'brushes'))}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold transition active:scale-95 ${
              mobilePanel === 'brushes'
                ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm'
                : 'text-gray-200 hover:bg-white/5'
            }`}
          >
            <Brush className="h-4 w-4" />
            <span>Pincel</span>
          </button>

          <button
            type="button"
            onClick={() => setMobilePanel((p) => (p === 'layers' ? 'none' : 'layers'))}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold transition active:scale-95 ${
              mobilePanel === 'layers'
                ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm'
                : 'text-gray-200 hover:bg-white/5'
            }`}
          >
            <LayersIcon className="h-4 w-4" />
            <span>Capas</span>
          </button>

          <button
            type="button"
            onClick={() => setMobilePanel((p) => (p === 'color' ? 'none' : 'color'))}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold transition active:scale-95 ${
              mobilePanel === 'color'
                ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm'
                : 'text-gray-200 hover:bg-white/5'
            }`}
          >
            <span
              className="h-4 w-4 rounded-full border-2 border-white/85 shadow-sm"
              style={{ backgroundColor: primaryColor }}
            />
            <span>Color</span>
          </button>

          <button
            type="button"
            onClick={() => setMobilePanel((p) => (p === 'view' ? 'none' : 'view'))}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold transition active:scale-95 ${
              mobilePanel === 'view'
                ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm'
                : 'text-gray-200 hover:bg-white/5'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Vista</span>
          </button>
        </div>
      </nav>

      {audioGuide && (
        <audio ref={audioElRef} src={audioGuide.url} loop className="hidden" />
      )}

      {/* TIMELINE PANEL (Keyframes NLE OR Cel Animation Strip) */}
      {timelineVisible && !cleanMode &&
        (isKeyframeMode ? (
          <KeyframeTimelinePanel
            layers={project.layers}
            activeLayerIndex={activeLayerIndex}
            tracks={project.keyframeTracks || {}}
            durationSec={project.keyframeDurationSec || 4}
            fps={project.keyframeFps || 30}
            playheadTime={playheadTime}
            isPlaying={isPlaying}
            playMode={playMode}
            autoKeyframe={autoKeyframe}
            selectedKeyframeId={selectedKeyframeId}
            onSelectLayer={handleSelectLayer}
            onToggleAllowDraw={handleToggleAllowDraw}
            onToggleReceiveLight={handleToggleReceiveLight}
            onSeekTime={seekPlayheadTime}
            onTogglePlay={() => {
              if (!isPlaying) commitFrameToProject();
              setIsPlaying((p) => !p);
            }}
            onTogglePlayMode={() =>
              setPlayMode((m) => (m === 'normal' ? 'pingpong' : 'normal'))
            }
            onCycleDuration={() => {
              const opts = [2, 4, 6, 8, 10];
              const cur = project.keyframeDurationSec || 4;
              const nextDur = opts[(opts.indexOf(cur) + 1) % opts.length];
              onUpdateProject({ ...project, keyframeDurationSec: nextDur, updatedAt: Date.now() });
              if (playheadTimeRef.current > nextDur) seekPlayheadTime(nextDur);
            }}
            onCycleFps={() => {
              const opts = [12, 24, 30, 60];
              const cur = project.keyframeFps || 30;
              const nextFps = opts[(opts.indexOf(cur) + 1) % opts.length];
              onUpdateProject({ ...project, keyframeFps: nextFps, updatedAt: Date.now() });
            }}
            onToggleAutoKeyframe={() => setAutoKeyframe((a) => !a)}
            kfOnionSkin={kfOnionSkin}
            onToggleKfOnionSkin={() => {
              setKfOnionSkin((v) => !v);
              markDirty();
            }}
            snapToGrid={snapToGrid}
            onToggleSnapToGrid={() => setSnapToGrid((v) => !v)}
            showMotionPath={showMotionPath}
            onToggleMotionPath={() => {
              setShowMotionPath((v) => !v);
              markDirty();
            }}
            onAddOrUpdateKeyframe={handleAddOrUpdateKeyframe}
            onDeleteKeyframe={handleDeleteKeyframe}
            onStepKeyframe={(dir) => {
              const t = stepKeyframeTime(project.keyframeTracks, playheadTimeRef.current, dir);
              if (t !== null) seekPlayheadTime(t);
            }}
            onSelectKeyframe={(_layerId, kfId, t) => {
              setSelectedKeyframeId(kfId);
              seekPlayheadTime(t);
            }}
            onMoveKeyframeTime={handleMoveKeyframeTime}
            onOpenAnimTools={() => setActiveToolSection('anim')}
          />
        ) : (
          <TimelinePanel
            frames={project.frames}
            activeFrameIndex={activeFrameIndex}
            frameThumbnails={frameThumbnails}
            renderMode={project.renderMode}
            isPlaying={isPlaying}
            playMode={playMode}
            playFps={playFps}
            onionSkinEnabled={onionSkinEnabled}
            onionSkinOpacity={onionSkinOpacity}
            onionPrevCount={onionPrevCount}
            onionNextCount={onionNextCount}
            hasCopiedFrame={Boolean(copiedFrameData)}
            audioGuide={audioGuide}
            onSelectFrame={switchFrame}
            onTogglePlay={() => {
              if (!isPlaying) commitFrameToProject();
              setIsPlaying((p) => !p);
            }}
            onTogglePlayMode={() =>
              setPlayMode((m) => (m === 'normal' ? 'pingpong' : 'normal'))
            }
            onCycleFps={() => {
              const list = [1, 4, 8, 12, 16, 24, 30, 60];
              setPlayFps(list[(list.indexOf(playFps) + 1) % list.length]);
            }}
            onToggleOnionSkin={() => {
              const next = !onionSkinEnabled;
              setOnionSkinEnabled(next);
              if (next) buildOnionBuffers(project, activeFrameIndex);
              else {
                onionPrevRef.current = null;
                onionNextRef.current = null;
                onionPrevListRef.current = [];
                onionNextListRef.current = [];
                markDirty();
              }
            }}
            onChangeOnionOpacity={(op) => {
              setOnionSkinOpacity(op);
              markDirty();
            }}
            onChangeOnionPrevCount={(cnt) => {
              const clamped = Math.max(0, Math.min(4, cnt));
              setOnionPrevCount(clamped);
              if (onionSkinEnabled) buildOnionBuffers(project, activeFrameIndex, clamped, onionNextCount);
            }}
            onChangeOnionNextCount={(cnt) => {
              const clamped = Math.max(0, Math.min(4, cnt));
              setOnionNextCount(clamped);
              if (onionSkinEnabled) buildOnionBuffers(project, activeFrameIndex, onionPrevCount, clamped);
            }}
            onImportAudio={handleImportAudioGuide}
            onToggleAudioMute={() =>
              setAudioGuide((prev) => (prev ? { ...prev, muted: !prev.muted } : null))
            }
            onChangeAudioVolume={(vol) =>
              setAudioGuide((prev) => (prev ? { ...prev, volume: vol } : null))
            }
            onClearAudio={() => {
              if (audioGuide?.url) URL.revokeObjectURL(audioGuide.url);
              setAudioGuide(null);
            }}
            onOpenAnimTools={() => setActiveToolSection('anim')}
            onCycleFrameDuration={() => {
              const opts = [1, 2, 3, 4, 6, 8];
              const frames = project.frames.map((fr, idx) =>
                idx === activeFrameIndex
                  ? { ...fr, duration: opts[(opts.indexOf(fr.duration || 1) + 1) % opts.length] }
                  : fr
              );
              onUpdateProject({ ...project, frames });
            }}
            onMoveFrame={(dir) => {
              const tgt = activeFrameIndex + dir;
              if (tgt < 0 || tgt >= project.frames.length) return;
              const updated = commitFrameToProject();
              const frames = [...updated.frames];
              [frames[activeFrameIndex], frames[tgt]] = [frames[tgt], frames[activeFrameIndex]];
              onUpdateProject({ ...updated, frames });
              setActiveFrameIndex(tgt);
            }}
            onReverseFrames={() => {
              if (project.frames.length < 2) return;
              const updated = commitFrameToProject();
              const frames = [...updated.frames].reverse();
              const nextProj = { ...updated, frames };
              const nextIdx = frames.length - 1 - activeFrameIndex;
              onUpdateProject(nextProj);
              setActiveFrameIndex(nextIdx);
              loadFrameCanvases(nextProj, nextIdx);
              refreshFrameThumbnails(nextProj);
            }}
            onCopyFrame={() => {
              const updated = commitFrameToProject();
              setCopiedFrameData({ ...updated.frames[activeFrameIndex].layerData });
              onShowToast('Fotograma copiado');
            }}
            onPasteFrame={() => {
              if (!copiedFrameData) return;
              const frames = project.frames.map((fr, idx) =>
                idx === activeFrameIndex ? { ...fr, layerData: { ...copiedFrameData } } : fr
              );
              const nextProj = { ...project, frames };
              onUpdateProject(nextProj);
              loadFrameCanvases(nextProj, activeFrameIndex);
              refreshFrameThumbnails(nextProj);
            }}
            onOpenPreviewModal={async () => {
              setIsPlaying(false);
              const updated = commitFrameToProject();
              const list: HTMLCanvasElement[] = [];
              for (let i = 0; i < updated.frames.length; i++) {
                list.push(await renderCompositeProjectFrame(updated, i, 1));
              }
              setAnimPreviewFrames(list);
              setAnimPreviewIdx(activeFrameIndex);
              setAnimPreviewPlaying(true);
              setAnimPreviewOpen(true);
            }}
            onAddTweenFrame={handleAddTweenFrame}
            onDuplicateFrame={handleDuplicateFrame}
            onAddFrame={handleAddFrame}
            onDeleteFrame={() => {
              if (project.frames.length <= 1) return onShowToast('Mínimo 1 fotograma');
              const frames = project.frames.filter((_, i) => i !== activeFrameIndex);
              const nextIdx = Math.max(0, Math.min(activeFrameIndex, frames.length - 1));
              const nextProj = { ...project, frames };
              onUpdateProject(nextProj);
              setActiveFrameIndex(nextIdx);
              loadFrameCanvases(nextProj, nextIdx);
              refreshFrameThumbnails(nextProj);
            }}
          />
        ))}

      {/* MODALS */}
      <BackgroundModal
        open={bgModalOpen}
        project={project}
        onClose={() => setBgModalOpen(false)}
        onChangeBg={(background: BackgroundConfig) => {
          onUpdateProject({ ...project, background });
          markDirty();
        }}
        onChangeBgOptions={(bgOptions: BgOptions) => {
          onUpdateProject({ ...project, bgOptions });
          markDirty();
        }}
        onFillLayerWithBg={() => {
          const l = project.layers[activeLayerIndex];
          if (!l || l.isGroup || l.locked) return onShowToast('Capa bloqueada');
          if (project.background.type === 'transparent') {
            return onShowToast('Selecciona un color sólido o gradiente');
          }
          const c = layerCanvasesRef.current[l.id];
          if (!c) return;
          pushUndo('Rellenar fondo');
          drawBackgroundToCtx(c.getContext('2d')!, 0, 0, c.width, c.height, project.background, true);
          markDirty();
          commitFrameToProject();
        }}
        onClearAllLayers={() => {
          pushUndo('Limpiar todo');
          for (const l of project.layers) {
            if (l.isGroup) continue;
            const c = layerCanvasesRef.current[l.id];
            if (c) c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
          }
          markDirty();
          commitFrameToProject();
        }}
        onCropToContent={handleCropToContent}
        onResizeCanvas={handleResizeCanvas}
      />

      <ExportModal
        open={exportModalOpen}
        project={project}
        exportScale={exportScale}
        exportBgMode={exportBgMode}
        onClose={() => setExportModalOpen(false)}
        onChangeScale={setExportScale}
        onChangeBgMode={setExportBgMode}
        onExportPng={async () => {
          const c = await renderCompositeProjectFrame(project, activeFrameIndex, exportScale, {
            overrideBg: getEffectiveExportBg(),
            maxDim: 4096,
            timeSec: isKeyframeMode ? playheadTime : undefined,
          });
          triggerDownload(c.toDataURL('image/png'), `${safeName}.png`);
          setExportModalOpen(false);
        }}
        onExportWebp={async () => {
          const c = await renderCompositeProjectFrame(project, activeFrameIndex, exportScale, {
            overrideBg: getEffectiveExportBg(),
            maxDim: 4096,
            timeSec: isKeyframeMode ? playheadTime : undefined,
          });
          triggerDownload(c.toDataURL('image/webp', 0.92), `${safeName}.webp`);
          setExportModalOpen(false);
        }}
        onExportJpg={async () => {
          const c = await renderCompositeProjectFrame(project, activeFrameIndex, exportScale, {
            overrideBg: getEffectiveExportBg(),
            maxDim: 4096,
            timeSec: isKeyframeMode ? playheadTime : undefined,
          });
          const out = document.createElement('canvas');
          out.width = c.width;
          out.height = c.height;
          const x = out.getContext('2d')!;
          x.fillStyle = '#ffffff';
          x.fillRect(0, 0, out.width, out.height);
          x.drawImage(c, 0, 0);
          triggerDownload(out.toDataURL('image/jpeg', 0.92), `${safeName}.jpg`);
          setExportModalOpen(false);
        }}
        onExportSvg={async () => {
          const c = await renderCompositeProjectFrame(project, activeFrameIndex, 1, {
            overrideBg: getEffectiveExportBg(),
            maxDim: 512,
            timeSec: isKeyframeMode ? playheadTime : undefined,
          });
          const ctx = c.getContext('2d')!;
          const img = ctx.getImageData(0, 0, c.width, c.height);
          const svg = rasterToSvgString(img.data, c.width, c.height, exportScale);
          const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
          triggerDownload(URL.createObjectURL(blob), `${safeName}.svg`);
          setExportModalOpen(false);
          onShowToast('SVG vectorial descargado');
        }}
        onExportSpriteSheetJson={async () => {
          const overrideBg = getEffectiveExportBg();
          const framesToExport = project.frames.length;
          const cols = Math.ceil(Math.sqrt(framesToExport));
          const pad = 2;
          const margin = 2;
          const rendered: HTMLCanvasElement[] = [];
          for (let i = 0; i < framesToExport; i++) {
            rendered.push(
              await renderCompositeProjectFrame(project, i, exportScale, {
                overrideBg,
                maxDim: 1024,
              })
            );
          }
          const fw = rendered[0]?.width || project.width;
          const fh = rendered[0]?.height || project.height;
          const durs = project.frames.map((f) => Math.round((1000 / Math.max(1, playFps)) * (f.duration || 1)));
          const meta = buildSpriteSheetMetadata(`${safeName}_sheet.png`, fw, fh, durs, cols, pad, margin);
          const sheet = document.createElement('canvas');
          sheet.width = meta.sheetWidth;
          sheet.height = meta.sheetHeight;
          const sCtx = sheet.getContext('2d')!;
          rendered.forEach((cv, idx) => {
            const f = meta.frames[idx].frame;
            sCtx.drawImage(cv, f.x, f.y);
          });
          triggerDownload(sheet.toDataURL('image/png'), `${safeName}_sheet.png`);
          const metaBlob = new Blob([JSON.stringify(meta, null, 2)], { type: 'application/json' });
          triggerDownload(URL.createObjectURL(metaBlob), `${safeName}_sheet.json`);
          setExportModalOpen(false);
          onShowToast('Sprite Sheet PNG + JSON (Godot/Unity) descargados');
        }}
        onExportMp4={async () => {
          const updated = commitFrameToProject();
          if (typeof MediaRecorder === 'undefined') {
            return onShowToast('Tu navegador no soporta grabación de video');
          }
          const { mime, ext } = getPreferredVideoMimeType(true);
          onShowToast(`Renderizando video .${ext.toUpperCase()}...`);
          const overrideBg = getEffectiveExportBg();
          const isKf = updated.type === 'keyframe';
          const fps = isKf ? Math.min(30, updated.keyframeFps || 30) : Math.max(1, playFps);
          const dur = isKf ? Math.max(1, updated.keyframeDurationSec || 4) : Math.max(0.5, updated.frames.length / fps);
          const totalFrames = Math.max(2, Math.min(90, Math.round(dur * fps)));
          const first = await renderCompositeProjectFrame(updated, 0, exportScale, {
            overrideBg,
            maxDim: 1280,
            timeSec: isKf ? 0 : undefined,
          });
          const recCanvas = document.createElement('canvas');
          recCanvas.width = first.width;
          recCanvas.height = first.height;
          const rCtx = recCanvas.getContext('2d')!;
          const stream = recCanvas.captureStream(fps);
          const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
          const chunks: Blob[] = [];
          recorder.ondataavailable = (ev) => {
            if (ev.data.size > 0) chunks.push(ev.data);
          };
          const done = new Promise<void>((res) => {
            recorder.onstop = () => {
              const blob = new Blob(chunks, { type: mime });
              triggerDownload(URL.createObjectURL(blob), `${safeName}.${ext}`);
              res();
            };
          });
          recorder.start();
          for (let i = 0; i < totalFrames; i++) {
            const t = (i / Math.max(1, totalFrames - 1)) * dur;
            const fIdx = isKf ? activeFrameIndex : Math.min(updated.frames.length - 1, Math.floor((i / totalFrames) * updated.frames.length));
            const cv = await renderCompositeProjectFrame(updated, fIdx, exportScale, {
              overrideBg,
              maxDim: 1280,
              timeSec: isKf ? t : undefined,
            });
            rCtx.clearRect(0, 0, recCanvas.width, recCanvas.height);
            rCtx.drawImage(cv, 0, 0);
            await new Promise((r) => setTimeout(r, 1000 / fps));
          }
          recorder.stop();
          await done;
          setExportModalOpen(false);
          onShowToast(`Video .${ext.toUpperCase()} descargado`);
        }}
        onExportSpriteSheet={async () => {
          const overrideBg = getEffectiveExportBg();
          const renderedFrames: HTMLCanvasElement[] = [];
          if (isKeyframeMode) {
            const dur = project.keyframeDurationSec || 4;
            const n = 12;
            for (let i = 0; i < n; i++) {
              const t = (i / (n - 1)) * dur;
              renderedFrames.push(
                await renderCompositeProjectFrame(project, activeFrameIndex, exportScale, {
                  overrideBg,
                  maxDim: Math.max(64, Math.floor(4096 / n)),
                  timeSec: t,
                })
              );
            }
          } else {
            const n = project.frames.length;
            for (let i = 0; i < n; i++) {
              renderedFrames.push(
                await renderCompositeProjectFrame(project, i, exportScale, {
                  overrideBg,
                  maxDim: Math.max(64, Math.floor(4096 / Math.max(1, n))),
                })
              );
            }
          }
          const n = renderedFrames.length;
          const fw = renderedFrames[0]?.width || project.width;
          const fh = renderedFrames[0]?.height || project.height;
          const sheet = document.createElement('canvas');
          sheet.width = fw * n;
          sheet.height = fh;
          const x = sheet.getContext('2d')!;
          renderedFrames.forEach((fc, i) => x.drawImage(fc, i * fw, 0));
          triggerDownload(sheet.toDataURL('image/png'), `${safeName}_sheet.png`);
          setExportModalOpen(false);
        }}
        onExportGif={handleExportAnimatedGif}
        onExportVideo={handleExportVideo}
        onStartExportToKeyframe={enterCutoutToKeyframeMode}
        onExportJson={() => {
          const blob = new Blob([JSON.stringify({ ...project, version: '0.45' })], {
            type: 'application/json',
          });
          triggerDownload(URL.createObjectURL(blob), `${safeName}.json`);
          setExportModalOpen(false);
        }}
        onCopyPng={async () => {
          try {
            const c = await renderCompositeProjectFrame(project, activeFrameIndex, exportScale, {
              overrideBg: getEffectiveExportBg(),
              maxDim: 4096,
              timeSec: isKeyframeMode ? playheadTime : undefined,
            });
            const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
            if (blob) {
              await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
              onShowToast('Imagen PNG copiada al portapapeles');
            }
          } catch {
            onShowToast('No se pudo copiar al portapapeles');
          }
        }}
        onExportPngSequence={async () => {
          const overrideBg = getEffectiveExportBg();
          if (isKeyframeMode) {
            const dur = project.keyframeDurationSec || 4;
            const fps = Math.min(30, project.keyframeFps || 30);
            const count = Math.min(60, Math.max(2, Math.round(dur * fps)));
            for (let i = 0; i < count; i++) {
              const t = (i / (count - 1)) * dur;
              const c = await renderCompositeProjectFrame(project, activeFrameIndex, exportScale, {
                overrideBg,
                maxDim: 1920,
                timeSec: t,
              });
              triggerDownload(
                c.toDataURL('image/png'),
                `${safeName}_kf_${String(i + 1).padStart(3, '0')}.png`
              );
              await new Promise((r) => setTimeout(r, 90));
            }
          } else {
            for (let i = 0; i < project.frames.length; i++) {
              const c = await renderCompositeProjectFrame(project, i, exportScale, {
                overrideBg,
                maxDim: 4096,
              });
              triggerDownload(
                c.toDataURL('image/png'),
                `${safeName}_${String(i + 1).padStart(3, '0')}.png`
              );
              await new Promise((r) => setTimeout(r, 120));
            }
          }
          setExportModalOpen(false);
        }}
      />

      <ExportToKeyframeModal
        open={exportToKfModalOpen}
        cutoutDataUrl={kfCutoutPreview?.dataUrl || null}
        cutoutWidth={kfCutoutPreview?.bbox.w || 0}
        cutoutHeight={kfCutoutPreview?.bbox.h || 0}
        trimmedByAutoFit={Boolean(kfCutoutPreview?.trimmedByAutoFit)}
        autoModeUsed={kfCutoutPreview?.autoModeUsed || 'alpha-fit'}
        defaultLayerName={`${project.layers[activeLayerIndex]?.name || 'Recorte'} (${project.name})`}
        keyframeProjects={keyframeProjects}
        onClose={() => setExportToKfModalOpen(false)}
        onConfirmExport={(opts) => {
          if (!kfCutoutPreview) return;
          onExportCutoutToKeyframe({
            cutoutCanvas: kfCutoutPreview.canvas,
            sourceRenderMode: project.renderMode,
            ...opts,
          });
          setExportToKfModalOpen(false);
          exitCutoutToKeyframeMode();
        }}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* Stats Modal */}
      {statsOpen && statsData && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
          <div className="flex w-full sm:max-w-sm flex-col gap-3 rounded-t-2xl sm:rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-4 sm:p-5 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--studio-border)] pb-3">
              <h2 className="text-sm font-bold text-white">Análisis del Lienzo</h2>
              <button
                type="button"
                onClick={() => setStatsOpen(false)}
                className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-gray-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 font-mono text-xs">
              <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3">
                <div className="text-[10px] text-[var(--studio-muted)]">Resolución</div>
                <div className="mt-0.5 font-bold text-white">
                  {formatDimensionsPair(project.origW, project.origH)}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3">
                <div className="text-[10px] text-[var(--studio-muted)]">Colores únicos</div>
                <div className="mt-0.5 font-bold text-[var(--studio-accent)]">{statsData.colors}</div>
              </div>
              <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3">
                <div className="text-[10px] text-[var(--studio-muted)]">Píxeles opacos</div>
                <div className="mt-0.5 font-bold text-emerald-300">
                  {statsData.pixels.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3">
                <div className="text-[10px] text-[var(--studio-muted)]">Capas / Frames</div>
                <div className="mt-0.5 font-bold text-amber-300">
                  {project.layers.length} / {project.frames.length}
                </div>
              </div>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-[var(--studio-muted)]">
                Colores dominantes:
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {statsData.topColors.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => {
                      setPrimaryColor(h);
                      setStatsOpen(false);
                    }}
                    className="flex items-center gap-1.5 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 font-mono text-[10px]"
                  >
                    <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: h }} />
                    {h.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Text Prompt Modal */}
      {textModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const l = project.layers[activeLayerIndex];
              const ac = l ? layerCanvasesRef.current[l.id] : null;
              if (ac && textInputVal.trim()) {
                pushUndo('Texto');
                const x = ac.getContext('2d')!;
                x.save();
                x.globalAlpha = brushOpacity;
                x.fillStyle = primaryColor;
                if (l.alphaLock) x.globalCompositeOperation = 'source-atop';
                x.font = `800 ${Math.max(10, Math.round(getBufferBrushSize() * 4))}px sans-serif`;
                x.textBaseline = 'top';
                x.fillText(textInputVal, textModalOpen.x, textModalOpen.y);
                x.restore();
                markDirty();
                commitFrameToProject();
              }
              setTextModalOpen(null);
            }}
            className="flex w-full max-w-xs flex-col gap-3 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-4 shadow-2xl"
          >
            <h3 className="text-xs font-bold text-white">Insertar Texto en Lienzo</h3>
            <input
              type="text"
              autoFocus
              value={textInputVal}
              onChange={(e) => setTextInputVal(e.target.value)}
              className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 text-xs text-white outline-none focus:border-[var(--studio-accent)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTextModalOpen(null)}
                className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3 py-1.5 text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-md bg-[var(--studio-accent)] px-3 py-1.5 text-xs font-bold text-[var(--studio-accent-fg)]"
              >
                Insertar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Animation Preview Modal */}
      {animPreviewOpen && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/90 p-4">
          <div className="flex w-full max-w-2xl items-center justify-between text-xs">
            <span className="font-bold text-white">{project.name} — Vista previa</span>
            <span className="font-mono text-[var(--studio-accent)]">
              {animPreviewIdx + 1}/{animPreviewFrames.length}
            </span>
          </div>
          <div className="checker-bg flex h-[62dvh] w-full max-w-2xl items-center justify-center overflow-hidden rounded-xl border border-[var(--studio-border)]">
            <canvas
              ref={animPreviewCanvasRef}
              className="max-h-full max-w-full object-contain"
              style={{ imageRendering: project.renderMode === 'pixel' ? 'pixelated' : 'auto' }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAnimPreviewPlaying(false);
                setAnimPreviewIdx(
                  (i) => (i - 1 + animPreviewFrames.length) % animPreviewFrames.length
                );
              }}
              className="flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3 py-1.5 text-xs font-semibold"
            >
              <StepBack className="h-3.5 w-3.5" />
              Ant
            </button>
            <button
              type="button"
              onClick={() => setAnimPreviewPlaying((p) => !p)}
              className="flex items-center gap-1 rounded-lg bg-[var(--studio-accent)] px-4 py-1.5 text-xs font-bold text-[var(--studio-accent-fg)]"
            >
              {animPreviewPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {animPreviewPlaying ? 'Pausa' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => {
                setAnimPreviewPlaying(false);
                setAnimPreviewIdx((i) => (i + 1) % animPreviewFrames.length);
              }}
              className="flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3 py-1.5 text-xs font-semibold"
            >
              Sig
              <StepForward className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setAnimPreviewOpen(false)}
              className="rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-300"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* Contextual Tool Sheets distributed across Drawing, Pixel Art, Animation, Layers & View */}
      <StudioExtrasDrawer
        section={activeToolSection}
        onClose={() => setActiveToolSection(null)}
        primaryColor={primaryColor}
        secondaryColor={secondaryColor}
        liquifyActive={liquifyActive}
        liquifyMode={liquifyMode}
        onToggleLiquify={(active, mode) => {
          setLiquifyActive(active);
          setLiquifyMode(mode);
          if (active) onShowToast(`Licuar (${mode}) activado`);
        }}
        onOpenBezierPen={() => setBezierPenOpen(true)}
        perspective={perspectiveCfg}
        onChangePerspective={setPerspectiveCfg}
        ruler={rulerCfg}
        onChangeRuler={setRulerCfg}
        stylusPressure={stylusPressure}
        stylusTilt={stylusTilt}
        onToggleStylusPressure={() => setStylusPressure((v) => !v)}
        onToggleStylusTilt={() => setStylusTilt((v) => !v)}
        onApplyCustomBrush={(preset) => {
          setBrushSize(preset.size);
          setBrushOpacity(Math.max(0.05, Math.min(1, preset.flow / 100)));
          setScatterLevel(preset.scatter);
          onShowToast(`Pincel "${preset.name}" aplicado`);
        }}
        adjBrushMode={adjBrushMode}
        onSelectAdjBrush={(m) => {
          setAdjBrushMode(m);
          onShowToast(m ? `Pincel de ajuste: ${m}` : 'Pincel de ajuste desactivado');
        }}
        cloneStampActive={cloneStampActive}
        onToggleCloneStamp={(a) => {
          setCloneStampActive(a);
          if (a) onShowToast('Tampón de Clonar activo');
        }}
        tilemapPreview={tilemapPreview}
        onToggleTilemapPreview={() => {
          setTilemapPreview((v) => !v);
          onShowToast(tilemapPreview ? 'Mosaico 3×3 desactivado' : 'Mosaico 3×3 activado');
        }}
        onSmartOutline={(mode, thickness) => {
          const l = project.layers[activeLayerIndex];
          const cv = l ? layerCanvasesRef.current[l.id] : null;
          if (!l || !cv || l.locked) return onShowToast('Selecciona una capa desbloqueada');
          pushUndo(`Auto-outline ${mode}`);
          const ctx = cv.getContext('2d')!;
          const img = ctx.getImageData(0, 0, cv.width, cv.height);
          const out = smartAutoOutlineRGBA(img.data, cv.width, cv.height, primaryColor, mode, thickness);
          ctx.putImageData(new ImageData(new Uint8ClampedArray(out), cv.width, cv.height), 0, 0);
          invalidateLayerFXCache(cv);
          markDirty();
          commitFrameToProject();
          onShowToast(`Auto-outline (${mode === 'autoShade' ? 'Sombra' : 'Sólido'}) aplicado`);
        }}
        onReplaceColor={(fromHex, toHex, tol, allFrames) => {
          const l = project.layers[activeLayerIndex];
          const cv = l ? layerCanvasesRef.current[l.id] : null;
          if (!l || !cv || l.locked) return onShowToast('Selecciona una capa desbloqueada');
          pushUndo('Reemplazar color');
          const ctx = cv.getContext('2d')!;
          const img = ctx.getImageData(0, 0, cv.width, cv.height);
          const res = replaceColorRGBA(img.data, cv.width, cv.height, fromHex, toHex, tol);
          ctx.putImageData(new ImageData(new Uint8ClampedArray(res.data), cv.width, cv.height), 0, 0);
          invalidateLayerFXCache(cv);
          markDirty();
          commitFrameToProject();
          onShowToast(
            allFrames
              ? `${res.replacedCount} px reemplazados (capa activa + aviso global)`
              : `${res.replacedCount} px reemplazados`
          );
        }}
        onApplyRotSprite={(deg) => {
          const l = project.layers[activeLayerIndex];
          const cv = l ? layerCanvasesRef.current[l.id] : null;
          if (!l || !cv || l.locked) return onShowToast('Selecciona una capa desbloqueada');
          pushUndo(`RotSprite ${deg}°`);
          const ctx = cv.getContext('2d')!;
          const img = ctx.getImageData(0, 0, cv.width, cv.height);
          const rot = rotSpriteRGBA(img.data, cv.width, cv.height, deg);
          ctx.clearRect(0, 0, cv.width, cv.height);
          ctx.putImageData(new ImageData(new Uint8ClampedArray(rot), cv.width, cv.height), 0, 0);
          invalidateLayerFXCache(cv);
          markDirty();
          commitFrameToProject();
          onShowToast(`RotSprite ${deg}° aplicado`);
        }}
        onApplyRampShade={(angleDeg, strength, useBayer) => {
          const l = project.layers[activeLayerIndex];
          const cv = l ? layerCanvasesRef.current[l.id] : null;
          if (!l || !cv || l.locked) return onShowToast('Selecciona una capa desbloqueada');
          pushUndo('Auto-sombra rampa');
          const ctx = cv.getContext('2d')!;
          const img = ctx.getImageData(0, 0, cv.width, cv.height);
          const out = applyDirectionalRampShadeRGBA(img.data, cv.width, cv.height, angleDeg, strength, useBayer);
          ctx.putImageData(new ImageData(new Uint8ClampedArray(out), cv.width, cv.height), 0, 0);
          invalidateLayerFXCache(cv);
          markDirty();
          commitFrameToProject();
          onShowToast('Rampa de sombreado aplicada');
        }}
        gridSubdiv={gridSubdiv}
        gridIsometric={gridIsometric}
        onChangeGridSubdiv={(s, iso) => {
          setGridSubdiv(s);
          setGridIsometric(iso);
        }}
        paletteAudit={paletteAudit}
        onRefreshPaletteAudit={() => {
          const l = project.layers[activeLayerIndex];
          const cv = l ? layerCanvasesRef.current[l.id] : displayCanvasRef.current;
          if (!cv) return;
          const ctx = cv.getContext('2d');
          if (!ctx) return;
          const img = ctx.getImageData(0, 0, cv.width, cv.height);
          setPaletteAudit(analyzePaletteHistogram(img.data, cv.width, cv.height));
        }}
        bezierCurve={bezierCurve}
        onChangeBezierCurve={setBezierCurve}
        showMotionPath={showMotionPath}
        onToggleMotionPath={() => setShowMotionPath((v) => !v)}
        audioName={audioGuide?.name || null}
        onLoadAudioFile={handleImportAudioGuide}
        onClearAudio={() => setAudioGuide(null)}
        virtualCamera={virtualCamera}
        onChangeVirtualCamera={setVirtualCamera}
        onionPrevTint={onionPrevTint}
        onionNextTint={onionNextTint}
        onionSteps={onionPrevCount}
        onChangeOnionAdvanced={(prev, next, steps) => {
          setOnionPrevTint(prev);
          setOnionNextTint(next);
          setOnionPrevCount(steps);
        }}
        rigBones={rigBones}
        onChangeRigBones={setRigBones}
        onStampRigGuide={() => {
          const l = project.layers[activeLayerIndex];
          const cv = l ? layerCanvasesRef.current[l.id] : null;
          if (!l || !cv || l.locked) return onShowToast('Selecciona una capa desbloqueada');
          pushUndo('Guía huesos 2D');
          const ctx = cv.getContext('2d')!;
          const solved = solveBoneChainFK(rigBones, cv.width * 0.5, cv.height * 0.52);
          ctx.save();
          ctx.strokeStyle = primaryColor;
          ctx.lineWidth = Math.max(2, cv.width * 0.012);
          ctx.lineCap = 'round';
          for (const b of solved) {
            ctx.beginPath();
            ctx.moveTo(b.start.x, b.start.y);
            ctx.lineTo(b.end.x, b.end.y);
            ctx.stroke();
          }
          ctx.restore();
          invalidateLayerFXCache(cv);
          markDirty();
          commitFrameToProject();
          onShowToast('Estructura FK estampada en capa');
        }}
        motionTrailEnabled={motionTrailEnabled}
        onToggleMotionTrail={() => setMotionTrailEnabled((v) => !v)}
        onShiftWrap={(dx, dy) => {
          const l = project.layers[activeLayerIndex];
          const cv = l ? layerCanvasesRef.current[l.id] : null;
          if (!l || !cv || l.locked) return onShowToast('Selecciona una capa desbloqueada');
          pushUndo('Wrap-around');
          const ctx = cv.getContext('2d')!;
          const img = ctx.getImageData(0, 0, cv.width, cv.height);
          const out = shiftLayerWrapRGBA(img.data, cv.width, cv.height, dx, dy);
          ctx.putImageData(new ImageData(new Uint8ClampedArray(out), cv.width, cv.height), 0, 0);
          invalidateLayerFXCache(cv);
          markDirty();
          commitFrameToProject();
          onShowToast(`Desplazado Wrap (${dx}, ${dy})`);
        }}
        onCreateLayerMask={() => {
          handleToggleClipMask();
          onShowToast('Máscara de recorte / capa aplicada');
        }}
        onToggleLayerMask={handleToggleClipMask}
        onApplyAdjustment={(cfg: AdjustmentLayerConfig) => {
          const l = project.layers[activeLayerIndex];
          const cv = l ? layerCanvasesRef.current[l.id] : null;
          if (!l || !cv || l.locked) return onShowToast('Selecciona una capa desbloqueada');
          pushUndo('Ajuste/Niveles');
          const ctx = cv.getContext('2d')!;
          const img = ctx.getImageData(0, 0, cv.width, cv.height);
          const out = applyAdjustmentRGBA(img.data, cfg);
          ctx.putImageData(new ImageData(new Uint8ClampedArray(out), cv.width, cv.height), 0, 0);
          invalidateLayerFXCache(cv);
          markDirty();
          commitFrameToProject();
          onShowToast('Ajuste de brillo, contraste y niveles aplicado');
        }}
        onRenderEditableText={(meta: EditableTextLayerMeta) => {
          const l = project.layers[activeLayerIndex];
          const cv = l ? layerCanvasesRef.current[l.id] : null;
          if (!l || !cv || l.locked) return onShowToast('Selecciona una capa desbloqueada');
          pushUndo('Texto editable');
          const ctx = cv.getContext('2d')!;
          ctx.save();
          ctx.font = `bold ${meta.fontSize}px ${meta.fontFamily}`;
          ctx.textAlign = meta.align;
          ctx.textBaseline = 'middle';
          ctx.fillStyle = meta.color;
          ctx.strokeStyle = meta.strokeColor;
          ctx.lineWidth = meta.strokeWidth;
          const x = cv.width * meta.x;
          const y = cv.height * meta.y;
          if (meta.strokeWidth > 0) ctx.strokeText(meta.text, x, y);
          ctx.fillText(meta.text, x, y);
          ctx.restore();
          invalidateLayerFXCache(cv);
          markDirty();
          commitFrameToProject();
          onShowToast(`Texto "${meta.text}" renderizado`);
        }}
        gapClosingSize={gapClosingSize}
        onChangeGapClosingSize={setGapClosingSize}
        onOpenWarpOverlay={() => setWarpOverlayOpen(true)}
        onAlignLayers={(mode: AlignMode) => {
          const rects = project.layers
            .filter((l) => !l.isGroup && l.visible)
            .map((l) => {
              const cv = layerCanvasesRef.current[l.id];
              if (!cv) return null;
              const box = computeContentBBox(cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height);
              return box ? { id: l.id, x: box.x, y: box.y, w: box.w, h: box.h } : null;
            })
            .filter((x): x is NonNullable<typeof x> => x !== null);
          const offsets = computeLayerAlignOffsets(rects, project.width, project.height, mode);
          let moved = 0;
          for (const [id, off] of Object.entries(offsets)) {
            const cv = layerCanvasesRef.current[id];
            if (!cv || (off.dx === 0 && off.dy === 0)) continue;
            const tmp = document.createElement('canvas');
            tmp.width = cv.width;
            tmp.height = cv.height;
            tmp.getContext('2d')!.drawImage(cv, off.dx, off.dy);
            const ctx = cv.getContext('2d')!;
            ctx.clearRect(0, 0, cv.width, cv.height);
            ctx.drawImage(tmp, 0, 0);
            invalidateLayerFXCache(cv);
            moved++;
          }
          if (moved > 0) {
            markDirty();
            commitFrameToProject();
            onShowToast(`Alineación (${mode}) aplicada a ${moved} capa(s)`);
          } else {
            onShowToast('Las capas ya están alineadas');
          }
        }}
        historyEntries={undoStackRef.current.map((e, i) => ({
          index: i,
          label: e.label || `Paso ${i + 1}`,
          isCurrent: i === undoStackRef.current.length - 1,
        }))}
        onJumpHistory={(targetIdx) => {
          const steps = undoStackRef.current.length - 1 - targetIdx;
          for (let s = 0; s < steps; s++) handleUndo();
        }}
        refWindowOpen={refWindowOpen}
        onToggleRefWindow={() => setRefWindowOpen((v) => !v)}
        navigatorOpen={navigatorOpen}
        onToggleNavigator={() => setNavigatorOpen((v) => !v)}
        shortcutProfile={shortcutState.profile}
        shortcutKeys={shortcutState.keys}
        onChangeShortcuts={(profile, keys) => {
          setShortcutState({ profile, keys });
          saveShortcutBindings(profile, keys);
          onShowToast(`Atajos: perfil ${profile}`);
        }}
        zenMode={zenMode}
        onToggleZenMode={() => {
          setZenMode((v) => !v);
          onShowToast(zenMode ? 'Modo normal restaurado' : 'Modo Zen activado');
        }}
        onCaptureBeforeSnapshot={() => {
          const cv = displayCanvasRef.current;
          if (cv) {
            setBeforeAfterSrc(cv.toDataURL('image/png'));
            onShowToast('Instantánea “Antes” capturada');
          }
        }}
        beforeAfterOpen={Boolean(beforeAfterSrc)}
        onCloseBeforeAfter={() => setBeforeAfterSrc(null)}
        timelapseRecording={timelapseRecording}
        timelapseFrameCount={timelapseFrames.length}
        onToggleTimelapse={() => {
          if (!timelapseRecording) {
            const snap = displayCanvasRef.current?.toDataURL('image/webp', 0.7);
            setTimelapseFrames(snap ? [snap] : []);
            setTimelapseRecording(true);
            onShowToast('Grabando Timelapse...');
          } else {
            const snap = displayCanvasRef.current?.toDataURL('image/webp', 0.7);
            if (snap) setTimelapseFrames((f) => [...f, snap]);
            setTimelapseRecording(false);
            onShowToast('Timelapse detenido');
          }
        }}
        onExportTimelapse={async () => {
          if (timelapseFrames.length < 2) return onShowToast('Necesitas al menos 2 capturas');
          const { mime, ext } = getPreferredVideoMimeType(false);
          const rec = document.createElement('canvas');
          rec.width = 720;
          rec.height = 720;
          const rCtx = rec.getContext('2d')!;
          const stream = rec.captureStream(6);
          const recorder = new MediaRecorder(stream, { mimeType: mime });
          const chunks: Blob[] = [];
          recorder.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };
          const done = new Promise<void>((res) => {
            recorder.onstop = () => {
              triggerDownload(URL.createObjectURL(new Blob(chunks, { type: mime })), `${safeName}_timelapse.${ext}`);
              res();
            };
          });
          recorder.start();
          for (const src of timelapseFrames) {
            const img = await loadImageAsync(src);
            rCtx.fillStyle = '#0f172a';
            rCtx.fillRect(0, 0, 720, 720);
            rCtx.drawImage(img, 0, 0, 720, 720);
            await new Promise((r) => setTimeout(r, 180));
          }
          recorder.stop();
          await done;
          onShowToast('Timelapse descargado');
        }}
      />

      <FloatingReferenceWindow
        open={refWindowOpen}
        onClose={() => setRefWindowOpen(false)}
        onPickColor={(hex) => {
          setPrimaryColor(hex);
          onShowToast(`Color tomado: ${hex}`);
        }}
      />

      <FloatingNavigator
        open={navigatorOpen}
        previewSrc={displayCanvasRef.current?.toDataURL('image/png', 0.4) || null}
        zoom={viewZoomPct / 100}
        onResetView={() => fitCanvasToScreen()}
        onClose={() => setNavigatorOpen(false)}
      />

      <BeforeAfterOverlay
        open={Boolean(beforeAfterSrc)}
        beforeSrc={beforeAfterSrc}
        onClose={() => setBeforeAfterSrc(null)}
      />

      <BezierPenOverlay
        open={bezierPenOpen}
        canvasW={project.width}
        canvasH={project.height}
        onClose={() => setBezierPenOpen(false)}
        onRasterize={(pts) => {
          const l = project.layers[activeLayerIndex];
          const cv = l ? layerCanvasesRef.current[l.id] : null;
          if (!l || !cv || l.locked) return onShowToast('Selecciona una capa desbloqueada');
          pushUndo('Curva Bézier');
          const ctx = cv.getContext('2d')!;
          ctx.save();
          ctx.strokeStyle = primaryColor;
          ctx.lineWidth = Math.max(1, getBufferBrushSize());
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();
          ctx.restore();
          invalidateLayerFXCache(cv);
          markDirty();
          commitFrameToProject();
          onShowToast('Curva Bézier rasterizada');
        }}
      />

      <WarpQuadOverlay
        open={warpOverlayOpen}
        layerPreviewSrc={layerThumbnails[project.layers[activeLayerIndex]?.id] || null}
        canvasW={project.width}
        canvasH={project.height}
        onClose={() => setWarpOverlayOpen(false)}
        onApply={(corners) => {
          const l = project.layers[activeLayerIndex];
          const cv = l ? layerCanvasesRef.current[l.id] : null;
          if (!l || !cv || l.locked) return onShowToast('Selecciona una capa desbloqueada');
          pushUndo('Warp 4 esquinas');
          const ctx = cv.getContext('2d')!;
          const img = ctx.getImageData(0, 0, cv.width, cv.height);
          const warped = warpQuadRGBA(img.data, cv.width, cv.height, cv.width, cv.height, corners, project.renderMode === 'pixel');
          ctx.clearRect(0, 0, cv.width, cv.height);
          ctx.putImageData(new ImageData(new Uint8ClampedArray(warped), cv.width, cv.height), 0, 0);
          invalidateLayerFXCache(cv);
          markDirty();
          commitFrameToProject();
          onShowToast('Warp / Perspectiva aplicado');
        }}
      />

      <CanvasRulerGuideBadge ruler={rulerCfg} onChange={setRulerCfg} />

      {audioGuide && (
        <AudioWaveformStrip
          peaks={audioGuide.peaks}
          audioName={audioGuide.name}
          progress={isKeyframeMode ? playheadTime / Math.max(0.5, project.keyframeDurationSec || 4) : 0}
          onRemove={() => setAudioGuide(null)}
        />
      )}

      {zenMode && (
        <button
          type="button"
          onClick={() => setZenMode(false)}
          className="fixed right-3 top-3 z-50 rounded-full border border-[var(--studio-accent)] bg-[var(--studio-panel)]/90 px-3 py-1 text-[11px] font-bold text-[var(--studio-accent)] shadow-lg"
        >
          Salir Zen
        </button>
      )}
    </div>
  );
};
