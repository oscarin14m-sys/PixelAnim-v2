// Pure engines for Suite Pro extras:
// #2 Bezier Pen, #3 Perspective Guides, #4 On-Canvas Rulers, #17 Bezier Graph Editor,
// #19 Audio Waveform, #20 Virtual Camera, #22 2D Bone Rig (FK), #34 Adjustment Layers,
// #35 Editable Text Layer metadata, #48 Shortcut Profiles & custom bindings.

import { Point } from '../types/studio';

// #2 Cubic Bezier curve sampler
export function sampleCubicBezier(
  p0: Point,
  c1: Point,
  c2: Point,
  p3: Point,
  steps = 40
): Point[] {
  const n = Math.max(4, Math.round(steps));
  const out: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    const x =
      u * u * u * p0.x +
      3 * u * u * t * c1.x +
      3 * u * t * t * c2.x +
      t * t * t * p3.x;
    const y =
      u * u * u * p0.y +
      3 * u * u * t * c1.y +
      3 * u * t * t * c2.y +
      t * t * t * p3.y;
    out.push({ x, y });
  }
  return out;
}

// #3 Perspective guide configs
export type PerspectiveMode = 'off' | '1pt' | '2pt' | '3pt';

export interface PerspectiveGuideConfig {
  mode: PerspectiveMode;
  horizonY: number; // normalized 0..1
  vp1X: number; // normalized 0..1
  vp2X: number; // normalized 0..1
  vp3Y: number; // normalized 0..2
  snap: boolean;
  opacity: number;
}

export function createDefaultPerspectiveGuide(): PerspectiveGuideConfig {
  return {
    mode: 'off',
    horizonY: 0.45,
    vp1X: 0.15,
    vp2X: 0.85,
    vp3Y: 1.35,
    snap: false,
    opacity: 0.45,
  };
}

// #4 On-Canvas Ruler config & point snap
export type RulerKind = 'off' | 'circle' | 'ellipse' | 'line';

export interface CanvasRulerConfig {
  kind: RulerKind;
  cx: number; // normalized 0..1
  cy: number;
  rx: number; // normalized 0..0.6
  ry: number;
  angleDeg: number;
  snap: boolean;
}

export function createDefaultCanvasRuler(): CanvasRulerConfig {
  return {
    kind: 'off',
    cx: 0.5,
    cy: 0.5,
    rx: 0.25,
    ry: 0.18,
    angleDeg: 0,
    snap: true,
  };
}

export function snapPointToRuler(
  pt: Point,
  ruler: CanvasRulerConfig,
  canvasW: number,
  canvasH: number
): Point {
  if (ruler.kind === 'off' || !ruler.snap) return pt;
  const cx = ruler.cx * canvasW;
  const cy = ruler.cy * canvasH;
  const rx = Math.max(8, ruler.rx * canvasW);
  const ry = ruler.kind === 'circle' ? rx : Math.max(8, ruler.ry * canvasH);
  const rad = (ruler.angleDeg * Math.PI) / 180;
  const ca = Math.cos(rad);
  const sa = Math.sin(rad);

  const dx = pt.x - cx;
  const dy = pt.y - cy;
  // Rotate into ruler local coords
  const lx = dx * ca + dy * sa;
  const ly = -dx * sa + dy * ca;

  let sx = lx;
  let sy = ly;
  if (ruler.kind === 'line') {
    sy = 0;
  } else {
    const ang = Math.atan2(ly / ry, lx / rx);
    sx = Math.cos(ang) * rx;
    sy = Math.sin(ang) * ry;
  }

  // Rotate back
  return {
    x: cx + sx * ca - sy * sa,
    y: cy + sx * sa + sy * ca,
  };
}

// #17 Custom Cubic-Bezier Graph Editor easing evaluator (CSS cubic-bezier(x1,y1,x2,y2))
export interface CubicBezierCurve {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function evaluateCubicBezierEasing(t: number, curve: CubicBezierCurve): number {
  const x = Math.max(0, Math.min(1, t));
  if (x === 0 || x === 1) return x;
  const { x1, y1, x2, y2 } = curve;

  const sampleX = (u: number) =>
    3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
  const sampleY = (u: number) =>
    3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;

