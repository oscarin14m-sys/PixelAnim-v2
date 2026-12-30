import { Point, SelectionRect, SymmetryMode } from '../types/studio';

export function getSymmetryPoints(
  x: number,
  y: number,
  width: number,
  height: number,
  mode: SymmetryMode
): Point[] {
  if (mode === 'OFF') return [{ x, y }];
  if (mode.startsWith('RAD')) {
    const n = parseInt(mode.replace('RAD', ''), 10) || 6;
    const cx = width / 2;
    const cy = height / 2;
    const dx = x - cx;
    const dy = y - cy;
    const out: Point[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n;
      out.push({
        x: cx + dx * Math.cos(a) - dy * Math.sin(a),
        y: cy + dx * Math.sin(a) + dy * Math.cos(a),
      });
    }
    return out;
  }
  const pts: Point[] = [{ x, y }];
  if (mode === 'X' || mode === 'XY') pts.push({ x: width - 1 - x, y });
  if (mode === 'Y' || mode === 'XY') pts.push({ x, y: height - 1 - y });
  if (mode === 'XY') pts.push({ x: width - 1 - x, y: height - 1 - y });
  return pts;
}

/**
 * Removes L-shaped stair-stepping pixel corners so 1px pixel art strokes remain crisp.
 * Given an ordered array of integer pixel coordinates, skips the middle pixel whenever
 * p[i-1] -> p[i] -> p[i+1] forms a right angle whose endpoints are diagonally adjacent.
 */
export function filterPixelPerfectPoints(points: Point[]): Point[] {
  if (points.length <= 2) {
    return points.map((p) => ({ x: Math.floor(p.x), y: Math.floor(p.y) }));
  }
  const deduped: Point[] = [];
  for (const raw of points) {
    const p = { x: Math.floor(raw.x), y: Math.floor(raw.y) };
    const last = deduped[deduped.length - 1];
    if (!last || last.x !== p.x || last.y !== p.y) {
      deduped.push(p);
    }
  }
  if (deduped.length <= 2) return deduped;

  const result: Point[] = [deduped[0]];
  let i = 1;
  while (i < deduped.length - 1) {
    const prev = result[result.length - 1];
    const curr = deduped[i];
    const next = deduped[i + 1];
    const isCardinal1 = Math.abs(curr.x - prev.x) + Math.abs(curr.y - prev.y) === 1;
    const isCardinal2 = Math.abs(next.x - curr.x) + Math.abs(next.y - curr.y) === 1;
    const isDiagonal = Math.abs(next.x - prev.x) === 1 && Math.abs(next.y - prev.y) === 1;
    if (isCardinal1 && isCardinal2 && isDiagonal) {
      // Skip the middle L-corner pixel
      i++;
      continue;
    }
    result.push(curr);
    i++;
  }
  result.push(deduped[deduped.length - 1]);
  return result;
}

export function bresenhamLine(x0: number, y0: number, x1: number, y1: number): Point[] {
  let ix0 = Math.floor(x0);
  let iy0 = Math.floor(y0);
  const ix1 = Math.floor(x1);
  const iy1 = Math.floor(y1);
  const pts: Point[] = [];
  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    pts.push({ x: ix0, y: iy0 });
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      ix0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      iy0 += sy;
    }
  }
  return pts;
}

export function computeContentBBox(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  alphaThreshold = 1
): SelectionRect | null {
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return {
    x: minX,
    y: minY,
    w: maxX - minX + 1,
    h: maxY - minY + 1,
  };
}

