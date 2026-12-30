// Pure RGBA & vector utilities powering Suite Pro features:
// #1 Liquify, #7 Adjustment Brush, #8 Clone Stamp, #10 Smart Auto-Outline,
// #11 Live Indexed Palette, #12 Global Color Replace, #14 Directional Ramp Shading,
// #16 Palette Auditor & Histogram, #24 Cyclic Wrap Shift, #36 Gap-Closing Flood Fill,
// #38 Layer Align & Distribute, #42 SpriteSheet Metadata, #43 SVG Vectorize,
// #45 Inline Blob Web Worker offload.

import { hexToRgb, rgbToHex } from './color';

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

function sampleBilinear(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  fx: number,
  fy: number
): [number, number, number, number] {
  const x = Math.max(0, Math.min(w - 1, fx));
  const y = Math.max(0, Math.min(h - 1, fy));
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const tx = x - x0;
  const ty = y - y0;

  const i00 = (y0 * w + x0) * 4;
  const i10 = (y0 * w + x1) * 4;
  const i01 = (y1 * w + x0) * 4;
  const i11 = (y1 * w + x1) * 4;

  const w00 = (1 - tx) * (1 - ty);
  const w10 = tx * (1 - ty);
  const w01 = (1 - tx) * ty;
  const w11 = tx * ty;

  return [
    src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11,
    src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11,
    src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11,
    src[i00 + 3] * w00 + src[i10 + 3] * w10 + src[i01 + 3] * w01 + src[i11 + 3] * w11,
  ];
}

// #1 Liquify / Warp brush
export type LiquifyMode = 'push' | 'bloat' | 'pinch' | 'twirl';

export function applyLiquifyStepRGBA(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
  radius: number,
  strength: number,
  mode: LiquifyMode = 'push'
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src);
  const r = Math.max(2, radius);
  const r2 = r * r;
  const s = Math.max(0.05, Math.min(1, strength));
  const minX = Math.max(0, Math.floor(cx - r));
  const maxX = Math.min(w - 1, Math.ceil(cx + r));
  const minY = Math.max(0, Math.floor(cy - r));
  const maxY = Math.min(h - 1, Math.ceil(cy + r));

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const rx = x - cx;
      const ry = y - cy;
      const d2 = rx * rx + ry * ry;
      if (d2 >= r2) continue;
      const d = Math.sqrt(d2);
      const t = 1 - d / r;
      const falloff = t * t * s;

      let sx = x;
      let sy = y;
      if (mode === 'push') {
        sx = x - dx * falloff * 1.4;
        sy = y - dy * falloff * 1.4;
      } else if (mode === 'bloat') {
        const scale = 1 - falloff * 0.35;
        sx = cx + rx * scale;
        sy = cy + ry * scale;
      } else if (mode === 'pinch') {
        const scale = 1 + falloff * 0.45;
        sx = cx + rx * scale;
        sy = cy + ry * scale;
      } else {
        const ang = falloff * 0.5;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        sx = cx + rx * ca - ry * sa;
        sy = cy + rx * sa + ry * ca;
      }

      const [cr, cg, cb, ca] = sampleBilinear(src, w, h, sx, sy);
      const idx = (y * w + x) * 4;
      out[idx] = clampByte(cr);
      out[idx + 1] = clampByte(cg);
      out[idx + 2] = clampByte(cb);
      out[idx + 3] = clampByte(ca);
    }
  }
  return out;
}

// #7 Adjustment Brush (desaturate, saturate, dodge, burn)
export type AdjustmentBrushMode = 'desaturate' | 'saturate' | 'dodge' | 'burn';