  // Binary search u for x
  let lo = 0;
  let hi = 1;
  let u = x;
  for (let i = 0; i < 16; i++) {
    u = (lo + hi) / 2;
    const sx = sampleX(u);
    if (sx < x) lo = u;
    else hi = u;
  }
  return sampleY(u);
}

// #19 Audio Waveform Peak Extractor
export function computeAudioWaveformPeaks(samples: Float32Array, bins = 96): number[] {
  const n = Math.max(8, Math.round(bins));
  const out = new Array<number>(n).fill(0);
  if (samples.length === 0) return out;
  const block = Math.max(1, Math.floor(samples.length / n));
  let maxPeak = 0.0001;
  for (let i = 0; i < n; i++) {
    const start = i * block;
    const end = Math.min(samples.length, start + block);
    let peak = 0;
    for (let j = start; j < end; j++) {
      const v = Math.abs(samples[j]);
      if (v > peak) peak = v;
    }
    out[i] = peak;
    if (peak > maxPeak) maxPeak = peak;
  }
  return out.map((p) => Math.round((p / maxPeak) * 1000) / 1000);
}

// #20 Virtual Camera Keyframe track
export interface VirtualCameraState {
  enabled: boolean;
  zoom: number; // 0.5..3
  panX: number; // px
  panY: number; // px
  rotation: number; // deg
  shake: number; // 0..20
}

export function createDefaultVirtualCamera(): VirtualCameraState {
  return {
    enabled: false,
    zoom: 1,
    panX: 0,
    panY: 0,
    rotation: 0,
    shake: 0,
  };
}

export function sampleCameraShake(timeSec: number, amount: number): { dx: number; dy: number } {
  if (amount <= 0) return { dx: 0, dy: 0 };
  const dx = Math.sin(timeSec * 47.3) * Math.cos(timeSec * 23.1) * amount;
  const dy = Math.cos(timeSec * 39.7) * Math.sin(timeSec * 19.3) * amount;
  return { dx, dy };
}

// #22 2D Bone Rig Forward Kinematics solver
export interface BoneNode2D {
  id: string;
  name: string;
  parentId: string | null;
  length: number;
  angleDeg: number; // relative to parent
}

export interface SolvedBone2D {
  id: string;
  name: string;
  start: Point;
  end: Point;
  worldAngleDeg: number;
}

export function createDefaultCharacterRig(): BoneNode2D[] {
  return [
    { id: 'root', name: 'Cadera', parentId: null, length: 0, angleDeg: -90 },
    { id: 'spine', name: 'Torso', parentId: 'root', length: 65, angleDeg: 0 },
    { id: 'head', name: 'Cabeza', parentId: 'spine', length: 34, angleDeg: 0 },
    { id: 'armL', name: 'Brazo Izq', parentId: 'spine', length: 50, angleDeg: -125 },
    { id: 'armR', name: 'Brazo Der', parentId: 'spine', length: 50, angleDeg: 125 },
    { id: 'legL', name: 'Pierna Izq', parentId: 'root', length: 64, angleDeg: 155 },
    { id: 'legR', name: 'Pierna Der', parentId: 'root', length: 64, angleDeg: -155 },
  ];
}

export function solveBoneChainFK(
  bones: BoneNode2D[],
  originX: number,
  originY: number
): SolvedBone2D[] {
  const solvedMap = new Map<string, SolvedBone2D>();
  const out: SolvedBone2D[] = [];
  for (const b of bones) {
    const parent = b.parentId ? solvedMap.get(b.parentId) : undefined;
    const start: Point = parent ? { ...parent.end } : { x: originX, y: originY };
    const worldAngleDeg = (parent ? parent.worldAngleDeg : 0) + b.angleDeg;
    const rad = (worldAngleDeg * Math.PI) / 180;
    const end: Point = {
      x: start.x + Math.cos(rad) * b.length,
      y: start.y + Math.sin(rad) * b.length,
    };
    const res: SolvedBone2D = { id: b.id, name: b.name, start, end, worldAngleDeg };
    solvedMap.set(b.id, res);
    out.push(res);
  }
  return out;
}

// #34 Adjustment Layer RGBA processor
export interface AdjustmentLayerConfig {
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  gamma: number; // 0.3..2.5
  levelsBlack: number; // 0..200
  levelsWhite: number; // 55..255
}

export function createDefaultAdjustmentConfig(): AdjustmentLayerConfig {
  return {
    brightness: 0,
    contrast: 0,
    saturation: 0,
    gamma: 1,
    levelsBlack: 0,
    levelsWhite: 255,
  };
}

export function applyAdjustmentRGBA(
  src: Uint8ClampedArray,
  cfg: AdjustmentLayerConfig
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src.length);
  const bright = cfg.brightness * 2.55;
  const contrastFactor = (259 * (cfg.contrast + 255)) / (255 * (259 - cfg.contrast));
  const sat = 1 + cfg.saturation / 100;
  const invGamma = 1 / Math.max(0.2, cfg.gamma);
  const black = Math.max(0, Math.min(240, cfg.levelsBlack));
  const white = Math.max(black + 10, Math.min(255, cfg.levelsWhite));
  const span = 255 / (white - black);