export function computeFloodFillPixels(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  sx: number,
  sy: number,
  fillR: number,
  fillG: number,
  fillB: number,
  fillA: number,
  tolerance: number
): boolean {
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return false;
  const si = (sy * w + sx) * 4;
  const tR = data[si];
  const tG = data[si + 1];
  const tB = data[si + 2];
  const tA = data[si + 3];
  if (tR === fillR && tG === fillG && tB === fillB && tA === fillA) return false;

  const stack: number[] = [sx, sy];
  const visited = new Uint8Array(w * h);
  let changed = false;

  while (stack.length > 0) {
    const cy = stack.pop()!;
    const cx = stack.pop()!;
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue;
    const p = cy * w + cx;
    if (visited[p]) continue;
    const i = p * 4;
    if (
      Math.abs(data[i] - tR) <= tolerance &&
      Math.abs(data[i + 1] - tG) <= tolerance &&
      Math.abs(data[i + 2] - tB) <= tolerance &&
      Math.abs(data[i + 3] - tA) <= tolerance
    ) {
      visited[p] = 1;
      data[i] = fillR;
      data[i + 1] = fillG;
      data[i + 2] = fillB;
      data[i + 3] = fillA;
      changed = true;
      stack.push(cx + 1, cy, cx - 1, cy, cx, cy + 1, cx, cy - 1);
    }
  }
  return changed;
}

export function computeMagicWandBBox(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  sx: number,
  sy: number,
  tolerance: number
): SelectionRect | null {
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return null;
  const si = (sy * w + sx) * 4;
  const tR = data[si];
  const tG = data[si + 1];
  const tB = data[si + 2];
  const tA = data[si + 3];
  const visited = new Uint8Array(w * h);
  const stack: number[] = [sx, sy];
  let minX = sx;
  let maxX = sx;
  let minY = sy;
  let maxY = sy;
  let count = 0;

  while (stack.length > 0 && count < w * h * 2) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const p = y * w + x;
    if (visited[p]) continue;
    const i = p * 4;
    if (
      Math.abs(data[i] - tR) <= tolerance &&
      Math.abs(data[i + 1] - tG) <= tolerance &&
      Math.abs(data[i + 2] - tB) <= tolerance &&
      Math.abs(data[i + 3] - tA) <= tolerance
    ) {
      visited[p] = 1;
      count++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
    }
  }
  return count > 0
    ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
    : null;
}

export type TouchTapAction = 'undo' | 'redo' | null;

/**
 * Classifies a completed multi-touch gesture as 2-finger Undo or 3-finger Redo
 * when fingers lifted quickly without dragging (preventing pinch/pan false positives).
 */
export function classifyMultiFingerTap(
  maxPointers: number,
  durationMs: number,
  maxTravelPx: number
): TouchTapAction {
  if (durationMs < 0 || durationMs > 320) return null;
  if (maxTravelPx > 14) return null;
  if (maxPointers === 2) return 'undo';
  if (maxPointers >= 3) return 'redo';
  return null;
}

export type GradientDitherMode = 'smooth' | 'bayer4' | 'bayer2' | 'checker';

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const BAYER_2X2 = [
  [0, 2],
  [3, 1],
];

/**
 * Generates integer pixel coordinates for a crisp midpoint ellipse outline (no antialiasing).
 */