export function applyAdjustmentBrushStepRGBA(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
  mode: AdjustmentBrushMode
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src);
  const r = Math.max(1, radius);
  const r2 = r * r;
  const s = Math.max(0.02, Math.min(1, strength));
  const minX = Math.max(0, Math.floor(cx - r));
  const maxX = Math.min(w - 1, Math.ceil(cx + r));
  const minY = Math.max(0, Math.floor(cy - r));
  const maxY = Math.min(h - 1, Math.ceil(cy + r));

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const rx = x - cx;
      const ry = y - cy;
      const d2 = rx * rx + ry * ry;
      if (d2 >= r2) continue;
      const idx = (y * w + x) * 4;
      if (out[idx + 3] === 0) continue;
      const falloff = (1 - Math.sqrt(d2) / r) * s * 0.45;
      let rr = out[idx];
      let gg = out[idx + 1];
      let bb = out[idx + 2];
      const lum = rr * 0.299 + gg * 0.587 + bb * 0.114;

      if (mode === 'desaturate') {
        rr = rr + (lum - rr) * falloff;
        gg = gg + (lum - gg) * falloff;
        bb = bb + (lum - bb) * falloff;
      } else if (mode === 'saturate') {
        rr = rr + (rr - lum) * falloff * 1.2;
        gg = gg + (gg - lum) * falloff * 1.2;
        bb = bb + (bb - lum) * falloff * 1.2;
      } else if (mode === 'dodge') {
        const boost = 1 + falloff * 0.9;
        rr = rr * boost + 18 * falloff;
        gg = gg * boost + 18 * falloff;
        bb = bb * boost + 18 * falloff;
      } else {
        const dim = 1 - falloff * 0.65;
        rr = rr * dim;
        gg = gg * dim;
        bb = bb * dim;
      }

      out[idx] = clampByte(rr);
      out[idx + 1] = clampByte(gg);
      out[idx + 2] = clampByte(bb);
    }
  }
  return out;
}

// #8 Clone Stamp step
export function applyCloneStampStepRGBA(
  srcSnapshot: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  w: number,
  h: number,
  srcX: number,
  srcY: number,
  dstX: number,
  dstY: number,
  radius: number,
  opacity: number
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(dst);
  const r = Math.max(1, radius);
  const r2 = r * r;
  const op = Math.max(0.05, Math.min(1, opacity));
  const minX = Math.max(0, Math.floor(dstX - r));
  const maxX = Math.min(w - 1, Math.ceil(dstX + r));
  const minY = Math.max(0, Math.floor(dstY - r));
  const maxY = Math.min(h - 1, Math.ceil(dstY + r));

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const rx = x - dstX;
      const ry = y - dstY;
      const d2 = rx * rx + ry * ry;
      if (d2 >= r2) continue;
      const sx = Math.round(srcX + rx);
      const sy = Math.round(srcY + ry);
      if (sx < 0 || sx >= w || sy < 0 || sy >= h) continue;
      const sIdx = (sy * w + sx) * 4;
      const sa = (srcSnapshot[sIdx + 3] / 255) * op * (1 - Math.sqrt(d2) / (r * 1.15));
      if (sa <= 0.004) continue;
      const dIdx = (y * w + x) * 4;
      const da = out[dIdx + 3] / 255;
      const outA = sa + da * (1 - sa);
      if (outA <= 0) continue;
      out[dIdx] = clampByte((srcSnapshot[sIdx] * sa + out[dIdx] * da * (1 - sa)) / outA);
      out[dIdx + 1] = clampByte((srcSnapshot[sIdx + 1] * sa + out[dIdx + 1] * da * (1 - sa)) / outA);
      out[dIdx + 2] = clampByte((srcSnapshot[sIdx + 2] * sa + out[dIdx + 2] * da * (1 - sa)) / outA);
      out[dIdx + 3] = clampByte(outA * 255);
    }
  }
  return out;
}

// #10 Smart Auto-Outline (solid or auto-shaded from neighbor color)
export function smartAutoOutlineRGBA(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  colorHex: string,
  mode: 'solid' | 'autoShade' = 'solid',
  thickness: 1 | 2 = 1
): Uint8ClampedArray {
  let curr = new Uint8ClampedArray(src);
  const baseRgb = hexToRgb(colorHex);
  const dirs: [number, number][] = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (let pass = 0; pass < thickness; pass++) {
    const next = new Uint8ClampedArray(curr);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (curr[idx + 3] > 20) continue;
        let nr = 0;
        let ng = 0;
        let nb = 0;
        let count = 0;
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const nIdx = (ny * w + nx) * 4;
          if (curr[nIdx + 3] > 120) {
            nr += curr[nIdx];
            ng += curr[nIdx + 1];
            nb += curr[nIdx + 2];
            count++;
          }
        }
        if (count > 0) {
          if (mode === 'autoShade') {
            next[idx] = clampByte((nr / count) * 0.42);
            next[idx + 1] = clampByte((ng / count) * 0.42);
            next[idx + 2] = clampByte((nb / count) * 0.48);
          } else {
            next[idx] = baseRgb.r;
            next[idx + 1] = baseRgb.g;
            next[idx + 2] = baseRgb.b;
          }
          next[idx + 3] = 255;
        }
      }
    }
    curr = next;
  }
  return curr;
}

