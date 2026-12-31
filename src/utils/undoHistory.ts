/**
 * Lossless, byte-budgeted Undo/Redo patch helpers for PixelAnim Studio.
 *
 * Compares before/after pixel buffers to keep ONLY the tight changed bounding
 * rectangle in RAM (zero visual loss, bit-for-bit identical undo/redo) and
 * enforces a total memory budget across undo + redo stacks.
 */

export interface UndoEntry {
  layerId: string;
  /** Tight bounding box origin & dimensions inside the layer canvas */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Exact RGBA bytes for the [x..x+w, y..y+h] region (full canvas until compacted) */
  img: ImageData;
  /** Cached byte size (`img.data.byteLength`) for O(1) memory accounting */
  bytes: number;
  /** Whether `img` has already been compacted down to the dirty bbox */
  compacted: boolean;
  label: string;
}

export interface DirtyRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const DEFAULT_UNDO_MAX_STEPS = 45;
export const DESKTOP_UNDO_MAX_BYTES = 96 * 1024 * 1024; // 96 MB
export const MOBILE_UNDO_MAX_BYTES = 48 * 1024 * 1024; // 48 MB

/** Picks a safe RAM budget based on device memory hints and viewport width. */
export function getUndoMaxBytes(): number {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') {
    return DESKTOP_UNDO_MAX_BYTES;
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4) {
    return MOBILE_UNDO_MAX_BYTES;
  }
  if (window.innerWidth < 768) {
    return MOBILE_UNDO_MAX_BYTES;
  }
  return DESKTOP_UNDO_MAX_BYTES;
}

/** Creates a full-layer UndoEntry (ready to be compacted on the next change or undo). */
export function createFullUndoEntry(layerId: string, img: ImageData, label: string): UndoEntry {
  return {
    layerId,
    x: 0,
    y: 0,
    w: img.width,
    h: img.height,
    img,
    bytes: img.data.byteLength,
    compacted: false,
    label,
  };
}

/** Finds the tightest bounding box where two equal-sized RGBA buffers differ, or null if identical. */
export function findDirtyRect(before: ImageData, after: ImageData): DirtyRect | null {
  const w = before.width;
  const h = before.height;
  if (w !== after.width || h !== after.height || w <= 0 || h <= 0) {
    return { x: 0, y: 0, w, h };
  }

  // Fast 32-bit word comparison (4x fewer iterations than byte-by-byte)
  const a = new Uint32Array(
    before.data.buffer,
    before.data.byteOffset,
    before.data.byteLength >>> 2
  );
  const b = new Uint32Array(
    after.data.buffer,
    after.data.byteOffset,
    after.data.byteLength >>> 2
  );

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    const rowStart = y * w;
    for (let x = 0; x < w; x++) {
      const idx = rowStart + x;
      if (a[idx] !== b[idx]) {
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

/** Crops an ImageData buffer to a sub-rectangle cleanly (works in Node tests & browsers). */
export function extractImageDataRegion(src: ImageData, rect: DirtyRect): ImageData {
  const { x, y, w, h } = rect;
  const outBytes = new Uint8ClampedArray(w * h * 4);
  const srcBytes = src.data;
  const rowBytes = w * 4;
  const srcStride = src.width * 4;

  for (let row = 0; row < h; row++) {
    const sOff = (y + row) * srcStride + x * 4;
    outBytes.set(srcBytes.subarray(sOff, sOff + rowBytes), row * rowBytes);
  }

  if (typeof ImageData !== 'undefined') {
    return new ImageData(outBytes, w, h);
  }
  return { data: outBytes, width: w, height: h, colorSpace: 'srgb' } as ImageData;
}

/**
 * Compacts an UndoEntry down to ONLY the changed bounding box between its `before`
 * snapshot and `afterImg`. Returns the compacted entry (or `null` if nothing changed).
 * If the dirty rect covers >82% of the layer, keeps the original buffer to avoid extra copy.
 */
export function compactUndoEntry(entry: UndoEntry, afterImg: ImageData): UndoEntry | null {
  if (entry.compacted) return entry;
  if (entry.img.width !== afterImg.width || entry.img.height !== afterImg.height) {
    return { ...entry, compacted: true };
  }
  const rect = findDirtyRect(entry.img, afterImg);
  if (!rect) return null;

  const fullArea = entry.img.width * entry.img.height;
  const dirtyArea = rect.w * rect.h;
  if (dirtyArea >= fullArea * 0.82) {
    return { ...entry, compacted: true };
  }

  const patch = extractImageDataRegion(entry.img, rect);
  return {
    layerId: entry.layerId,
    x: rect.x,
    y: rect.y,
    w: rect.w,
    h: rect.h,
    img: patch,
    bytes: patch.data.byteLength,
    compacted: true,
    label: entry.label,
  };
}

/** Returns total RGBA bytes held across one or more undo/redo stacks. */
export function computeStacksBytes(undo: UndoEntry[], redo: UndoEntry[]): number {
  let total = 0;
  for (let i = 0; i < undo.length; i++) total += undo[i].bytes;
  for (let i = 0; i < redo.length; i++) total += redo[i].bytes;
  return total;
}

/**
 * Enforces both step count limit and total RAM byte budget across undo + redo stacks.
 * Always keeps at least the most recent undo entry so the last action can always be undone.
 */
export function trimUndoStacks(
  undo: UndoEntry[],
  redo: UndoEntry[],
  maxSteps = DEFAULT_UNDO_MAX_STEPS,
  maxBytes = getUndoMaxBytes()
): void {
  while (undo.length > maxSteps) {
    undo.shift();
  }
  let total = computeStacksBytes(undo, redo);
  while (total > maxBytes && redo.length > 0) {
    const removed = redo.shift()!;
    total -= removed.bytes;
  }
  while (total > maxBytes && undo.length > 1) {
    const removed = undo.shift()!;
    total -= removed.bytes;
  }
}

/** Releases the backing pixel/GPU buffer of a detached HTMLCanvasElement immediately. */
export function releaseCanvasBuffer(cv: HTMLCanvasElement | null | undefined): void {
  if (!cv) return;
  try {
    cv.width = 0;
    cv.height = 0;
  } catch {
    // Ignore in non-DOM test environments
  }
}
