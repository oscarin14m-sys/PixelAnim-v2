import type {
  CameraKeyframe3D,
  LightingPreset3DId,
  PBRMaterialMode,
  Scene3DPrimitive,
} from './scene3DExtras';

export type Scene3DTool =
  | 'brush'
  | 'tube'
  | 'spiral'
  | 'sparkles'
  | 'line'
  | 'rect'
  | 'circle'
  | 'wall'
  | 'eraser'
  | 'eyedropper'
  | 'orbit';

export type PlaneOrientation = 'front' | 'floor' | 'side' | 'custom';

export type Scene3DDrawMode = 'free' | 'surface' | 'sphere' | 'floor' | 'wall';

export type Scene3DCameraPresetId =
  | 'front'
  | 'back'
  | 'left'
  | 'side'
  | 'top'
  | 'bottom'
  | 'threeQuarter'
  | 'iso';

export type Scene3DBgPresetId = 'obsidian' | 'studio' | 'paper' | 'night' | 'sky' | 'sunset';

export type Scene3DBrushId =
  | 'ribbon'
  | 'calligraphy'
  | 'wave'
  | 'double_ribbon'
  | 'zigzag'
  | 'twisted_ribbon'
  | 'scallop_ribbon'
  | 'brush_ribbon'
  | 'pleated_ribbon'
  | 'tube'
  | 'spiral'
  | 'dna'
  | 'square_tube'
  | 'triangle_tube'
  | 'star_tube'
  | 'hex_tube'
  | 'fluted_tube'
  | 'twist_cord'
  | 'beads'
  | 'cubes'
  | 'links'
  | 'rings'
  | 'spikes'
  | 'gems'
  | 'arrows_3d'
  | 'canvas_swatches'
  | 'lantern_beads'
  | 'sparkles'
  | 'spray'
  | 'braid'
  | 'dashed'
  | 'leaves'
  | 'petals'
  | 'splatter_3d'
  | 'mist_3d'
  | 'embers_3d';

export type Scene3DBrushCategory = 'cintas' | 'volumen' | 'modulos' | 'fx';

export interface Scene3DBrushPreset {
  id: Scene3DBrushId;
  name: string;
  shortName: string;
  category: Scene3DBrushCategory;
  description: string;
  taperedDefault: boolean;
  defaultMaterial: PBRMaterialMode;
  minStepSq: number;
  isScatter?: boolean;
}

export const SCENE_3D_BRUSH_CATEGORIES: { id: 'all' | Scene3DBrushCategory; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'cintas', label: 'Cintas' },
  { id: 'volumen', label: 'Volumen' },
  { id: 'modulos', label: 'Módulos' },
  { id: 'fx', label: 'FX' },
];

