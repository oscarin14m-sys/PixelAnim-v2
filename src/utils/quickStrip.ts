/**
 * Pure non-linear mapping helpers for the vertical floating Quick Brush Strip
 * (top bar: stroke size, middle circle: color, bottom bar: stroke opacity/intensity).
 */

export const QUICK_STRIP_MIN_SIZE = 1;
export const QUICK_STRIP_MAX_SIZE = 10000;

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function clampBrushSize(value: number, maxSize = QUICK_STRIP_MAX_SIZE): number {
  const safeMax = Math.max(QUICK_STRIP_MIN_SIZE, Math.round(maxSize));
  if (!Number.isFinite(value)) return QUICK_STRIP_MIN_SIZE;
  return Math.max(QUICK_STRIP_MIN_SIZE, Math.min(safeMax, Math.round(value)));
}

/**
 * Adaptive brush size step so small sizes adjust by 1..2 px while large sizes jump smoothly up to 10,000 px.
 */
export function stepBrushSize(
  current: number,
  direction: 1 | -1,
  maxSize = QUICK_STRIP_MAX_SIZE
): number {
  const s = clampBrushSize(current, maxSize);
  let step = 1;
  if (direction > 0) {
    if (s < 4) step = 1;
    else if (s < 20) step = 2;
    else if (s < 100) step = 10;
    else if (s < 500) step = 50;
    else if (s < 2000) step = 200;
    else step = 500;
  } else {
    if (s <= 4) step = 1;
    else if (s <= 20) step = 2;
    else if (s <= 100) step = 10;
    else if (s <= 500) step = 50;
    else if (s <= 2000) step = 200;
    else step = 500;
  }
  return clampBrushSize(s + direction * step, maxSize);
}

/**
 * Maps normalized vertical progress `t` in [0, 1] (0 = bottom, 1 = top) to brush size [1, maxSize].
 * Uses a logarithmic curve for large ranges (>256) so 1..100 px stays highly precise while reaching 10,000 px.
 */
export function stripProgressToSize(t: number, maxSize = QUICK_STRIP_MAX_SIZE): number {
  const safeMax = Math.max(QUICK_STRIP_MIN_SIZE, Math.round(maxSize));
  const clamped = clamp01(t);
  if (safeMax > 256) {
    const val = QUICK_STRIP_MIN_SIZE * Math.pow(safeMax / QUICK_STRIP_MIN_SIZE, clamped);
    return clampBrushSize(val, safeMax);
  }
  return clampBrushSize(
    QUICK_STRIP_MIN_SIZE + (safeMax - QUICK_STRIP_MIN_SIZE) * clamped * clamped,
    safeMax
  );
}

/**
 * Inverse of `stripProgressToSize`: maps brush size [1, maxSize] back to vertical progress [0, 1].
 */
export function sizeToStripProgress(size: number, maxSize = QUICK_STRIP_MAX_SIZE): number {
  const safeMax = Math.max(QUICK_STRIP_MIN_SIZE, Math.round(maxSize));
  if (safeMax === QUICK_STRIP_MIN_SIZE) return 0;
  const clamped = clampBrushSize(size, safeMax);
  if (safeMax > 256) {
    return clamp01(Math.log(clamped / QUICK_STRIP_MIN_SIZE) / Math.log(safeMax / QUICK_STRIP_MIN_SIZE));
  }
  return Math.sqrt((clamped - QUICK_STRIP_MIN_SIZE) / (safeMax - QUICK_STRIP_MIN_SIZE));
}

/**
 * Maps normalized vertical progress `t` in [0, 1] to brush opacity [0.01, 1].
 */
export function stripProgressToOpacity(t: number): number {
  const pct = Math.max(1, Math.min(100, Math.round(clamp01(t) * 100)));
  return pct / 100;
}

/**
 * Maps brush opacity [0.01, 1] back to vertical progress [0, 1].
 */
export function opacityToStripProgress(opacity: number): number {
  const pct = Math.max(1, Math.min(100, Math.round(clamp01(opacity) * 100)));
  return pct / 100;
}

/**
 * Computes normalized vertical progress [0, 1] from a pointer clientY inside a bounding box
 * where top = 1 and bottom = 0.
 */
export function pointerYToVerticalProgress(clientY: number, rectTop: number, rectHeight: number): number {
  if (rectHeight <= 0) return 0;
  return clamp01(1 - (clientY - rectTop) / rectHeight);
}