  for (let i = 0; i < src.length; i += 4) {
    if (src[i + 3] === 0) {
      out[i + 3] = 0;
      continue;
    }
    let r = src[i];
    let g = src[i + 1];
    let b = src[i + 2];

    // Levels
    r = (r - black) * span;
    g = (g - black) * span;
    b = (b - black) * span;

    // Brightness & Contrast
    r = contrastFactor * (r + bright - 128) + 128;
    g = contrastFactor * (g + bright - 128) + 128;
    b = contrastFactor * (b + bright - 128) + 128;

    // Saturation
    const lum = r * 0.299 + g * 0.587 + b * 0.114;
    r = lum + (r - lum) * sat;
    g = lum + (g - lum) * sat;
    b = lum + (b - lum) * sat;

    // Clamp & Gamma
    r = Math.pow(Math.max(0, Math.min(255, r)) / 255, invGamma) * 255;
    g = Math.pow(Math.max(0, Math.min(255, g)) / 255, invGamma) * 255;
    b = Math.pow(Math.max(0, Math.min(255, b)) / 255, invGamma) * 255;

    out[i] = Math.round(r);
    out[i + 1] = Math.round(g);
    out[i + 2] = Math.round(b);
    out[i + 3] = src[i + 3];
  }
  return out;
}

// #35 Editable Vector Text Layer metadata
export interface EditableTextLayerMeta {
  text: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  strokeColor: string;
  strokeWidth: number;
  align: 'left' | 'center' | 'right';
  lineHeight: number;
  x: number;
  y: number;
}

// #48 Customizable Shortcut Profiles
export type ShortcutProfileId = 'pixelanim' | 'procreate' | 'photoshop' | 'aseprite' | 'krita';

export interface ShortcutBindings {
  brush: string;
  eraser: string;
  bucket: string;
  eyedropper: string;
  move: string;
  select: string;
  lasso: string;
  wand: string;
  text: string;
  hand: string;
}

export const SHORTCUT_PROFILES: Record<ShortcutProfileId, { label: string; keys: ShortcutBindings }> = {
  pixelanim: {
    label: 'PixelAnim',
    keys: { brush: 'b', eraser: 'e', bucket: 'g', eyedropper: 'i', move: 'k', select: 'm', lasso: 'l', wand: 'w', text: 't', hand: 'h' },
  },
  procreate: {
    label: 'Procreate',
    keys: { brush: 'b', eraser: 'e', bucket: 'g', eyedropper: 'i', move: 'v', select: 's', lasso: 's', wand: 'w', text: 't', hand: 'h' },
  },
  photoshop: {
    label: 'Photoshop',
    keys: { brush: 'b', eraser: 'e', bucket: 'g', eyedropper: 'i', move: 'v', select: 'm', lasso: 'l', wand: 'w', text: 't', hand: 'h' },
  },
  aseprite: {
    label: 'Aseprite',
    keys: { brush: 'b', eraser: 'e', bucket: 'g', eyedropper: 'i', move: 'v', select: 'm', lasso: 'q', wand: 'w', text: 't', hand: 'h' },
  },
  krita: {
    label: 'Krita',
    keys: { brush: 'b', eraser: 'e', bucket: 'f', eyedropper: 'p', move: 't', select: 'r', lasso: 'l', wand: 'w', text: 't', hand: 'h' },
  },
};

const STORAGE_SHORTCUTS = 'pixelanim_shortcuts_v065';

export function loadShortcutBindings(): { profile: ShortcutProfileId; keys: ShortcutBindings } {
  try {
    const raw = localStorage.getItem(STORAGE_SHORTCUTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.keys && parsed.profile in SHORTCUT_PROFILES) {
        return {
          profile: parsed.profile as ShortcutProfileId,
          keys: { ...SHORTCUT_PROFILES.pixelanim.keys, ...parsed.keys },
        };
      }
    }
  } catch {
    // ignore
  }
  return { profile: 'pixelanim', keys: { ...SHORTCUT_PROFILES.pixelanim.keys } };
}

export function saveShortcutBindings(profile: ShortcutProfileId, keys: ShortcutBindings): void {
  try {
    localStorage.setItem(STORAGE_SHORTCUTS, JSON.stringify({ profile, keys }));
  } catch {
    // ignore
  }
}

// #41 Detect best video codec MIME for MediaRecorder (MP4 preferred when supported, else WebM)
export function getPreferredVideoMimeType(preferMp4 = false): { mime: string; ext: 'mp4' | 'webm' } {
  if (typeof MediaRecorder === 'undefined') {
    return { mime: 'video/webm', ext: 'webm' };
  }
  const candidates: [string, 'mp4' | 'webm'][] = preferMp4
    ? [
        ['video/mp4;codecs=avc1.42E01E', 'mp4'],
        ['video/mp4', 'mp4'],
        ['video/webm;codecs=vp9', 'webm'],
        ['video/webm;codecs=vp8', 'webm'],
        ['video/webm', 'webm'],
      ]
    : [
        ['video/webm;codecs=vp9', 'webm'],
        ['video/webm;codecs=vp8', 'webm'],
        ['video/webm', 'webm'],
        ['video/mp4', 'mp4'],
      ];
  for (const [mime, ext] of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return { mime, ext };
  }
  return { mime: 'video/webm', ext: 'webm' };
}