export const SCENE_3D_BRUSHES: Scene3DBrushPreset[] = [
  // Cintas y planos (9)
  { id: 'ribbon', name: 'Cinta 3D', shortName: 'Cinta', category: 'cintas', description: 'Cinta plana suave con puntas finas', taperedDefault: true, defaultMaterial: 'standard', minStepSq: 0.004 },
  { id: 'calligraphy', name: 'Pluma Bisel', shortName: 'Bisel', category: 'cintas', description: 'Trazo caligráfico ancho en ángulo', taperedDefault: true, defaultMaterial: 'standard', minStepSq: 0.004 },
  { id: 'wave', name: 'Ola 3D', shortName: 'Ola', category: 'cintas', description: 'Cinta sinusoidal ondulante en el aire', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.004 },
  { id: 'double_ribbon', name: 'Doble Cinta', shortName: 'Doble', category: 'cintas', description: 'Dos cintas paralelas en armonía', taperedDefault: true, defaultMaterial: 'standard', minStepSq: 0.004 },
  { id: 'zigzag', name: 'Zig-Zag', shortName: 'ZigZag', category: 'cintas', description: 'Cinta en picos angulares de rayo', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.006 },
  { id: 'twisted_ribbon', name: 'Hélice Plana', shortName: 'Torsión', category: 'cintas', description: 'Cinta escultórica que gira 360° a lo largo del trazo', taperedDefault: true, defaultMaterial: 'metallic', minStepSq: 0.004 },
  { id: 'scallop_ribbon', name: 'Cinta Festón', shortName: 'Festón', category: 'cintas', description: 'Cinta con bordes ondulados rítmicos estilo pincel vivo', taperedDefault: true, defaultMaterial: 'standard', minStepSq: 0.004 },
  { id: 'brush_ribbon', name: 'Cinta Óleo', shortName: 'Óleo', category: 'cintas', description: 'Cinta gruesa biselada con estrías escultóricas de óleo', taperedDefault: true, defaultMaterial: 'standard', minStepSq: 0.004 },
  { id: 'pleated_ribbon', name: 'Cinta Pliegues', shortName: 'Pliegues', category: 'cintas', description: 'Cinta en zigzag transversal estilo tela plisada escultórica', taperedDefault: true, defaultMaterial: 'standard', minStepSq: 0.004 },

  // Volumen y tubos (9)
  { id: 'tube', name: 'Tubo 3D', shortName: 'Tubo', category: 'volumen', description: 'Cilindro volumétrico suave y redondo', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.004 },
  { id: 'spiral', name: 'Espiral 3D', shortName: 'Espiral', category: 'volumen', description: 'Hélice 3D que gira sobre el trazo', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.004 },
  { id: 'dna', name: 'Doble Hélice', shortName: 'ADN', category: 'volumen', description: 'Dos hélices entrelazadas con puentes', taperedDefault: false, defaultMaterial: 'metallic', minStepSq: 0.005 },
  { id: 'square_tube', name: 'Barra 4L', shortName: 'Barra', category: 'volumen', description: 'Viga prismática de 4 caras planas', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.005 },
  { id: 'triangle_tube', name: 'Prisma 3L', shortName: 'Prisma', category: 'volumen', description: 'Perfil triangular biselado estilizado', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.005 },
  { id: 'star_tube', name: 'Estrella 3D', shortName: 'Estrella', category: 'volumen', description: 'Tubo extruido con perfil facetado de estrella', taperedDefault: false, defaultMaterial: 'emissive', minStepSq: 0.005 },
  { id: 'hex_tube', name: 'Hexágono 6L', shortName: 'Hexág.', category: 'volumen', description: 'Conducto hexagonal facetado de 6 caras limpias', taperedDefault: false, defaultMaterial: 'metallic', minStepSq: 0.005 },
  { id: 'fluted_tube', name: 'Tubo Acanalado', shortName: 'Acanal.', category: 'volumen', description: 'Columna estriada clásica extruida con acanaladuras suaves', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.005 },
  { id: 'twist_cord', name: 'Cuerda Doble', shortName: 'Cuerda', category: 'volumen', description: 'Dos cordones trenzados apretadamente en hélice firme', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.005 },

  // Cadenas y módulos (9)
  { id: 'beads', name: 'Perlas 3D', shortName: 'Perlas', category: 'modulos', description: 'Esferas brillantes en sarta uniforme', taperedDefault: false, defaultMaterial: 'metallic', minStepSq: 0.01 },
  { id: 'cubes', name: 'Vóxel Cubo', shortName: 'Vóxel', category: 'modulos', description: 'Cubos sólidos estilo escultura vóxel', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.012 },
  { id: 'links', name: 'Cadena 3D', shortName: 'Cadena', category: 'modulos', description: 'Eslabones metálicos entrelazados', taperedDefault: false, defaultMaterial: 'metallic', minStepSq: 0.012 },
  { id: 'rings', name: 'Anillos 3D', shortName: 'Anillos', category: 'modulos', description: 'Aros huecos alineados al recorrido', taperedDefault: false, defaultMaterial: 'metallic', minStepSq: 0.01 },
  { id: 'spikes', name: 'Cristales', shortName: 'Cristal', category: 'modulos', description: 'Púas y conos facetados en abanico', taperedDefault: false, defaultMaterial: 'glass', minStepSq: 0.012 },
  { id: 'gems', name: 'Gemas 3D', shortName: 'Gemas', category: 'modulos', description: 'Icosaedros facetados con brillo cristalino', taperedDefault: false, defaultMaterial: 'glass', minStepSq: 0.012 },
  { id: 'arrows_3d', name: 'Flechas 3D', shortName: 'Flechas', category: 'modulos', description: 'Conos direccionales alineados al sentido del trazo', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.012 },
  { id: 'canvas_swatches', name: 'Espátula 3D', shortName: 'Espát.', category: 'modulos', description: 'Placas de pintura espatulada dispuestas a lo largo del trazo', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.01 },
  { id: 'lantern_beads', name: 'Farolillos 3D', shortName: 'Faroles', category: 'modulos', description: 'Cápsulas facetadas luminosas estilo farolillos en fila', taperedDefault: false, defaultMaterial: 'emissive', minStepSq: 0.012 },

  // FX y orgánicos (9)
  { id: 'sparkles', name: 'Chispas', shortName: 'Chispas', category: 'fx', description: 'Gemas octaedro brillantes flotantes', taperedDefault: false, defaultMaterial: 'emissive', minStepSq: 0.06, isScatter: true },
  { id: 'spray', name: 'Aerosol 3D', shortName: 'Aerosol', category: 'fx', description: 'Nube volumétrica de esferas suaves', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.04, isScatter: true },
  { id: 'braid', name: 'Trenza 3D', shortName: 'Trenza', category: 'fx', description: 'Tres cabos tejidos en espiral 3D', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.006 },
  { id: 'dashed', name: 'Guiones 3D', shortName: 'Guiones', category: 'fx', description: 'Cápsulas espaciadas en línea punteada', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.01 },
  { id: 'leaves', name: 'Hojas 3D', shortName: 'Hojas', category: 'fx', description: 'Pétalos y hojas alternados en el tallo', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.012 },
  { id: 'petals', name: 'Pétalos 3D', shortName: 'Pétalos', category: 'fx', description: 'Lluvia flotante de pétalos curvados orgánicos', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.045, isScatter: true },
  { id: 'splatter_3d', name: 'Salpicadura 3D', shortName: 'Salpic.', category: 'fx', description: 'Gotas orgánicas flotantes proyectadas en 3D', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.04, isScatter: true },
  { id: 'mist_3d', name: 'Niebla Suave', shortName: 'Niebla', category: 'fx', description: 'Nube atmosférica translúcida de partículas suaves', taperedDefault: false, defaultMaterial: 'standard', minStepSq: 0.05, isScatter: true },
  { id: 'embers_3d', name: 'Brasas 3D', shortName: 'Brasas', category: 'fx', description: 'Chispas piramidales cálidas flotando alrededor del trazo', taperedDefault: false, defaultMaterial: 'emissive', minStepSq: 0.045, isScatter: true },
];

export function getScene3DBrushById(id?: string): Scene3DBrushPreset {
  return SCENE_3D_BRUSHES.find((b) => b.id === id) || SCENE_3D_BRUSHES[0];
}

export type Scene3DStrokeStyle = Scene3DBrushId | 'line';

export type Vec3 = [number, number, number];

export interface Scene3DWall {
  id: string;
  name: string;
  visible: boolean;
  pos: Vec3;
  rotX: number; // degrees
  rotY: number; // degrees
  width: number;
  height: number;
  color: string;
  opacity: number;
}

export interface Scene3DLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  depthZ: number;
  orientation: PlaneOrientation;
  rotX: number; // degrees
  rotY: number; // degrees
}

export interface Scene3DStroke {
  id: string;
  layerId: string;
  style: Scene3DStrokeStyle;
  points: Vec3[];
  color: string;
  size: number;
  opacity: number;
  tapered: boolean;
  /** Optional unit normal for ribbon orientation so strokes stay lush from any camera angle */
  normal?: Vec3;
  /** Optional rainbow spectrum color flow along the stroke */
  rainbow?: boolean;
  /** Optional PBR material mode (#28) */
  materialMode?: PBRMaterialMode;
}