// #11 & #12 Color Replace (Indexed Palette live swap & Global Color Replace)
export function replaceColorRGBA(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  fromHex: string,
  toHex: string,
  tolerance = 0
): { data: Uint8ClampedArray; replacedCount: number } {
  const out = new Uint8ClampedArray(src);
  const f = hexToRgb(fromHex);
  const t = hexToRgb(toHex);
  const tol2 = tolerance * tolerance * 3;
  let replacedCount = 0;
  const total = w * h * 4;

  for (let i = 0; i < total; i += 4) {
    if (out[i + 3] === 0) continue;
    const dr = out[i] - f.r;
    const dg = out[i + 1] - f.g;
    const db = out[i + 2] - f.b;
    if (dr * dr + dg * dg + db * db <= tol2) {
      out[i] = t.r;
      out[i + 1] = t.g;
      out[i + 2] = t.b;
      replacedCount++;
    }
  }
  return { data: out, replacedCount };
}

// #14 Auto-Shading Directional Ramp (optional Bayer 4x4 dithering)
const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export function applyDirectionalRampShadeRGBA(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  angleDeg = -45,
  strength = 0.45,
  useBayer = true
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src);
  const rad = (angleDeg * Math.PI) / 180;
  const lx = Math.cos(rad);
  const ly = Math.sin(rad);
  const s = Math.max(0.05, Math.min(1, strength));

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (src[idx + 3] < 20) continue;
      const nx = x / Math.max(1, w - 1) - 0.5;
      const ny = y / Math.max(1, h - 1) - 0.5;
      // Local alpha edge normal boost for sprite bevel shading
      const aL = x > 0 ? src[(y * w + (x - 1)) * 4 + 3] / 255 : 0;
      const aR = x < w - 1 ? src[(y * w + (x + 1)) * 4 + 3] / 255 : 0;
      const aU = y > 0 ? src[((y - 1) * w + x) * 4 + 3] / 255 : 0;
      const aD = y < h - 1 ? src[((y + 1) * w + x) * 4 + 3] / 255 : 0;
      const gradX = aR - aL;
      const gradY = aD - aU;
      let lit = (nx * lx + ny * ly) * 0.7 + (gradX * lx + gradY * ly) * 0.85;
      if (useBayer) {
        const thresh = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * 0.42;
        lit = lit > thresh + 0.14 ? 0.25 : lit < thresh - 0.14 ? -0.25 : 0;
      }
      const delta = lit * s * 95;
      if (delta >= 0) {
        out[idx] = clampByte(src[idx] + delta * 1.05);
        out[idx + 1] = clampByte(src[idx + 1] + delta * 0.98);
        out[idx + 2] = clampByte(src[idx + 2] + delta * 0.82);
      } else {
        out[idx] = clampByte(src[idx] + delta * 0.82);
        out[idx + 1] = clampByte(src[idx + 1] + delta * 0.92);
        out[idx + 2] = clampByte(src[idx + 2] + delta * 0.65);
      }
    }
  }
  return out;
}

// #16 Palette Auditor & Histogram
export interface PaletteAuditEntry {
  hex: string;
  count: number;
  percent: number;
}

export interface PaletteAuditResult {
  totalOpaquePixels: number;
  uniqueColors: number;
  entries: PaletteAuditEntry[];
  nearDuplicates: [string, string][];
  fitsGameBoy: boolean;
  fitsPico8: boolean;
  fitsNes: boolean;
}

export function analyzePaletteHistogram(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  maxEntries = 32
): PaletteAuditResult {
  const counts = new Map<string, number>();
  let totalOpaquePixels = 0;
  const step = w * h > 250000 ? 4 : 1;

  for (let i = 0; i < w * h; i += step) {
    const idx = i * 4;
    if (src[idx + 3] < 16) continue;
    totalOpaquePixels++;
    const hex = rgbToHex(src[idx], src[idx + 1], src[idx + 2]).toUpperCase();
    counts.set(hex, (counts.get(hex) || 0) + 1);
  }

  const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const entries: PaletteAuditEntry[] = sorted.slice(0, maxEntries).map(([hex, count]) => ({
    hex,
    count,
    percent: totalOpaquePixels > 0 ? Math.round((count / totalOpaquePixels) * 1000) / 10 : 0,
  }));

  const nearDuplicates: [string, string][] = [];
  const checkSlice = sorted.slice(0, Math.min(28, sorted.length));
  for (let i = 0; i < checkSlice.length; i++) {
    const a = hexToRgb(checkSlice[i][0]);
    for (let j = i + 1; j < checkSlice.length; j++) {
      const b = hexToRgb(checkSlice[j][0]);
      const dist = Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
      if (dist > 0 && dist < 14) {
        nearDuplicates.push([checkSlice[i][0], checkSlice[j][0]]);
        if (nearDuplicates.length >= 6) break;
      }
    }
    if (nearDuplicates.length >= 6) break;
  }

  return {
    totalOpaquePixels,
    uniqueColors: counts.size,
    entries,
    nearDuplicates,
    fitsGameBoy: counts.size <= 4,
    fitsPico8: counts.size <= 16,
    fitsNes: counts.size <= 54,
  };
}

