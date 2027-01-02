import { BRUSHES } from '../data/brushesAndTools';
import { Point, SymmetryMode } from '../types/studio';
import { hexToRgb, hsvToRgb, rgbToHex, rgbToHsv } from './color';
import { getSymmetryPoints } from './geometry';

export interface BrushStampOptions {
  brushId: string;
  size: number;
  color: string;
  opacity: number;
  alphaLock: boolean;
  symmetry: SymmetryMode;
  canvasWidth: number;
  canvasHeight: number;
  widthScale?: number;
  scatter?: number; // 0..1
  hueShiftStep?: number;
  strokeAngle?: number; // radians tangent of current stroke direction
  spacing?: number; // 1..100 (100 = normal stamp density; lower = fewer, more spaced stamps)
}

export interface StrokeDistanceCarry {
  dist: number;
}

export interface SmudgeColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export type SmudgeMode = 'smudge' | 'blur';

const BAYER_8X8 = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
];

const stampCache = new Map<string, HTMLCanvasElement>();

export function clearStampCache(): void {
  stampCache.clear();
}

export function isEraserBrush(brushId: string): boolean {
  return (
    brushId === 'softeraser' ||
    brushId === 'harderaser' ||
    brushId === 'pixeleraser'
  );
}

// Fast deterministic integer bit-hash for repeatable organic textures (~10x faster than Math.sin)
function hashNoise(x: number, y: number, seed = 1337): number {
  let h = Math.imul(Math.floor(x * 16) ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ Math.floor(y * 16), 0xc2b2ae35);
  h = Math.imul(h ^ (seed | 0), 0x27d4eb2f);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/**
 * Procedural seamless woven linen canvas grain (0..1).
 * Modulates paint pickup along crisp warp (vertical) and weft (horizontal) threads
 * in world canvas coordinates so repeated strokes feel dragged across real primed canvas.
 */
export function getCanvasToothAlpha(x: number, y: number): number {
  const warp = Math.sin(x * 1.15) * 0.5 + 0.5;
  const weft = Math.sin(y * 1.15 + Math.floor(x / 2.7) * 1.2) * 0.5 + 0.5;
  const over = ((Math.floor(x * 0.36) + Math.floor(y * 0.36)) & 1) === 0;
  const weave = over ? warp * 0.72 + weft * 0.28 : weft * 0.72 + warp * 0.28;
  const slub = hashNoise(Math.floor(x * 0.5), Math.floor(y * 0.5), 73) * 0.24;
  return Math.max(0.08, Math.min(1, weave * 0.8 + slub));
}

const MAX_SOFT_STAMP_DIM = 512;

function fillMatrixPattern(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  dim: number,
  tileSize: number,
  color: string,
  predicate: (tx: number, ty: number) => boolean
): void {
  if (typeof document === 'undefined') return;
  const tile = document.createElement('canvas');
  tile.width = tileSize;
  tile.height = tileSize;
  const tctx = tile.getContext('2d');
  if (!tctx) return;
  tctx.fillStyle = color;
  for (let ty = 0; ty < tileSize; ty++) {
    for (let tx = 0; tx < tileSize; tx++) {
      if (predicate(tx, ty)) tctx.fillRect(tx, ty, 1, 1);
    }
  }
  const pat = ctx.createPattern(tile, 'repeat');
  if (!pat) return;
  ctx.fillStyle = pat;
  ctx.fillRect(x0, y0, dim, dim);
}

function getOrCreateSoftStamp(
  id: string,
  size: number,
  color: string,
  opacity: number
): HTMLCanvasElement {
  const effectiveSize = Math.max(1, Math.min(MAX_SOFT_STAMP_DIM - 8, size));
  const r = Math.max(0.6, effectiveSize / 2);
  const key = `${id}|${r.toFixed(1)}|${color}|${opacity.toFixed(2)}`;
  const cached = stampCache.get(key);
  if (cached) return cached;

  const dim = Math.max(4, Math.min(MAX_SOFT_STAMP_DIM, Math.ceil(effectiveSize + 8)));
  const c = document.createElement('canvas');
  c.width = dim;
  c.height = dim;
  const x = c.getContext('2d')!;
  const cx = dim / 2;
  const cy = dim / 2;
  const rgb = hexToRgb(color);

  if (id === 'watercolor' || id === 'wetwatercolor') {
    // Organic wet pigment pool with darker edge bloom & subtle paper grain
    const g = x.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    const coreA = id === 'wetwatercolor' ? opacity * 0.22 : opacity * 0.16;
    const rimA = id === 'wetwatercolor' ? opacity * 0.48 : opacity * 0.36;
    g.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${coreA})`);
    g.addColorStop(0.62, `rgba(${rgb.r},${rgb.g},${rgb.b},${coreA * 1.15})`);
    g.addColorStop(0.86, `rgba(${rgb.r},${rgb.g},${rgb.b},${rimA})`);
    g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
    x.fillStyle = g;
    x.beginPath();
    const lobes = 10;
    for (let i = 0; i <= lobes; i++) {
      const a = (i / lobes) * Math.PI * 2;
      const rad = r * (0.86 + 0.14 * Math.sin(a * 3 + 0.7) * Math.cos(a * 2));
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) x.moveTo(px, py);
      else x.lineTo(px, py);
    }
    x.closePath();
    x.fill();

    // Subtle internal pigment granulation dots
    const specks = Math.max(4, Math.min(28, Math.floor(r * 1.1)));
    for (let i = 0; i < specks; i++) {
      const a = hashNoise(i, r, 11) * Math.PI * 2;
      const d = Math.sqrt(hashNoise(i, r, 23)) * r * 0.78;
      x.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.12})`;
      x.beginPath();
      x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, Math.max(0.6, r * 0.12), 0, Math.PI * 2);
      x.fill();
    }
  } else if (id === 'inkwash') {
    // Organic sumi-e wash with layered translucent rings
    for (let layer = 0; layer < 3; layer++) {
      const ox = (hashNoise(layer, r, 5) - 0.5) * r * 0.25;
      const oy = (hashNoise(layer, r, 9) - 0.5) * r * 0.25;
      const lr = r * (0.78 + layer * 0.1);
      const g = x.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, lr);
      g.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.28})`);
      g.addColorStop(0.7, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.16})`);
      g.addColorStop(0.92, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.26})`);
      g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
      x.fillStyle = g;
      x.beginPath();
      x.arc(cx + ox, cy + oy, lr, 0, Math.PI * 2);
      x.fill();
    }
  } else if (id === 'cloud') {
    // Fluffy multi-puff atmospheric cloud stamp
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.35;
      const ox = Math.cos(a) * r * 0.28;
      const oy = Math.sin(a) * r * 0.22;
      const pr = r * (0.62 + (i % 2) * 0.16);
      const g = x.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, pr);
      g.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.24})`);
      g.addColorStop(0.58, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.08})`);
      g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
      x.fillStyle = g;
      x.beginPath();
      x.arc(cx + ox, cy + oy, pr, 0, Math.PI * 2);
      x.fill();
    }
  } else if (id === 'softpastel') {
    // Velvety radial core with crisp powdery grain speckles
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.36})`);
    g.addColorStop(0.65, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.18})`);
    g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.fill();

    // Paper tooth punch-through
    x.globalCompositeOperation = 'destination-out';
    const count = Math.max(8, Math.min(80, Math.floor(r * 2.5)));
    for (let i = 0; i < count; i++) {
      const a = hashNoise(i, r, 41) * Math.PI * 2;
      const d = Math.sqrt(hashNoise(i, r, 43)) * r;
      x.fillStyle = `rgba(0,0,0,${0.18 + hashNoise(i, r, 47) * 0.28})`;
      x.fillRect(Math.floor(cx + Math.cos(a) * d), Math.floor(cy + Math.sin(a) * d), 1, 1);
    }
    x.globalCompositeOperation = 'source-over';
  } else if (id === 'airbrush') {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.44})`);
    g.addColorStop(0.45, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.18})`);
    g.addColorStop(0.78, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.05})`);
    g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.fill();
  } else if (id === 'pastelblend') {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.30})`);
    g.addColorStop(0.7, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.09})`);
    g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.fill();
  } else if (id === 'glow') {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(255,255,255,${opacity})`);
    g.addColorStop(0.28, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.9})`);
    g.addColorStop(0.68, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.25})`);
    g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.fill();
  } else if (id === 'nebula') {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(255,255,255,${opacity * 0.72})`);
    g.addColorStop(0.32, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity * 0.55})`);
    const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
    const shifted = hsvToRgb((hsv.h + 55) % 360, Math.min(1, hsv.s + 0.1), 1);
    g.addColorStop(0.68, `rgba(${shifted.r},${shifted.g},${shifted.b},${opacity * 0.22})`);
    g.addColorStop(1, `rgba(${shifted.r},${shifted.g},${shifted.b},0)`);
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.fill();
  } else if (id === 'softeraser') {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(0,0,0,${opacity * 0.72})`);
    g.addColorStop(0.65, `rgba(0,0,0,${opacity * 0.26})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.fill();
  } else {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity})`);
    g.addColorStop(0.84, `rgba(${rgb.r},${rgb.g},${rgb.b},${opacity})`);
    g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.fill();
  }

  if (stampCache.size > 240) {
    const firstKey = stampCache.keys().next().value;
    if (firstKey !== undefined) stampCache.delete(firstKey);
  }
  stampCache.set(key, c);
  return c;
}