export interface Scene3DConfig {
  layers: Scene3DLayer[];
  strokes: Scene3DStroke[];
  activeLayerId: string;
  /** Optional movable, rotatable walls ("Pared") placed anywhere in the 3D stage */
  walls: Scene3DWall[];
  activeWallId: string | null;
  /** Size of the navigable 3D stage floor grid */
  worldSize: number;
  planeWidth: number;
  planeHeight: number;
  /** Free-air drawing distance from the camera into the open 3D stage */
  drawDistance: number;
  /** 'free' draws anywhere facing the camera; 'floor' snaps onto ground; 'wall' paints onto the active movable wall */
  drawMode: Scene3DDrawMode;
  rainbowMode: boolean;
  planeDepthFollow: boolean;
  planeDepthInverted: boolean;
  planeDepthScale: number;
  symmetryX: boolean;
  symmetryY: boolean;
  /** Mirror strokes front-to-back across world Z=0 */
  symmetryZ?: boolean;
  /** 360° radial turntable copies around the vertical Y axis (1, 2, 4, 6, 8) */
  radialSymmetry?: 1 | 2 | 4 | 6 | 8;
  smoothing: number;
  tapered: boolean;
  showActivePlane: boolean;
  showAllPlanes: boolean;
  showWorldGrid: boolean;
  showDepthRuler: boolean;
  fogEnabled: boolean;
  fogDensity: number;
  bgPreset: Scene3DBgPresetId;
  bgColor: string;
  parallaxAuto: boolean;
  cameraPreset: Scene3DCameraPresetId;
  /** #27 Editable lighting preset & shadows */
  lightingPreset?: LightingPreset3DId;
  shadowsEnabled?: boolean;
  /** #28 Active PBR material for new strokes */
  activeMaterialMode?: PBRMaterialMode;
  /** #29 Editable 3D primitives */
  primitives?: Scene3DPrimitive[];
  /** #30 3D Camera keyframes */
  cameraKeyframes?: CameraKeyframe3D[];
  /** #31 Magnetic snap to floor grid & walls */
  magneticSnap?: boolean;
  /** #32 Optional Bloom post-processing */
  bloomEnabled?: boolean;
  /** v0.82 Active 3D brush preset ID (36 distinct brushes) */
  activeBrushStyle?: Scene3DBrushId;
}

export interface Scene3DCameraPreset {
  id: Scene3DCameraPresetId;
  label: string;
  position: Vec3;
  target: Vec3;
}

export interface Scene3DBgPreset {
  id: Scene3DBgPresetId;
  label: string;
  bgColor: string;
  fogColor: string;
  gridColor: string;
  gridSubColor: string;
  isLight: boolean;
}

export const SCENE_3D_MIN_Z = -22;
export const SCENE_3D_MAX_Z = 22;
export const SCENE_3D_MIN_DRAW_DIST = 1.5;
export const SCENE_3D_MAX_DRAW_DIST = 44;
export const SCENE_3D_DEFAULT_CAM_DIST = 12.5;
export const SCENE_3D_WORLD_SIZE = 44;
export const SCENE_3D_MAX_WORLD_SIZE = 100_000;
export const SCENE_3D_FLOOR_Y = -2.35;

export const SCENE_3D_MIN_BRUSH_UI = 1;
export const SCENE_3D_MAX_BRUSH_UI = 10000;
export const SCENE_3D_MIN_BRUSH_WORLD = SCENE_3D_MIN_BRUSH_UI / 100; // 0.01
export const SCENE_3D_MAX_BRUSH_WORLD = SCENE_3D_MAX_BRUSH_UI / 100; // 100

export function clampBrush3DUi(uiVal: number): number {
  if (!Number.isFinite(uiVal)) return 16;
  return Math.max(SCENE_3D_MIN_BRUSH_UI, Math.min(SCENE_3D_MAX_BRUSH_UI, Math.round(uiVal)));
}

export function brushUiToWorld(uiVal: number): number {
  return clampBrush3DUi(uiVal) / 100;
}

export function worldToBrushUi(worldVal: number): number {
  if (!Number.isFinite(worldVal)) return 16;
  return clampBrush3DUi(worldVal * 100);
}

/**
 * Logarithmic mapping between slider progress [0, 1] and 3D brush UI size [1, 10000]
 * so small precision sizes (4..48) remain effortless to dial while reaching 10,000.
 */
export function sliderProgressToBrush3DWorld(t: number): number {
  const c = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0;
  const ui = SCENE_3D_MIN_BRUSH_UI * Math.pow(SCENE_3D_MAX_BRUSH_UI / SCENE_3D_MIN_BRUSH_UI, c);
  return brushUiToWorld(ui);
}

export function brush3DWorldToSliderProgress(worldVal: number): number {
  const ui = worldToBrushUi(worldVal);
  return Math.max(
    0,
    Math.min(1, Math.log(ui / SCENE_3D_MIN_BRUSH_UI) / Math.log(SCENE_3D_MAX_BRUSH_UI / SCENE_3D_MIN_BRUSH_UI))
  );
}

export const SCENE_3D_CAMERA_PRESETS: Scene3DCameraPreset[] = [
  { id: 'front', label: 'Frontal', position: [0, 0.8, 12.5], target: [0, 0, 0] },
  { id: 'back', label: 'Atrás', position: [0, 0.8, -12.5], target: [0, 0, 0] },
  { id: 'left', label: 'Izq', position: [-13.5, 1.2, 0.01], target: [0, 0, 0] },
  { id: 'side', label: 'Der', position: [13.5, 1.2, 0.01], target: [0, 0, 0] },
  { id: 'top', label: 'Arriba', position: [0, 14.0, 2.2], target: [0, 0, 0] },
  { id: 'bottom', label: 'Abajo', position: [0, -13.0, 3.2], target: [0, 0, 0] },
  { id: 'threeQuarter', label: '3/4', position: [7.6, 3.2, 10.2], target: [0, 0, 0] },
  { id: 'iso', label: 'Iso', position: [8.8, 6.4, 8.8], target: [0, 0, 0] },
];

