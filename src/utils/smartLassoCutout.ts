import { Point, RenderMode } from '../types/studio';

export interface SmartCutoutResult {
  croppedRgba: Uint8ClampedArray;
  bbox: { x: number; y: number; w: number; h: number };
  contourPts: Point[];
  trimmedByAutoFit: boolean;
  autoModeUsed: 'alpha-fit' | 'bg-edge-snap' | 'exact';
  pixelCount: number;
}

export interface SmartCutoutOptions {
  smartAutoFit?: boolean;
  alphaThreshold?: number;
  bgTolerance?: number;
}

export function isPointInPolygon(px: number, py: number, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Pure RGBA smart lasso extraction:
 * - Masks pixels inside the user's freehand polygon.
 * - When `smartAutoFit` is ON:
 *   1) If the selected region contains transparent margins (alpha drawing), automatically
 *      trims empty margins and filters tiny disconnected stray overshoot specks (< 6% of largest shape).
 *   2) If the selected region is 100% opaque (flattened canvas/background), samples the perimeter
 *      border color inside the polygon and flood-strips uniform overshot background right up to
 *      the drawn object's edge (e.g. circling a shape and going past its outline).
 * - Computes a crisp outer boundary contour polygon (`contourPts`) hugging the fitted result.
 */
export function computeSmartCutoutFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  polygonPts: Point[],
  opts?: SmartCutoutOptions
): SmartCutoutResult | null {
  if (width <= 0 || height <= 0 || polygonPts.length < 3) return null;

  const smartAutoFit = opts?.smartAutoFit !== false;
  const alphaThresh = opts?.alphaThreshold ?? 12;
  const bgTol = opts?.bgTolerance ?? 44;

  let pMinX = width;
  let pMinY = height;
  let pMaxX = -1;
  let pMaxY = -1;
  for (const p of polygonPts) {
    if (p.x < pMinX) pMinX = p.x;
    if (p.y < pMinY) pMinY = p.y;
    if (p.x > pMaxX) pMaxX = p.x;
    if (p.y > pMaxY) pMaxY = p.y;
  }

  const rx0 = Math.max(0, Math.floor(pMinX));
  const ry0 = Math.max(0, Math.floor(pMinY));
  const rx1 = Math.min(width - 1, Math.ceil(pMaxX));
  const ry1 = Math.min(height - 1, Math.ceil(pMaxY));
  const rw = rx1 - rx0 + 1;
  const rh = ry1 - ry0 + 1;
  if (rw <= 0 || rh <= 0) return null;

  const mask = new Uint8Array(rw * rh);
  let insideCount = 0;
  let opaqueCount = 0;

  for (let ly = 0; ly < rh; ly++) {
    const gy = ry0 + ly;
    for (let lx = 0; lx < rw; lx++) {
      const gx = rx0 + lx;
      if (isPointInPolygon(gx + 0.5, gy + 0.5, polygonPts)) {
        const mIdx = ly * rw + lx;
        insideCount++;
        const a = rgba[(gy * width + gx) * 4 + 3];
        if (a > alphaThresh) {
          mask[mIdx] = 1;
          opaqueCount++;
        } else {
          // 2 = inside polygon but transparent
          mask[mIdx] = 2;
        }
      }
    }
  }

  if (opaqueCount === 0) return null;

  let autoModeUsed: SmartCutoutResult['autoModeUsed'] = smartAutoFit ? 'alpha-fit' : 'exact';
  let trimmedByAutoFit = insideCount > opaqueCount;

  if (smartAutoFit) {
    // Check if inside polygon is overwhelmingly opaque (flattened layer with background overshoot)
    const opaqueRatio = opaqueCount / Math.max(1, insideCount);
    if (opaqueRatio > 0.94 && rw >= 6 && rh >= 6) {
      // Find polygon border pixels (mask===1 that touch mask===0 or roi edge)
      const borderIndices: number[] = [];
      for (let ly = 0; ly < rh; ly++) {
        for (let lx = 0; lx < rw; lx++) {
          const i = ly * rw + lx;
          if (mask[i] !== 1) continue;
          const touchesOut =
            lx === 0 ||
            lx === rw - 1 ||
            ly === 0 ||
            ly === rh - 1 ||
            mask[i - 1] === 0 ||
            mask[i + 1] === 0 ||
            mask[i - rw] === 0 ||
            mask[i + rw] === 0;
          if (touchesOut) borderIndices.push(i);
        }
      }

      if (borderIndices.length > 0) {
        // Compute median/average border color
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        for (const bi of borderIndices) {
          const lx = bi % rw;
          const ly = (bi - lx) / rw;
          const pIdx = ((ry0 + ly) * width + (rx0 + lx)) * 4;
          sumR += rgba[pIdx];
          sumG += rgba[pIdx + 1];
          sumB += rgba[pIdx + 2];
        }
        const bgR = sumR / borderIndices.length;
        const bgG = sumG / borderIndices.length;
        const bgB = sumB / borderIndices.length;

        // Check how many border pixels agree with this background color AND if distinct interior exists
        let borderAgree = 0;
        for (const bi of borderIndices) {
          const lx = bi % rw;
          const ly = (bi - lx) / rw;
          const pIdx = ((ry0 + ly) * width + (rx0 + lx)) * 4;
          if (colorDist(rgba[pIdx], rgba[pIdx + 1], rgba[pIdx + 2], bgR, bgG, bgB) <= bgTol) {
            borderAgree++;
          }
        }

        let distinctInterior = 0;
        for (let i = 0; i < rw * rh; i++) {
          if (mask[i] !== 1) continue;
          const lx = i % rw;
          const ly = (i - lx) / rw;
          const pIdx = ((ry0 + ly) * width + (rx0 + lx)) * 4;
          if (colorDist(rgba[pIdx], rgba[pIdx + 1], rgba[pIdx + 2], bgR, bgG, bgB) > bgTol * 1.15) {
            distinctInterior++;
          }
        }

        // Strip contiguous background from polygon perimeter inward when there's a clear foreground object
        if (
          borderAgree / borderIndices.length >= 0.55 &&
          distinctInterior >= Math.max(8, Math.round(opaqueCount * 0.03))
        ) {
          const visited = new Uint8Array(rw * rh);
          const queue: number[] = [];
          for (const bi of borderIndices) {
            const lx = bi % rw;
            const ly = (bi - lx) / rw;
            const pIdx = ((ry0 + ly) * width + (rx0 + lx)) * 4;
            if (colorDist(rgba[pIdx], rgba[pIdx + 1], rgba[pIdx + 2], bgR, bgG, bgB) <= bgTol) {
              visited[bi] = 1;
              queue.push(bi);
            }
          }

          let head = 0;
          let stripped = 0;
          while (head < queue.length) {
            const cur = queue[head++];
            mask[cur] = 2; // mark as trimmed transparent
            stripped++;
            const lx = cur % rw;
            const ly = (cur - lx) / rw;
            const neighbors = [
              lx > 0 ? cur - 1 : -1,
              lx < rw - 1 ? cur + 1 : -1,
              ly > 0 ? cur - rw : -1,
              ly < rh - 1 ? cur + rw : -1,
            ];
            for (const nb of neighbors) {
              if (nb < 0 || visited[nb] || mask[nb] !== 1) continue;
              const nlx = nb % rw;
              const nly = (nb - nlx) / rw;
              const nIdx = ((ry0 + nly) * width + (rx0 + nlx)) * 4;
              if (colorDist(rgba[nIdx], rgba[nIdx + 1], rgba[nIdx + 2], bgR, bgG, bgB) <= bgTol) {
                visited[nb] = 1;
                queue.push(nb);
              }
            }
          }

          if (stripped > 0 && opaqueCount - stripped > 0) {
            autoModeUsed = 'bg-edge-snap';
            trimmedByAutoFit = true;
          } else {
            // Rollback if everything got stripped
            for (let i = 0; i < visited.length; i++) {
              if (visited[i]) mask[i] = 1;
            }
          }
        }
      }
    }

    // Connected-component filtering to eliminate tiny stray overshoot specks (< 6% of largest component)
    const compId = new Int32Array(rw * rh);
    const compSizes: number[] = [0];
    let nextComp = 1;
    const bfsQ: number[] = [];

    for (let i = 0; i < rw * rh; i++) {
      if (mask[i] !== 1 || compId[i] !== 0) continue;
      const cid = nextComp++;
      let count = 0;
      compId[i] = cid;
      bfsQ.length = 0;
      bfsQ.push(i);
      let qh = 0;
      while (qh < bfsQ.length) {
        const cur = bfsQ[qh++];
        count++;
        const lx = cur % rw;
        const ly = (cur - lx) / rw;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = lx + dx;
            const ny = ly + dy;
            if (nx < 0 || ny < 0 || nx >= rw || ny >= rh) continue;
            const ni = ny * rw + nx;
            if (mask[ni] === 1 && compId[ni] === 0) {
              compId[ni] = cid;
              bfsQ.push(ni);
            }
          }
        }
      }
      compSizes.push(count);
    }

    if (compSizes.length > 2) {
      let maxCompSize = 0;
      for (let c = 1; c < compSizes.length; c++) {
        if (compSizes[c] > maxCompSize) maxCompSize = compSizes[c];
      }
      const minKeep = Math.max(4, Math.floor(maxCompSize * 0.05));
      for (let i = 0; i < rw * rh; i++) {
        if (mask[i] === 1 && compSizes[compId[i]] < minKeep) {
          mask[i] = 2;
          trimmedByAutoFit = true;
        }
      }
    }
  }

  // Tight bounding box of surviving mask === 1 pixels
  let minX = rw;
  let minY = rh;
  let maxX = -1;
  let maxY = -1;
  let finalPixels = 0;
  for (let ly = 0; ly < rh; ly++) {
    for (let lx = 0; lx < rw; lx++) {
      if (mask[ly * rw + lx] === 1) {
        if (lx < minX) minX = lx;
        if (ly < minY) minY = ly;
        if (lx > maxX) maxX = lx;
        if (ly > maxY) maxY = ly;
        finalPixels++;
      }
    }
  }

  if (finalPixels === 0 || maxX < minX || maxY < minY) return null;

  const outW = maxX - minX + 1;
  const outH = maxY - minY + 1;
  const croppedRgba = new Uint8ClampedArray(outW * outH * 4);

  for (let oy = 0; oy < outH; oy++) {
    const ly = minY + oy;
    const gy = ry0 + ly;
    for (let ox = 0; ox < outW; ox++) {
      const lx = minX + ox;
      if (mask[ly * rw + lx] !== 1) continue;
      const gx = rx0 + lx;
      const srcIdx = (gy * width + gx) * 4;
      const dstIdx = (oy * outW + ox) * 4;
      croppedRgba[dstIdx] = rgba[srcIdx];
      croppedRgba[dstIdx + 1] = rgba[srcIdx + 1];
      croppedRgba[dstIdx + 2] = rgba[srcIdx + 2];
      croppedRgba[dstIdx + 3] = rgba[srcIdx + 3];
    }
  }

  // Compute radial boundary contour points around the fitted shape for crisp visual feedback
  const contourPts: Point[] = [];
  if (smartAutoFit) {
    const cx = minX + outW / 2;
    const cy = minY + outH / 2;
    const sectors = 48;
    for (let s = 0; s < sectors; s++) {
      const ang = (s / sectors) * Math.PI * 2;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const maxR = Math.hypot(outW, outH) * 0.65;
      let hitX = -1;
      let hitY = -1;
      for (let r = maxR; r >= 0; r -= 0.75) {
        const lx = Math.round(cx + dx * r);
        const ly = Math.round(cy + dy * r);
        if (lx >= minX && lx <= maxX && ly >= minY && ly <= maxY) {
          if (mask[ly * rw + lx] === 1) {
            hitX = rx0 + lx + 0.5;
            hitY = ry0 + ly + 0.5;
            break;
          }
        }
      }
      if (hitX >= 0) {
        contourPts.push({ x: hitX, y: hitY });
      }
    }
  } else {
    contourPts.push(...polygonPts);
  }

  if (
    rx0 + minX > pMinX + 1 ||
    ry0 + minY > pMinY + 1 ||
    rx0 + maxX < pMaxX - 1 ||
    ry0 + maxY < pMaxY - 1
  ) {
    trimmedByAutoFit = true;
  }

  return {
    croppedRgba,
    bbox: { x: rx0 + minX, y: ry0 + minY, w: outW, h: outH },
    contourPts,
    trimmedByAutoFit,
    autoModeUsed,
    pixelCount: finalPixels,
  };
}

