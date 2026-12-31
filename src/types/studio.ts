import type { LightConfig } from '../utils/lightEngine';
import type { ParticleEmitterConfig } from '../utils/studioV061';
import type { Scene3DConfig } from '../utils/scene3DData';

export type ProjectType = 'illustration' | 'animation' | 'keyframe' | 'model3d';
export type RenderMode = 'hd' | 'pixel';
export type SymmetryMode = 'OFF' | 'X' | 'Y' | 'XY' | 'RAD4' | 'RAD6' | 'RAD8';
export type PlayMode = 'normal' | 'pingpong';
export type KeyframeEasing =
  | 'linear'
  | 'easeIn'
  | 'easeOut'
  | 'easeInOut'
  | 'bounce'
  | 'spring'
  | 'easeInBack'
  | 'easeOutBack'
  | 'hold';

export type BrushCategory =
  | 'Entintado'
  | 'Pintura'
  | 'Texturas'
  | 'Pixel Art'
  | 'Borradores';

export type ToolCategory = 'Dibujo' | 'Selección' | 'Formas' | 'Utilidades';

export type BlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'soft-light'
  | 'hard-light'
  | 'color-dodge'
  | 'color-burn'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity';

export interface DropShadowFX {
  enabled: boolean;
  color: string;
  opacity: number; // 0..1
  offsetX: number;
  offsetY: number;
  blur: number;
}

export interface OuterGlowFX {
  enabled: boolean;
  color: string;
  opacity: number; // 0..1
  blur: number;
}

export interface InnerGlowFX {
  enabled: boolean;
  color: string;
  opacity: number; // 0..1
  blur: number;
}

export interface StrokeFX {
  enabled: boolean;
  color: string;
  width: number;
  opacity: number; // 0..1
}

export interface ColorOverlayFX {
  enabled: boolean;
  color: string;
  opacity: number; // 0..1
  blend: BlendMode;
}

export interface GradientOverlayFX {
  enabled: boolean;
  color1: string;
  color2: string;
  angle: number;
  opacity: number; // 0..1
}

export interface BevelFX {
  enabled: boolean;
  strength: number; // 0..1
  size: number;
  angle: number;
}

export interface ChromaticAberrationFX {
  enabled: boolean;
  shift: number; // px
  opacity: number; // 0..1
}

export interface ScanlinesFX {
  enabled: boolean;
  spacing: number; // px
  opacity: number; // 0..1
  color: string;
}

export interface PixelateFX {
  enabled: boolean;
  blockSize: number; // px
}

export interface DuotoneFX {
  enabled: boolean;
  shadowColor: string;
  highlightColor: string;
  opacity: number; // 0..1
}

export interface VignetteFX {
  enabled: boolean;
  color: string;
  strength: number; // 0..1
  spread: number; // 0.2..1
}

export interface BloomFX {
  enabled: boolean;
  intensity: number; // 0..1
  radius: number; // 2..36 px
  tint: string;
}

export interface HalftoneFX {
  enabled: boolean;
  dotSize: number; // 3..14 px spacing
  contrast: number; // 0.2..1
  color: string;
}

export interface PosterizeFX {
  enabled: boolean;
  levels: number; // 2..8
  opacity: number; // 0..1
}

export interface GlitchSlicesFX {
  enabled: boolean;
  amount: number; // 2..30 px
  slices: number; // 3..24
  seed: number; // 1..99
}

export interface FilmGrainFX {
  enabled: boolean;
  amount: number; // 0.05..1
  mono: boolean;
}

export interface EmbossReliefFX {
  enabled: boolean;
  strength: number; // 0..1
  depth: number; // 1..5
}

export interface SunRaysFX {
  enabled: boolean;
  angle: number; // -180..180 deg
  intensity: number; // 0.1..1
  color: string;
}

export interface SepiaToneFX {
  enabled: boolean;
  amount: number; // 0.1..1
}

export interface RgbSplitRadialFX {
  enabled: boolean;
  amount: number; // 1..12 px
}

export interface VignetteGlowFX {
  enabled: boolean;
  radius: number; // 0.2..1
  intensity: number; // 0.1..1
  color: string;
}

export interface ColorNoiseFX {
  enabled: boolean;
  amount: number; // 0.05..0.9
}

export interface EdgeSketchFX {
  enabled: boolean;
  strength: number; // 0.1..1
  color: string;
}

export interface NeonAuraFX {
  enabled: boolean;
  color1: string;
  color2: string;
  spread: number; // 2..20 px
  intensity: number; // 0.1..1
}

export interface MotionBlurFX {
  enabled: boolean;
  angle: number; // -180..180 deg
  distance: number; // 2..28 px
  opacity: number; // 0.1..1
}

export interface StarGlintFX {
  enabled: boolean;
  threshold: number; // 0.3..0.95
  intensity: number; // 0.1..1
  size: number; // 6..28 px
  color: string;
}