export const SCENE_3D_RADIAL_OPTIONS: readonly (1 | 2 | 4 | 6 | 8)[] = [1, 2, 4, 6, 8];

export const SCENE_3D_BG_PRESETS: Scene3DBgPreset[] = [
  {
    id: 'obsidian',
    label: 'Obsidiana',
    bgColor: '#0c1018',
    fogColor: '#0c1018',
    gridColor: '#2a3958',
    gridSubColor: '#161e30',
    isLight: false,
  },
  {
    id: 'studio',
    label: 'Estudio',
    bgColor: '#1a1f2c',
    fogColor: '#1a1f2c',
    gridColor: '#3d4a66',
    gridSubColor: '#252e41',
    isLight: false,
  },
  {
    id: 'night',
    label: 'Noche',
    bgColor: '#080d1c',
    fogColor: '#0d1736',
    gridColor: '#2b4575',
    gridSubColor: '#14223d',
    isLight: false,
  },
  {
    id: 'sky',
    label: 'Cielo',
    bgColor: '#d0e5ff',
    fogColor: '#dfeeff',
    gridColor: '#82a7d6',
    gridSubColor: '#b3cceb',
    isLight: true,
  },
  {
    id: 'sunset',
    label: 'Ocaso',
    bgColor: '#281529',
    fogColor: '#452039',
    gridColor: '#7a4564',
    gridSubColor: '#462238',
    isLight: false,
  },
  {
    id: 'paper',
    label: 'Papel',
    bgColor: '#f3f0ea',
    fogColor: '#f3f0ea',
    gridColor: '#b8b1a6',
    gridSubColor: '#dad4c9',
    isLight: true,
  },
];

export const SCENE_3D_QUICK_COLORS: string[] = [
  '#ffffff',
  '#191d27',
  '#38bdf8',
  '#6c7bff',
  '#a78bfa',
  '#f472b6',
  '#fb7185',
  '#fb923c',
  '#facc15',
  '#4ade80',
  '#2dd4bf',
  '#94a3b8',
];

export function getBgPresetById(id?: string): Scene3DBgPreset {
  return SCENE_3D_BG_PRESETS.find((p) => p.id === id) || SCENE_3D_BG_PRESETS[0];
}

export function getCameraPresetById(id?: string): Scene3DCameraPreset {
  return SCENE_3D_CAMERA_PRESETS.find((p) => p.id === id) || SCENE_3D_CAMERA_PRESETS[1];
}

export function clampDepthZ(z: number): number {
  if (!Number.isFinite(z)) return 0;
  return Math.max(SCENE_3D_MIN_Z, Math.min(SCENE_3D_MAX_Z, Math.round(z * 100) / 100));
}

export function clampDrawDistance(dist: number): number {
  if (!Number.isFinite(dist)) return 11.5;
  return Math.max(SCENE_3D_MIN_DRAW_DIST, Math.min(SCENE_3D_MAX_DRAW_DIST, Math.round(dist * 10) / 10));
}

export function orientationToAngles(orientation: PlaneOrientation): { rotX: number; rotY: number } {
  if (orientation === 'floor') return { rotX: -90, rotY: 0 };
  if (orientation === 'side') return { rotX: 0, rotY: 90 };
  return { rotX: 0, rotY: 0 };
}

/**
 * Computes drawing depth Z coupled to camera distance.
 */
export function computeZoomCoupledDepthZ(
  cameraDist: number,
  baseDist = SCENE_3D_DEFAULT_CAM_DIST,
  inverted = true,
  scale = 1
): number {
  const safeDist = Math.max(1, Number.isFinite(cameraDist) ? cameraDist : baseDist);
  const delta = (safeDist - baseDist) * Math.max(0.2, Math.min(2.5, scale));
  const rawZ = inverted ? delta * 0.72 : -delta * 0.72;
  return clampDepthZ(rawZ);
}

/**
 * Computes free-air brush reach distance from camera based on zoom level.
 * When `inverted` is true ("Acercar = Lejos / Alejar = Cerca"):
 *   - Zooming camera closer increases reach into the distant background
 *   - Zooming camera farther pulls reach closer to the foreground
 */
export function computeFreeDrawDistance(
  cameraDist: number,
  baseDist = SCENE_3D_DEFAULT_CAM_DIST,
  inverted = true,
  scale = 1
): number {
  const safeDist = Math.max(1.5, Number.isFinite(cameraDist) ? cameraDist : baseDist);
  const s = Math.max(0.25, Math.min(2.2, scale));
  const delta = (safeDist - baseDist) * s;
  const reach = inverted ? 11.5 - delta * 0.75 : 11.5 + delta * 0.75;
  return clampDrawDistance(reach);
}

/**
 * Converts a local (u, v) coordinate on a drawing plane into world 3D space.
 */
export function localToWorldPoint(
  lx: number,
  ly: number,
  layer: Pick<Scene3DLayer, 'depthZ' | 'rotX' | 'rotY'>
): Vec3 {
  const rx = (layer.rotX * Math.PI) / 180;
  const ry = (layer.rotY * Math.PI) / 180;
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);

  const y1 = ly * cosX;
  const z1 = ly * sinX;
  const x2 = lx * cosY + z1 * sinY;
  const z2 = -lx * sinY + z1 * cosY;

  return [x2, y1, z2 + layer.depthZ];
}

/**
 * Inverse mapping from world 3D coordinates back into a layer's local (x, y) plane coordinates.
 */
export function worldToLocalPoint(
  point: Vec3,
  layer: Pick<Scene3DLayer, 'depthZ' | 'rotX' | 'rotY'>
): { lx: number; ly: number; lz: number } {
  const rx = (-layer.rotX * Math.PI) / 180;
  const ry = (-layer.rotY * Math.PI) / 180;
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);

  const px = point[0];
  const py = point[1];
  const pz = point[2] - layer.depthZ;

  const x1 = px * cosY + pz * sinY;
  const z1 = -px * sinY + pz * cosY;
  const y2 = py * cosX - z1 * sinX;
  const z2 = py * sinX + z1 * cosX;

  return { lx: x1, ly: y2, lz: z2 };
}

