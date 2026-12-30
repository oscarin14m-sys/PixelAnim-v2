import { Point } from '../types/studio';

export type BubbleStyle = 'normal' | 'thought' | 'shout' | 'caption';
export type BubbleFontStyle = 'pixel' | 'comic';
export type ParticleEmitterKind = 'fire' | 'rain' | 'sparks' | 'snow' | 'spotlight' | 'petals' | 'bubbles';

export interface ParticleEmitterConfig {
  enabled: boolean;
  kind: ParticleEmitterKind;
  blendMode: 'screen' | 'lighter' | 'source-over';
  color: string;
  color2: string;
  count: number; // 4..120
  speed: number; // 0.2..4
  size: number; // 0.5..3
  x: number; // normalized 0..1 origin X
  y: number; // normalized 0..1 origin Y
  spread: number; // 0.1..1
}

export interface SpeechBubbleState {
  x: number;
  y: number;
  w: number;
  h: number;
  tailX: number;
  tailY: number;
  text: string;
  style: BubbleStyle;
  fontStyle: BubbleFontStyle;
  fontSize: number;
  strokeWidth: number;
  fillColor: string;
  strokeColor: string;
  textColor: string;
}

export interface EditableShapeState {
  kind: 'rect' | 'circle' | 'arrow' | 'star' | 'polygon';
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  strokeWidth: number;
  cornerRadius: number;
  filled: boolean;
  crisp: boolean;
  strokeColor: string;
  fillColor: string;
  arrowHeadSize: number;
  points?: number; // star points (3..12)
  innerRatio?: number; // star inner radius ratio (0.2..0.8)
  sides?: number; // polygon sides (3..12)
}

export interface WarpQuadCorners {
  tl: Point;
  tr: Point;
  br: Point;
  bl: Point;
}

/**
 * Fast deterministic integer bit-hash [0, 1) so animated particles loop identically on every play/export.
 */