/**
 * Extracts a Smart Cutout directly from an HTMLCanvasElement.
 */
export function extractCanvasCutout(
  sourceCanvas: HTMLCanvasElement,
  polygonPts: Point[],
  opts?: SmartCutoutOptions
): {
  canvas: HTMLCanvasElement;
  dataUrl: string;
  bbox: { x: number; y: number; w: number; h: number };
  contourPts: Point[];
  trimmedByAutoFit: boolean;
  autoModeUsed: SmartCutoutResult['autoModeUsed'];
  pixelCount: number;
} | null {
  const ctx = sourceCanvas.getContext('2d');
  if (!ctx) return null;
  const img = ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
  const res = computeSmartCutoutFromRgba(
    img.data,
    sourceCanvas.width,
    sourceCanvas.height,
    polygonPts,
    opts
  );
  if (!res) return null;

  const out = document.createElement('canvas');
  out.width = res.bbox.w;
  out.height = res.bbox.h;
  const octx = out.getContext('2d')!;
  const outImg = octx.createImageData(res.bbox.w, res.bbox.h);
  outImg.data.set(res.croppedRgba);
  octx.putImageData(outImg, 0, 0);

  return {
    canvas: out,
    dataUrl: out.toDataURL('image/png'),
    bbox: res.bbox,
    contourPts: res.contourPts,
    trimmedByAutoFit: res.trimmedByAutoFit,
    autoModeUsed: res.autoModeUsed,
    pixelCount: res.pixelCount,
  };
}