/**
 * Mirrors free-space 3D strokes across world X=0 / Y=0 / Z=0 planes and
 * optionally repeats them 360° around the vertical Y axis (radial symmetry)
 * so one brushstroke paints every side of the 3D space simultaneously.
 */
export function generateWorldMirroredStrokes(
  points: Vec3[],
  symX: boolean,
  symY: boolean,
  normal?: Vec3,
  symZ = false,
  radialCount: number = 1
): { points: Vec3[]; normal?: Vec3 }[] {
  let out: { points: Vec3[]; normal?: Vec3 }[] = [{ points, normal }];

  if (symX) {
    out = out.concat(
      out.map((item) => ({
        points: item.points.map(([x, y, z]) => [-x, y, z] as Vec3),
        normal: item.normal ? ([-item.normal[0], item.normal[1], item.normal[2]] as Vec3) : undefined,
      }))
    );
  }
  if (symY) {
    out = out.concat(
      out.map((item) => ({
        points: item.points.map(([x, y, z]) => [x, -y, z] as Vec3),
        normal: item.normal ? ([item.normal[0], -item.normal[1], item.normal[2]] as Vec3) : undefined,
      }))
    );
  }
  if (symZ) {
    out = out.concat(
      out.map((item) => ({
        points: item.points.map(([x, y, z]) => [x, y, -z] as Vec3),
        normal: item.normal ? ([item.normal[0], item.normal[1], -item.normal[2]] as Vec3) : undefined,
      }))
    );
  }

  const safeRadial =
    radialCount >= 2 ? Math.max(2, Math.min(12, Math.round(radialCount))) : 1;
  if (safeRadial > 1) {
    const base = out;
    const rotated: { points: Vec3[]; normal?: Vec3 }[] = [];
    for (let k = 0; k < safeRadial; k++) {
      const angle = (k / safeRadial) * Math.PI * 2;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      for (const item of base) {
        rotated.push({
          points: item.points.map(([x, y, z]) => [x * c + z * s, y, -x * s + z * c] as Vec3),
          normal: item.normal
            ? ([
                item.normal[0] * c + item.normal[2] * s,
                item.normal[1],
                -item.normal[0] * s + item.normal[2] * c,
              ] as Vec3)
            : undefined,
        });
      }
    }
    return rotated;
  }

  return out;
}

/**
 * Generates symmetry variants of a 3D stroke in a layer's local frame.
 */
export function generateMirroredStrokes(
  points: Vec3[],
  layer: Pick<Scene3DLayer, 'depthZ' | 'rotX' | 'rotY'>,
  symX: boolean,
  symY: boolean
): Vec3[][] {
  if (!symX && !symY) return [points];
  const local = points.map((p) => worldToLocalPoint(p, layer));
  const out: Vec3[][] = [points];
  if (symX) {
    out.push(local.map((p) => localToWorldPoint(-p.lx, p.ly, layer)));
  }
  if (symY) {
    out.push(local.map((p) => localToWorldPoint(p.lx, -p.ly, layer)));
  }
  if (symX && symY) {
    out.push(local.map((p) => localToWorldPoint(-p.lx, -p.ly, layer)));
  }
  return out;
}

/**
 * Laplacian smoothing of a 3D polyline while locking start and end anchors.
 */
export function smoothStrokePoints(points: Vec3[], factor = 0.45): Vec3[] {
  if (points.length < 3 || factor <= 0.01) return points;
  const t = Math.max(0, Math.min(0.85, factor));
  const out: Vec3[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    const mx = (prev[0] + next[0]) * 0.5;
    const my = (prev[1] + next[1]) * 0.5;
    const mz = (prev[2] + next[2]) * 0.5;
    out.push([
      curr[0] + (mx - curr[0]) * t,
      curr[1] + (my - curr[1]) * t,
      curr[2] + (mz - curr[2]) * t,
    ]);
  }
  out.push(points[points.length - 1]);
  return out;
}

export function buildRectLocalPoints(
  x0: number,
  y0: number,
  x1: number,
  y1: number
): [number, number][] {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
    [x0, y0],
  ];
}

export function buildCircleLocalPoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  segments = 36
): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

export function createScene3DWall(
  overrides: Partial<Scene3DWall> = {}
): Scene3DWall {
  return {
    id: overrides.id || 'wall3d_' + Math.random().toString(36).slice(2, 8),
    name: overrides.name || 'Pared',
    visible: overrides.visible ?? true,
    pos: overrides.pos ? [overrides.pos[0], overrides.pos[1], overrides.pos[2]] : [0, 0.8, 0],
    rotX: overrides.rotX ?? 0,
    rotY: overrides.rotY ?? 0,
    width: Math.max(2, Math.min(24, overrides.width ?? 10)),
    height: Math.max(2, Math.min(18, overrides.height ?? 6.5)),
    color: overrides.color || '#38bdf8',
    opacity: Math.max(0.05, Math.min(0.6, overrides.opacity ?? 0.14)),
  };
}

export function clampWallPos(pos: Vec3, halfBound = 21): Vec3 {
  const c = (v: number, min: number, max: number) =>
    Math.max(min, Math.min(max, Number.isFinite(v) ? Math.round(v * 100) / 100 : 0));
  return [c(pos[0], -halfBound, halfBound), c(pos[1], -2.0, 14), c(pos[2], -halfBound, halfBound)];
}

/**
 * Wraps a curling 3D helix around a stroke path for the "Espiral 3D" brush.
 */