export function stampBrushPoint(
  ctx: CanvasRenderingContext2D,
  rawX: number,
  rawY: number,
  opts: BrushStampOptions
): void {
  const eraser = isEraserBrush(opts.brushId);
  const compositeOp: GlobalCompositeOperation = eraser
    ? 'destination-out'
    : opts.alphaLock
      ? 'source-atop'
      : 'source-over';
  const bObj = BRUSHES.find((b) => b.id === opts.brushId) || BRUSHES[0];
  const bs = Math.max(0.6, opts.size * (opts.widthScale ?? 1));

  let activeColor = opts.color;
  if (opts.brushId === 'chromatic' && opts.hueShiftStep !== undefined) {
    const rgb = hexToRgb(opts.color);
    const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
    const shifted = hsvToRgb(
      (hsv.h + opts.hueShiftStep) % 360,
      Math.max(0.6, hsv.s),
      Math.max(0.6, hsv.v)
    );
    activeColor = rgbToHex(shifted.r, shifted.g, shifted.b);
  }

  const scatterAmt = opts.scatter ? opts.scatter * bs * 1.45 : 0;
  const sx = scatterAmt ? rawX + (Math.random() - 0.5) * scatterAmt : rawX;
  const sy = scatterAmt ? rawY + (Math.random() - 0.5) * scatterAmt : rawY;

  const symPoints = getSymmetryPoints(
    sx,
    sy,
    opts.canvasWidth,
    opts.canvasHeight,
    opts.symmetry
  );

  for (const pt of symPoints) {
    ctx.save();
    ctx.globalCompositeOperation = compositeOp;
    const x = pt.x;
    const y = pt.y;

    if (bObj.soft && opts.brushId !== 'chromatic') {
      const st = getOrCreateSoftStamp(opts.brushId, bs, activeColor, opts.opacity);
      const drawSize = bs > MAX_SOFT_STAMP_DIM - 8 ? bs + 8 : st.width;
      ctx.drawImage(st, x - drawSize / 2, y - drawSize / 2, drawSize, drawSize);

      // Add subtle star dust sparkles on top of nebula brush
      if (opts.brushId === 'nebula' && Math.random() > 0.62) {
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * bs * 0.65;
        ctx.fillRect(Math.floor(x + Math.cos(a) * d), Math.floor(y + Math.sin(a) * d), 1.4, 1.4);
      }
      ctx.restore();
      continue;
    }

    if (opts.brushId === 'chromatic') {
      const st = getOrCreateSoftStamp('round', bs, activeColor, opts.opacity);
      const drawSize = bs > MAX_SOFT_STAMP_DIM - 8 ? bs + 8 : st.width;
      ctx.drawImage(st, x - drawSize / 2, y - drawSize / 2, drawSize, drawSize);
      ctx.restore();
      continue;
    }

    ctx.globalAlpha = opts.opacity;
    ctx.fillStyle = activeColor;
    const px = Math.floor(x);
    const py = Math.floor(y);
    const half = Math.floor(bs / 2);
    const rgb = hexToRgb(activeColor);

    switch (opts.brushId) {
      case 'pixel':
      case 'pixelperfect':
      case 'square':
      case 'pixeleraser': {
        const dim = Math.max(1, Math.round(bs));
        const offset = Math.floor(dim / 2);
        ctx.fillRect(px - offset, py - offset, dim, dim);
        break;
      }
      case 'round':
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.5, bs / 2), 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'marker': {
        // Translucent chisel-tip felt marker that layers darker on overlaps
        const ang = opts.strokeAngle ?? -0.45;
        ctx.translate(x, y);
        ctx.rotate(ang + Math.PI / 5);
        ctx.globalAlpha = opts.opacity * 0.42;
        const w = Math.max(2, bs * 1.15);
        const h = Math.max(1.2, bs * 0.42);
        ctx.fillRect(-w / 2, -h / 2, w, h);
        break;
      }
      case 'brushpen':
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.5, bs / 2), 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'gouache': {
        // Creamy velvety matte gouache oval with soft feathered edge and subtle brush-hair sheen
        const ang = (opts.strokeAngle ?? -0.35) + 0.22;
        const r = Math.max(1.4, bs * 0.62);
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${Math.min(1, opts.opacity * 0.92).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.24, r * 0.68, 0, 0, Math.PI * 2);
        ctx.fill();
        // Faint matte cream ridge streaks
        for (let k = -1; k <= 1; k++) {
          ctx.fillStyle = k < 0
            ? `rgba(${Math.min(255, rgb.r + 36)},${Math.min(255, rgb.g + 34)},${Math.min(255, rgb.b + 30)},${(opts.opacity * 0.28).toFixed(3)})`
            : `rgba(${Math.max(0, rgb.r - 22)},${Math.max(0, rgb.g - 22)},${Math.max(0, rgb.b - 20)},${(opts.opacity * 0.14).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(0, k * r * 0.22, r * 0.92, Math.max(0.8, r * 0.13), 0, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'impasto': {
        // Thick buttery palette-knife stroke with bevel highlight, shadow lip, and organic paint edge
        const ang = (opts.strokeAngle ?? -0.48) + Math.PI / 2 + (Math.random() - 0.5) * 0.08;
        ctx.translate(x, y);
        ctx.rotate(ang);
        const w = Math.max(3.5, bs * 1.56);
        const h = Math.max(1.8, bs * 0.38);
        // Subtle shadow drop beneath thick paint slab
        ctx.fillStyle = `rgba(18,14,10,${(opts.opacity * 0.2).toFixed(3)})`;
        ctx.fillRect(-w / 2 + 0.6, -h / 2 + 0.9, w, h);
        // Base pigment body
        ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${opts.opacity.toFixed(3)})`;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        // Glossy top-left impasto rim highlight
        ctx.fillStyle = `rgba(${Math.min(255, rgb.r + 68)},${Math.min(255, rgb.g + 66)},${Math.min(255, rgb.b + 60)},${(opts.opacity * 0.58).toFixed(3)})`;
        ctx.fillRect(-w / 2, -h / 2, w, Math.max(1, h * 0.28));
        // Deepened bottom trough
        ctx.fillStyle = `rgba(${Math.max(0, rgb.r - 48)},${Math.max(0, rgb.g - 48)},${Math.max(0, rgb.b - 44)},${(opts.opacity * 0.44).toFixed(3)})`;
        ctx.fillRect(-w / 2, h / 2 - Math.max(1, h * 0.26), w, Math.max(1, h * 0.26));
        break;
      }
      case 'fur': {
        // Soft natural tapered fur tufts with subtle tonal light/shadow variation across strands
        const baseAng = opts.strokeAngle ?? -Math.PI / 6;
        const strands = Math.max(5, Math.min(12, Math.round(bs * 0.6)));
        ctx.lineCap = 'round';
        for (let i = 0; i < strands; i++) {
          const frac = i / Math.max(1, strands - 1);
          const off = (frac - 0.5) * bs * 0.96;
          const perp = baseAng + Math.PI / 2;
          const ox = Math.cos(perp) * off;
          const oy = Math.sin(perp) * off;
          const len = bs * (0.78 + Math.random() * 0.78);
          const ang = baseAng + (Math.random() - 0.5) * 0.26;
          const shift = Math.round((Math.random() - 0.46) * 34);
          ctx.strokeStyle = `rgb(${Math.max(0, Math.min(255, rgb.r + shift))},${Math.max(0, Math.min(255, rgb.g + shift))},${Math.max(0, Math.min(255, rgb.b + shift))})`;
          ctx.lineWidth = Math.max(0.6, bs * (0.065 + Math.random() * 0.04));
          ctx.globalAlpha = opts.opacity * (0.45 + Math.random() * 0.48);
          ctx.beginPath();
          ctx.moveTo(x + ox - Math.cos(ang) * len * 0.35, y + oy - Math.sin(ang) * len * 0.35);
          ctx.lineTo(x + ox + Math.cos(ang) * len * 0.78, y + oy + Math.sin(ang) * len * 0.78);
          ctx.stroke();
        }
        break;
      }
      case 'flatcalig':
        ctx.translate(x, y);
        ctx.rotate(-Math.PI / 6);
        ctx.fillRect(-bs * 0.72, -Math.max(1, bs * 0.12), bs * 1.44, Math.max(1.5, bs * 0.24));
        break;
      case 'dryink': {
        // Broken directional split-nib dry brush with clear tooth gaps
        const ang = opts.strokeAngle ?? 0;
        const perp = ang + Math.PI / 2;
        const bristles = Math.max(5, Math.min(14, Math.ceil(bs * 1.1)));
        for (let i = 0; i < bristles; i++) {
          if (Math.random() < 0.28) continue;
          const off = (i / (bristles - 1 || 1) - 0.5) * bs;
          const jitter = (Math.random() - 0.5) * bs * 0.22;
          const bx = x + Math.cos(perp) * off + Math.cos(ang) * jitter;
          const by = y + Math.sin(perp) * off + Math.sin(ang) * jitter;
          ctx.globalAlpha = opts.opacity * (0.45 + Math.random() * 0.55);
          const sz = Math.max(0.8, bs * (0.1 + Math.random() * 0.14));
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(ang);
          ctx.fillRect(-sz * 1.1, -sz * 0.45, sz * 2.2, sz * 0.9);
          ctx.restore();
        }
        break;
      }
      case 'sketchpencil': {
        // Realistic textured graphite grain with slight directional tooth
        const r = Math.max(0.7, bs / 2);
        const count = Math.max(6, Math.min(48, Math.ceil(bs * 2.2)));
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = Math.sqrt(Math.random()) * r;
          const tx = Math.floor(x + Math.cos(a) * d);
          const ty = Math.floor(y + Math.sin(a) * d);
          const tooth = hashNoise(tx, ty, 7);
          if (tooth > 0.28) {
            ctx.globalAlpha = opts.opacity * (0.18 + tooth * 0.42);
            ctx.fillRect(tx, ty, 1, 1);
          }
        }
        break;
      }
      case 'oilimpasto': {
        // Rich bristled oil brush aligned along stroke tangent with specular ridge highlight & shadow groove
        const br = Math.max(8, Math.min(22, Math.floor(bs * 1.05)));
        ctx.translate(x, y);
        ctx.rotate(opts.strokeAngle ?? -0.22);
        for (let i = 0; i < br; i++) {
          const frac = i / (br - 1 || 1);
          const off = (frac - 0.5) * bs * 1.24;
          const wave = Math.sin(frac * Math.PI * 6 + (x + y) * 0.08);
          const toneShift = Math.round(wave * 40);
          ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, rgb.r + toneShift))},${Math.max(0, Math.min(255, rgb.g + toneShift))},${Math.max(0, Math.min(255, rgb.b + toneShift))})`;
          ctx.globalAlpha = opts.opacity * (0.62 + (i % 3) * 0.13);
          const len = bs * (0.96 + hashNoise(i, Math.round(x), 71) * 0.26);
          ctx.fillRect(-len * 0.5 + (i % 2) * 0.8, off - 0.9, len, Math.max(1.2, bs * 0.11));
          if (wave > 0.58) {
            ctx.fillStyle = 'rgba(255,254,248,0.34)';
            ctx.fillRect(-len * 0.36, off - 0.9, len * 0.72, Math.max(0.75, bs * 0.03));
          }
        }
        break;
      }
      case 'chalkpastel': {
        // Soft dusty chalk pastel block with airy stippled texture
        const r = bs / 2;
        const n = Math.max(8, Math.min(54, Math.floor(bs * 2.4)));
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = Math.sqrt(Math.random()) * r;
          const gx = Math.floor(x + Math.cos(a) * d);
          const gy = Math.floor(y + Math.sin(a) * d);
          if (hashNoise(gx, gy, 19) > 0.24) {
            ctx.globalAlpha = opts.opacity * (0.15 + Math.random() * 0.35);
            const sz = Math.random() > 0.65 ? 2 : 1;
            ctx.fillRect(gx, gy, sz, sz);
          }
        }
        break;
      }
      case 'chalk': {
        // Crisp textured blackboard chalk with multi-scale dry pigment tooth
        const n = Math.max(10, Math.min(72, Math.floor(bs * 3.1)));
        const r = bs * 0.54;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = Math.sqrt(Math.random()) * r;
          const gx = Math.floor(x + Math.cos(a) * d);
          const gy = Math.floor(y + Math.sin(a) * d);
          const grain = hashNoise(gx * 0.65, gy * 0.65, 3);
          if (grain > 0.26) {
            ctx.globalAlpha = opts.opacity * (0.22 + grain * 0.58) * (1 - (d / (r * 1.35)) * 0.5);
            const sz = grain > 0.72 ? 2 : 1;
            ctx.fillRect(gx, gy, sz, 1);
          }
        }
        break;
      }
      case 'crayon': {
        // Rich wax crayon with diagonal ribbed paper weave & bright waxy flecks
        const n = Math.max(10, Math.min(76, Math.floor(bs * 3.0)));
        const r = bs * 0.55;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = Math.sqrt(Math.random()) * r;
          const gx = Math.floor(x + Math.cos(a) * d);
          const gy = Math.floor(y + Math.sin(a) * d);
          const weave = Math.sin(gx * 0.78 + gy * 0.42) * 0.65 + Math.cos(gx * 0.25 - gy * 0.8) * 0.35;
          if (weave > -0.25 && hashNoise(gx, gy, 29) > 0.22) {
            ctx.globalAlpha = opts.opacity * (0.42 + Math.random() * 0.48);
            ctx.fillRect(gx, gy, Math.random() > 0.62 ? 2 : 1, Math.random() > 0.8 ? 2 : 1);
          }
        }
        break;
      }
      case 'charcoal': {
        // Dramatic smudgy compressed charcoal stick with dark dust halo & angled tooth streaks
        const n = Math.max(12, Math.min(82, Math.floor(bs * 3.4)));
        const r = bs * 0.58;
        ctx.translate(x, y);
        ctx.rotate((opts.strokeAngle ?? -0.4) * 0.35 - 0.32);
        const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.1);
        halo.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.22).toFixed(3)})`);
        halo.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = activeColor;
        for (let i = 0; i < n; i++) {
          const ox = (Math.random() - 0.5) * r * 2.05;
          const oy = (Math.random() - 0.5) * r * 1.3;
          const w = 1.2 + Math.random() * 2.8;
          ctx.globalAlpha = opts.opacity * (0.18 + Math.random() * 0.46);
          ctx.fillRect(ox, oy, w, Math.random() > 0.72 ? 1.5 : 1);
        }
        break;
      }
      case 'spray': {
        // Gaussian radial aerosol spray falloff
        const n = Math.max(8, Math.min(80, Math.floor(bs * 2.6)));
        const r = bs * 0.72;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = Math.pow(Math.random(), 1.35) * r;
          ctx.globalAlpha = opts.opacity * (1 - d / (r * 1.15)) * 0.75;
          ctx.fillRect(Math.floor(x + Math.cos(a) * d), Math.floor(y + Math.sin(a) * d), 1, 1);
        }
        break;
      }
      case 'stipple': {
        // Crisp ink stippling dots with controlled radial falloff
        const n = Math.max(2, Math.min(18, Math.ceil(bs * 0.7)));
        const r = bs * 0.62;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = Math.sqrt(Math.random()) * r;
          const dot = Math.max(1, Math.round(bs * 0.09));
          ctx.globalAlpha = opts.opacity * (0.65 + Math.random() * 0.35);
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, dot * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'foliage': {
        // Organic cluster of varied shaded leaves for trees & bushes
        const leaves = Math.max(3, Math.min(7, Math.round(bs * 0.35)));
        for (let i = 0; i < leaves; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = Math.random() * bs * 0.48;
          const shift = Math.round((Math.random() - 0.5) * 44);
          ctx.save();
          ctx.translate(x + Math.cos(a) * d, y + Math.sin(a) * d);
          ctx.rotate(Math.random() * Math.PI * 2);
          ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, rgb.r + shift))},${Math.max(0, Math.min(255, rgb.g + Math.round(shift * 0.85)))},${Math.max(0, Math.min(255, rgb.b + Math.round(shift * 0.5)))})`;
          ctx.globalAlpha = opts.opacity * (0.65 + Math.random() * 0.35);
          ctx.beginPath();
          ctx.ellipse(0, 0, Math.max(1.4, bs * 0.28), Math.max(0.8, bs * 0.14), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        break;
      }
      case 'moss': {
        // Rocky organic mottled clusters
        const blobs = Math.max(4, Math.min(12, Math.round(bs * 0.65)));
        for (let i = 0; i < blobs; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = Math.random() * bs * 0.46;
          const shift = Math.round((Math.random() - 0.45) * 52);
          ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, rgb.r + shift))},${Math.max(0, Math.min(255, rgb.g + shift))},${Math.max(0, Math.min(255, rgb.b + shift))})`;
          ctx.globalAlpha = opts.opacity * (0.45 + Math.random() * 0.45);
          const sz = Math.max(1.2, bs * (0.14 + Math.random() * 0.2));
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, sz, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'rain': {
        // Diagonal streaking wind/rain strokes
        const streaks = Math.max(2, Math.min(5, Math.ceil(bs * 0.22)));
        ctx.strokeStyle = activeColor;
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(0.8, bs * 0.08);
        for (let i = 0; i < streaks; i++) {
          const ox = (Math.random() - 0.5) * bs * 1.1;
          const oy = (Math.random() - 0.5) * bs * 1.1;
          const len = Math.max(4, bs * (0.65 + Math.random() * 0.9));
          ctx.globalAlpha = opts.opacity * (0.28 + Math.random() * 0.52);
          ctx.beginPath();
          ctx.moveTo(x + ox, y + oy);
          ctx.lineTo(x + ox - len * 0.42, y + oy + len);
          ctx.stroke();
        }
        break;
      }
      case 'glitch': {
        // RGB offset VHS glitch slices
        const shift = Math.max(2, Math.round(bs * 0.35));
        const h = Math.max(1, Math.round(bs * 0.22));
        const w = Math.max(4, Math.round(bs * (0.8 + Math.random() * 0.9)));
        ctx.globalAlpha = opts.opacity * 0.72;
        ctx.fillStyle = '#ff2a6d';
        ctx.fillRect(px - w / 2 - shift, py - h / 2, w, h);
        ctx.fillStyle = '#05d9e8';
        ctx.fillRect(px - w / 2 + shift, py - h / 2, w, h);
        ctx.fillStyle = activeColor;
        ctx.fillRect(px - w / 2, py - h / 2, w, h);
        break;
      }
      case 'beadchain': {
        // Crisp rounded jewel beads with specular highlight
        const r = Math.max(1.2, bs * 0.44);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(x - r * 0.3, y - r * 0.3, Math.max(0.6, r * 0.32), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'bayer2x2': {
        const by = [
          [0, 2],
          [3, 1],
        ];
        const thr = Math.max(0, Math.min(3, Math.round(opts.opacity * 4) - 1));
        const dim = half * 2 + 1;
        if (dim > 48) {
          fillMatrixPattern(ctx, px - half, py - half, dim, 2, activeColor, (tx, ty) => by[ty & 1][tx & 1] <= thr);
        } else {
          for (let dy = -half; dy <= half; dy++) {
            for (let dx = -half; dx <= half; dx++) {
              if (by[(py + dy) & 1][(px + dx) & 1] <= thr) {
                ctx.fillRect(px + dx, py + dy, 1, 1);
              }
            }
          }
        }
        break;
      }
      case 'bayer4x4': {
        const by4 = [
          [0, 8, 2, 10],
          [12, 4, 14, 6],
          [3, 11, 1, 9],
          [15, 7, 13, 5],
        ];
        const thr = Math.max(0, Math.min(15, Math.round(opts.opacity * 16) - 1));
        const dim = half * 2 + 1;
        if (dim > 48) {
          fillMatrixPattern(ctx, px - half, py - half, dim, 4, activeColor, (tx, ty) => by4[ty & 3][tx & 3] <= thr);
        } else {
          for (let dy = -half; dy <= half; dy++) {
            for (let dx = -half; dx <= half; dx++) {
              if (by4[(py + dy) & 3][(px + dx) & 3] <= thr) {
                ctx.fillRect(px + dx, py + dy, 1, 1);
              }
            }
          }
        }
        break;
      }
      case 'bayer8x8': {
        const thr = Math.max(0, Math.min(63, Math.round(opts.opacity * 64) - 1));
        const dim = half * 2 + 1;
        if (dim > 48) {
          fillMatrixPattern(ctx, px - half, py - half, dim, 8, activeColor, (tx, ty) => BAYER_8X8[ty & 7][tx & 7] <= thr);
        } else {
          for (let dy = -half; dy <= half; dy++) {
            for (let dx = -half; dx <= half; dx++) {
              if (BAYER_8X8[(py + dy) & 7][(px + dx) & 7] <= thr) {
                ctx.fillRect(px + dx, py + dy, 1, 1);
              }
            }
          }
        }
        break;
      }
      case 'stardust': {
        const n = Math.max(2, Math.min(220, Math.floor(bs * 0.9)));
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = Math.random() * bs * 0.78;
          const sxp = Math.floor(x + Math.cos(a) * d);
          const syp = Math.floor(y + Math.sin(a) * d);
          ctx.fillRect(sxp, syp, 1, 1);
          if (Math.random() > 0.78) {
            ctx.fillRect(sxp - 1, syp, 3, 1);
            ctx.fillRect(sxp, syp - 1, 1, 3);
          }
        }
        break;
      }
      case 'diaghatch': {
        const safeHalf = Math.min(half, Math.max(opts.canvasWidth, opts.canvasHeight));
        if (safeHalf > 128) {
          ctx.strokeStyle = activeColor;
          ctx.lineWidth = 1;
          ctx.setLineDash([1, 1]);
          ctx.beginPath();
          ctx.moveTo(px - safeHalf, py + safeHalf);
          ctx.lineTo(px + safeHalf, py - safeHalf);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          for (let i = -safeHalf; i <= safeHalf; i++) {
            if ((px + i + py + i) % 2 === 0) ctx.fillRect(px + i, py - i, 1, 1);
          }
        }
        break;
      }
      case 'crosshatch': {
        const safeHalf = Math.min(half, Math.max(opts.canvasWidth, opts.canvasHeight));
        if (safeHalf > 128) {
          ctx.strokeStyle = activeColor;
          ctx.lineWidth = 1;
          ctx.setLineDash([1, 1]);
          ctx.beginPath();
          ctx.moveTo(px - safeHalf, py + safeHalf);
          ctx.lineTo(px + safeHalf, py - safeHalf);
          ctx.moveTo(px - safeHalf, py - safeHalf);
          ctx.lineTo(px + safeHalf, py + safeHalf);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          for (let i = -safeHalf; i <= safeHalf; i++) {
            if ((px + i + py) % 2 === 0) {
              ctx.fillRect(px + i, py - i, 1, 1);
              ctx.fillRect(px + i, py + i, 1, 1);
            }
          }
        }
        break;
      }
      case 'pixeloutline': {
        const arm = Math.max(1, Math.min(half, Math.max(opts.canvasWidth, opts.canvasHeight)));
        ctx.fillRect(px - arm, py, arm * 2 + 1, 1);
        ctx.fillRect(px, py - arm, 1, arm * 2 + 1);
        break;
      }
      case 'calligraphy':
      case 'flatbrush':
        ctx.translate(x, y);
        ctx.rotate(-Math.PI / 4);
        ctx.fillRect(-bs / 2, -Math.max(1, bs * 0.2), bs, Math.max(1, bs * 0.4));
        break;
      case 'dither50': {
        const dim = half * 2 + 1;
        if (dim > 48) {
          fillMatrixPattern(ctx, px - half, py - half, dim, 2, activeColor, (tx, ty) => ((tx + ty) & 1) === 0);
        } else {
          for (let dy = -half; dy <= half; dy++) {
            for (let dx = -half; dx <= half; dx++) {
              if (((px + dx + py + dy) & 1) === 0) ctx.fillRect(px + dx, py + dy, 1, 1);
            }
          }
        }
        break;
      }
      case 'halftone': {
        const dim = half * 2 + 1;
        if (dim > 48) {
          fillMatrixPattern(ctx, px - half, py - half, dim, 2, activeColor, (tx, ty) => tx === 0 && ty === 0);
        } else {
          for (let dy = -half; dy <= half; dy += 2) {
            for (let dx = -half; dx <= half; dx += 2) {
              ctx.fillRect(px + dx, py + dy, 1, 1);
            }
          }
        }
        break;
      }
      case 'glitter': {
        const cols = ['#ffffff', '#fde047', '#f9a8d4', '#93c5fd', '#6ee7b7', activeColor];
        const count = Math.max(3, Math.min(220, Math.floor(bs)));
        for (let i = 0; i < count; i++) {
          ctx.fillStyle = cols[Math.floor(Math.random() * cols.length)];
          const a = Math.random() * Math.PI * 2;
          const d = Math.random() * bs;
          ctx.fillRect(Math.floor(x + Math.cos(a) * d), Math.floor(y + Math.sin(a) * d), 1, 1);
        }
        break;
      }
      case 'sparkles': {
        // Crisp 4-point diamond star bursts
        const arm = Math.max(2, bs * 0.72);
        ctx.translate(x, y);
        ctx.beginPath();
        ctx.moveTo(0, -arm);
        ctx.quadraticCurveTo(0, 0, arm, 0);
        ctx.quadraticCurveTo(0, 0, 0, arm);
        ctx.quadraticCurveTo(0, 0, -arm, 0);
        ctx.quadraticCurveTo(0, 0, 0, -arm);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(0.7, arm * 0.18), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'leaf':
        ctx.translate(x, y);
        ctx.rotate((opts.strokeAngle ?? 0) + (Math.random() - 0.5) * 1.1);
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(1.6, bs * 0.58), Math.max(0.8, bs * 0.27), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(${Math.max(0, rgb.r - 48)},${Math.max(0, rgb.g - 48)},${Math.max(0, rgb.b - 48)},${opts.opacity * 0.72})`;
        ctx.lineWidth = Math.max(0.6, bs * 0.06);
        ctx.beginPath();
        ctx.moveTo(-bs * 0.52, 0);
        ctx.lineTo(bs * 0.52, 0);
        ctx.stroke();
        break;
      case 'hatch': {
        // Crisp parallel ink hatching ticks
        const hLen = Math.max(3, bs * 1.2);
        ctx.fillRect(px, py - hLen / 2, 1, hLen);
        if (bs >= 6) {
          ctx.fillRect(px - 3, py - hLen / 2 + 1, 1, hLen - 2);
          ctx.fillRect(px + 3, py - hLen / 2 + 1, 1, hLen - 2);
        }
        break;
      }
      case 'chain': {
        // Clearly separated rhythmic bead links
        const r = Math.max(1.2, bs * 0.36);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'nibquill': {
        // Split-tip antique ink quill with sharp central slit and hairline wings
        const ang = (opts.strokeAngle ?? -0.6) + 0.55;
        ctx.translate(x, y);
        ctx.rotate(ang);
        const len = Math.max(2.5, bs * 0.78);
        const sep = Math.max(0.8, bs * 0.14);
        ctx.fillRect(-len * 0.5, -sep - 0.55, len, Math.max(0.9, bs * 0.16));
        ctx.fillRect(-len * 0.38, sep - 0.35, len * 0.76, Math.max(0.65, bs * 0.1));
        break;
      }
      case 'watercolorbloom': {
        // Expanding pigment ring with a darker capillary wet rim
        const rr = Math.max(2.5, bs * (0.72 + Math.random() * 0.28));
        ctx.translate(x, y);
        const wg = ctx.createRadialGradient(0, 0, rr * 0.15, 0, 0, rr);
        wg.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.14).toFixed(3)})`);
        wg.addColorStop(0.76, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.32).toFixed(3)})`);
        wg.addColorStop(0.94, `rgba(${Math.max(0, rgb.r - 38)},${Math.max(0, rgb.g - 38)},${Math.max(0, rgb.b - 38)},${(opts.opacity * 0.62).toFixed(3)})`);
        wg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'ribbon': {
        // Twisting silk ribbon perpendicular to stroke angle with highlight edge
        const ang = opts.strokeAngle ?? 0;
        const twist = Math.abs(Math.sin((opts.hueShiftStep || 0) * 0.065 + (x + y) * 0.04));
        const rw = Math.max(1.2, bs * (0.28 + twist * 0.95));
        const rh = Math.max(1.2, bs * 0.26);
        ctx.translate(x, y);
        ctx.rotate(ang + Math.PI / 2);
        ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.88).toFixed(3)})`;
        ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
        ctx.fillStyle = `rgba(255,255,255,${(opts.opacity * 0.42 * twist).toFixed(3)})`;
        ctx.fillRect(-rw / 2, -rh / 2, rw, Math.max(0.6, rh * 0.35));
        break;
      }
      case 'sunbeam': {
        // Volumetric angled additive light shaft
        ctx.globalCompositeOperation = 'screen';
        ctx.translate(x, y);
        ctx.rotate((opts.strokeAngle ?? 0.5) - Math.PI / 4);
        const len = Math.max(8, bs * 2.2);
        const wid = Math.max(2.2, bs * 0.42);
        const sg = ctx.createLinearGradient(-len / 2, 0, len / 2, 0);
        sg.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        sg.addColorStop(0.5, `rgba(${Math.min(255, rgb.r + 50)},${Math.min(255, rgb.g + 50)},${Math.min(255, rgb.b + 50)},${Math.min(0.45, opts.opacity * 0.36).toFixed(3)})`);
        sg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = sg;
        ctx.fillRect(-len / 2, -wid / 2, len, wid);
        break;
      }
      case 'sparks': {
        // Hot flying directional ember streaks with glowing incandescent cores
        const ang = opts.strokeAngle ?? 0;
        const count = Math.max(2, Math.min(7, Math.round(bs * 0.48)));
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < count; i++) {
          const sa = ang + (Math.random() - 0.5) * 1.45;
          const dist = Math.random() * bs * 1.2;
          const sx = x + Math.cos(sa + 1.57) * (Math.random() - 0.5) * bs * 0.95;
          const sy = y + Math.sin(sa + 1.57) * (Math.random() - 0.5) * bs * 0.95;
          const sl = Math.max(2.5, bs * (0.4 + Math.random() * 0.65));
          const ex = sx + Math.cos(sa) * sl;
          const ey = sy + Math.sin(sa) * sl;
          const sg = ctx.createLinearGradient(sx, sy, ex, ey);
          sg.addColorStop(0, `rgba(255,255,255,${Math.min(1, opts.opacity).toFixed(3)})`);
          sg.addColorStop(0.45, activeColor);
          sg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
          ctx.strokeStyle = sg;
          ctx.lineCap = 'round';
          ctx.lineWidth = Math.max(0.9, bs * (i % 2 === 0 ? 0.14 : 0.09));
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          if (dist < bs * 0.55) {
            ctx.fillStyle = '#fef9c3';
            ctx.beginPath();
            ctx.arc(sx, sy, Math.max(0.8, bs * 0.09), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
        break;
      }
      case 'pixeliso': {
        // Crisp 2x1 isometric pixel diamond block with top bevel highlight
        const hw = Math.max(2, Math.round(bs * 0.8));
        const hh = Math.max(1, Math.round(hw / 2));
        for (let dy = -hh; dy <= hh; dy++) {
          const span = Math.round((1 - Math.abs(dy) / (hh + 0.25)) * hw);
          ctx.fillStyle = dy < 0
            ? `rgba(${Math.min(255, rgb.r + 36)},${Math.min(255, rgb.g + 36)},${Math.min(255, rgb.b + 36)},${opts.opacity})`
            : activeColor;
          ctx.fillRect(px - span, py + dy, span * 2 + 1, 1);
        }
        break;
      }
      case 'splitpen': {
        // Crisp dual parallel ink nibs ideal for architectural & comic speedlines
        const ang = (opts.strokeAngle ?? 0) + Math.PI / 2;
        const gap = Math.max(1.8, bs * 0.38);
        const dotR = Math.max(0.7, bs * 0.14);
        ctx.beginPath();
        ctx.arc(x + Math.cos(ang) * gap, y + Math.sin(ang) * gap, dotR, 0, Math.PI * 2);
        ctx.arc(x - Math.cos(ang) * gap, y - Math.sin(ang) * gap, dotR, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'brushstroke': {
        // Expressive tapered East-Asian Sumi brush tip with fine dry trailing bristles
        const ang = opts.strokeAngle ?? -0.45;
        ctx.translate(x, y);
        ctx.rotate(ang);
        const len = Math.max(3, bs * 0.92);
        const wid = Math.max(1.4, bs * 0.42);
        ctx.beginPath();
        ctx.moveTo(len * 0.65, 0);
        ctx.quadraticCurveTo(0, -wid, -len * 0.55, -wid * 0.35);
        ctx.lineTo(-len * 0.65, wid * 0.35);
        ctx.quadraticCurveTo(0, wid, len * 0.65, 0);
        ctx.fill();
        ctx.globalAlpha = opts.opacity * 0.42;
        ctx.fillRect(-len * 0.85, -wid * 0.32, len * 0.45, Math.max(0.7, wid * 0.16));
        ctx.fillRect(-len * 0.78, wid * 0.14, len * 0.38, Math.max(0.7, wid * 0.14));
        break;
      }
      case 'velvet': {
        // Plush velvet dab with dense pigmented core & silky micro-halo
        const vr = Math.max(2, bs * 0.68);
        const vg = ctx.createRadialGradient(x, y, vr * 0.08, x, y, vr);
        vg.addColorStop(0, `rgba(${Math.max(0, rgb.r - 20)},${Math.max(0, rgb.g - 20)},${Math.max(0, rgb.b - 20)},${(opts.opacity * 0.88).toFixed(3)})`);
        vg.addColorStop(0.55, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.62).toFixed(3)})`);
        vg.addColorStop(1, `rgba(${Math.min(255, rgb.r + 35)},${Math.min(255, rgb.g + 35)},${Math.min(255, rgb.b + 35)},0)`);
        ctx.fillStyle = vg;
        ctx.beginPath();
        ctx.arc(x, y, vr, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'prism': {
        // Iridescent holographic ribbon shifting cleanly through spectral bands along stroke angle
        const ang = (opts.strokeAngle ?? 0) + Math.PI / 2;
        const bands = ['#38bdf8', '#a78bfa', '#f472b6', '#fde047', '#34d399'];
        const step = Math.max(1.2, bs * 0.21);
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < bands.length; i++) {
          ctx.fillStyle = bands[i];
          ctx.globalAlpha = opts.opacity * 0.62;
          const off = (i - 2) * step;
          ctx.fillRect(off - step * 0.48, -bs * 0.16, step * 0.96, Math.max(1.4, bs * 0.32));
        }
        break;
      }
      case 'smokewisp': {
        // Billowing translucent curl of atmospheric smoke
        const puffs = 3;
        for (let i = 0; i < puffs; i++) {
          const ang = (opts.hueShiftStep || 0) * 0.05 + i * 2.1 + Math.random() * 0.5;
          const ox = Math.cos(ang) * bs * 0.28;
          const oy = Math.sin(ang) * bs * 0.28;
          const rr = Math.max(3, bs * (0.58 + i * 0.16));
          const sg = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rr);
          sg.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.18).toFixed(3)})`);
          sg.addColorStop(0.58, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.08).toFixed(3)})`);
          sg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, rr, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'snowflakes': {
        // Delicate 6-point icy crystal flake with soft frosted halo
        const sr = Math.max(3, bs * 0.58);
        ctx.translate(x, y);
        ctx.rotate(Math.random() * Math.PI);
        const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, sr * 1.1);
        halo.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.32).toFixed(3)})`);
        halo.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, sr * 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = activeColor;
        ctx.lineWidth = Math.max(0.75, bs * 0.09);
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(-Math.cos(a) * sr, -Math.sin(a) * sr);
          ctx.lineTo(Math.cos(a) * sr, Math.sin(a) * sr);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(0.7, sr * 0.18), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'bubbles': {
        // Glossy soap bubble with translucent rim & crisp specular glint
        const br = Math.max(2.5, bs * (0.48 + Math.random() * 0.25));
        const ox = (Math.random() - 0.5) * bs * 0.35;
        const oy = (Math.random() - 0.5) * bs * 0.35;
        ctx.translate(x + ox, y + oy);
        const bg = ctx.createRadialGradient(-br * 0.3, -br * 0.3, br * 0.1, 0, 0, br);
        bg.addColorStop(0, `rgba(255,255,255,${(opts.opacity * 0.28).toFixed(3)})`);
        bg.addColorStop(0.72, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.14).toFixed(3)})`);
        bg.addColorStop(0.95, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.72).toFixed(3)})`);
        bg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(0, 0, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255,255,255,${Math.min(1, opts.opacity * 0.92).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(-br * 0.34, -br * 0.34, Math.max(0.7, br * 0.2), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'pixeltile': {
        // Crisp 3x2 pixel brick tile with top bevel highlight & bottom mortar shadow
        const tw = Math.max(4, Math.round(bs * 1.15));
        const th = Math.max(3, Math.round(tw * 0.65));
        const tx = Math.floor(px - tw / 2);
        const ty = Math.floor(py - th / 2);
        ctx.fillStyle = activeColor;
        ctx.fillRect(tx, ty, tw, th);
        ctx.fillStyle = `rgba(${Math.min(255, rgb.r + 48)},${Math.min(255, rgb.g + 48)},${Math.min(255, rgb.b + 48)},${opts.opacity})`;
        ctx.fillRect(tx, ty, tw, 1);
        ctx.fillRect(tx, ty, 1, th);
        ctx.fillStyle = `rgba(${Math.max(0, rgb.r - 58)},${Math.max(0, rgb.g - 58)},${Math.max(0, rgb.b - 58)},${opts.opacity})`;
        ctx.fillRect(tx, ty + th - 1, tw, 1);
        ctx.fillRect(tx + tw - 1, ty, 1, th);
        break;
      }
      case 'speedline': {
        // Dynamic manga kinetic speedline cluster aligned along stroke angle
        const ang = opts.strokeAngle ?? 0;
        ctx.translate(x, y);
        ctx.rotate(ang);
        const len = Math.max(5, bs * 1.5);
        const lines = 3;
        ctx.fillStyle = activeColor;
        for (let i = -1; i <= 1; i++) {
          const offY = i * Math.max(1.4, bs * 0.28);
          const lFactor = i === 0 ? 1 : 0.72;
          const wCore = Math.max(0.7, bs * (i === 0 ? 0.16 : 0.085));
          ctx.globalAlpha = opts.opacity * (i === 0 ? 0.95 : 0.62);
          ctx.beginPath();
          ctx.moveTo(-len * 0.5 * lFactor, offY);
          ctx.lineTo(0, offY - wCore);
          ctx.lineTo(len * 0.5 * lFactor, offY);
          ctx.lineTo(0, offY + wCore);
          ctx.closePath();
          ctx.fill();
        }
        void lines;
        break;
      }
      case 'silkink': {
        // Ultra-smooth velvety ink stroke with crisp pigmented core & soft feathered edge
        const sr = Math.max(1.2, bs * 0.54);
        const sg = ctx.createRadialGradient(x, y, sr * 0.12, x, y, sr);
        sg.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${Math.min(1, opts.opacity).toFixed(3)})`);
        sg.addColorStop(0.68, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.86).toFixed(3)})`);
        sg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(x, y, sr, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'aurora': {
        // Luminous vertical curtain ribbon shifting through emerald, cyan, and violet
        const ang = opts.strokeAngle ?? 0;
        ctx.globalCompositeOperation = 'screen';
        ctx.translate(x, y);
        ctx.rotate(ang);
        const hBar = Math.max(8, bs * 2.1);
        const wBar = Math.max(3, bs * 0.58);
        const phase = ((opts.hueShiftStep || 0) * 0.06) % 1;
        const cTop = phase < 0.5 ? '#a78bfa' : '#38bdf8';
        const cMid = phase < 0.5 ? '#2dd4bf' : '#34d399';
        const ag = ctx.createLinearGradient(0, -hBar / 2, 0, hBar / 2);
        ag.addColorStop(0, 'rgba(167,139,250,0)');
        ag.addColorStop(0.32, cTop);
        ag.addColorStop(0.58, cMid);
        ag.addColorStop(1, 'rgba(45,212,191,0)');
        ctx.globalAlpha = Math.min(0.6, opts.opacity * 0.34);
        ctx.fillStyle = ag;
        ctx.fillRect(-wBar / 2, -hBar / 2, wBar, hBar);
        break;
      }
      case 'goldleaf': {
        // Reflective metallic gold-leaf flakes with highlight bevel & subtle scatter
        const flakes = Math.max(2, Math.min(5, Math.round(bs * 0.32)));
        for (let i = 0; i < flakes; i++) {
          const fx = x + (Math.random() - 0.5) * bs * 0.9;
          const fy = y + (Math.random() - 0.5) * bs * 0.9;
          const fw = Math.max(2, bs * (0.28 + Math.random() * 0.34));
          const fh = Math.max(1.5, bs * (0.2 + Math.random() * 0.28));
          const rot = Math.random() * Math.PI;
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(rot);
          const fg = ctx.createLinearGradient(-fw / 2, -fh / 2, fw / 2, fh / 2);
          fg.addColorStop(0, '#fef08a');
          fg.addColorStop(0.45, '#f59e0b');
          fg.addColorStop(0.85, '#b45309');
          fg.addColorStop(1, '#fde047');
          ctx.fillStyle = fg;
          ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
          ctx.fillStyle = `rgba(255,255,255,${Math.min(0.9, opts.opacity * 0.72).toFixed(3)})`;
          ctx.fillRect(-fw / 2, -fh / 2, fw * 0.6, Math.max(0.6, fh * 0.25));
          ctx.restore();
        }
        break;
      }
      case 'lightning': {
        // Jagged branching electric arc with luminous outer halo & crisp white core
        const ang = opts.strokeAngle ?? 0;
        const segLen = Math.max(5, bs * 1.15);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const pts: Array<{ px: number; py: number }> = [{ px: x, py: y }];
        let curX = x;
        let curY = y;
        for (let i = 1; i <= 3; i++) {
          const jitter = (Math.random() - 0.5) * bs * 0.75;
          curX += Math.cos(ang) * (segLen / 3) + Math.cos(ang + Math.PI / 2) * jitter;
          curY += Math.sin(ang) * (segLen / 3) + Math.sin(ang + Math.PI / 2) * jitter;
          pts.push({ px: curX, py: curY });
        }
        const trace = () => {
          ctx.beginPath();
          ctx.moveTo(pts[0].px, pts[0].py);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].px, pts[i].py);
          if (Math.random() > 0.45) {
            const bPt = pts[1];
            ctx.moveTo(bPt.px, bPt.py);
            ctx.lineTo(
              bPt.px + Math.cos(ang + 0.7) * segLen * 0.42,
              bPt.py + Math.sin(ang + 0.7) * segLen * 0.42
            );
          }
          ctx.stroke();
        };
        ctx.strokeStyle = activeColor;
        ctx.globalAlpha = opts.opacity * 0.65;
        ctx.lineWidth = Math.max(2, bs * 0.34);
        trace();
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = Math.min(1, opts.opacity);
        ctx.lineWidth = Math.max(0.8, bs * 0.11);
        trace();
        ctx.restore();
        break;
      }
      case 'pixelglow': {
        // Crisp 1:1 pixel block surrounded by a soft neon arcade halo
        const s = Math.max(1, Math.round(bs));
        const ox = Math.floor(px - s / 2);
        const oy = Math.floor(py - s / 2);
        const haloR = Math.max(3, s * 1.45);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const hg = ctx.createRadialGradient(ox + s / 2, oy + s / 2, s * 0.25, ox + s / 2, oy + s / 2, haloR);
        hg.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${Math.min(0.75, opts.opacity * 0.62).toFixed(3)})`);
        hg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(ox + s / 2, oy + s / 2, haloR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = activeColor;
        ctx.fillRect(ox, oy, s, s);
        if (s >= 2) {
          ctx.fillStyle = `rgba(255,255,255,${Math.min(0.9, opts.opacity * 0.72).toFixed(3)})`;
          ctx.fillRect(ox, oy, Math.max(1, Math.floor(s * 0.45)), Math.max(1, Math.floor(s * 0.45)));
        }
        break;
      }
      case 'techpen': {
        // Precision calibrated drafting pen with crisp uniform circular nib
        const r = Math.max(0.45, bs * 0.42);
        ctx.fillStyle = activeColor;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        if (r >= 2.2) {
          ctx.fillStyle = `rgba(${Math.min(255, rgb.r + 24)},${Math.min(255, rgb.g + 24)},${Math.min(255, rgb.b + 24)},${Math.min(1, opts.opacity * 0.25).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x - r * 0.22, y - r * 0.22, r * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'bristleink': {
        // Expressive split-bristle ink brush fanning perpendicular to stroke direction
        const ang = opts.strokeAngle ?? 0;
        const nx = -Math.sin(ang);
        const ny = Math.cos(ang);
        const bristles = Math.max(4, Math.min(9, Math.round(bs * 0.45)));
        const span = Math.max(2, bs * 0.92);
        ctx.fillStyle = activeColor;
        for (let i = 0; i < bristles; i++) {
          const t = bristles > 1 ? i / (bristles - 1) - 0.5 : 0;
          const jitter = (Math.random() - 0.5) * bs * 0.14;
          const bx = x + nx * (t * span + jitter);
          const by = y + ny * (t * span + jitter);
          const bw = Math.max(0.7, bs * (0.14 + Math.random() * 0.1));
          const bh = Math.max(0.9, bs * (0.28 + Math.random() * 0.18));
          ctx.globalAlpha = opts.opacity * (0.68 + Math.random() * 0.32);
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(ang);
          ctx.fillRect(-bh / 2, -bw / 2, bh, bw);
          ctx.restore();
        }
        break;
      }
      case 'glassglow': {
        // Translucent frosted glass stroke with specular crest and cool rim light
        const gr = Math.max(2.2, bs * 0.62);
        const gg = ctx.createRadialGradient(x - gr * 0.28, y - gr * 0.28, gr * 0.08, x, y, gr);
        gg.addColorStop(0, `rgba(255,255,255,${Math.min(0.92, opts.opacity * 0.85).toFixed(3)})`);
        gg.addColorStop(0.38, `rgba(${Math.min(255, rgb.r + 55)},${Math.min(255, rgb.g + 55)},${Math.min(255, rgb.b + 55)},${(opts.opacity * 0.46).toFixed(3)})`);
        gg.addColorStop(0.84, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.52).toFixed(3)})`);
        gg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(x, y, gr, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'neonfire': {
        // Layered glowing flame plume shifting from hot white core to ember rim
        const fr = Math.max(2.8, bs * 0.78);
        const shift = (Math.random() - 0.5) * bs * 0.26;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const fg = ctx.createRadialGradient(x + shift, y + shift * 0.6, fr * 0.08, x, y - fr * 0.12, fr);
        fg.addColorStop(0, `rgba(255,252,224,${Math.min(0.95, opts.opacity * 0.9).toFixed(3)})`);
        fg.addColorStop(0.35, `rgba(${Math.min(255, rgb.r + 65)},${Math.min(255, rgb.g + 35)},${Math.max(0, rgb.b - 25)},${(opts.opacity * 0.78).toFixed(3)})`);
        fg.addColorStop(0.72, `rgba(${rgb.r},${Math.max(0, rgb.g - 40)},${Math.max(0, rgb.b - 60)},${(opts.opacity * 0.45).toFixed(3)})`);
        fg.addColorStop(1, `rgba(${rgb.r},0,0,0)`);
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(x, y - fr * 0.12, fr, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'confetti': {
        // Tumbling pastel/vivid confetti ribbons & petal flakes
        const count = Math.max(2, Math.min(5, Math.round(bs * 0.25)));
        const hues = [0, 38, 152, 200, 285, 330];
        for (let i = 0; i < count; i++) {
          const cx = x + (Math.random() - 0.5) * bs * 1.45;
          const cy = y + (Math.random() - 0.5) * bs * 1.45;
          const cw = Math.max(2, bs * (0.28 + Math.random() * 0.28));
          const ch = Math.max(1.2, cw * (0.45 + Math.random() * 0.35));
          const rot = Math.random() * Math.PI * 2;
          const useAccent = i > 0;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rot);
          ctx.fillStyle = useAccent
            ? `hsla(${hues[Math.floor(Math.random() * hues.length)]},88%,64%,${Math.min(1, opts.opacity * 0.92).toFixed(3)})`
            : activeColor;
          ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
          ctx.restore();
        }
        break;
      }
      case 'constellation': {
        // Star nodes linked by delicate geometric filaments
        const stars: Array<{ sx: number; sy: number; sr: number }> = [];
        const nodes = Math.max(2, Math.min(4, 2 + Math.round(bs * 0.08)));
        for (let i = 0; i < nodes; i++) {
          stars.push({
            sx: x + (Math.random() - 0.5) * bs * 1.55,
            sy: y + (Math.random() - 0.5) * bs * 1.55,
            sr: Math.max(0.9, bs * (0.1 + Math.random() * 0.12)),
          });
        }
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.strokeStyle = activeColor;
        ctx.globalAlpha = opts.opacity * 0.48;
        ctx.lineWidth = Math.max(0.6, bs * 0.055);
        ctx.beginPath();
        for (let i = 0; i < stars.length - 1; i++) {
          ctx.moveTo(stars[i].sx, stars[i].sy);
          ctx.lineTo(stars[i + 1].sx, stars[i + 1].sy);
        }
        ctx.stroke();
        ctx.globalAlpha = Math.min(1, opts.opacity);
        for (const st of stars) {
          ctx.fillStyle = activeColor;
          ctx.beginPath();
          ctx.arc(st.sx, st.sy, st.sr * 1.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(st.sx, st.sy, st.sr * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        break;
      }
      case 'pixeldiamond': {
        // Crisp 1:1 grid-snapped Manhattan diamond pixel stamp
        const r = Math.max(1, Math.round(bs * 0.55));
        const cx = Math.floor(px);
        const cy = Math.floor(py);
        ctx.fillStyle = activeColor;
        for (let dy = -r; dy <= r; dy++) {
          const span = r - Math.abs(dy);
          ctx.fillRect(cx - span, cy + dy, span * 2 + 1, 1);
        }
        break;
      }
      case 'pixelchain': {
        // Crisp pixel-art hollow link ring stamp aligned to integer grid
        const r = Math.max(2, Math.round(bs * 0.62));
        const cx = Math.floor(px);
        const cy = Math.floor(py);
        ctx.fillStyle = activeColor;
        // Top & bottom bars
        ctx.fillRect(cx - r + 1, cy - r, r * 2 - 1, 1);
        ctx.fillRect(cx - r + 1, cy + r, r * 2 - 1, 1);
        // Left & right bars
        ctx.fillRect(cx - r, cy - r + 1, 1, r * 2 - 1);
        ctx.fillRect(cx + r, cy - r + 1, 1, r * 2 - 1);
        // Inner specular pixel
        ctx.fillStyle = `rgba(255,255,255,${Math.min(0.85, opts.opacity * 0.65).toFixed(3)})`;
        ctx.fillRect(cx - r + 1, cy - r + 1, 1, 1);
        break;
      }
      case 'halftonepen': {
        // Bold comic ink core bordered by a rhythmic diagonal halftone dot matrix
        const r = Math.max(2, bs * 0.48);
        ctx.fillStyle = activeColor;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.68, 0, Math.PI * 2);
        ctx.fill();
        const dotStep = Math.max(2.6, bs * 0.24);
        const dotR = Math.max(0.7, dotStep * 0.34);
        const outerR = Math.max(r + dotStep, bs * 0.92);
        const startX = Math.floor((x - outerR) / dotStep) * dotStep;
        const startY = Math.floor((y - outerR) / dotStep) * dotStep;
        for (let gy = startY; gy <= y + outerR; gy += dotStep) {
          const rowShift = (Math.round(gy / dotStep) & 1) * (dotStep * 0.5);
          for (let gx = startX; gx <= x + outerR; gx += dotStep) {
            const dx = gx + rowShift - x;
            const dy = gy - y;
            const dist = Math.hypot(dx, dy);
            if (dist >= r * 0.5 && dist <= outerR) {
              const falloff = 1 - (dist - r * 0.5) / Math.max(1, outerR - r * 0.5);
              ctx.globalAlpha = opts.opacity * (0.35 + falloff * 0.55);
              ctx.beginPath();
              ctx.arc(gx + rowShift, gy, dotR * (0.45 + falloff * 0.55), 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        break;
      }
      case 'oilcollage': {
        // Vivid wide impasto brush stroke with ridged oil bristles and crisp highlight edge
        const ang = opts.strokeAngle ?? 0;
        const w = Math.max(4, bs * 1.15);
        const h = Math.max(2.5, bs * 0.55);
        const ridges = Math.max(5, Math.min(11, Math.round(bs * 0.42)));
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.fillStyle = activeColor;
        ctx.globalAlpha = opts.opacity * 0.88;
        ctx.fillRect(-h / 2, -w / 2, h, w);
        for (let i = 0; i < ridges; i++) {
          const t = ridges > 1 ? i / (ridges - 1) - 0.5 : 0;
          const ry = t * (w * 0.92);
          const rh = Math.max(0.8, (w / ridges) * 0.62);
          const jit = (Math.random() - 0.5) * h * 0.35;
          const bright = i % 2 === 0 ? 28 : -24;
          ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, rgb.r + bright))},${Math.max(0, Math.min(255, rgb.g + bright))},${Math.max(0, Math.min(255, rgb.b + bright))})`;
          ctx.globalAlpha = opts.opacity * (0.62 + Math.random() * 0.34);
          ctx.fillRect(-h / 2 + jit, ry - rh / 2, h * (0.85 + Math.random() * 0.35), rh);
        }
        // Crisp impasto specular ridge along top edge
        ctx.fillStyle = `rgba(255,255,255,${Math.min(0.42, opts.opacity * 0.28).toFixed(3)})`;
        ctx.fillRect(-h / 2, -w / 2, h, Math.max(0.9, w * 0.1));
        ctx.restore();
        break;
      }
      case 'inksplatter': {
        // Dynamic directional ink droplets & fine radial flicks around stroke core
        const coreR = Math.max(1.2, bs * 0.32);
        ctx.fillStyle = activeColor;
        ctx.beginPath();
        ctx.arc(x, y, coreR, 0, Math.PI * 2);
        ctx.fill();
        const drops = Math.max(4, Math.min(12, Math.round(bs * 0.55)));
        const maxDist = Math.max(4, bs * 1.45);
        for (let i = 0; i < drops; i++) {
          const theta = Math.random() * Math.PI * 2;
          const dist = coreR * 0.7 + Math.pow(Math.random(), 1.35) * maxDist;
          const dr = Math.max(0.6, bs * (0.06 + Math.random() * 0.18) * (1 - dist / (maxDist * 1.5)));
          const dx = x + Math.cos(theta) * dist;
          const dy = y + Math.sin(theta) * dist;
          ctx.globalAlpha = opts.opacity * (0.62 + Math.random() * 0.38);
          ctx.beginPath();
          if (Math.random() > 0.65) {
            ctx.ellipse(dx, dy, dr * 1.65, dr * 0.72, theta, 0, Math.PI * 2);
          } else {
            ctx.arc(dx, dy, dr, 0, Math.PI * 2);
          }
          ctx.fill();
        }
        break;
      }
      case 'pixelarrow': {
        // Crisp 1:1 grid-snapped directional arrow stamp snapped to 4 cardinal directions
        const r = Math.max(2, Math.round(bs * 0.58));
        const cx = Math.floor(px);
        const cy = Math.floor(py);
        const ang = opts.strokeAngle ?? 0;
        const snapped = ((Math.round(ang / (Math.PI * 0.5)) % 4) + 4) % 4; // 0=R,1=D,2=L,3=U
        const putPx = (lx: number, ly: number) => {
          let rx = lx;
          let ry = ly;
          if (snapped === 1) { rx = -ly; ry = lx; }
          else if (snapped === 2) { rx = -lx; ry = -ly; }
          else if (snapped === 3) { rx = ly; ry = -lx; }
          ctx.fillRect(cx + rx, cy + ry, 1, 1);
        };
        ctx.fillStyle = activeColor;
        // Shaft
        for (let lx = -r; lx <= r; lx++) {
          putPx(lx, 0);
        }
        // Arrowhead chevron
        for (let d = 1; d <= Math.max(1, Math.min(r, 4)); d++) {
          putPx(r - d, -d);
          putPx(r - d, d);
        }
        break;
      }
      case 'charcoalstick': {
        // Broad compressed charcoal block pressed sideways onto woven canvas
        const ang = (opts.strokeAngle ?? -0.45) + 0.3;
        const w = Math.max(4, bs * 1.38);
        const h = Math.max(2.5, bs * 0.52);
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        const grains = Math.max(16, Math.min(96, Math.floor(bs * 3.6)));
        for (let i = 0; i < grains; i++) {
          const lx = (Math.random() - 0.5) * w;
          const ly = (Math.random() - 0.5) * h;
          const gx = x + lx * cos - ly * sin;
          const gy = y + lx * sin + ly * cos;
          const tooth = getCanvasToothAlpha(gx, gy);
          if (tooth > 0.34) {
            ctx.globalAlpha = opts.opacity * Math.min(0.85, (tooth - 0.2) * 1.05);
            ctx.fillRect(Math.floor(gx), Math.floor(gy), tooth > 0.72 ? 2 : 1, 1);
          }
        }
        break;
      }
      case 'reedpen': {
        // Rustic hand-cut bamboo reed nib with slight ink pooling and dry edge skip
        const ang = (opts.strokeAngle ?? -0.5) + 0.58;
        const len = Math.max(2.8, bs * 0.96);
        const thick = Math.max(1, bs * 0.22);
        const tooth = getCanvasToothAlpha(x, y);
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.globalAlpha = opts.opacity * (0.68 + tooth * 0.32);
        ctx.fillRect(-len * 0.5, -thick * 0.5, len, thick);
        if (hashNoise(px, py, 91) > 0.6) {
          ctx.globalAlpha = opts.opacity * 0.45;
          ctx.fillRect(-len * 0.55, thick * 0.6, len * 0.72, Math.max(0.7, thick * 0.38));
        }
        break;
      }
      case 'canvasoil': {
        // Thick oil paint dragged across primed linen: bristle ridges + specular impasto + woven canvas valleys
        const ang = opts.strokeAngle ?? -0.2;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        const bristles = Math.max(7, Math.min(20, Math.floor(bs * 0.95)));
        const len = Math.max(4, bs * 0.92);
        const samples = Math.max(3, Math.min(7, Math.round(len * 0.28)));
        for (let i = 0; i < bristles; i++) {
          const frac = bristles > 1 ? i / (bristles - 1) - 0.5 : 0;
          const off = frac * bs * 1.12;
          const ridge = Math.sin(frac * Math.PI * 6 + 0.4);
          const shade = Math.round(ridge * 30);
          ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, rgb.r + shade))},${Math.max(0, Math.min(255, rgb.g + shade))},${Math.max(0, Math.min(255, rgb.b + shade))})`;
          const rh = Math.max(1.1, (bs / bristles) * 1.18);
          for (let s = 0; s < samples; s++) {
            const along = (samples > 1 ? s / (samples - 1) - 0.5 : 0) * len;
            const gx = x + along * cos - off * sin;
            const gy = y + along * sin + off * cos;
            const tooth = getCanvasToothAlpha(gx, gy);
            if (tooth < 0.24 && Math.abs(frac) > 0.28) continue;
            ctx.globalAlpha = opts.opacity * (0.48 + tooth * 0.52);
            ctx.save();
            ctx.translate(gx, gy);
            ctx.rotate(ang);
            ctx.fillRect(-len / (samples * 1.4), -rh * 0.5, (len / samples) * 1.45, rh);
            if (ridge > 0.62 && tooth > 0.66) {
              ctx.fillStyle = 'rgba(255,255,255,0.28)';
              ctx.fillRect(-len / (samples * 1.8), -rh * 0.5, len / samples, Math.max(0.7, rh * 0.35));
              ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, rgb.r + shade))},${Math.max(0, Math.min(255, rgb.g + shade))},${Math.max(0, Math.min(255, rgb.b + shade))})`;
            }
            ctx.restore();
          }
        }
        break;
      }
      case 'fanbrush': {
        // Splayed fan-shaped bristle tips ideal for clouds, foliage & soft canvas blending
        const ang = (opts.strokeAngle ?? 0) + Math.PI * 0.5;
        const hairs = Math.max(7, Math.min(19, Math.round(bs * 0.85)));
        const span = Math.max(6, bs * 1.65);
        for (let i = 0; i < hairs; i++) {
          const frac = hairs > 1 ? i / (hairs - 1) - 0.5 : 0;
          const spread = frac * span;
          const fanAng = ang + frac * 0.72;
          const arcBack = Math.abs(frac) * bs * 0.28;
          const bx = x + Math.cos(ang) * spread - Math.cos(ang - Math.PI * 0.5) * arcBack;
          const by = y + Math.sin(ang) * spread - Math.sin(ang - Math.PI * 0.5) * arcBack;
          const tooth = getCanvasToothAlpha(bx, by);
          if (tooth < 0.28 && Math.random() < 0.45) continue;
          ctx.globalAlpha = opts.opacity * (0.28 + tooth * 0.42);
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(fanAng + Math.PI * 0.5);
          ctx.fillRect(-bs * 0.14, -Math.max(0.7, bs * 0.05), bs * 0.28, Math.max(1, bs * 0.1));
          ctx.restore();
        }
        break;
      }
      case 'drycanvas': {
        // Dry brush skimming strictly over the highest crests of the woven linen canvas
        const r = Math.max(2, bs * 0.62);
        const ang = opts.strokeAngle ?? 0;
        const dots = Math.max(18, Math.min(110, Math.floor(bs * 4.2)));
        for (let i = 0; i < dots; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = Math.sqrt(Math.random()) * r;
          const gx = x + Math.cos(a) * d;
          const gy = y + Math.sin(a) * d;
          const tooth = getCanvasToothAlpha(gx, gy);
          if (tooth > 0.54) {
            ctx.globalAlpha = opts.opacity * Math.min(0.88, (tooth - 0.45) * 1.65);
            ctx.save();
            ctx.translate(gx, gy);
            ctx.rotate(ang);
            ctx.fillRect(-1.2, -0.6, 2.4, 1.2);
            ctx.restore();
          }
        }
        break;
      }
      case 'filbert': {
        // Classic oval portrait brush with soft feathered canvas edge & warm tonal depth
        const ang = opts.strokeAngle ?? -0.25;
        const rx = Math.max(2.5, bs * 0.72);
        const ry = Math.max(1.8, bs * 0.46);
        const tooth = getCanvasToothAlpha(x, y);
        ctx.translate(x, y);
        ctx.rotate(ang);
        const fg = ctx.createRadialGradient(-rx * 0.12, -ry * 0.14, rx * 0.1, 0, 0, rx);
        fg.addColorStop(0, `rgba(${Math.min(255, rgb.r + 18)},${Math.min(255, rgb.g + 18)},${Math.min(255, rgb.b + 18)},${(opts.opacity * (0.48 + tooth * 0.34)).toFixed(3)})`);
        fg.addColorStop(0.68, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * (0.36 + tooth * 0.28)).toFixed(3)})`);
        fg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        // Fine bristle hairlines modulated by canvas grain
        const strands = Math.max(3, Math.min(9, Math.round(bs * 0.42)));
        ctx.fillStyle = `rgb(${Math.max(0, rgb.r - 18)},${Math.max(0, rgb.g - 18)},${Math.max(0, rgb.b - 18)})`;
        for (let i = 0; i < strands; i++) {
          const ly = (strands > 1 ? i / (strands - 1) - 0.5 : 0) * ry * 1.45;
          ctx.globalAlpha = opts.opacity * (0.14 + tooth * 0.18);
          ctx.fillRect(-rx * 0.65, ly, rx * 1.3, 0.9);
        }
        break;
      }
      case 'acrylicwet': {
        // Glossy creamy acrylic stroke with wet specular sheen and subtle linen pickup
        const ang = opts.strokeAngle ?? -0.2;
        const rx = Math.max(2.6, bs * 0.64);
        const ry = Math.max(1.8, bs * 0.42);
        const tooth = getCanvasToothAlpha(x, y);
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.fillStyle = activeColor;
        ctx.globalAlpha = opts.opacity * (0.72 + tooth * 0.24);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        // Slight pooling rim & wet specular streak
        ctx.strokeStyle = `rgba(${Math.max(0, rgb.r - 22)},${Math.max(0, rgb.g - 22)},${Math.max(0, rgb.b - 22)},${(opts.opacity * 0.24).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.8, bs * 0.06);
        ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${Math.min(0.45, opts.opacity * 0.34).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(-rx * 0.18, -ry * 0.28, rx * 0.46, Math.max(0.7, ry * 0.18), 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'paletteblade': {
        // Angled palette knife smear that skips canvas valleys at its trailing edge
        const ang = (opts.strokeAngle ?? -0.4) + Math.PI * 0.5;
        const bladeW = Math.max(6, bs * 1.85);
        const bladeH = Math.max(2, bs * 0.38);
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        const steps = Math.max(8, Math.min(28, Math.round(bladeW * 0.85)));
        for (let i = 0; i < steps; i++) {
          const frac = steps > 1 ? i / (steps - 1) - 0.5 : 0;
          const off = frac * bladeW;
          const gx = x + off * cos;
          const gy = y + off * sin;
          const tooth = getCanvasToothAlpha(gx, gy);
          if (tooth < 0.2 && Math.random() < 0.5) continue;
          const segLen = bladeH * (0.65 + tooth * 0.6);
          ctx.save();
          ctx.translate(gx, gy);
          ctx.rotate(ang);
          ctx.fillStyle = activeColor;
          ctx.globalAlpha = opts.opacity * (0.65 + tooth * 0.35);
          ctx.fillRect(-(bladeW / steps) * 0.6, -segLen * 0.5, (bladeW / steps) * 1.25, segLen);
          // Raised paint ridge highlight on leading knife lip
          ctx.fillStyle = `rgb(${Math.min(255, rgb.r + 48)},${Math.min(255, rgb.g + 48)},${Math.min(255, rgb.b + 48)})`;
          ctx.globalAlpha = opts.opacity * 0.52;
          ctx.fillRect(-(bladeW / steps) * 0.6, -segLen * 0.5, (bladeW / steps) * 1.25, Math.max(0.8, segLen * 0.25));
          ctx.restore();
        }
        break;
      }
      case 'linenweave': {
        // Stamps pure woven linen crosshatch warp & weft fabric texture directly
        const r = Math.max(3, Math.ceil(bs * 0.55));
        const x0 = Math.floor(x - r);
        const y0 = Math.floor(y - r);
        const step = r > 22 ? 2 : 1;
        for (let gy = y0; gy <= y0 + r * 2; gy += step) {
          for (let gx = x0; gx <= x0 + r * 2; gx += step) {
            const dx = gx - x;
            const dy = gy - y;
            const distSq = dx * dx + dy * dy;
            if (distSq > r * r) continue;
            const falloff = 1 - Math.sqrt(distSq) / (r + 0.001);
            const tooth = getCanvasToothAlpha(gx, gy);
            if (tooth > 0.38) {
              ctx.globalAlpha = opts.opacity * falloff * (tooth - 0.25) * 0.95;
              ctx.fillRect(gx, gy, step, step);
            }
          }
        }
        break;
      }
      case 'granulation': {
        // Mineral watercolor pigment settling organically into woven paper/canvas valleys
        const r = Math.max(3, bs * 0.72);
        const bgGrad = ctx.createRadialGradient(x, y, 0, x, y, r);
        bgGrad.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.14).toFixed(3)})`);
        bgGrad.addColorStop(0.8, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.2).toFixed(3)})`);
        bgGrad.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = bgGrad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgb(${Math.max(0, rgb.r - 28)},${Math.max(0, rgb.g - 28)},${Math.max(0, rgb.b - 28)})`;
        const specks = Math.max(10, Math.min(68, Math.floor(bs * 2.8)));
        for (let i = 0; i < specks; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = Math.sqrt(Math.random()) * r * 0.92;
          const gx = Math.floor(x + Math.cos(a) * d);
          const gy = Math.floor(y + Math.sin(a) * d);
          const valley = 1 - getCanvasToothAlpha(gx, gy);
          if (valley > 0.35) {
            ctx.globalAlpha = opts.opacity * Math.min(0.75, valley * 0.85);
            ctx.fillRect(gx, gy, valley > 0.65 ? 2 : 1, 1);
          }
        }
        break;
      }
      case 'pixeldithergrad': {
        // Soft radial ordered Bayer 8x8 pixel dither brush for retro shading
        const rad = Math.max(2, Math.round(half));
        for (let dy = -rad; dy <= rad; dy++) {
          for (let dx = -rad; dx <= rad; dx++) {
            const dist = Math.hypot(dx, dy) / (rad + 0.5);
            if (dist >= 1) continue;
            const threshold = (1 - dist) * opts.opacity * 64;
            const gx = px + dx;
            const gy = py + dy;
            if (BAYER_8X8[((gy % 8) + 8) % 8][((gx % 8) + 8) % 8] < threshold) {
              ctx.globalAlpha = 1;
              ctx.fillRect(gx, gy, 1, 1);
            }
          }
        }
        break;
      }
      case 'pixelstipple': {
        // Crisp 1:1 grid-snapped pixel scatter for retro moss, grass, and stone texture
        const rad = Math.max(1, Math.round(bs * 0.65));
        const count = Math.max(3, Math.min(36, Math.round(bs * 1.45)));
        ctx.globalAlpha = 1;
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = Math.sqrt(Math.random()) * rad;
          ctx.fillRect(Math.floor(x + Math.cos(a) * d), Math.floor(y + Math.sin(a) * d), 1, 1);
        }
        break;
      }
      case 'sumitip': {
        // Tapered calligraphic brush nib with wet ink core and dry trailing split
        const ang = opts.strokeAngle ?? -0.4;
        const len = Math.max(3, bs * 1.12);
        const wid = Math.max(1.2, bs * 0.34);
        const tooth = getCanvasToothAlpha(x, y);
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.globalAlpha = opts.opacity * (0.76 + tooth * 0.24);
        ctx.beginPath();
        ctx.moveTo(len * 0.62, 0);
        ctx.quadraticCurveTo(0, -wid, -len * 0.56, -wid * 0.18);
        ctx.quadraticCurveTo(0, wid, len * 0.62, 0);
        ctx.fill();
        ctx.globalAlpha = opts.opacity * 0.38;
        ctx.fillRect(-len * 0.72, -wid * 0.52, len * 0.42, Math.max(0.7, wid * 0.2));
        ctx.fillRect(-len * 0.68, wid * 0.34, len * 0.36, Math.max(0.7, wid * 0.18));
        break;
      }
      case 'knifeimpasto': {
        // Double-ridge palette knife impasto smear reacting to linen canvas grain
        const ang = (opts.strokeAngle ?? -0.35) + Math.PI * 0.5;
        const bladeW = Math.max(6, bs * 1.72);
        const bladeH = Math.max(2.4, bs * 0.48);
        const tooth = getCanvasToothAlpha(x, y);
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.fillStyle = activeColor;
        ctx.globalAlpha = opts.opacity * (0.72 + tooth * 0.26);
        ctx.fillRect(-bladeW * 0.5, -bladeH * 0.5, bladeW, bladeH);
        // Leading specular ridge
        ctx.fillStyle = `rgb(${Math.min(255, rgb.r + 58)},${Math.min(255, rgb.g + 58)},${Math.min(255, rgb.b + 58)})`;
        ctx.globalAlpha = opts.opacity * 0.55;
        ctx.fillRect(-bladeW * 0.48, -bladeH * 0.5, bladeW * 0.96, Math.max(0.8, bladeH * 0.24));
        // Secondary mid ridge
        ctx.globalAlpha = opts.opacity * 0.32;
        ctx.fillRect(-bladeW * 0.42, 0, bladeW * 0.84, Math.max(0.7, bladeH * 0.16));
        // Trailing dark groove
        ctx.fillStyle = `rgb(${Math.max(0, rgb.r - 44)},${Math.max(0, rgb.g - 44)},${Math.max(0, rgb.b - 44)})`;
        ctx.globalAlpha = opts.opacity * 0.42;
        ctx.fillRect(-bladeW * 0.5, bladeH * 0.34, bladeW, Math.max(0.8, bladeH * 0.18));
        break;
      }
      case 'velvetwash': {
        // Silky translucent glazing dab ideal for skin tones, skies & atmospheric washes
        const rx = Math.max(3, bs * 0.78);
        const ry = Math.max(2.4, bs * 0.62);
        const tooth = getCanvasToothAlpha(x, y);
        ctx.translate(x, y);
        ctx.rotate(opts.strokeAngle ?? 0);
        const vg = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
        vg.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * (0.2 + tooth * 0.14)).toFixed(3)})`);
        vg.addColorStop(0.65, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.11).toFixed(3)})`);
        vg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = vg;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'woodgrain': {
        // Organic concentric wood rings & wavy grain streaks along stroke direction
        const ang = opts.strokeAngle ?? 0;
        const lines = Math.max(4, Math.min(10, Math.round(bs * 0.45)));
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.strokeStyle = activeColor;
        ctx.lineCap = 'round';
        for (let i = 0; i < lines; i++) {
          const ly = (lines > 1 ? i / (lines - 1) - 0.5 : 0) * bs * 1.1;
          const wave = Math.sin((x + y) * 0.06 + i * 1.4) * bs * 0.12;
          const tooth = getCanvasToothAlpha(x, y + ly);
          ctx.globalAlpha = opts.opacity * (0.38 + tooth * 0.48);
          ctx.lineWidth = Math.max(0.7, bs * (i % 3 === 0 ? 0.09 : 0.055));
          ctx.beginPath();
          ctx.moveTo(-bs * 0.55, ly + wave);
          ctx.quadraticCurveTo(0, ly - wave * 0.8, bs * 0.55, ly + wave);
          ctx.stroke();
        }
        break;
      }
      case 'bokehsoft': {
        // Out-of-focus optical camera lens bokeh disc with delicate glowing rim
        const br = Math.max(4, bs * (0.58 + Math.random() * 0.34));
        const ox = (Math.random() - 0.5) * bs * 0.85;
        const oy = (Math.random() - 0.5) * bs * 0.85;
        ctx.globalCompositeOperation = 'screen';
        ctx.translate(x + ox, y + oy);
        const bg = ctx.createRadialGradient(0, 0, br * 0.1, 0, 0, br);
        bg.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.12).toFixed(3)})`);
        bg.addColorStop(0.78, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.2).toFixed(3)})`);
        bg.addColorStop(0.94, `rgba(${Math.min(255, rgb.r + 65)},${Math.min(255, rgb.g + 65)},${Math.min(255, rgb.b + 65)},${(opts.opacity * 0.48).toFixed(3)})`);
        bg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(0, 0, br, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'pixelspark': {
        // Crisp 1:1 grid-snapped 4-point pixel sparkle star
        const arm = Math.max(2, Math.round(bs * 0.55));
        ctx.globalAlpha = 1;
        ctx.fillStyle = activeColor;
        ctx.fillRect(px - arm, py, arm * 2 + 1, 1);
        ctx.fillRect(px, py - arm, 1, arm * 2 + 1);
        if (arm >= 3) {
          ctx.fillRect(px - 1, py - 1, 3, 3);
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px, py, 1, 1);
        break;
      }
      case 'pixelchecker': {
        // Crisp 2x2 repeating checkerboard block pattern for retro floors & shading
        const rad = Math.max(1, Math.round(half));
        ctx.globalAlpha = 1;
        ctx.fillStyle = activeColor;
        for (let dy = -rad; dy <= rad; dy++) {
          for (let dx = -rad; dx <= rad; dx++) {
            const gx = px + dx;
            const gy = py + dy;
            if ((((Math.floor(gx / 2) + Math.floor(gy / 2)) & 1) === 0)) {
              ctx.fillRect(gx, gy, 1, 1);
            }
          }
        }
        break;
      }
      case 'wcwash': {
        // Broad translucent cold-press watercolor wash with gentle wobble, paper tooth & soft dark drying rim
        const r = Math.max(3.5, bs * 0.68);
        const tooth = getCanvasToothAlpha(x, y);
        const dr = Math.max(0, rgb.r - 28);
        const dg = Math.max(0, rgb.g - 24);
        const db = Math.max(0, rgb.b - 18);
        ctx.translate(x, y);
        ctx.rotate(opts.strokeAngle ?? 0);
        const lobes = 9;
        ctx.beginPath();
        for (let i = 0; i <= lobes; i++) {
          const a = (i / lobes) * Math.PI * 2;
          const wob = 0.86 + 0.14 * Math.sin(a * 3 + x * 0.09 + y * 0.07);
          const lx = Math.cos(a) * r * wob * 1.12;
          const ly = Math.sin(a) * r * wob * 0.92;
          if (i === 0) ctx.moveTo(lx, ly);
          else ctx.lineTo(lx, ly);
        }
        ctx.closePath();
        const wg = ctx.createRadialGradient(0, 0, r * 0.12, 0, 0, r * 1.15);
        wg.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * (0.14 + tooth * 0.08)).toFixed(3)})`);
        wg.addColorStop(0.7, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.17).toFixed(3)})`);
        wg.addColorStop(0.92, `rgba(${dr},${dg},${db},${(opts.opacity * 0.28).toFixed(3)})`);
        wg.addColorStop(1, `rgba(${dr},${dg},${db},0)`);
        ctx.fillStyle = wg;
        ctx.fill();
        // Subtle mineral sediment specks inside the wash
        const specks = Math.max(2, Math.min(10, Math.round(bs * 0.25)));
        ctx.fillStyle = `rgb(${dr},${dg},${db})`;
        for (let i = 0; i < specks; i++) {
          const ang = hashNoise(x + i, y, 41) * Math.PI * 2;
          const dist = Math.sqrt(hashNoise(x, y + i, 53)) * r * 0.78;
          ctx.globalAlpha = opts.opacity * (0.06 + (1 - tooth) * 0.1);
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, Math.max(0.7, r * 0.14), 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'wcwetedge': {
        // Classic coffee-ring watercolor pooling: watery translucent center + rich saturated capillary rim
        const r = Math.max(3.5, bs * 0.62);
        const dr = Math.max(0, rgb.r - 42);
        const dg = Math.max(0, rgb.g - 38);
        const db = Math.max(0, rgb.b - 28);
        ctx.translate(x, y);
        const wg = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
        wg.addColorStop(0, `rgba(${Math.min(255, rgb.r + 18)},${Math.min(255, rgb.g + 18)},${Math.min(255, rgb.b + 18)},${(opts.opacity * 0.08).toFixed(3)})`);
        wg.addColorStop(0.68, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.13).toFixed(3)})`);
        wg.addColorStop(0.88, `rgba(${dr},${dg},${db},${(opts.opacity * 0.44).toFixed(3)})`);
        wg.addColorStop(1, `rgba(${dr},${dg},${db},0)`);
        ctx.fillStyle = wg;
        ctx.beginPath();
        const segs = 10;
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const wob = 0.88 + 0.12 * Math.sin(a * 4 + (x + y) * 0.11);
          const px2 = Math.cos(a) * r * wob;
          const py2 = Math.sin(a) * r * wob;
          if (i === 0) ctx.moveTo(px2, py2);
          else ctx.lineTo(px2, py2);
        }
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'wcbloom': {
        // Multi-lobe organic watercolor blotch with overlapping pooled petals & feathered backrun halo
        const baseR = Math.max(4, bs * 0.62);
        const dr = Math.max(0, rgb.r - 36);
        const dg = Math.max(0, rgb.g - 32);
        const db = Math.max(0, rgb.b - 24);
        ctx.translate(x, y);
        const count = 4;
        for (let i = 0; i < count; i++) {
          const a = hashNoise(i, x * 0.3 + y, 67) * Math.PI * 2;
          const d = baseR * (0.18 + hashNoise(i, y * 0.3, 71) * 0.38);
          const lr = baseR * (0.55 + hashNoise(i, x, 79) * 0.42);
          const lx = Math.cos(a) * d;
          const ly = Math.sin(a) * d;
          const bg = ctx.createRadialGradient(lx, ly, lr * 0.1, lx, ly, lr);
          bg.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.12).toFixed(3)})`);
          bg.addColorStop(0.72, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.18).toFixed(3)})`);
          bg.addColorStop(0.9, `rgba(${dr},${dg},${db},${(opts.opacity * 0.34).toFixed(3)})`);
          bg.addColorStop(1, `rgba(${dr},${dg},${db},0)`);
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(lx, ly, lr, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'wcbleed': {
        // Wet-on-wet bleeding pigment with soft feathered tendrils creeping along paper fibers
        const r = Math.max(3, bs * 0.5);
        ctx.translate(x, y);
        const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.15);
        cg.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.24).toFixed(3)})`);
        cg.addColorStop(0.7, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.12).toFixed(3)})`);
        cg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
        ctx.fill();
        const tendrils = Math.max(5, Math.min(12, Math.round(bs * 0.35)));
        for (let i = 0; i < tendrils; i++) {
          const a = hashNoise(i + x, y, 83) * Math.PI * 2;
          const dist = r * (0.55 + hashNoise(x, i + y, 97) * 0.85);
          const tr = r * (0.28 + hashNoise(i, x + y, 101) * 0.28);
          const tx = Math.cos(a) * dist;
          const ty = Math.sin(a) * dist;
          const tg = ctx.createRadialGradient(tx, ty, 0, tx, ty, tr);
          tg.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.14).toFixed(3)})`);
          tg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
          ctx.fillStyle = tg;
          ctx.beginPath();
          ctx.arc(tx, ty, tr, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'wcflat': {
        // Broad flat squirrel-hair watercolor chisel brush with translucent bands & darker seam edges
        const bw = Math.max(6, bs * 1.35);
        const bh = Math.max(2.6, bs * 0.44);
        const dr = Math.max(0, rgb.r - 30);
        const dg = Math.max(0, rgb.g - 26);
        const db = Math.max(0, rgb.b - 20);
        ctx.translate(x, y);
        ctx.rotate((opts.strokeAngle ?? 0) + 0.12);
        const g = ctx.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
        g.addColorStop(0, `rgba(${dr},${dg},${db},${(opts.opacity * 0.34).toFixed(3)})`);
        g.addColorStop(0.14, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.18).toFixed(3)})`);
        g.addColorStop(0.5, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.14).toFixed(3)})`);
        g.addColorStop(0.86, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.2).toFixed(3)})`);
        g.addColorStop(1, `rgba(${dr},${dg},${db},${(opts.opacity * 0.36).toFixed(3)})`);
        ctx.fillStyle = g;
        ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);
        break;
      }
      case 'wcdry': {
        // Low-water watercolor dragged across cold-press cotton peaks leaving sparkling paper tooth gaps
        const count = Math.max(5, Math.min(20, Math.round(bs * 0.65)));
        const toothCenter = getCanvasToothAlpha(x, y);
        ctx.translate(x, y);
        ctx.rotate(opts.strokeAngle ?? 0);
        ctx.fillStyle = activeColor;
        for (let i = 0; i < count; i++) {
          const ly = (count > 1 ? i / (count - 1) - 0.5 : 0) * bs * 1.05;
          const lx = (Math.random() - 0.5) * bs * 0.28;
          const localTooth = getCanvasToothAlpha(x + lx, y + ly);
          // Only pigment peaks that catch the brush tip
          if (localTooth < 0.42 && i % 2 === 0) continue;
          ctx.globalAlpha = opts.opacity * (0.14 + localTooth * toothCenter * 0.42);
          ctx.fillRect(lx - bs * 0.18, ly - 0.7, bs * 0.36, Math.max(0.8, bs * 0.085));
        }
        break;
      }
      case 'wcsplatter': {
        // Expressive flicked watercolor droplets with tiny translucent wet rings & dried dark edges
        const drops = Math.max(3, Math.min(10, Math.round(bs * 0.35)));
        const dr = Math.max(0, rgb.r - 40);
        const dg = Math.max(0, rgb.g - 36);
        const db = Math.max(0, rgb.b - 28);
        for (let i = 0; i < drops; i++) {
          const a = Math.random() * Math.PI * 2;
          const dist = Math.pow(Math.random(), 0.75) * bs * 1.15;
          const dx = x + Math.cos(a) * dist;
          const dy = y + Math.sin(a) * dist;
          const drad = Math.max(1.1, bs * (0.06 + Math.random() * 0.2));
          const dgGrad = ctx.createRadialGradient(dx, dy, drad * 0.12, dx, dy, drad);
          dgGrad.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.16).toFixed(3)})`);
          dgGrad.addColorStop(0.75, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.26).toFixed(3)})`);
          dgGrad.addColorStop(0.92, `rgba(${dr},${dg},${db},${(opts.opacity * 0.62).toFixed(3)})`);
          dgGrad.addColorStop(1, `rgba(${dr},${dg},${db},0)`);
          ctx.fillStyle = dgGrad;
          ctx.beginPath();
          ctx.arc(dx, dy, drad, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'wcsalt': {
        // Authentic watercolor salt-bloom crystalline starbursts displacing wet pigment outward
        const crystals = Math.max(2, Math.min(6, Math.round(bs * 0.16)));
        for (let i = 0; i < crystals; i++) {
          const a = Math.random() * Math.PI * 2;
          const dist = Math.random() * bs * 0.65;
          const cx = x + Math.cos(a) * dist;
          const cy = y + Math.sin(a) * dist;
          const cr = Math.max(2.5, bs * (0.24 + Math.random() * 0.26));
          const sg = ctx.createRadialGradient(cx, cy, cr * 0.08, cx, cy, cr);
          sg.addColorStop(0, `rgba(255,254,250,${(opts.opacity * 0.42).toFixed(3)})`);
          sg.addColorStop(0.45, `rgba(255,253,248,${(opts.opacity * 0.16).toFixed(3)})`);
          sg.addColorStop(0.78, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.34).toFixed(3)})`);
          sg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
          ctx.fillStyle = sg;
          ctx.beginPath();
          const pts = 7;
          for (let j = 0; j <= pts * 2; j++) {
            const pa = (j / (pts * 2)) * Math.PI * 2;
            const pr = j % 2 === 0 ? cr : cr * 0.56;
            const sx = cx + Math.cos(pa) * pr;
            const sy = cy + Math.sin(pa) * pr;
            if (j === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'markerchisel': {
        // Angled translucent alcohol-marker nib with crisp bevel corners
        const ang = (opts.strokeAngle ?? -0.58) + 0.52;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.globalAlpha = Math.min(1, opts.opacity * 0.42);
        ctx.fillStyle = `rgb(${rgb.r},${rgb.g},${rgb.b})`;
        const w = Math.max(2, bs * 1.18);
        const h = Math.max(1.2, bs * 0.36);
        ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
        // Subtle ink bleed edge along nib ends
        ctx.globalAlpha = Math.min(1, opts.opacity * 0.18);
        ctx.fillRect(-w * 0.5, -h * 0.5, Math.max(1, w * 0.14), h);
        ctx.fillRect(w * 0.36, -h * 0.5, Math.max(1, w * 0.14), h);
        ctx.restore();
        break;
      }
      case 'pastelcrayon': {
        // Creamy oil-pastel stick with directional waxy ridges and canvas tooth dropout
        const ang = opts.strokeAngle ?? 0;
        const tooth = getCanvasToothAlpha(x, y);
        const strands = Math.max(5, Math.min(14, Math.round(bs * 0.45)));
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        for (let i = 0; i < strands; i++) {
          const frac = (i / Math.max(1, strands - 1)) - 0.5;
          const ry = frac * bs * 0.88;
          const rw = Math.max(1.5, bs * (0.28 + hashNoise(x + i * 3, y, 211) * 0.42));
          const rh = Math.max(0.8, bs * 0.14);
          const skip = hashNoise(Math.floor(x * 0.7) + i, Math.floor(y * 0.7), 307);
          if (skip < 0.14 * (1 - tooth)) continue;
          const lightBoost = (hashNoise(x, y + i * 5, 409) - 0.5) * 28;
          const rr = Math.max(0, Math.min(255, Math.round(rgb.r + lightBoost)));
          const gg = Math.max(0, Math.min(255, Math.round(rgb.g + lightBoost)));
          const bb = Math.max(0, Math.min(255, Math.round(rgb.b + lightBoost)));
          ctx.fillStyle = `rgba(${rr},${gg},${bb},${(opts.opacity * (0.48 + 0.44 * tooth)).toFixed(3)})`;
          ctx.fillRect(-rw * 0.5, ry - rh * 0.5, rw, rh);
        }
        ctx.restore();
        break;
      }
      case 'wetblender': {
        // Luminous crystalline glaze with crisp outer meniscus & soft translucent center
        const r = Math.max(1.5, bs * 0.56);
        const g = ctx.createRadialGradient(x - r * 0.18, y - r * 0.18, r * 0.08, x, y, r);
        const hiR = Math.min(255, Math.round(rgb.r + (255 - rgb.r) * 0.55));
        const hiG = Math.min(255, Math.round(rgb.g + (255 - rgb.g) * 0.55));
        const hiB = Math.min(255, Math.round(rgb.b + (255 - rgb.b) * 0.55));
        g.addColorStop(0, `rgba(${hiR},${hiG},${hiB},${(opts.opacity * 0.24).toFixed(3)})`);
        g.addColorStop(0.68, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.16).toFixed(3)})`);
        g.addColorStop(0.92, `rgba(${rgb.r},${rgb.g},${rgb.b},${(opts.opacity * 0.42).toFixed(3)})`);
        g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'pixelbevel': {
        // Crisp 1:1 beveled pixel block with auto top-left highlight and bottom-right shadow
        const dim = Math.max(2, Math.round(bs));
        const x0 = Math.floor(x - dim * 0.5);
        const y0 = Math.floor(y - dim * 0.5);
        const edge = Math.max(1, Math.floor(dim * 0.22));
        ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${opts.opacity.toFixed(3)})`;
        ctx.fillRect(x0, y0, dim, dim);
        const lr = Math.min(255, rgb.r + 58);
        const lg = Math.min(255, rgb.g + 58);
        const lb = Math.min(255, rgb.b + 58);
        const dr = Math.max(0, rgb.r - 58);
        const dg = Math.max(0, rgb.g - 58);
        const db = Math.max(0, rgb.b - 58);
        ctx.fillStyle = `rgba(${lr},${lg},${lb},${opts.opacity.toFixed(3)})`;
        ctx.fillRect(x0, y0, dim, edge);
        ctx.fillRect(x0, y0, edge, dim);
        ctx.fillStyle = `rgba(${dr},${dg},${db},${opts.opacity.toFixed(3)})`;
        ctx.fillRect(x0, y0 + dim - edge, dim, edge);
        ctx.fillRect(x0 + dim - edge, y0, edge, dim);
        break;
      }
      default:
        ctx.fillRect(px - half, py - half, Math.max(1, bs), Math.max(1, bs));
    }
    ctx.restore();
  }
}

function getBrushStepFactor(brushId: string, baseFactor: number): number {
  switch (brushId) {
    case 'sparkles':
    case 'stardust':
      return 1.35;
    case 'leaf':
    case 'foliage':
    case 'moss':
      return 0.72;
    case 'chain':
      return 0.95;
    case 'beadchain':
      return 1.05;
    case 'glitch':
      return 0.65;
    case 'rain':
      return 0.85;
    case 'stipple':
      return 0.6;
    case 'hatch':
    case 'diaghatch':
    case 'crosshatch':
      return 0.45;
    case 'fur':
      return 0.42;
    case 'impasto':
    case 'oilimpasto':
      return 0.38;
    case 'dryink':
      return 0.32;
    case 'marker':
      return 0.28;
    case 'nibquill':
      return 0.22;
    case 'watercolorbloom':
      return 0.68;
    case 'ribbon':
      return 0.16;
    case 'sunbeam':
      return 0.36;
    case 'sparks':
      return 0.78;
    case 'pixeliso':
      return 1.1;
    case 'splitpen':
      return 0.22;
    case 'brushstroke':
      return 0.2;
    case 'velvet':
      return 0.24;
    case 'prism':
      return 0.16;
    case 'smokewisp':
      return 0.44;
    case 'snowflakes':
      return 1.45;
    case 'bubbles':
      return 1.2;
    case 'pixeltile':
      return 1.25;
    case 'speedline':
      return 0.75;
    case 'silkink':
      return 0.14;
    case 'aurora':
      return 0.34;
    case 'goldleaf':
      return 0.62;
    case 'lightning':
      return 0.92;
    case 'pixelglow':
      return 0.65;
    case 'techpen':
      return 0.14;
    case 'bristleink':
      return 0.24;
    case 'glassglow':
      return 0.22;
    case 'neonfire':
      return 0.28;
    case 'confetti':
      return 1.15;
    case 'constellation':
      return 1.3;
    case 'pixeldiamond':
      return 0.72;
    case 'pixelchain':
      return 1.18;
    case 'halftonepen':
      return 0.36;
    case 'oilcollage':
      return 0.25;
    case 'inksplatter':
      return 0.72;
    case 'pixelarrow':
      return 0.95;
    case 'charcoalstick':
      return 0.24;
    case 'reedpen':
      return 0.16;
    case 'canvasoil':
      return 0.22;
    case 'fanbrush':
      return 0.28;
    case 'drycanvas':
      return 0.24;
    case 'filbert':
      return 0.18;
    case 'acrylicwet':
      return 0.18;
    case 'paletteblade':
      return 0.24;
    case 'linenweave':
      return 0.55;
    case 'granulation':
      return 0.42;
    case 'pixeldithergrad':
      return 0.35;
    case 'pixelstipple':
      return 0.58;
    case 'sumitip':
      return 0.2;
    case 'micronpen':
      return 0.14;
    case 'knifeimpasto':
      return 0.26;
    case 'velvetwash':
      return 0.3;
    case 'woodgrain':
      return 0.32;
    case 'bokehsoft':
      return 1.25;
    case 'pixelspark':
      return 1.25;
    case 'pixelchecker':
      return 0.45;
    case 'wcwash':
      return 0.28;
    case 'wcwetedge':
      return 0.32;
    case 'wcbloom':
      return 0.78;
    case 'wcbleed':
      return 0.38;
    case 'wcflat':
      return 0.22;
    case 'wcdry':
      return 0.26;
    case 'wcsplatter':
      return 0.85;
    case 'wcsalt':
      return 0.88;
    case 'markerchisel':
      return 0.14;
    case 'pastelcrayon':
      return 0.22;
    case 'wetblender':
      return 0.28;
    case 'pixelbevel':
      return 0.92;
    default:
      return baseFactor;
  }
}

function getEffectiveBrushSize(brushId: string, size: number): number {
  if (brushId === 'mangaink') return Math.max(0.6, size * 0.55);
  if (brushId === 'micronpen') return Math.max(0.5, size * 0.62);
  if (brushId === 'finebrush') return Math.max(0.8, size * 0.68);
  if (brushId === 'techpen') return Math.max(0.5, size * 0.78);
  if (brushId === 'silkink') return Math.max(0.8, size * 0.92);
  return Math.max(0.6, size);
}

export function clampBrushSpacing(val: number): number {
  if (!Number.isFinite(val)) return 100;
  return Math.max(1, Math.min(100, Math.round(val)));
}

export function computeSpacedStep(baseStep: number, spacing = 100): number {
  const s = clampBrushSpacing(spacing);
  if (s >= 100) return baseStep;
  return baseStep * (100 / s);
}

/**
 * Smooth velocity-to-width taper curve for responsive ink, calligraphy & painting strokes.
 * Faster strokes taper smoothly toward `minScale`, slower strokes bloom toward `maxScale`.
 */
export function computeVelocityWidthScale(
  speedPx: number,
  minScale = 0.45,
  maxScale = 1.12
): number {
  const clamped = Math.max(0, Math.min(48, Number.isFinite(speedPx) ? speedPx : 0));
  const t = clamped / 48;
  const eased = t * t * (3 - 2 * t);
  return maxScale - (maxScale - minScale) * eased;
}

export function drawQuadraticSmooth(
  ctx: CanvasRenderingContext2D,
  p0: Point,
  p1: Point,
  p2: Point,
  opts: BrushStampOptions,
  stepFactor = 0.22,
  carry?: StrokeDistanceCarry
): void {
  const d = Math.hypot(p1.x - p0.x, p1.y - p0.y) + Math.hypot(p2.x - p1.x, p2.y - p1.y);
  const effSize = getEffectiveBrushSize(opts.brushId, opts.size);
  const bs = Math.max(0.6, effSize * (opts.widthScale ?? 1));
  const resolvedFactor = getBrushStepFactor(opts.brushId, stepFactor);
  const baseStep = Math.max(0.35, bs * resolvedFactor);
  const spacing = clampBrushSpacing(opts.spacing ?? 100);

  if (spacing >= 100) {
    const steps = Math.max(1, Math.ceil(d / baseStep));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const v = 1 - t;
      const x = v * v * p0.x + 2 * v * t * p1.x + t * t * p2.x;
      const y = v * v * p0.y + 2 * v * t * p1.y + t * t * p2.y;
      const dx = 2 * v * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
      const dy = 2 * v * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
      const ang = dx * dx + dy * dy > 0.0001 ? Math.atan2(dy, dx) : opts.strokeAngle;
      stampBrushPoint(ctx, x, y, {
        ...opts,
        size: effSize,
        strokeAngle: ang,
        hueShiftStep: (opts.hueShiftStep || 0) + i * 1.6,
      });
    }
    return;
  }

  const spacedStep = computeSpacedStep(baseStep, spacing);
  const sampleStep = Math.max(0.35, Math.min(baseStep, 1.5));
  const samples = Math.max(1, Math.ceil(d / sampleStep));
  const distState = carry ?? { dist: spacedStep };

  let prevX = p0.x;
  let prevY = p0.y;
  let stampIdx = 0;

  if (!carry) {
    const dx0 = 2 * (p1.x - p0.x);
    const dy0 = 2 * (p1.y - p0.y);
    const ang0 = dx0 * dx0 + dy0 * dy0 > 0.0001 ? Math.atan2(dy0, dx0) : opts.strokeAngle;
    stampBrushPoint(ctx, p0.x, p0.y, {
      ...opts,
      size: effSize,
      strokeAngle: ang0,
      hueShiftStep: opts.hueShiftStep || 0,
    });
    distState.dist = 0;
    stampIdx = 1;
  }

  for (let i = 1; i <= samples; i++) {
    const t = i / samples;
    const v = 1 - t;
    const x = v * v * p0.x + 2 * v * t * p1.x + t * t * p2.x;
    const y = v * v * p0.y + 2 * v * t * p1.y + t * t * p2.y;
    const segLen = Math.hypot(x - prevX, y - prevY);
    if (segLen > 0) {
      let acc = distState.dist + segLen;
      while (acc >= spacedStep) {
        const overshoot = acc - spacedStep;
        const frac = Math.max(0, Math.min(1, 1 - overshoot / segLen));
        const sx = prevX + (x - prevX) * frac;
        const sy = prevY + (y - prevY) * frac;
        const dx = 2 * v * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
        const dy = 2 * v * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
        const ang = dx * dx + dy * dy > 0.0001 ? Math.atan2(dy, dx) : opts.strokeAngle;
        stampBrushPoint(ctx, sx, sy, {
          ...opts,
          size: effSize,
          strokeAngle: ang,
          hueShiftStep: (opts.hueShiftStep || 0) + stampIdx * 1.6,
        });
        stampIdx += 1;
        acc -= spacedStep;
      }
      distState.dist = acc;
    }
    prevX = x;
    prevY = y;
  }
}

export function drawBrushLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  opts: BrushStampOptions
): void {
  const d = Math.hypot(x1 - x0, y1 - y0);
  const effSize = getEffectiveBrushSize(opts.brushId, opts.size);
  const bs = Math.max(0.6, effSize * (opts.widthScale ?? 1));
  const resolvedFactor = getBrushStepFactor(opts.brushId, 0.25);
  const baseStep = Math.max(0.35, bs * resolvedFactor);
  const spacing = clampBrushSpacing(opts.spacing ?? 100);
  const ang = d > 0.0001 ? Math.atan2(y1 - y0, x1 - x0) : opts.strokeAngle;

  if (spacing >= 100) {
    const steps = Math.max(1, Math.ceil(d / baseStep));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      stampBrushPoint(ctx, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, {
        ...opts,
        size: effSize,
        strokeAngle: ang,
        hueShiftStep: (opts.hueShiftStep || 0) + i * 1.6,
      });
    }
    return;
  }

  const spacedStep = computeSpacedStep(baseStep, spacing);
  const count = Math.floor(d / spacedStep);
  for (let i = 0; i <= count; i++) {
    const t = d > 0.0001 ? Math.min(1, (i * spacedStep) / d) : 0;
    stampBrushPoint(ctx, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, {
      ...opts,
      size: effSize,
      strokeAngle: ang,
      hueShiftStep: (opts.hueShiftStep || 0) + i * 1.6,
    });
  }
}

export function sampleAverageColor(
  cv: HTMLCanvasElement,
  cx: number,
  cy: number,
  r: number
): SmudgeColor | null {
  try {
    const rad = Math.max(1, Math.min(24, r));
    const x0 = Math.max(0, Math.floor(cx - rad));
    const y0 = Math.max(0, Math.floor(cy - rad));
    const x1 = Math.min(cv.width, Math.ceil(cx + rad) + 1);
    const y1 = Math.min(cv.height, Math.ceil(cy + rad) + 1);
    if (x1 <= x0 || y1 <= y0) return null;
    const d = cv.getContext('2d')!.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let sa = 0;
    let wSum = 0;
    const w = x1 - x0;
    for (let y = 0; y < y1 - y0; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const alpha = d[idx + 3];
        if (alpha > 0) {
          const wt = alpha / 255;
          sr += d[idx] * wt;
          sg += d[idx + 1] * wt;
          sb += d[idx + 2] * wt;
          sa += alpha;
          wSum += wt;
        }
      }
    }
    const pixels = (x1 - x0) * (y1 - y0);
    return wSum > 0.01
      ? {
          r: Math.round(sr / wSum),
          g: Math.round(sg / wSum),
          b: Math.round(sb / wSum),
          a: Math.round(sa / Math.max(1, pixels)),
        }
      : null;
  } catch {
    return null;
  }
}

export function mixSmudgeColors(
  carry: SmudgeColor | null,
  picked: SmudgeColor | null,
  pickupRate: number
): SmudgeColor | null {
  if (!carry && !picked) return null;
  if (!carry) return picked ? { ...picked } : null;
  if (!picked) return { ...carry, a: Math.max(0, carry.a * (1 - pickupRate * 0.14)) };
  const t = Math.max(0.05, Math.min(0.9, pickupRate));
  return {
    r: Math.round(carry.r * (1 - t) + picked.r * t),
    g: Math.round(carry.g * (1 - t) + picked.g * t),
    b: Math.round(carry.b * (1 - t) + picked.b * t),
    a: Math.round(carry.a * (1 - t) + picked.a * t),
  };
}

/**
 * Upgraded dynamic smudge & soften engine:
 * - 'smudge': continuously samples & mixes pigment along the stroke with a soft Gaussian radial tip
 * - 'blur': softens local pixel regions via clipped radial blur sampling
 */
export function smudgeStrokeStep(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  p0: Point,
  p1: Point,
  carryColor: SmudgeColor | null,
  size: number,
  opacity: number,
  strength = 0.65,
  mode: SmudgeMode = 'smudge'
): SmudgeColor | null {
  const rad = Math.max(1.2, size / 2);
  const d = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  const steps = Math.max(1, Math.ceil(d / Math.max(0.6, rad * 0.32)));
  let active = carryColor ? { ...carryColor } : null;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = p0.x + (p1.x - p0.x) * t;
    const y = p0.y + (p1.y - p0.y) * t;

    if (mode === 'blur') {
      const box = Math.max(4, Math.ceil(size + 6));
      const bx0 = Math.max(0, Math.floor(x - box / 2));
      const by0 = Math.max(0, Math.floor(y - box / 2));
      const bw = Math.min(sourceCanvas.width - bx0, box);
      const bh = Math.min(sourceCanvas.height - by0, box);
      if (bw > 0 && bh > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.clip();
        ctx.globalAlpha = Math.max(0.12, opacity * strength * 0.68);
        if ('filter' in ctx) {
          ctx.filter = `blur(${Math.min(48, Math.max(1, rad * 0.25)).toFixed(1)}px)`;
        }
        ctx.drawImage(sourceCanvas, bx0, by0, bw, bh, bx0, by0, bw, bh);
        ctx.restore();
      }
      continue;
    }

    // Dynamic pigment pickup and blending
    const sampled = sampleAverageColor(sourceCanvas, x, y, Math.max(1.5, rad * 0.55));
    const pickupRate = 0.14 + (1 - Math.max(0.1, Math.min(1, strength))) * 0.42;
    active = mixSmudgeColors(active, sampled, pickupRate);

    if (active && active.a > 2) {
      const alpha = Math.max(0.06, Math.min(0.95, opacity * strength * 0.58 * (active.a / 255)));
      ctx.save();
      const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, `rgba(${active.r},${active.g},${active.b},${alpha})`);
      grad.addColorStop(0.58, `rgba(${active.r},${active.g},${active.b},${alpha * 0.46})`);
      grad.addColorStop(1, `rgba(${active.r},${active.g},${active.b},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  return active;
}

export function drawSmudgeLine(
  ctx: CanvasRenderingContext2D,
  p0: Point,
  p1: Point,
  col: SmudgeColor,
  size: number,
  opacity: number
): void {
  const rad = Math.max(0.8, size / 2);
  const d = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  const steps = Math.max(1, Math.ceil(d / Math.max(0.5, rad * 0.45)));
  const alpha = Math.max(0.08, opacity * 0.52 * (col.a / 255));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = p0.x + (p1.x - p0.x) * t;
    const y = p0.y + (p1.y - p0.y) * t;
    ctx.save();
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, `rgba(${col.r},${col.g},${col.b},${alpha})`);
    grad.addColorStop(0.6, `rgba(${col.r},${col.g},${col.b},${alpha * 0.42})`);
    grad.addColorStop(1, `rgba(${col.r},${col.g},${col.b},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