// #24 Cyclic Layer Shift (Wrap-around seamless tiling)
export function shiftLayerWrapRGBA(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  offsetX: number,
  offsetY: number
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src.length);
  const ox = ((Math.round(offsetX) % w) + w) % w;
  const oy = ((Math.round(offsetY) % h) + h) % h;
  for (let y = 0; y < h; y++) {
    const ny = (y + oy) % h;
    for (let x = 0; x < w; x++) {
      const nx = (x + ox) % w;
      const sIdx = (y * w + x) * 4;
      const dIdx = (ny * w + nx) * 4;
      out[dIdx] = src[sIdx];
      out[dIdx + 1] = src[sIdx + 1];
      out[dIdx + 2] = src[sIdx + 2];
      out[dIdx + 3] = src[sIdx + 3];
    }
  }
  return out;
}

// #36 Gap-Closing Flood Fill
export function computeGapClosingFloodFill(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  startX: number,
  startY: number,
  tolerance = 24,
  gapSize = 2
): number[] {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sx >= w || sy < 0 || sy >= h) return [];

  const sIdx = (sy * w + sx) * 4;
  const sr = data[sIdx];
  const sg = data[sIdx + 1];
  const sb = data[sIdx + 2];
  const sa = data[sIdx + 3];
  const tol = Math.max(0, tolerance);

  // Build barrier map: pixel differs from seed beyond tolerance
  const total = w * h;
  const barrier = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const diff =
      Math.max(
        Math.abs(data[p] - sr),
        Math.abs(data[p + 1] - sg),
        Math.abs(data[p + 2] - sb),
        Math.abs(data[p + 3] - sa)
      );
    if (diff > tol) barrier[i] = 1;
  }

  // Dilate barriers by gapSize to bridge small open line-art gaps
  let closed = barrier;
  const g = Math.max(0, Math.min(4, Math.round(gapSize)));
  for (let step = 0; step < g; step++) {
    const next = new Uint8Array(closed);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (closed[i]) continue;
        if (
          (x > 0 && closed[i - 1]) ||
          (x < w - 1 && closed[i + 1]) ||
          (y > 0 && closed[i - w]) ||
          (y < h - 1 && closed[i + w])
        ) {
          next[i] = 1;
        }
      }
    }
    closed = next;
  }

  const visited = new Uint8Array(total);
  const startI = sy * w + sx;
  const stack = [startI];
  visited[startI] = 1;
  const filled: number[] = [];

  while (stack.length > 0) {
    const cur = stack.pop()!;
    filled.push(cur);
    const x = cur % w;
    const y = (cur - x) / w;
    const neighbors = [
      x > 0 ? cur - 1 : -1,
      x < w - 1 ? cur + 1 : -1,
      y > 0 ? cur - w : -1,
      y < h - 1 ? cur + w : -1,
    ];
    for (const ni of neighbors) {
      if (ni >= 0 && !visited[ni] && !closed[ni]) {
        visited[ni] = 1;
        stack.push(ni);
      }
    }
  }
  return filled;
}

// #38 Layer Align & Distribute math
export interface AlignRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export type AlignMode =
  | 'left'
  | 'centerH'
  | 'right'
  | 'top'
  | 'centerV'
  | 'bottom'
  | 'distributeH'
  | 'distributeV';