export function generateSpiralStrokePoints(
  pathPoints: Vec3[],
  radius = 0.24,
  turnsPerUnit = 1.1
): Vec3[] {
  if (pathPoints.length < 2) return pathPoints;
  // Subsample evenly by arc length
  const cumLen: number[] = [0];
  for (let i = 1; i < pathPoints.length; i++) {
    const a = pathPoints[i - 1];
    const b = pathPoints[i];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    cumLen.push(cumLen[i - 1] + d);
  }
  const totalLen = cumLen[cumLen.length - 1];
  if (totalLen < 0.05) return pathPoints;

  const steps = Math.min(180, Math.max(18, Math.round(totalLen * 18)));
  const out: Vec3[] = [];
  let seg = 0;

  for (let s = 0; s <= steps; s++) {
    const dist = (s / steps) * totalLen;
    while (seg < cumLen.length - 2 && cumLen[seg + 1] < dist) seg++;
    const segLen = Math.max(1e-5, cumLen[seg + 1] - cumLen[seg]);
    const f = (dist - cumLen[seg]) / segLen;
    const a = pathPoints[seg];
    const b = pathPoints[seg + 1];
    const px = a[0] + (b[0] - a[0]) * f;
    const py = a[1] + (b[1] - a[1]) * f;
    const pz = a[2] + (b[2] - a[2]) * f;

    // Tangent
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    let tz = b[2] - a[2];
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    // Orthonormal frame (u, v)
    let ux = 0, uy = 1, uz = 0;
    if (Math.abs(ty) > 0.9) {
      ux = 1; uy = 0; uz = 0;
    }
    // side = normalize(t x u)
    let sx = ty * uz - tz * uy;
    let sy = tz * ux - tx * uz;
    let sz = tx * uy - ty * ux;
    const sLen = Math.hypot(sx, sy, sz) || 1;
    sx /= sLen; sy /= sLen; sz /= sLen;
    // binorm = t x side
    const bx = ty * sz - tz * sy;
    const by = tz * sx - tx * sz;
    const bz = tx * sy - ty * sx;

    const angle = dist * turnsPerUnit * Math.PI * 2;
    const env = Math.sin((s / steps) * Math.PI);
    const r = radius * (0.35 + 0.65 * Math.min(1, env * 2.2));
    const ca = Math.cos(angle) * r;
    const sa = Math.sin(angle) * r;
    out.push([
      px + sx * ca + bx * sa,
      py + sy * ca + by * sa,
      pz + sz * ca + bz * sa,
    ]);
  }
  return out;
}

export interface PolylineSample {
  pos: Vec3;
  tangent: Vec3;
  side: Vec3;
  binorm: Vec3;
  dist: number;
  t: number;
}

/**
 * Samples a 3D polyline evenly by arc length with an orthonormal Frenet-like frame.
 */