export function midpointEllipseOutline(
  cx: number,
  cy: number,
  rxRaw: number,
  ryRaw: number
): Point[] {
  const icx = Math.round(cx);
  const icy = Math.round(cy);
  const rx = Math.max(0, Math.round(Math.abs(rxRaw)));
  const ry = Math.max(0, Math.round(Math.abs(ryRaw)));
  if (rx === 0 && ry === 0) return [{ x: icx, y: icy }];
  if (rx === 0) return bresenhamLine(icx, icy - ry, icx, icy + ry);
  if (ry === 0) return bresenhamLine(icx - rx, icy, icx + rx, icy);

  const seen = new Set<string>();
  const out: Point[] = [];
  const push = (x: number, y: number) => {
    const key = `${x},${y}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ x, y });
    }
  };
  const plot4 = (x: number, y: number) => {
    push(icx + x, icy + y);
    push(icx - x, icy + y);
    push(icx + x, icy - y);
    push(icx - x, icy - y);
  };

  let x = 0;
  let y = ry;
  const rx2 = rx * rx;
  const ry2 = ry * ry;
  let dx = 2 * ry2 * x;
  let dy = 2 * rx2 * y;

  // Region 1
  let d1 = ry2 - rx2 * ry + 0.25 * rx2;
  while (dx < dy) {
    plot4(x, y);
    if (d1 < 0) {
      x++;
      dx += 2 * ry2;
      d1 += dx + ry2;
    } else {
      x++;
      y--;
      dx += 2 * ry2;
      dy -= 2 * rx2;
      d1 += dx - dy + ry2;
    }
  }

  // Region 2
  let d2 = ry2 * (x + 0.5) * (x + 0.5) + rx2 * (y - 1) * (y - 1) - rx2 * ry2;
  while (y >= 0) {
    plot4(x, y);
    if (d2 > 0) {
      y--;
      dy -= 2 * rx2;
      d2 += rx2 - dy;
    } else {
      y--;
      x++;
      dx += 2 * ry2;
      dy -= 2 * rx2;
      d2 += dx - dy + rx2;
    }
  }
  return out;
}

/**
 * Generates integer pixel coordinates for a crisp axis-aligned rectangle (outline or filled).
 */
export function rasterizePixelRect(
  x0Raw: number,
  y0Raw: number,
  x1Raw: number,
  y1Raw: number,
  filled: boolean
): Point[] {
  const x0 = Math.floor(Math.min(x0Raw, x1Raw));
  const y0 = Math.floor(Math.min(y0Raw, y1Raw));
  const x1 = Math.floor(Math.max(x0Raw, x1Raw));
  const y1 = Math.floor(Math.max(y0Raw, y1Raw));
  const out: Point[] = [];
  if (filled) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) out.push({ x, y });
    }
    return out;
  }
  for (let x = x0; x <= x1; x++) {
    out.push({ x, y: y0 });
    if (y1 !== y0) out.push({ x, y: y1 });
  }
  for (let y = y0 + 1; y < y1; y++) {
    out.push({ x: x0, y });
    if (x1 !== x0) out.push({ x: x1, y });
  }
  return out;
}

/**
 * Adds a 1px crisp 4-neighbor outline around all visible pixels in an RGBA buffer.
 * Mutates `data` in place and returns how many outline pixels were added.
 */
export function applyPixelOutline(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  r: number,
  g: number,
  b: number,
  a = 255,
  alphaThreshold = 20
): number {
  const toOutline: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (data[idx + 3] > alphaThreshold) continue;
      const hasOpaqueNeighbor =
        (x > 0 && data[(y * w + (x - 1)) * 4 + 3] > alphaThreshold) ||
        (x < w - 1 && data[(y * w + (x + 1)) * 4 + 3] > alphaThreshold) ||
        (y > 0 && data[((y - 1) * w + x) * 4 + 3] > alphaThreshold) ||
        (y < h - 1 && data[((y + 1) * w + x) * 4 + 3] > alphaThreshold);
      if (hasOpaqueNeighbor) toOutline.push(idx);
    }
  }
  for (const idx of toOutline) {
    data[idx] = r;
    data[idx + 1] = g;
    data[idx + 2] = b;
    data[idx + 3] = a;
  }
  return toOutline.length;
}

/**
 * Fills an RGBA buffer with a linear gradient between two RGB colors using ordered pixel dithering.
 */
export function renderDitheredGradientBuffer(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  c1: { r: number; g: number; b: number },
  c2: { r: number; g: number; b: number },
  pattern: Exclude<GradientDitherMode, 'smooth'>,
  alpha = 255
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const lenSq = dx * dx + dy * dy;
  const safeLenSq = lenSq < 1e-4 ? 1 : lenSq;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let t = ((x - x0) * dx + (y - y0) * dy) / safeLenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;

      let threshold = 0.5;
      if (pattern === 'bayer4') {
        threshold = (BAYER_4X4[y & 3][x & 3] + 0.5) / 16;
      } else if (pattern === 'bayer2') {
        threshold = (BAYER_2X2[y & 1][x & 1] + 0.5) / 4;
      } else {
        // 50% retro checkerboard transition band
        const band = (x + y) & 1;
        threshold = t < 0.25 ? 1 : t > 0.75 ? 0 : band === 0 ? 0.32 : 0.68;
      }

      const col = t >= threshold ? c2 : c1;
      const idx = (y * w + x) * 4;
      data[idx] = col.r;
      data[idx + 1] = col.g;
      data[idx + 2] = col.b;
      data[idx + 3] = alpha;
    }
  }
}