/**
 * Places an extracted cutout cleanly centered inside a Keyframe target layer canvas
 * (preserving sharp Pixel Art scaling when source or target uses pixel renderMode).
 */
export function renderCutoutCenteredForTarget(
  cutoutCanvas: HTMLCanvasElement,
  targetWidth: number,
  targetHeight: number,
  sourceRenderMode: RenderMode,
  targetRenderMode: RenderMode
): string {
  const dst = document.createElement('canvas');
  dst.width = Math.max(1, targetWidth);
  dst.height = Math.max(1, targetHeight);
  const ctx = dst.getContext('2d')!;

  const crispPixel = sourceRenderMode === 'pixel' || targetRenderMode === 'pixel';
  ctx.imageSmoothingEnabled = !crispPixel;

  const sw = Math.max(1, cutoutCanvas.width);
  const sh = Math.max(1, cutoutCanvas.height);

  // Scale cleanly so tiny 16x16/32x32 sprites are nicely visible on HD stages and huge drawings fit comfortably
  let scale = Math.min((targetWidth * 0.6) / sw, (targetHeight * 0.6) / sh);
  if (crispPixel && scale > 1) {
    scale = Math.max(1, Math.floor(scale));
  } else if (!crispPixel && scale > 2.5) {
    scale = 2.5;
  }

  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));
  const dx = Math.round((targetWidth - dw) / 2);
  const dy = Math.round((targetHeight - dh) / 2);

  ctx.drawImage(cutoutCanvas, dx, dy, dw, dh);
  return dst.toDataURL('image/png');
}