export function samplePolylineEvenly(
  pathPoints: Vec3[],
  spacing: number,
  maxSamples = 140
): PolylineSample[] {
  if (pathPoints.length === 0) return [];
  if (pathPoints.length === 1) {
    return [{ pos: pathPoints[0], tangent: [1, 0, 0], side: [0, 0, 1], binorm: [0, 1, 0], dist: 0, t: 0 }];
  }
  const cumLen: number[] = [0];
  for (let i = 1; i < pathPoints.length; i++) {
    const a = pathPoints[i - 1];
    const b = pathPoints[i];
    cumLen.push(cumLen[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const totalLen = cumLen[cumLen.length - 1];
  if (totalLen < 1e-4) {
    return [{ pos: pathPoints[0], tangent: [1, 0, 0], side: [0, 0, 1], binorm: [0, 1, 0], dist: 0, t: 0 }];
  }

  const safeSpacing = Math.max(0.02, spacing);
  const count = Math.min(maxSamples, Math.max(2, Math.floor(totalLen / safeSpacing) + 1));
  const out: PolylineSample[] = [];
  let seg = 0;

  for (let s = 0; s < count; s++) {
    const t = count > 1 ? s / (count - 1) : 0;
    const dist = t * totalLen;
    while (seg < cumLen.length - 2 && cumLen[seg + 1] < dist) seg++;
    const segLen = Math.max(1e-5, cumLen[seg + 1] - cumLen[seg]);
    const f = (dist - cumLen[seg]) / segLen;
    const a = pathPoints[seg];
    const b = pathPoints[seg + 1];
    const px = a[0] + (b[0] - a[0]) * f;
    const py = a[1] + (b[1] - a[1]) * f;
    const pz = a[2] + (b[2] - a[2]) * f;

    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    let tz = b[2] - a[2];
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen; ty /= tLen; tz /= tLen;

    let ux = 0, uy = 1, uz = 0;
    if (Math.abs(ty) > 0.9) { ux = 1; uy = 0; uz = 0; }
    let sx = ty * uz - tz * uy;
    let sy = tz * ux - tx * uz;
    let sz = tx * uy - ty * ux;
    const sLen = Math.hypot(sx, sy, sz) || 1;
    sx /= sLen; sy /= sLen; sz /= sLen;

    const bx = ty * sz - tz * sy;
    const by = tz * sx - tx * sz;
    const bz = tx * sy - ty * sx;

    out.push({
      pos: [px, py, pz],
      tangent: [tx, ty, tz],
      side: [sx, sy, sz],
      binorm: [bx, by, bz],
      dist,
      t,
    });
  }
  return out;
}

/**
 * Generates a sinusoidal wave ribbon spine along a stroke path.
 */
export function generateWaveStrokePoints(
  pathPoints: Vec3[],
  amplitude = 0.22,
  wavesPerUnit = 1.15
): Vec3[] {
  if (pathPoints.length < 2) return pathPoints;
  const samples = samplePolylineEvenly(pathPoints, 0.08, 160);
  return samples.map((s) => {
    const wave = Math.sin(s.dist * wavesPerUnit * Math.PI * 2) * amplitude;
    return [
      s.pos[0] + s.binorm[0] * wave,
      s.pos[1] + s.binorm[1] * wave,
      s.pos[2] + s.binorm[2] * wave,
    ] as Vec3;
  });
}

/**
 * Generates a crisp angular sawtooth zig-zag path along a stroke.
 */
export function generateZigzagStrokePoints(
  pathPoints: Vec3[],
  amplitude = 0.22,
  stepLen = 0.28
): Vec3[] {
  if (pathPoints.length < 2) return pathPoints;
  const samples = samplePolylineEvenly(pathPoints, Math.max(0.08, stepLen), 120);
  return samples.map((s, idx) => {
    const sign = idx % 2 === 0 ? 1 : -1;
    const env = idx === 0 || idx === samples.length - 1 ? 0 : sign;
    const offset = env * amplitude;
    return [
      s.pos[0] + s.binorm[0] * offset,
      s.pos[1] + s.binorm[1] * offset,
      s.pos[2] + s.binorm[2] * offset,
    ] as Vec3;
  });
}

/**
 * Generates a phase-shifted 3D helix strand (used by ADN Double Helix and 3-strand Braid).
 */
export function generateHelixPhasePoints(
  pathPoints: Vec3[],
  radius = 0.18,
  turnsPerUnit = 1.0,
  phaseOffset = 0,
  maxSteps = 150
): Vec3[] {
  if (pathPoints.length < 2) return pathPoints;
  const samples = samplePolylineEvenly(pathPoints, 0.08, maxSteps);
  return samples.map((s) => {
    const angle = s.dist * turnsPerUnit * Math.PI * 2 + phaseOffset;
    const env = Math.sin(s.t * Math.PI);
    const r = radius * (0.45 + 0.55 * Math.min(1, env * 2.5));
    const ca = Math.cos(angle) * r;
    const sa = Math.sin(angle) * r;
    return [
      s.pos[0] + s.side[0] * ca + s.binorm[0] * sa,
      s.pos[1] + s.side[1] * ca + s.binorm[1] * sa,
      s.pos[2] + s.side[2] * ca + s.binorm[2] * sa,
    ] as Vec3;
  });
}

export function createScene3DLayer(
  overrides: Partial<Scene3DLayer> = {}
): Scene3DLayer {
  const orientation = overrides.orientation || 'front';
  const angles = orientationToAngles(orientation);
  return {
    id: overrides.id || 'layer3d_' + Math.random().toString(36).slice(2, 8),
    name: overrides.name || 'Capa 3D',
    visible: overrides.visible ?? true,
    locked: overrides.locked ?? false,
    opacity: overrides.opacity ?? 1,
    depthZ: clampDepthZ(overrides.depthZ ?? 0),
    orientation,
    rotX: overrides.rotX ?? angles.rotX,
    rotY: overrides.rotY ?? angles.rotY,
  };
}

export function createDefaultScene3DConfig(
  overrides: Partial<Scene3DConfig> = {}
): Scene3DConfig {
  const defaultLayers: Scene3DLayer[] =
    Array.isArray(overrides.layers) && overrides.layers.length > 0
      ? overrides.layers.map((l) => createScene3DLayer(l))
      : [
          createScene3DLayer({ id: 'layer_main', name: 'Principal', depthZ: 0 }),
          createScene3DLayer({ id: 'layer_details', name: 'Detalles', depthZ: 0 }),
          createScene3DLayer({ id: 'layer_fx', name: 'Efectos', depthZ: 0 }),
        ];

  const activeLayerId =
    overrides.activeLayerId && defaultLayers.some((l) => l.id === overrides.activeLayerId)
      ? overrides.activeLayerId
      : defaultLayers[0].id;

  const walls: Scene3DWall[] = Array.isArray(overrides.walls)
    ? overrides.walls.map((w) => createScene3DWall(w))
    : [];

  const activeWallId =
    overrides.activeWallId && walls.some((w) => w.id === overrides.activeWallId)
      ? overrides.activeWallId
      : walls[0]?.id ?? null;

  const bgPreset = getBgPresetById(overrides.bgPreset);

  return {
    layers: defaultLayers,
    strokes: Array.isArray(overrides.strokes) ? overrides.strokes : [],
    activeLayerId,
    walls,
    activeWallId,
    worldSize: Math.max(24, Math.min(SCENE_3D_MAX_WORLD_SIZE, overrides.worldSize ?? SCENE_3D_WORLD_SIZE)),
    planeWidth: overrides.planeWidth ?? 10,
    planeHeight: overrides.planeHeight ?? 6.2,
    drawDistance: clampDrawDistance(overrides.drawDistance ?? 11.5),
    drawMode:
      overrides.drawMode === 'floor' ||
      overrides.drawMode === 'wall' ||
      overrides.drawMode === 'surface' ||
      overrides.drawMode === 'sphere'
        ? overrides.drawMode
        : 'free',
    rainbowMode: overrides.rainbowMode ?? false,
    planeDepthFollow: overrides.planeDepthFollow ?? false,
    planeDepthInverted: overrides.planeDepthInverted ?? true,
    planeDepthScale: overrides.planeDepthScale ?? 1.0,
    symmetryX: overrides.symmetryX ?? false,
    symmetryY: overrides.symmetryY ?? false,
    symmetryZ: overrides.symmetryZ ?? false,
    radialSymmetry:
      overrides.radialSymmetry && [1, 2, 4, 6, 8].includes(overrides.radialSymmetry)
        ? overrides.radialSymmetry
        : 1,
    smoothing: overrides.smoothing ?? 0.45,
    tapered: overrides.tapered ?? true,
    // Open stage by default: ZERO literal floating glass boxes!
    showActivePlane: overrides.showActivePlane ?? false,
    showAllPlanes: overrides.showAllPlanes ?? false,
    showWorldGrid: overrides.showWorldGrid ?? true,
    showDepthRuler: overrides.showDepthRuler ?? false,
    fogEnabled: overrides.fogEnabled ?? true,
    fogDensity: overrides.fogDensity ?? 0.016,
    bgPreset: bgPreset.id,
    bgColor: overrides.bgColor || bgPreset.bgColor,
    parallaxAuto: overrides.parallaxAuto ?? false,
    cameraPreset: overrides.cameraPreset || 'threeQuarter',
    lightingPreset: overrides.lightingPreset || 'studio',
    shadowsEnabled: overrides.shadowsEnabled ?? true,
    activeMaterialMode: overrides.activeMaterialMode || 'standard',
    primitives: Array.isArray(overrides.primitives) ? overrides.primitives : [],
    cameraKeyframes: Array.isArray(overrides.cameraKeyframes) ? overrides.cameraKeyframes : [],
    magneticSnap: overrides.magneticSnap ?? false,
    bloomEnabled: overrides.bloomEnabled ?? false,
    activeBrushStyle: SCENE_3D_BRUSHES.some((b) => b.id === overrides.activeBrushStyle)
      ? overrides.activeBrushStyle
      : 'ribbon',
  };
}

/**
 * Generates an open, plane-free 3D sculpture scene so users immediately see
 * strokes curving freely through X, Y, and Z space with zero boxy frames.
 */
export function createParallaxDemoScene3DConfig(): Scene3DConfig {
  const main = createScene3DLayer({ id: 'demo_main', name: 'Principal', depthZ: 0 });
  const bg = createScene3DLayer({ id: 'demo_bg', name: 'Entorno', depthZ: 0 });
  const fx = createScene3DLayer({ id: 'demo_fx', name: 'Chispas', depthZ: 0 });

  // True 3D helical energy ribbon spiraling around Y axis!
  const spiralPts: Vec3[] = [];
  for (let i = 0; i <= 54; i++) {
    const t = i / 54;
    const angle = t * Math.PI * 3.8;
    const r = 1.6 + Math.sin(t * Math.PI) * 1.45;
    spiralPts.push([
      Math.cos(angle) * r,
      -1.85 + t * 4.2,
      Math.sin(angle) * r,
    ]);
  }

  // Secondary counter-spiral glowing pink tube
  const spiral2Pts: Vec3[] = [];
  for (let i = 0; i <= 44; i++) {
    const t = i / 44;
    const angle = t * Math.PI * 3.1 + Math.PI;
    const r = 1.15 + t * 1.5;
    spiral2Pts.push([
      Math.cos(angle) * r,
      -1.6 + t * 3.5,
      Math.sin(angle) * r,
    ]);
  }

  // Sweeping floating horizon wave curving around the back of the open stage
  const arcPts: Vec3[] = [];
  for (let i = 0; i <= 36; i++) {
    const t = i / 36;
    const angle = -Math.PI * 0.85 + t * Math.PI * 0.7;
    const r = 5.4;
    arcPts.push([
      Math.cos(angle) * r,
      -0.8 + Math.sin(t * Math.PI * 4) * 0.72,
      Math.sin(angle) * r,
    ]);
  }

  // Sun ring floating freely in mid-air behind the sculpture
  const sunPts: Vec3[] = [];
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    sunPts.push([-2.3 + Math.cos(a) * 1.05, 1.9 + Math.sin(a) * 1.05, -4.4]);
  }

  // Swirling river ribbons sweeping across the ground
  const riverPts: Vec3[] = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    riverPts.push([
      Math.sin(t * Math.PI * 2.1) * 1.85,
      -2.27,
      -4.8 + t * 9.6,
    ]);
  }

  // Floating 3D sparkle constellation wrapping around the entire space
  const starPts: Vec3[] = [];
  for (let i = 0; i < 42; i++) {
    const phi = (i * 2.39996) % (Math.PI * 2);
    const r = 2.4 + (i % 5) * 0.75;
    const y = -1.6 + ((i * 1.17) % 5.1);
    starPts.push([Math.cos(phi) * r, y, Math.sin(phi) * r]);
  }

  // Sculpted floating portal ring tilted in 3D space
  const ringPts: Vec3[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const x = Math.cos(a) * 2.05;
    const y = Math.sin(a) * 2.05;
    ringPts.push([x, 0.35 + y * 0.78, y * 0.62]);
  }

  const strokes: Scene3DStroke[] = [
    {
      id: 'd_spiral_1',
      layerId: main.id,
      style: 'tube',
      points: spiralPts,
      color: '#38bdf8',
      size: 0.14,
      opacity: 0.98,
      tapered: false,
    },
    {
      id: 'd_spiral_2',
      layerId: main.id,
      style: 'ribbon',
      points: spiral2Pts,
      color: '#f472b6',
      size: 0.19,
      opacity: 0.95,
      tapered: true,
    },
    {
      id: 'd_ring_tilt',
      layerId: main.id,
      style: 'tube',
      points: ringPts,
      color: '#2dd4bf',
      size: 0.085,
      opacity: 0.92,
      tapered: false,
    },
    {
      id: 'd_arc_back',
      layerId: bg.id,
      style: 'ribbon',
      points: arcPts,
      color: '#818cf8',
      size: 0.24,
      opacity: 0.85,
      tapered: true,
    },
    {
      id: 'd_sun',
      layerId: bg.id,
      style: 'tube',
      points: sunPts,
      color: '#fde68a',
      size: 0.11,
      opacity: 0.95,
      tapered: false,
    },
    {
      id: 'd_river',
      layerId: bg.id,
      style: 'ribbon',
      points: riverPts,
      color: '#fb923c',
      size: 0.22,
      opacity: 0.85,
      tapered: true,
      normal: [0, 1, 0],
    },
    {
      id: 'd_stars',
      layerId: fx.id,
      style: 'sparkles',
      points: starPts,
      color: '#fde047',
      size: 0.16,
      opacity: 0.95,
      tapered: false,
    },
  ];

  return createDefaultScene3DConfig({
    layers: [main, bg, fx],
    strokes,
    activeLayerId: main.id,
    bgPreset: 'obsidian',
    drawDistance: 11.5,
    drawMode: 'free',
    showActivePlane: false,
    showAllPlanes: false,
    showDepthRuler: false,
    showWorldGrid: true,
    fogEnabled: true,
    fogDensity: 0.028,
    cameraPreset: 'threeQuarter',
  });
}
