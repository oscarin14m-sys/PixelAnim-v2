import { RenderMode } from '../types/studio';

export const MIN_CANVAS_DIM = 1;
export const MAX_PIXEL_ART_DIM = 100_000; // 100K px
export const MAX_HD_DIM = 100_000; // 100K px (safely backed by MAX_WORKING_BUFFER_DIM)
export const MAX_WORKING_BUFFER_DIM = 2048;

export function clampCanvasDim(value: number, mode: RenderMode): number {
  const max = mode === 'pixel' ? MAX_PIXEL_ART_DIM : MAX_HD_DIM;
  if (!Number.isFinite(value) || Number.isNaN(value)) return mode === 'pixel' ? 32 : 1080;
  return Math.max(MIN_CANVAS_DIM, Math.min(max, Math.round(value)));
}

/**
 * Computes browser-safe working buffer dimensions while preserving exact aspect ratio.
 * Allows logical Pixel Art dimensions from 1 px up to 100,000 px (100K) without
 * exceeding GPU / browser canvas allocation limits.
 */
export function computeSafeWorkingDimensions(
  origW: number,
  origH: number,
  mode: RenderMode,
  maxBuffer = MAX_WORKING_BUFFER_DIM
): { width: number; height: number; scaleFactor: number } {
  const cleanW = clampCanvasDim(origW, mode);
  const cleanH = clampCanvasDim(origH, mode);

  if (cleanW <= maxBuffer && cleanH <= maxBuffer) {
    return { width: cleanW, height: cleanH, scaleFactor: 1 };
  }

  const ratio = Math.min(maxBuffer / cleanW, maxBuffer / cleanH);
  const width = Math.max(1, Math.round(cleanW * ratio));
  const height = Math.max(1, Math.round(cleanH * ratio));
  return {
    width,
    height,
    scaleFactor: cleanW / width,
  };
}

/**
 * Converts a buffer pixel coordinate to logical (1..100K) canvas coordinate.
 */
export function bufferToLogicalCoord(
  bufX: number,
  bufY: number,
  bufW: number,
  bufH: number,
  origW: number,
  origH: number
): { x: number; y: number } {
  const lx = Math.floor((bufX / Math.max(1, bufW)) * Math.max(1, origW));
  const ly = Math.floor((bufY / Math.max(1, bufH)) * Math.max(1, origH));
  return {
    x: Math.max(0, Math.min(Math.max(0, origW - 1), lx)),
    y: Math.max(0, Math.min(Math.max(0, origH - 1), ly)),
  };
}

/**
 * Converts a logical brush/stroke size (in 1..origW/origH canvas coordinates)
 * into working-buffer pixel units so e.g. a 10,000px brush covers exactly 10%
 * of a 100,000px canvas even when the working buffer is capped at 2,048px.
 */
export function logicalToBufferSize(
  logicalSize: number,
  origW: number,
  bufW: number,
  origH?: number,
  bufH?: number
): number {
  const safeLogical = Number.isFinite(logicalSize) ? Math.max(0.01, logicalSize) : 1;
  const sx = origW > 0 && bufW > 0 ? bufW / origW : 1;
  const sy = origH && origH > 0 && bufH && bufH > 0 ? bufH / origH : sx;
  return safeLogical * Math.min(sx, sy);
}

/**
 * Formats large dimensions compactly (e.g. 100000 -> "100K", 10240 -> "10.2K", 32 -> "32").
 */
export function formatDimCompact(n: number): string {
  if (n >= 1000) {
    const k = n / 1000;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
  }
  return String(n);
}

export function formatDimensionsPair(origW: number, origH: number): string {
  return `${formatDimCompact(origW)}×${formatDimCompact(origH)}`;
}