export interface PrismHoloFX {
  enabled: boolean;
  intensity: number; // 0.1..1
  angle: number; // -180..180 deg
}

export interface ThermalVisionFX {
  enabled: boolean;
  intensity: number; // 0.1..1
  mode: 'heat' | 'night';
}

export interface InkShadowFX {
  enabled: boolean;
  offsetX: number; // -30..30 px
  offsetY: number; // -30..30 px
  spacing: number; // 3..10 px
  color: string;
}

export interface LayerEffects {
  dropShadow: DropShadowFX;
  outerGlow: OuterGlowFX;
  innerGlow: InnerGlowFX;
  stroke: StrokeFX;
  colorOverlay: ColorOverlayFX;
  gradientOverlay: GradientOverlayFX;
  bevel: BevelFX;
  chromaticAberration?: ChromaticAberrationFX;
  scanlines?: ScanlinesFX;
  pixelate?: PixelateFX;
  duotone?: DuotoneFX;
  vignette?: VignetteFX;
  bloom?: BloomFX;
  halftone?: HalftoneFX;
  posterize?: PosterizeFX;
  glitchSlices?: GlitchSlicesFX;
  filmGrain?: FilmGrainFX;
  embossRelief?: EmbossReliefFX;
  sunRays?: SunRaysFX;
  sepiaTone?: SepiaToneFX;
  rgbSplitRadial?: RgbSplitRadialFX;
  vignetteGlow?: VignetteGlowFX;
  colorNoise?: ColorNoiseFX;
  edgeSketch?: EdgeSketchFX;
  neonAura?: NeonAuraFX;
  motionBlur?: MotionBlurFX;
  starGlint?: StarGlintFX;
  prismHolo?: PrismHoloFX;
  thermalVision?: ThermalVisionFX;
  inkShadow?: InkShadowFX;
}

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  blend: BlendMode;
  locked: boolean;
  allowDraw?: boolean; // default true: when false, blocks painting/erasing on layer while allowing keyframe transform
  receiveLight?: boolean; // default true: when false, layer is excluded from dynamic light & shadow interaction
  lightConfig?: LightConfig; // present on live dynamic Luz layers so light updates in real time (including Keyframes!)
  alphaLock: boolean;
  clipped: boolean;
  isGroup?: boolean;
  collapsed?: boolean;
  groupId?: string | null;
  parentLayerId?: string | null; // Parent layer for hierarchical joint transform cascade
  pivotX?: number; // normalized 0..1 joint pivot X
  pivotY?: number; // normalized 0..1 joint pivot Y
  linkMasterId?: string | null; // Master layer ID for live linked instances
  linkOffsetX?: number; // offset X from master layer
  linkOffsetY?: number; // offset Y from master layer
  particleEmitter?: ParticleEmitterConfig | null; // live animated particle/spotlight emitter
  effects?: LayerEffects;
}

export interface Frame {
  id: string;
  duration: number;
  layerData: Record<string, string | null>;
}

export type PaperSheetStyle =
  | 'notebook'
  | 'notebook_grid'
  | 'notebook_dotted'
  | 'watercolor_paper'
  | 'parchment'
  | 'crumpled_paper';

export interface BackgroundConfig {
  type: 'transparent' | 'solid' | 'gradient' | 'paper';
  color: string;
  color2: string;
  angle: number;
  presetId: string;
  paperStyle?: PaperSheetStyle;
  /** Wrinkle & fold intensity 0..100 for paper sheets */
  paperWrinkles?: number;
  /** Show left spiral/ring binding holes on notebook sheets */
  paperBinding?: boolean;
}

export interface BgOptions {
  showInCanvas: boolean;
  includeInExport: boolean;
}

export interface KeyframeTransform {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  opacity: number;
  blur: number;
  skewX?: number;
  flipX?: boolean;
  flipY?: boolean;
  brightness?: number;
  hueRotate?: number;
  saturate?: number;
  contrast?: number;
}

export interface LayerKeyframe {
  id: string;
  time: number;
  easing: KeyframeEasing;
  value: KeyframeTransform;
}

export interface LayerKeyframeTrack {
  anchorX: number;
  anchorY: number;
  keyframes: LayerKeyframe[];
}

export interface Project {
  id: string;
  name: string;
  type: ProjectType;
  renderMode: RenderMode;
  origW: number;
  origH: number;
  width: number;
  height: number;
  background: BackgroundConfig;
  bgOptions: BgOptions;
  layers: Layer[];
  frames: Frame[];
  keyframeDurationSec?: number;
  keyframeFps?: number;
  keyframeTracks?: Record<string, LayerKeyframeTrack>;
  scene3d?: Scene3DConfig;
  thumbnail: string | null;
  updatedAt: number;
}

export interface BrushDef {
  id: string;
  name: string;
  cat: BrushCategory;
  soft: boolean;
  description: string;
  defaultSize?: number;
  isNew?: boolean;
}