export function detHash01(seed: number): number {
  let h = Math.imul(Math.floor(seed * 1024) ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * Returns default configuration for an animated particle or spotlight emitter.
 */
export function createDefaultParticleEmitter(
  kind: ParticleEmitterKind = 'fire'
): ParticleEmitterConfig {
  if (kind === 'rain') {
    return {
      enabled: true,
      kind: 'rain',
      blendMode: 'screen',
      color: '#93c5fd',
      color2: '#e0f2fe',
      count: 42,
      speed: 1.5,
      size: 1.0,
      x: 0.5,
      y: 0.08,
      spread: 1.0,
    };
  }
  if (kind === 'sparks') {
    return {
      enabled: true,
      kind: 'sparks',
      blendMode: 'lighter',
      color: '#fde047',
      color2: '#fb923c',
      count: 28,
      speed: 1.4,
      size: 1.1,
      x: 0.5,
      y: 0.65,
      spread: 0.7,
    };
  }
  if (kind === 'snow') {
    return {
      enabled: true,
      kind: 'snow',
      blendMode: 'source-over',
      color: '#f8fafc',
      color2: '#bae6fd',
      count: 34,
      speed: 0.7,
      size: 1.15,
      x: 0.5,
      y: 0.05,
      spread: 1.0,
    };
  }
  if (kind === 'spotlight') {
    return {
      enabled: true,
      kind: 'spotlight',
      blendMode: 'screen',
      color: '#fef08a',
      color2: '#38bdf8',
      count: 18,
      speed: 0.6,
      size: 1.3,
      x: 0.5,
      y: 0.12,
      spread: 0.65,
    };
  }
  if (kind === 'petals') {
    return {
      enabled: true,
      kind: 'petals',
      blendMode: 'source-over',
      color: '#f9a8d4',
      color2: '#fbcfe8',
      count: 26,
      speed: 0.75,
      size: 1.25,
      x: 0.5,
      y: 0.04,
      spread: 1.0,
    };
  }
  if (kind === 'bubbles') {
    return {
      enabled: true,
      kind: 'bubbles',
      blendMode: 'screen',
      color: '#7dd3fc',
      color2: '#e0f2fe',
      count: 22,
      speed: 0.65,
      size: 1.35,
      x: 0.5,
      y: 0.96,
      spread: 0.9,
    };
  }
  return {
    enabled: true,
    kind: 'fire',
    blendMode: 'lighter',
    color: '#fb923c',
    color2: '#fef08a',
    count: 32,
    speed: 1.1,
    size: 1.2,
    x: 0.5,
    y: 0.8,
    spread: 0.38,
  };
}

/**
 * Renders animated looping particle/light effects deterministically for a normalized phase `t` in [0, 1).
 */
export function renderParticleEmitterToCtx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: ParticleEmitterConfig,
  phase: number,
  pixelMode = false
): void {
  if (!cfg.enabled) return;
  const t = ((phase % 1) + 1) % 1;
  const count = Math.max(4, Math.min(120, Math.round(cfg.count)));
  const ox = cfg.x * w;
  const oy = cfg.y * h;
  const baseUnit = Math.max(1, Math.min(w, h) / 64);

  ctx.save();
  ctx.globalCompositeOperation = cfg.blendMode || 'screen';

  if (cfg.kind === 'spotlight') {
    const sway = Math.sin(t * Math.PI * 2 * cfg.speed) * w * 0.12 * cfg.spread;
    const beamX = ox + sway;
    const targetX = ox - sway * 0.5;
    const targetW = w * (0.24 + 0.38 * cfg.spread);
    const grad = ctx.createLinearGradient(beamX, oy, targetX, h);
    grad.addColorStop(0, cfg.color + 'dd');
    grad.addColorStop(0.32, cfg.color + '66');
    grad.addColorStop(0.68, cfg.color2 + '28');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(beamX - baseUnit * 2.2, oy);
    ctx.lineTo(beamX + baseUnit * 2.2, oy);
    ctx.lineTo(targetX + targetW / 2, h);
    ctx.lineTo(targetX - targetW / 2, h);
    ctx.closePath();
    ctx.fill();

    // Soft origin lens bloom on the spotlight emitter
    const originR = Math.max(4, baseUnit * 7 * cfg.size);
    const og = ctx.createRadialGradient(beamX, oy, 0, beamX, oy, originR);
    og.addColorStop(0, '#ffffff');
    og.addColorStop(0.35, cfg.color + 'aa');
    og.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(beamX, oy, originR, 0, Math.PI * 2);
    ctx.fill();

    // Floating dust motes inside the spotlight cone
    for (let i = 0; i < count; i++) {
      const seed = i + 1;
      const life = (detHash01(seed * 3.1) + t * cfg.speed) % 1;
      const px = beamX + (detHash01(seed * 7.3) - 0.5) * targetW * life;
      const py = oy + life * (h - oy);
      const r = Math.max(1, (0.8 + detHash01(seed * 11.7) * 1.4) * baseUnit * cfg.size * 0.55);
      ctx.globalAlpha = Math.sin(life * Math.PI) * 0.7;
      ctx.fillStyle = i % 2 === 0 ? cfg.color : cfg.color2;
      if (pixelMode) {
        const s = Math.max(1, Math.round(r * 1.6));
        ctx.fillRect(Math.round(px - s / 2), Math.round(py - s / 2), s, s);
      } else {
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  for (let i = 0; i < count; i++) {
    const seed = i + 1;
    const h1 = detHash01(seed * 1.7);
    const h2 = detHash01(seed * 5.3);
    const h3 = detHash01(seed * 9.1);
    const life = (h1 + t * Math.max(0.2, cfg.speed)) % 1;

    if (cfg.kind === 'fire') {
      const px =
        ox +
        (h2 - 0.5) * w * 0.45 * cfg.spread +
        Math.sin((life * 6 + h3 * 12) * Math.PI * 0.5) * baseUnit * 2.5;
      const py = oy - life * h * 0.55;
      const r = Math.max(1, (1 - life * 0.72) * (2.6 + h3 * 2.6) * baseUnit * cfg.size);
      ctx.globalAlpha = Math.max(0, (1 - life) * 0.9);
      const flameCol = life < 0.38 ? cfg.color2 : cfg.color;
      if (pixelMode) {
        ctx.fillStyle = flameCol;
        const s = Math.max(1, Math.round(r * 1.5));
        ctx.fillRect(Math.round(px - s / 2), Math.round(py - s / 2), s, s);
      } else {
        const fg = ctx.createRadialGradient(px, py, 0, px, py, r * 1.25);
        fg.addColorStop(0, life < 0.35 ? '#ffffff' : flameCol);
        fg.addColorStop(0.5, flameCol);
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(px, py, r * 1.25, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (cfg.kind === 'rain') {
      const px = ox + (h2 - 0.5) * w * cfg.spread - life * w * 0.08;
      const py = ((oy + life * h * 1.15) % (h + 12)) - 6;
      const len = Math.max(2, (4 + h3 * 6) * baseUnit * cfg.size);
      ctx.globalAlpha = 0.45 + h3 * 0.45;
      ctx.strokeStyle = i % 3 === 0 ? cfg.color2 : cfg.color;
      ctx.lineWidth = pixelMode ? 1 : Math.max(1, baseUnit * 0.4 * cfg.size);
      ctx.beginPath();
      ctx.moveTo(Math.round(px), Math.round(py));
      ctx.lineTo(Math.round(px - len * 0.16), Math.round(py + len));
      ctx.stroke();
    } else if (cfg.kind === 'sparks') {
      const angle = -Math.PI * 0.5 + (h2 - 0.5) * Math.PI * 1.35 * cfg.spread;
      const dist = life * Math.max(w, h) * (0.28 + h3 * 0.32);
      const px = ox + Math.cos(angle) * dist;
      const py = oy + Math.sin(angle) * dist + life * life * h * 0.22;
      const r = Math.max(1, (1 - life * 0.65) * 1.9 * baseUnit * cfg.size);
      ctx.globalAlpha = Math.max(0, 1 - life);
      const sparkCol = life < 0.3 ? cfg.color2 : cfg.color;
      if (pixelMode) {
        ctx.fillStyle = sparkCol;
        const s = Math.max(1, Math.round(r * 1.5));
        ctx.fillRect(Math.round(px - s / 2), Math.round(py - s / 2), s, s);
      } else {
        // Directional spark streak along instantaneous velocity
        const trail = Math.max(2, r * 3.1);
        ctx.strokeStyle = sparkCol;
        ctx.lineWidth = Math.max(1, r * 0.85);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - Math.cos(angle) * trail, py - Math.sin(angle) * trail - life * baseUnit * 1.4);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.8, r * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (cfg.kind === 'snow') {
      const drift = Math.sin((life * 2 + h3) * Math.PI * 2) * w * 0.04;
      const px = ox + (h2 - 0.5) * w * cfg.spread + drift;
      const py = ((oy + life * h * 1.08) % (h + 6)) - 3;
      const r = Math.max(1, (0.9 + h3 * 1.3) * baseUnit * cfg.size);
      ctx.globalAlpha = 0.5 + h3 * 0.45;
      const snowCol = i % 3 === 0 ? cfg.color2 : cfg.color;
      if (pixelMode) {
        ctx.fillStyle = snowCol;
        const s = Math.max(1, Math.round(r * 1.4));
        ctx.fillRect(Math.round(px - s / 2), Math.round(py - s / 2), s, s);
      } else {
        const sg = ctx.createRadialGradient(px, py, 0, px, py, r * 1.5);
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.55, snowCol);
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(px, py, r * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (cfg.kind === 'petals') {
      const wind = Math.sin((life * 3 + h3 * 6) * Math.PI) * w * 0.065;
      const px = ox + (h2 - 0.5) * w * cfg.spread + wind + life * w * 0.08;
      const py = ((oy + life * h * 1.12) % (h + 12)) - 6;
      const rx = Math.max(1.5, (1.8 + h3 * 1.6) * baseUnit * cfg.size);
      const ry = Math.max(1, rx * 0.56);
      const rot = (life * Math.PI * 3 + h3 * Math.PI * 2) * (i % 2 === 0 ? 1 : -1);
      ctx.globalAlpha = 0.65 + h3 * 0.3;
      ctx.fillStyle = i % 3 === 0 ? cfg.color2 : cfg.color;
      if (pixelMode) {
        const s = Math.max(1, Math.round(rx * 0.9));
        ctx.fillRect(Math.round(px - s / 2), Math.round(py - s / 2), s, Math.max(1, Math.round(s * 0.6)));
      } else {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (cfg.kind === 'bubbles') {
      const sway = Math.sin((life * 2.5 + h3 * 5) * Math.PI) * w * 0.045;
      const px = ox + (h2 - 0.5) * w * cfg.spread + sway;
      const py = oy - life * h * 1.05;
      const r = Math.max(2, (2.2 + h3 * 3.0) * baseUnit * cfg.size);
      ctx.globalAlpha = Math.sin(Math.min(1, life) * Math.PI) * 0.85;
      if (pixelMode) {
        const s = Math.max(3, Math.round(r * 1.6));
        ctx.strokeStyle = cfg.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(px - s / 2), Math.round(py - s / 2), s, s);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(px - s / 4), Math.round(py - s / 4), 1, 1);
      } else {
        const bg = ctx.createRadialGradient(px - r * 0.3, py - r * 0.3, r * 0.08, px, py, r);
        bg.addColorStop(0, 'rgba(255,255,255,0.65)');
        bg.addColorStop(0.55, cfg.color + '28');
        bg.addColorStop(0.92, cfg.color + 'aa');
        bg.addColorStop(1, cfg.color2 + 'dd');
        ctx.fillStyle = bg;
        ctx.strokeStyle = cfg.color2;
        ctx.lineWidth = Math.max(0.8, baseUnit * 0.25);
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Specular droplet glint
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px - r * 0.34, py - r * 0.34, Math.max(0.8, r * 0.2), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

/**
 * Reflects a point across a rotatable symmetry axis passing through `(cx, cy)` at `angleDeg` degrees.
 */
export function reflectPointAcrossAxis(
  px: number,
  py: number,
  cx: number,
  cy: number,
  angleDeg: number
): Point {
  const rad = (angleDeg * Math.PI) / 180;
  const ux = Math.cos(rad);
  const uy = Math.sin(rad);
  const dx = px - cx;
  const dy = py - cy;
  const proj = dx * ux + dy * uy;
  const rx = 2 * proj * ux - dx;
  const ry = 2 * proj * uy - dy;
  return { x: cx + rx, y: cy + ry };
}

/**
 * Generates perspective guide line segments radiating from 1, 2, or 3 vanishing points.
 */
export function generatePerspectiveGridLines(
  w: number,
  h: number,
  vanishingPoints: Point[],
  raysPerPoint = 12
): { x0: number; y0: number; x1: number; y1: number; vpIndex: number }[] {
  const out: { x0: number; y0: number; x1: number; y1: number; vpIndex: number }[] = [];
  const radius = Math.hypot(w, h) * 2.5;
  const n = Math.max(4, Math.min(36, Math.round(raysPerPoint)));
  vanishingPoints.forEach((vp, vpIndex) => {
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      out.push({
        x0: vp.x,
        y0: vp.y,
        x1: vp.x + Math.cos(ang) * radius,
        y1: vp.y + Math.sin(ang) * radius,
        vpIndex,
      });
    }
  });
  return out;
}

/**
 * Snaps a line endpoint `(x1, y1)` starting at `(x0, y0)` to either the best matching
 * vanishing point ray or exact horizontal/vertical axis.
 */
export function snapLineToVanishingPoint(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  vanishingPoints: Point[],
  maxAngleDiffDeg = 14
): Point {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) return { x: x1, y: y1 };

  const ux = dx / len;
  const uy = dy / len;
  const maxCos = Math.cos((maxAngleDiffDeg * Math.PI) / 180);

  let bestScore = maxCos;
  let bestDir: Point | null = null;

  // Test rays toward and away from every vanishing point
  for (const vp of vanishingPoints) {
    const vx = vp.x - x0;
    const vy = vp.y - y0;
    const vl = Math.hypot(vx, vy);
    if (vl < 1e-3) continue;
    const nx = vx / vl;
    const ny = vy / vl;
    const dot = ux * nx + uy * ny;
    const absDot = Math.abs(dot);
    if (absDot > bestScore) {
      bestScore = absDot;
      const sign = dot >= 0 ? 1 : -1;
      bestDir = { x: nx * sign, y: ny * sign };
    }
  }

  // Also test exact horizontal/vertical axes for classic 1/2-pt grids
  for (const axis of [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
  ]) {
    const dot = ux * axis.x + uy * axis.y;
    const absDot = Math.abs(dot);
    if (absDot > bestScore) {
      bestScore = absDot;
      const sign = dot >= 0 ? 1 : -1;
      bestDir = { x: axis.x * sign, y: axis.y * sign };
    }
  }

  if (!bestDir) return { x: x1, y: y1 };
  return {
    x: x0 + bestDir.x * len,
    y: y0 + bestDir.y * len,
  };
}

/**
 * Helper to compare two RGBA pixels for exact equality (used by Scale2x / RotSprite).
 */
function samePx(data: Uint8ClampedArray, a: number, b: number): boolean {
  return (
    data[a] === data[b] &&
    data[a + 1] === data[b + 1] &&
    data[a + 2] === data[b + 2] &&
    data[a + 3] === data[b + 3]
  );
}

/**
 * Applies one pass of the EPX / Scale2x pixel-art upscaling filter (2x width & height).
 */
export function scale2xRGBA(
  src: Uint8ClampedArray,
  w: number,
  h: number
): { data: Uint8ClampedArray; w: number; h: number } {
  const dw = w * 2;
  const dh = h * 2;
  const out = new Uint8ClampedArray(dw * dh * 4);
  const idx = (x: number, y: number) =>
    (Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))) * 4;
  const copyPx = (dstIdx: number, srcIdx: number) => {
    out[dstIdx] = src[srcIdx];
    out[dstIdx + 1] = src[srcIdx + 1];
    out[dstIdx + 2] = src[srcIdx + 2];
    out[dstIdx + 3] = src[srcIdx + 3];
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = idx(x, y);
      const a = idx(x, y - 1);
      const b = idx(x + 1, y);
      const c = idx(x - 1, y);
      const d = idx(x, y + 1);

      const ab = samePx(src, a, b);
      const ac = samePx(src, a, c);
      const bd = samePx(src, b, d);
      const cd = samePx(src, c, d);

      const p1 = (y * 2 * dw + x * 2) * 4;
      const p2 = (y * 2 * dw + x * 2 + 1) * 4;
      const p3 = ((y * 2 + 1) * dw + x * 2) * 4;
      const p4 = ((y * 2 + 1) * dw + x * 2 + 1) * 4;

      if (!samePx(src, a, d) && !samePx(src, c, b)) {
        copyPx(p1, ac ? c : p);
        copyPx(p2, ab ? b : p);
        copyPx(p3, cd ? c : p);
        copyPx(p4, bd ? b : p);
      } else {
        copyPx(p1, p);
        copyPx(p2, p);
        copyPx(p3, p);
        copyPx(p4, p);
      }
    }
  }
  return { data: out, w: dw, h: dh };
}

/**
 * True RotSprite rotation algorithm: Scale2x x4 (capped cleanly for huge sprites),
 * inverse nearest-neighbor rotate, preserving crisp hard pixel-art edges without blur.
 */
export function rotSpriteRGBA(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  angleDeg: number,
  scaleX = 1,
  scaleY = 1,
  flipX = false,
  flipY = false
): Uint8ClampedArray {
  // Perform 2 passes of Scale2x (4x) when sprite is reasonably sized; 1 pass (2x) if larger
  const up1 = scale2xRGBA(src, w, h);
  const up = w * h <= 256 * 256 ? scale2xRGBA(up1.data, up1.w, up1.h) : up1;
  const factorX = up.w / w;
  const factorY = up.h / h;

  const out = new Uint8ClampedArray(w * h * 4);
  const rad = (-angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = w / 2;
  const cy = h / 2;
  const sxSafe = Math.max(0.05, Math.abs(scaleX)) * (flipX ? -1 : 1);
  const sySafe = Math.max(0.05, Math.abs(scaleY)) * (flipY ? -1 : 1);

  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const rx = dx + 0.5 - cx;
      const ry = dy + 0.5 - cy;
      const ux = (rx * cos - ry * sin) / sxSafe + cx;
      const uy = (rx * sin + ry * cos) / sySafe + cy;
      const sux = Math.floor(ux * factorX + 0.5);
      const suy = Math.floor(uy * factorY + 0.5);
      if (sux < 0 || suy < 0 || sux >= up.w || suy >= up.h) continue;
      const si = (suy * up.w + sux) * 4;
      const di = (dy * w + dx) * 4;
      out[di] = up.data[si];
      out[di + 1] = up.data[si + 1];
      out[di + 2] = up.data[si + 2];
      out[di + 3] = up.data[si + 3];
    }
  }
  return out;
}

/**
 * Inverse-bilinear 4-corner quad warp for perspective/mesh distortion.
 * Maps destination pixels inside `quad` cleanly back to normalized `(u, v)` in `[0, 1]^2`.
 */
export function warpQuadRGBA(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  quad: WarpQuadCorners,
  nearest = false
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(dstW * dstH * 4);
  const { tl, tr, br, bl } = quad;

  // Compute tight bounding box of the quad
  const minX = Math.max(0, Math.floor(Math.min(tl.x, tr.x, br.x, bl.x)));
  const maxX = Math.min(dstW - 1, Math.ceil(Math.max(tl.x, tr.x, br.x, bl.x)));
  const minY = Math.max(0, Math.floor(Math.min(tl.y, tr.y, br.y, bl.y)));
  const maxY = Math.min(dstH - 1, Math.ceil(Math.max(tl.y, tr.y, br.y, bl.y)));

  // Fast Newton-Raphson solver for bilinear coordinates (u, v) of point (px, py)
  const evalBilinear = (u: number, v: number) => ({
    x:
      (1 - u) * (1 - v) * tl.x +
      u * (1 - v) * tr.x +
      u * v * br.x +
      (1 - u) * v * bl.x,
    y:
      (1 - u) * (1 - v) * tl.y +
      u * (1 - v) * tr.y +
      u * v * br.y +
      (1 - u) * v * bl.y,
  });

  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      let u = 0.5;
      let v = 0.5;
      let valid = true;
      for (let iter = 0; iter < 6; iter++) {
        const cur = evalBilinear(u, v);
        const fx = cur.x - (px + 0.5);
        const fy = cur.y - (py + 0.5);
        if (Math.abs(fx) < 1e-3 && Math.abs(fy) < 1e-3) break;

        const j11 = (1 - v) * (tr.x - tl.x) + v * (br.x - bl.x);
        const j12 = (1 - u) * (bl.x - tl.x) + u * (br.x - tr.x);
        const j21 = (1 - v) * (tr.y - tl.y) + v * (br.y - bl.y);
        const j22 = (1 - u) * (bl.y - tl.y) + u * (br.y - tr.y);
        const det = j11 * j22 - j12 * j21;
        if (Math.abs(det) < 1e-6) {
          valid = false;
          break;
        }
        u -= (j22 * fx - j12 * fy) / det;
        v -= (-j21 * fx + j11 * fy) / det;
        if (u < -0.5 || u > 1.5 || v < -0.5 || v > 1.5) {
          valid = false;
          break;
        }
      }
      if (!valid || u < 0 || u > 1 || v < 0 || v > 1) continue;

      const di = (py * dstW + px) * 4;
      if (nearest) {
        const sx = Math.min(srcW - 1, Math.max(0, Math.floor(u * srcW)));
        const sy = Math.min(srcH - 1, Math.max(0, Math.floor(v * srcH)));
        const si = (sy * srcW + sx) * 4;
        out[di] = src[si];
        out[di + 1] = src[si + 1];
        out[di + 2] = src[si + 2];
        out[di + 3] = src[si + 3];
      } else {
        const fx = Math.max(0, Math.min(srcW - 1.001, u * (srcW - 1)));
        const fy = Math.max(0, Math.min(srcH - 1.001, v * (srcH - 1)));
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const tx = fx - x0;
        const ty = fy - y0;
        const i00 = (y0 * srcW + x0) * 4;
        const i10 = (y0 * srcW + x0 + 1) * 4;
        const i01 = ((y0 + 1) * srcW + x0) * 4;
        const i11 = ((y0 + 1) * srcW + x0 + 1) * 4;
        for (let c = 0; c < 4; c++) {
          const top = src[i00 + c] * (1 - tx) + src[i10 + c] * tx;
          const bot = src[i01 + c] * (1 - tx) + src[i11 + c] * tx;
          out[di + c] = Math.round(top * (1 - ty) + bot * ty);
        }
      }
    }
  }
  return out;
}

/**
 * Renders an editable comic/pixel speech bubble (normal, thought, or shout) with directional tail.
 */
export function renderSpeechBubbleToCtx(
  ctx: CanvasRenderingContext2D,
  b: SpeechBubbleState
): void {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const rx = Math.max(8, b.w / 2);
  const ry = Math.max(8, b.h / 2);
  const sw = Math.max(1, b.strokeWidth);

  ctx.save();
  ctx.lineJoin = b.style === 'shout' ? 'miter' : 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.22)';
  ctx.shadowBlur = Math.max(2, sw * 1.4);
  ctx.shadowOffsetY = Math.max(1, sw * 0.6);
  ctx.fillStyle = b.fillColor;
  ctx.strokeStyle = b.strokeColor;
  ctx.lineWidth = sw;

  if (b.style === 'thought') {
    // Cloud puffs perimeter
    const lobes = 10;
    ctx.beginPath();
    for (let i = 0; i < lobes; i++) {
      const a0 = (i / lobes) * Math.PI * 2;
      const a1 = ((i + 1) / lobes) * Math.PI * 2;
      const am = (a0 + a1) / 2;
      const x1 = cx + Math.cos(a1) * rx;
      const y1 = cy + Math.sin(a1) * ry;
      const px = cx + Math.cos(am) * (rx * 1.18);
      const py = cy + Math.sin(am) * (ry * 1.22);
      if (i === 0) ctx.moveTo(cx + Math.cos(a0) * rx, cy + Math.sin(a0) * ry);
      ctx.quadraticCurveTo(px, py, x1, y1);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Two trailing thought dots pointing toward tailX/tailY
    const startX = cx + Math.max(-rx * 0.7, Math.min(rx * 0.7, (b.tailX - cx) * 0.55));
    const startY = cy + (b.tailY >= cy ? ry * 0.95 : -ry * 0.95);
    const dot1X = startX + (b.tailX - startX) * 0.35;
    const dot1Y = startY + (b.tailY - startY) * 0.35;
    const dot2X = startX + (b.tailX - startX) * 0.72;
    const dot2Y = startY + (b.tailY - startY) * 0.72;
    [
      { x: dot1X, y: dot1Y, r: Math.max(2.5, Math.min(rx, ry) * 0.16) },
      { x: dot2X, y: dot2Y, r: Math.max(1.8, Math.min(rx, ry) * 0.1) },
    ].forEach((dot) => {
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  } else if (b.style === 'shout') {
    // Jagged comic starburst with directional spike aimed at (tailX, tailY)
    const spikes = 16;
    const tailAngle = Math.atan2(b.tailY - cy, b.tailX - cx);
    let bestTailIdx = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < spikes * 2; i += 2) {
      const ang = (i / (spikes * 2)) * Math.PI * 2;
      let diff = Math.abs(Math.atan2(Math.sin(ang - tailAngle), Math.cos(ang - tailAngle)));
      if (diff < bestDiff) {
        bestDiff = diff;
        bestTailIdx = i;
      }
    }
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (i / (spikes * 2)) * Math.PI * 2;
      const isOuter = i % 2 === 0;
      const k = isOuter ? 1.18 : 0.86;
      const px = i === bestTailIdx ? b.tailX : cx + Math.cos(ang) * rx * k;
      const py = i === bestTailIdx ? b.tailY : cy + Math.sin(ang) * ry * k;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (b.style === 'caption') {
    // Narrative comic caption box with crisp slightly beveled frame
    ctx.beginPath();
    ctx.rect(b.x, b.y, b.w, b.h);
    ctx.fill();
    ctx.stroke();
  } else {
    // Classic rounded speech bubble with safe directional tail clamping
    const dxTail = b.tailX - cx;
    const dyTail = b.tailY - cy;
    const tailDist = Math.hypot(dxTail, dyTail);
    const tailAngle = tailDist > 1 ? Math.atan2(dyTail, dxTail) : Math.PI * 0.65;
    const minTailDist = Math.max(rx, ry) * 0.92;
    const safeTailX = tailDist < minTailDist ? cx + Math.cos(tailAngle) * minTailDist : b.tailX;
    const safeTailY = tailDist < minTailDist ? cy + Math.sin(tailAngle) * minTailDist : b.tailY;
    const base1A = tailAngle - 0.24;
    const base2A = tailAngle + 0.24;
    const steps = 40;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = base2A + (i / steps) * (Math.PI * 2 - (base2A - base1A));
      const px = cx + Math.cos(a) * rx;
      const py = cy + Math.sin(a) * ry;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.lineTo(safeTailX, safeTailY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Clear shadow before rendering crisp legible text
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Wrapped text centered inside bubble with auto-fit vertical scaling
  const text = (b.text || '').trim();
  if (text) {
    ctx.fillStyle = b.textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontFamily =
      b.fontStyle === 'pixel'
        ? '"Courier New", ui-monospace, monospace'
        : '"Comic Sans MS", "Trebuchet MS", system-ui, sans-serif';
    const maxTextW = Math.max(16, b.w * (b.style === 'caption' ? 0.88 : 0.78));
    const maxTextH = Math.max(12, b.h * (b.style === 'caption' ? 0.84 : 0.76));

    let chosenSize = Math.max(6, b.fontSize);
    let lines: string[] = [];

    const wrapForSize = (size: number): string[] => {
      ctx.font = `bold ${size}px ${fontFamily}`;
      const words = text.split(/\s+/);
      const out: string[] = [];
      let current = '';
      for (const word of words) {
        if (ctx.measureText(word).width > maxTextW) {
          if (current) {
            out.push(current);
            current = '';
          }
          let chunk = '';
          for (const ch of word) {
            if (chunk && ctx.measureText(chunk + ch).width > maxTextW) {
              out.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          if (chunk) current = chunk;
          continue;
        }
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width > maxTextW && current) {
          out.push(current);
          current = word;
        } else {
          current = test;
        }
      }
      if (current) out.push(current);
      return out;
    };

    for (let attempt = 0; attempt < 5; attempt++) {
      lines = wrapForSize(chosenSize);
      const lineHCheck = Math.max(7, chosenSize * 1.18);
      if (lines.length * lineHCheck <= maxTextH || chosenSize <= 7) break;
      chosenSize = Math.max(7, chosenSize * 0.84);
    }

    ctx.font = `bold ${chosenSize}px ${fontFamily}`;
    const lineH = Math.max(7, chosenSize * 1.18);
    const startY = cy - ((lines.length - 1) * lineH) / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, cx, startY + idx * lineH);
    });
  }
  ctx.restore();
}

/**
 * Renders an editable geometric shape (`rect` with cornerRadius, `circle`, or `arrow`).
 */
export function renderEditableShapeToCtx(
  ctx: CanvasRenderingContext2D,
  shape: EditableShapeState
): void {
  const x = Math.min(shape.x0, shape.x1);
  const y = Math.min(shape.y0, shape.y1);
  const w = Math.abs(shape.x1 - shape.x0);
  const h = Math.abs(shape.y1 - shape.y0);
  const minDim = Math.max(2, Math.min(w, h));
  const sw = shape.kind === 'arrow' ? Math.max(1, shape.strokeWidth) : Math.max(1, Math.min(shape.strokeWidth, minDim * 0.45));

  ctx.save();
  ctx.strokeStyle = shape.strokeColor;
  ctx.fillStyle = shape.fillColor;
  ctx.lineWidth = sw;
  ctx.lineCap = shape.crisp ? 'square' : 'round';
  ctx.lineJoin = shape.crisp ? 'miter' : 'round';

  if (shape.kind === 'rect') {
    const r = Math.max(0, Math.min(shape.cornerRadius, w / 2, h / 2));
    ctx.beginPath();
    if (r > 0 && typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
    } else if (r > 0) {
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
    } else {
      ctx.rect(x, y, w, h);
    }
    if (shape.filled) ctx.fill();
    ctx.stroke();
  } else if (shape.kind === 'circle') {
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, Math.max(0.5, w / 2), Math.max(0.5, h / 2), 0, 0, Math.PI * 2);
    if (shape.filled) ctx.fill();
    ctx.stroke();
  } else if (shape.kind === 'star') {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const rx = Math.max(1, w / 2);
    const ry = Math.max(1, h / 2);
    const pts = Math.max(3, Math.min(12, Math.round(shape.points || 5)));
    const inner = Math.max(0.2, Math.min(0.85, shape.innerRatio ?? 0.45));
    ctx.beginPath();
    for (let i = 0; i < pts * 2; i++) {
      const ang = -Math.PI / 2 + (i / (pts * 2)) * Math.PI * 2;
      const ratio = i % 2 === 0 ? 1 : inner;
      const px = cx + Math.cos(ang) * rx * ratio;
      const py = cy + Math.sin(ang) * ry * ratio;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (shape.filled) ctx.fill();
    ctx.stroke();
  } else if (shape.kind === 'polygon') {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const rx = Math.max(1, w / 2);
    const ry = Math.max(1, h / 2);
    const sides = Math.max(3, Math.min(12, Math.round(shape.sides || 6)));
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const ang = -Math.PI / 2 + (i / sides) * Math.PI * 2;
      const px = cx + Math.cos(ang) * rx;
      const py = cy + Math.sin(ang) * ry;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (shape.filled) ctx.fill();
    ctx.stroke();
  } else if (shape.kind === 'arrow') {
    const dx = shape.x1 - shape.x0;
    const dy = shape.y1 - shape.y0;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const head = Math.max(6, Math.min(len * 0.65 || 6, shape.arrowHeadSize || sw * 3.8));
    const notchDepth = head * 0.72;
    const shaftEndX = shape.x1 - Math.cos(ang) * notchDepth;
    const shaftEndY = shape.y1 - Math.sin(ang) * notchDepth;

    if (len > head * 0.6) {
      ctx.beginPath();
      ctx.moveTo(shape.x0, shape.y0);
      ctx.lineTo(shaftEndX, shaftEndY);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(shape.x1, shape.y1);
    ctx.lineTo(shape.x1 - head * Math.cos(ang - 0.52), shape.y1 - head * Math.sin(ang - 0.52));
    ctx.lineTo(shaftEndX, shaftEndY);
    ctx.lineTo(shape.x1 - head * Math.cos(ang + 0.52), shape.y1 - head * Math.sin(ang + 0.52));
    ctx.closePath();
    ctx.fillStyle = shape.strokeColor;
    ctx.fill();
    if (shape.filled) ctx.stroke();
  }
  ctx.restore();
}

/**
 * Cycle-safe resolver for a layer's parent-child transform hierarchy chain (root -> ... -> layer).
 * Returns the ordered ancestor chain so canvas transforms cascade cleanly around each joint pivot.
 */
export function resolveLayerParentChain<T extends { id: string; parentLayerId?: string | null }>(
  layers: T[],
  layerId: string
): T[] {
  const byId = new Map(layers.map((l) => [l.id, l]));
  const chain: T[] = [];
  const visited = new Set<string>();
  let curr = byId.get(layerId);
  while (curr && !visited.has(curr.id)) {
    visited.add(curr.id);
    chain.unshift(curr);
    curr = curr.parentLayerId ? byId.get(curr.parentLayerId) : undefined;
  }
  return chain;
}

/**
 * Returns `true` if setting `candidateParentId` as parent of `layerId` would create a cycle.
 */
export function wouldCreateParentCycle<T extends { id: string; parentLayerId?: string | null }>(
  layers: T[],
  layerId: string,
  candidateParentId: string | null
): boolean {
  if (!candidateParentId) return false;
  if (candidateParentId === layerId) return true;
  const byId = new Map(layers.map((l) => [l.id, l]));
  const visited = new Set<string>();
  let curr: T | undefined = byId.get(candidateParentId);
  while (curr && !visited.has(curr.id)) {
    if (curr.id === layerId) return true;
    visited.add(curr.id);
    curr = curr.parentLayerId ? byId.get(curr.parentLayerId) : undefined;
  }
  return false;
}

/**
 * Normal HD #1: Smooth radial cinematic vignette preserving original alpha.
 */
export function applyVignetteRGBA(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  strength = 0.55
): void {
  const s = Math.max(0, Math.min(1, strength));
  if (width <= 0 || height <= 0 || s <= 0.001) return;
  const cx = (width - 1) * 0.5;
  const cy = (height - 1) * 0.5;
  const maxR = Math.hypot(cx, cy) || 1;
  for (let y = 0; y < height; y++) {
    const dy = y - cy;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] === 0) continue;
      const dist = Math.hypot(x - cx, dy) / maxR;
      const t = Math.max(0, Math.min(1, (dist - 0.35) / 0.7));
      const mul = 1 - s * t * t;
      data[i] = Math.round(data[i] * mul);
      data[i + 1] = Math.round(data[i + 1] * mul);
      data[i + 2] = Math.round(data[i + 2] * mul);
    }
  }
}

/**
 * Normal HD #2: Duotone gradient map blending luminance between darkRgb and lightRgb.
 */
export function applyDuotoneRGBA(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  darkRgb: [number, number, number] = [24, 18, 62],
  lightRgb: [number, number, number] = [250, 204, 21],
  intensity = 0.85
): void {
  const k = Math.max(0, Math.min(1, intensity));
  if (width <= 0 || height <= 0 || k <= 0.001) return;
  const len = width * height * 4;
  for (let i = 0; i < len; i += 4) {
    if (data[i + 3] === 0) continue;
    const luma = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
    const tr = darkRgb[0] + (lightRgb[0] - darkRgb[0]) * luma;
    const tg = darkRgb[1] + (lightRgb[1] - darkRgb[1]) * luma;
    const tb = darkRgb[2] + (lightRgb[2] - darkRgb[2]) * luma;
    data[i] = Math.round(data[i] * (1 - k) + tr * k);
    data[i + 1] = Math.round(data[i + 1] * (1 - k) + tg * k);
    data[i + 2] = Math.round(data[i + 2] * (1 - k) + tb * k);
  }
}

/**
 * Pixel Art #1: Removes isolated single stray orphan pixels (0 opaque 4-neighbors).
 */
export function despeckleOrphansRGBA(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold = 16
): number {
  if (width <= 1 || height <= 1) return 0;
  const src = new Uint8ClampedArray(data);
  let removed = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (src[i + 3] < alphaThreshold) continue;
      let neighbors = 0;
      if (x > 0 && src[i - 4 + 3] >= alphaThreshold) neighbors++;
      if (x + 1 < width && src[i + 4 + 3] >= alphaThreshold) neighbors++;
      if (y > 0 && src[i - width * 4 + 3] >= alphaThreshold) neighbors++;
      if (y + 1 < height && src[i + width * 4 + 3] >= alphaThreshold) neighbors++;
      if (neighbors === 0) {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = 0;
        removed++;
      }
    }
  }
  return removed;
}

/**
 * Pixel Art #2: Crisp palette quantization snapping every opaque pixel to the top N
 * dominant colors in sharp RGB space with zero blur.
 */
export function quantizePaletteRGBA(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  maxColors = 8
): number {
  const limit = Math.max(2, Math.min(32, Math.round(maxColors)));
  const len = width * height * 4;
  // Quantize histogram buckets coarsely (step 8) to pick representative crisp palette centroids
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
  for (let i = 0; i < len; i += 4) {
    if (data[i + 3] < 16) continue;
    const br = data[i] >> 4;
    const bg = data[i + 1] >> 4;
    const bb = data[i + 2] >> 4;
    const key = (br << 8) | (bg << 4) | bb;
    const cur = buckets.get(key);
    if (cur) {
      cur.count++;
      cur.r += data[i];
      cur.g += data[i + 1];
      cur.b += data[i + 2];
    } else {
      buckets.set(key, { count: 1, r: data[i], g: data[i + 1], b: data[i + 2] });
    }
  }
  if (buckets.size === 0) return 0;

  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  const palette: [number, number, number][] = [];
  for (const b of sorted) {
    const cr = Math.round(b.r / b.count);
    const cg = Math.round(b.g / b.count);
    const cb = Math.round(b.b / b.count);
    palette.push([cr, cg, cb]);
    if (palette.length >= limit) break;
  }

  for (let i = 0; i < len; i += 4) {
    if (data[i + 3] < 16) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let p = 0; p < palette.length; p++) {
      const dr = r - palette[p][0];
      const dg = g - palette[p][1];
      const db = b - palette[p][2];
      const d = dr * dr + dg * dg + db * db;
      if (d < bestDist) {
        bestDist = d;
        bestIdx = p;
      }
    }
    data[i] = palette[bestIdx][0];
    data[i + 1] = palette[bestIdx][1];
    data[i + 2] = palette[bestIdx][2];
  }
  return palette.length;
}

