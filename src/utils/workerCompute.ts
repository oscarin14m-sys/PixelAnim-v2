/**
 * Inline Blob Web Worker compute helper.
 * Works identically inside dev server, PWA, Tauri desktop/Android, and the
 * single-file standalone HTML build (zero external worker files required).
 * Falls back cleanly to synchronous execution when Web Workers are unavailable.
 */

export type WorkerFilterOp = 'grayscale' | 'invert' | 'brightnessContrast';

export interface WorkerFilterParams {
  brightness?: number; // -100..100
  contrast?: number;   // -100..100
}

export function applyPixelFilterSync(
  rgba: Uint8ClampedArray,
  op: WorkerFilterOp,
  params: WorkerFilterParams = {}
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  const bright = (params.brightness ?? 0) * 2.55;
  const c = params.contrast ?? 0;
  const factor = (259 * (c + 255)) / (255 * (259 - c));

  for (let i = 0; i < out.length; i += 4) {
    if (out[i + 3] === 0) continue;
    let r = out[i];
    let g = out[i + 1];
    let b = out[i + 2];

    if (op === 'grayscale') {
      const lum = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
      r = g = b = lum;
    } else if (op === 'invert') {
      r = 255 - r;
      g = 255 - g;
      b = 255 - b;
    } else if (op === 'brightnessContrast') {
      r = Math.max(0, Math.min(255, Math.round(factor * (r + bright - 128) + 128)));
      g = Math.max(0, Math.min(255, Math.round(factor * (g + bright - 128) + 128)));
      b = Math.max(0, Math.min(255, Math.round(factor * (b + bright - 128) + 128)));
    }

    out[i] = r;
    out[i + 1] = g;
    out[i + 2] = b;
  }
  return out;
}

const WORKER_SCRIPT = `
self.onmessage = function(ev) {
  var msg = ev.data;
  var out = new Uint8ClampedArray(msg.buffer);
  var op = msg.op;
  var params = msg.params || {};
  var bright = (params.brightness || 0) * 2.55;
  var c = params.contrast || 0;
  var factor = (259 * (c + 255)) / (255 * (259 - c));

  for (var i = 0; i < out.length; i += 4) {
    if (out[i + 3] === 0) continue;
    var r = out[i], g = out[i + 1], b = out[i + 2];
    if (op === 'grayscale') {
      var lum = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
      r = g = b = lum;
    } else if (op === 'invert') {
      r = 255 - r; g = 255 - g; b = 255 - b;
    } else if (op === 'brightnessContrast') {
      r = Math.max(0, Math.min(255, Math.round(factor * (r + bright - 128) + 128)));
      g = Math.max(0, Math.min(255, Math.round(factor * (g + bright - 128) + 128)));
      b = Math.max(0, Math.min(255, Math.round(factor * (b + bright - 128) + 128)));
    }
    out[i] = r; out[i + 1] = g; out[i + 2] = b;
  }
  self.postMessage({ buffer: out.buffer }, [out.buffer]);
};
`;

export async function runPixelFilterOffThread(
  rgba: Uint8ClampedArray,
  op: WorkerFilterOp,
  params: WorkerFilterParams = {}
): Promise<Uint8ClampedArray> {
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return applyPixelFilterSync(rgba, op, params);
  }
  return new Promise<Uint8ClampedArray>((resolve) => {
    let worker: Worker | null = null;
    let url: string | null = null;
    const cleanup = () => {
      if (worker) worker.terminate();
      if (url) URL.revokeObjectURL(url);
    };
    try {
      url = URL.createObjectURL(new Blob([WORKER_SCRIPT], { type: 'application/javascript' }));
      worker = new Worker(url);
      const copy = new Uint8ClampedArray(rgba);
      worker.onmessage = (ev: MessageEvent<{ buffer: ArrayBuffer }>) => {
        cleanup();
        resolve(new Uint8ClampedArray(ev.data.buffer));
      };
      worker.onerror = () => {
        cleanup();
        resolve(applyPixelFilterSync(rgba, op, params));
      };
      worker.postMessage({ buffer: copy.buffer, op, params }, [copy.buffer]);
    } catch {
      cleanup();
      resolve(applyPixelFilterSync(rgba, op, params));
    }
  });
}