export interface ToolDef {
  id: ToolId;
  name: string;
  cat: ToolCategory;
  shortcut?: string;
  description: string;
}

export type ToolId =
  | 'brush'
  | 'eraser'
  | 'bucket'
  | 'gradient'
  | 'eyedropper'
  | 'select'
  | 'lasso'
  | 'wand'
  | 'transform'
  | 'line'
  | 'rect'
  | 'circle'
  | 'arrow'
  | 'bubble'
  | 'stamp'
  | 'move'
  | 'smudge'
  | 'light'
  | 'text'
  | 'hand';

export interface SelectionRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface ThemeConfig {
  preset: string;
  mode?: 'dark' | 'light';
  accent: string;
  accentFg?: string;
  bg: string;
  panel?: string;
  surface?: string;
  hover?: string;
  border?: string;
  text?: string;
  muted?: string;
  glow?: string;
  scale: number;
}

export function createDefaultLayerEffects(): LayerEffects {
  return {
    dropShadow: {
      enabled: false,
      color: '#000000',
      opacity: 0.65,
      offsetX: 4,
      offsetY: 4,
      blur: 6,
    },
    outerGlow: {
      enabled: false,
      color: '#4a90d9',
      opacity: 0.75,
      blur: 10,
    },
    innerGlow: {
      enabled: false,
      color: '#ffffff',
      opacity: 0.55,
      blur: 6,
    },
    stroke: {
      enabled: false,
      color: '#000000',
      width: 2,
      opacity: 1,
    },
    colorOverlay: {
      enabled: false,
      color: '#4a90d9',
      opacity: 0.6,
      blend: 'source-over',
    },
    gradientOverlay: {
      enabled: false,
      color1: '#4a90d9',
      color2: '#1e293b',
      angle: 135,
      opacity: 0.65,
    },
    bevel: {
      enabled: false,
      strength: 0.65,
      size: 2,
      angle: 135,
    },
    chromaticAberration: {
      enabled: false,
      shift: 3,
      opacity: 0.85,
    },
    scanlines: {
      enabled: false,
      spacing: 4,
      opacity: 0.35,
      color: '#000000',
    },
    pixelate: {
      enabled: false,
      blockSize: 6,
    },
    duotone: {
      enabled: false,
      shadowColor: '#1e1b4b',
      highlightColor: '#38bdf8',
      opacity: 0.8,
    },
    vignette: {
      enabled: false,
      color: '#000000',
      strength: 0.55,
      spread: 0.65,
    },
    bloom: {
      enabled: false,
      intensity: 0.65,
      radius: 14,
      tint: '#ffffff',
    },
    halftone: {
      enabled: false,
      dotSize: 6,
      contrast: 0.72,
      color: '#111827',
    },
    posterize: {
      enabled: false,
      levels: 4,
      opacity: 1,
    },
    glitchSlices: {
      enabled: false,
      amount: 10,
      slices: 8,
      seed: 7,
    },
    filmGrain: {
      enabled: false,
      amount: 0.28,
      mono: true,
    },
    embossRelief: {
      enabled: false,
      strength: 0.65,
      depth: 2,
    },
    sunRays: {
      enabled: false,
      angle: 35,
      intensity: 0.65,
      color: '#fde68a',
    },
    sepiaTone: {
      enabled: false,
      amount: 0.8,
    },
    rgbSplitRadial: {
      enabled: false,
      amount: 4,
    },
    vignetteGlow: {
      enabled: false,
      radius: 0.68,
      intensity: 0.55,
      color: '#fef3c7',
    },
    colorNoise: {
      enabled: false,
      amount: 0.3,
    },
    edgeSketch: {
      enabled: false,
      strength: 0.8,
      color: '#1e293b',
    },
    neonAura: {
      enabled: false,
      color1: '#00f0ff',
      color2: '#ff2e93',
      spread: 8,
      intensity: 0.85,
    },
    motionBlur: {
      enabled: false,
      angle: 0,
      distance: 10,
      opacity: 0.72,
    },
    starGlint: {
      enabled: false,
      threshold: 0.72,
      intensity: 0.85,
      size: 16,
      color: '#fef08a',
    },
    prismHolo: {
      enabled: false,
      intensity: 0.6,
      angle: 35,
    },
    thermalVision: {
      enabled: false,
      intensity: 0.85,
      mode: 'heat',
    },
    inkShadow: {
      enabled: false,
      offsetX: 6,
      offsetY: 6,
      spacing: 4,
      color: '#0f172a',
    },
  };
}

export function createDefaultKeyframeTransform(): KeyframeTransform {
  return {
    x: 0,
    y: 0,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    blur: 0,
    skewX: 0,
    flipX: false,
    flipY: false,
    brightness: 1,
    hueRotate: 0,
    saturate: 1,
    contrast: 1,
  };
}

export function createDefaultLayerKeyframeTrack(): LayerKeyframeTrack {
  return {
    anchorX: 0.5,
    anchorY: 0.5,
    keyframes: [],
  };
}