export function computeLayerAlignOffsets(
  rects: AlignRect[],
  canvasW: number,
  canvasH: number,
  mode: AlignMode
): Record<string, { dx: number; dy: number }> {
  const out: Record<string, { dx: number; dy: number }> = {};
  if (rects.length === 0) return out;

  if (mode === 'distributeH' && rects.length >= 3) {
    const sorted = [...rects].sort((a, b) => a.x - b.x);
    const first = sorted[0].x;
    const last = sorted[sorted.length - 1].x;
    const span = (last - first) / (sorted.length - 1);
    sorted.forEach((r, i) => {
      out[r.id] = { dx: Math.round(first + span * i - r.x), dy: 0 };
    });
    return out;
  }
  if (mode === 'distributeV' && rects.length >= 3) {
    const sorted = [...rects].sort((a, b) => a.y - b.y);
    const first = sorted[0].y;
    const last = sorted[sorted.length - 1].y;
    const span = (last - first) / (sorted.length - 1);
    sorted.forEach((r, i) => {
      out[r.id] = { dx: 0, dy: Math.round(first + span * i - r.y) };
    });
    return out;
  }

  for (const r of rects) {
    let dx = 0;
    let dy = 0;
    if (mode === 'left') dx = -r.x;
    else if (mode === 'centerH') dx = Math.round((canvasW - r.w) / 2 - r.x);
    else if (mode === 'right') dx = canvasW - r.w - r.x;
    else if (mode === 'top') dy = -r.y;
    else if (mode === 'centerV') dy = Math.round((canvasH - r.h) / 2 - r.y);
    else if (mode === 'bottom') dy = canvasH - r.h - r.y;
    out[r.id] = { dx, dy };
  }
  return out;
}

// #42 Advanced Sprite Sheet metadata (Godot / Unity compatible JSON)
export interface SpriteSheetMeta {
  app: string;
  image: string;
  frameWidth: number;
  frameHeight: number;
  columns: number;
  rows: number;
  padding: number;
  margin: number;
  sheetWidth: number;
  sheetHeight: number;
  frames: {
    index: number;
    durationMs: number;
    frame: { x: number; y: number; w: number; h: number };
  }[];
}

export function buildSpriteSheetMetadata(
  imageName: string,
  frameW: number,
  frameH: number,
  frameDurationsMs: number[],
  columns: number,
  padding = 0,
  margin = 0
): SpriteSheetMeta {
  const count = Math.max(1, frameDurationsMs.length);
  const cols = Math.max(1, Math.min(count, Math.round(columns)));
  const rows = Math.ceil(count / cols);
  const sheetWidth = margin * 2 + cols * frameW + Math.max(0, cols - 1) * padding;
  const sheetHeight = margin * 2 + rows * frameH + Math.max(0, rows - 1) * padding;

  const frames = frameDurationsMs.map((dur, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      index: idx,
      durationMs: Math.max(16, Math.round(dur)),
      frame: {
        x: margin + col * (frameW + padding),
        y: margin + row * (frameH + padding),
        w: frameW,
        h: frameH,
      },
    };
  });

  return {
    app: 'PixelAnim Studio v0.77',
    image: imageName,
    frameWidth: frameW,
    frameHeight: frameH,
    columns: cols,
    rows,
    padding,
    margin,
    sheetWidth,
    sheetHeight,
    frames,
  };
}

// #43 SVG Vectorization (run-length merged crisp pixel rects)
export function rasterToSvgString(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  scale = 1
): string {
  const sc = Math.max(1, scale);
  const rects: string[] = [];
  for (let y = 0; y < h; y++) {
    let x = 0;
    while (x < w) {
      const idx = (y * w + x) * 4;
      const a = src[idx + 3];
      if (a < 10) {
        x++;
        continue;
      }
      const r = src[idx];
      const g = src[idx + 1];
      const b = src[idx + 2];
      let run = 1;
      while (x + run < w) {
        const nIdx = (y * w + x + run) * 4;
        if (
          src[nIdx] === r &&
          src[nIdx + 1] === g &&
          src[nIdx + 2] === b &&
          src[nIdx + 3] === a
        ) {
          run++;
        } else {
          break;
        }
      }
      const hex = rgbToHex(r, g, b);
      const opAttr = a < 250 ? ` fill-opacity="${(a / 255).toFixed(2)}"` : '';
      rects.push(
        `<rect x="${x * sc}" y="${y * sc}" width="${run * sc}" height="${sc}" fill="${hex}"${opAttr}/>`
      );
      x += run;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w * sc} ${h * sc}" width="${w * sc}" height="${h * sc}" shape-rendering="crispEdges">${rects.join('')}</svg>`;
}

// #45 Inline Blob Web Worker offload (safe sync fallback for Node / restricted environments)
export function canUseInlineWorker(): boolean {
  return typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined';
}
