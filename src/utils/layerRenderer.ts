import { BackgroundConfig, Layer, LayerEffects, Project } from '../types/studio';
import { drawPaperSheetToCtx } from './paperStyles';
import { hexToRgb } from './color';
import { evaluateLayerTrackAtTime } from './keyframeEngine';
import { doesLayerReceiveLight, renderLightEffectOnCanvas } from './lightEngine';
import { renderParticleEmitterToCtx } from './studioV061';

export function hasActiveLayerEffects(fx?: LayerEffects): boolean {
  if (!fx) return false;
  return Boolean(
    fx.dropShadow?.enabled ||
      fx.outerGlow?.enabled ||
      fx.innerGlow?.enabled ||
      fx.stroke?.enabled ||
      fx.colorOverlay?.enabled ||
      fx.gradientOverlay?.enabled ||
      fx.bevel?.enabled ||
      fx.chromaticAberration?.enabled ||
      fx.scanlines?.enabled ||
      fx.pixelate?.enabled ||
      fx.duotone?.enabled ||
      fx.vignette?.enabled ||
      fx.bloom?.enabled ||
      fx.halftone?.enabled ||
      fx.posterize?.enabled ||
      fx.glitchSlices?.enabled ||
      fx.filmGrain?.enabled ||
      fx.embossRelief?.enabled ||
      fx.sunRays?.enabled ||
      fx.sepiaTone?.enabled ||
      fx.rgbSplitRadial?.enabled ||
      fx.vignetteGlow?.enabled ||
      fx.colorNoise?.enabled ||
      fx.edgeSketch?.enabled ||
      fx.neonAura?.enabled ||
      fx.motionBlur?.enabled ||
      fx.starGlint?.enabled ||
      fx.prismHolo?.enabled ||
      fx.thermalVision?.enabled ||
      fx.inkShadow?.enabled
  );
}

// Fast deterministic integer bit-hash for non-flickering film grain (~10x faster than Math.sin)
function detNoise(x: number, y: number, seed = 13): number {
  let h = Math.imul((x | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (y | 0), 0xc2b2ae35);
  h = Math.imul(h ^ (seed | 0), 0x27d4eb2f);
  h ^= h >>> 15;
  return ((h >>> 0) / 4294967296) * 2 - 1;
}

export function drawBackgroundToCtx(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bg: BackgroundConfig,
  forExport = false
): void {
  if (!bg || bg.type === 'transparent') {
    if (!forExport) fillCheckerboard(ctx, x, y, w, h);
    return;
  }
  if (bg.type === 'gradient') {
    const ang = (((bg.angle || 135) % 360) * Math.PI) / 180;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const m = Math.max(w, h);
    const g = ctx.createLinearGradient(
      cx - (Math.cos(ang) * m) / 2,
      cy - (Math.sin(ang) * m) / 2,
      cx + (Math.cos(ang) * m) / 2,
      cy + (Math.sin(ang) * m) / 2
    );
    g.addColorStop(0, bg.color || '#4a90d9');
    g.addColorStop(1, bg.color2 || '#1e293b');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    return;
  }
  if (bg.type === 'paper') {
    drawPaperSheetToCtx(
      ctx,
      x,
      y,
      w,
      h,
      bg.paperStyle || 'notebook',
      bg.color,
      bg.paperWrinkles,
      bg.paperBinding
    );
    return;
  }
  ctx.fillStyle = bg.color || '#ffffff';
  ctx.fillRect(x, y, w, h);
}

export function fillCheckerboard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tileSize = 12
): void {
  ctx.save();
  ctx.fillStyle = '#23252d';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#2d303a';
  const cols = Math.ceil(w / tileSize);
  const rows = Math.ceil(h / tileSize);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (((r + c) & 1) === 0) {
        ctx.fillRect(x + c * tileSize, y + r * tileSize, tileSize, tileSize);
      }
    }
  }
  ctx.restore();
}

// Reusable scratch canvases for high-FPS live layer FX rendering
const fxMainCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
const fxScratchCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
const fxSilCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
const fxAuxCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;

function ensureCanvasSize(cv: HTMLCanvasElement, w: number, h: number): void {
  if (cv.width !== w) cv.width = w;
  if (cv.height !== h) cv.height = h;
}

interface CachedLayerFX {
  canvas: HTMLCanvasElement;
  fxSig: string;
  w: number;
  h: number;
}

const layerFxCache = new WeakMap<HTMLCanvasElement, CachedLayerFX>();

/** Clears the cached VFX output for a layer canvas after pixel mutations. */
export function invalidateLayerFXCache(canvas: HTMLCanvasElement | null | undefined): void {
  if (!canvas) return;
  layerFxCache.delete(canvas);
}

/**
 * Renders a single layer's content together with its non-destructive professional Layer Effects:
 * - Drop Shadow (Sombra Paralela)
 * - Outer Glow (Resplandor Exterior)
 * - Stroke / Outline (Contorno)
 * - Color Overlay (Superposición de Color)
 * - Gradient Overlay (Superposición de Degradado)
 * - Inner Glow (Resplandor Interior)
 * - Bevel & Emboss (Bisel y Relieve)
 * - Plus all 30 cinematic VFX with per-layer WeakMap caching for inactive layers.
 */
export function renderLayerWithFX(
  sourceCanvas: HTMLCanvasElement,
  effects?: LayerEffects,
  previewOverlay?: HTMLCanvasElement | null,
  skipCache = false
): HTMLCanvasElement {
  if (!fxMainCanvas || !fxScratchCanvas || !fxSilCanvas) return sourceCanvas;
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;

  const hasFx = hasActiveLayerEffects(effects);
  if (!hasFx && !previewOverlay) return sourceCanvas;

  // Fast path: reuse cached VFX render for unchanged inactive layers
  let fxSig = '';
  const canCache = hasFx && !previewOverlay && !skipCache;
  if (canCache) {
    fxSig = JSON.stringify(effects);
    const cached = layerFxCache.get(sourceCanvas);
    if (cached && cached.w === w && cached.h === h && cached.fxSig === fxSig) {
      return cached.canvas;
    }
  }

  ensureCanvasSize(fxMainCanvas, w, h);
  const out = fxMainCanvas.getContext('2d')!;
  out.clearRect(0, 0, w, h);

  // Combine source + live stroke preview first into fxScratchCanvas
  ensureCanvasSize(fxScratchCanvas, w, h);
  const srcCtx = fxScratchCanvas.getContext('2d')!;
  srcCtx.clearRect(0, 0, w, h);
  srcCtx.drawImage(sourceCanvas, 0, 0);
  if (previewOverlay) {
    srcCtx.drawImage(previewOverlay, 0, 0);
  }

  if (!hasFx || !effects) {
    out.drawImage(fxScratchCanvas, 0, 0);
    return fxMainCanvas;
  }

  // Optional non-destructive Pixelate pre-pass before shadows/glows/content
  if (effects.pixelate?.enabled && effects.pixelate.blockSize >= 2) {
    const sz = Math.max(2, Math.min(32, Math.round(effects.pixelate.blockSize)));
    const tw = Math.max(1, Math.round(w / sz));
    const th = Math.max(1, Math.round(h / sz));
    fxSilCanvas.width = tw;
    fxSilCanvas.height = th;
    const tx = fxSilCanvas.getContext('2d')!;
    tx.imageSmoothingEnabled = false;
    tx.clearRect(0, 0, tw, th);
    tx.drawImage(fxScratchCanvas, 0, 0, tw, th);
    srcCtx.save();
    srcCtx.clearRect(0, 0, w, h);
    srcCtx.imageSmoothingEnabled = false;
    srcCtx.drawImage(fxSilCanvas, 0, 0, w, h);
    srcCtx.restore();
  }

  // 1. Drop Shadow (behind layer)
  if (effects.dropShadow?.enabled) {
    const ds = effects.dropShadow;
    out.save();
    out.globalAlpha = ds.opacity;
    out.shadowColor = ds.color;
    out.shadowOffsetX = ds.offsetX;
    out.shadowOffsetY = ds.offsetY;
    out.shadowBlur = ds.blur;
    out.drawImage(fxScratchCanvas, 0, 0);
    out.restore();
  }

  // 2. Outer Glow (behind layer)
  if (effects.outerGlow?.enabled) {
    const og = effects.outerGlow;
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;
    sx.clearRect(0, 0, w, h);
    sx.drawImage(fxScratchCanvas, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    sx.fillStyle = og.color;
    sx.fillRect(0, 0, w, h);

    out.save();
    out.globalAlpha = og.opacity;
    out.shadowColor = og.color;
    out.shadowOffsetX = 0;
    out.shadowOffsetY = 0;
    out.shadowBlur = Math.max(1, og.blur);
    // Draw twice for lush glow density
    out.drawImage(fxSilCanvas, 0, 0);
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();
  }

  // 3. Stroke / Outline (behind layer content)
  if (effects.stroke?.enabled && effects.stroke.width > 0) {
    const st = effects.stroke;
    const rad = Math.max(1, Math.min(16, Math.round(st.width)));
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;
    sx.clearRect(0, 0, w, h);
    sx.drawImage(fxScratchCanvas, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    sx.fillStyle = st.color;
    sx.fillRect(0, 0, w, h);

    out.save();
    out.globalAlpha = st.opacity;
    const step = rad > 6 ? 2 : 1;
    for (let dy = -rad; dy <= rad; dy += step) {
      for (let dx = -rad; dx <= rad; dx += step) {
        if (dx * dx + dy * dy <= rad * rad + 0.5) {
          out.drawImage(fxSilCanvas, dx, dy);
        }
      }
    }
    out.restore();
  }

  // 4. Base layer content
  out.drawImage(fxScratchCanvas, 0, 0);

  // 5. Color Overlay (clipped to layer alpha)
  if (effects.colorOverlay?.enabled) {
    const co = effects.colorOverlay;
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;
    sx.clearRect(0, 0, w, h);
    sx.drawImage(fxScratchCanvas, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    sx.fillStyle = co.color;
    sx.fillRect(0, 0, w, h);

    out.save();
    out.globalAlpha = co.opacity;
    out.globalCompositeOperation = (co.blend || 'source-over') as GlobalCompositeOperation;
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();
  }

  // 6. Gradient Overlay (clipped to layer alpha)
  if (effects.gradientOverlay?.enabled) {
    const go = effects.gradientOverlay;
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;
    sx.clearRect(0, 0, w, h);
    sx.drawImage(fxScratchCanvas, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    const ang = (((go.angle || 135) % 360) * Math.PI) / 180;
    const cx = w / 2;
    const cy = h / 2;
    const m = Math.max(w, h);
    const grad = sx.createLinearGradient(
      cx - (Math.cos(ang) * m) / 2,
      cy - (Math.sin(ang) * m) / 2,
      cx + (Math.cos(ang) * m) / 2,
      cy + (Math.sin(ang) * m) / 2
    );
    grad.addColorStop(0, go.color1);
    grad.addColorStop(1, go.color2);
    sx.fillStyle = grad;
    sx.fillRect(0, 0, w, h);

    out.save();
    out.globalAlpha = go.opacity;
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();
  }

  // 7. Inner Glow (clipped inside layer alpha)
  if (effects.innerGlow?.enabled) {
    const ig = effects.innerGlow;
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;
    sx.clearRect(0, 0, w, h);
    // Invert alpha outside, cast shadow inside
    sx.fillStyle = ig.color;
    sx.fillRect(0, 0, w, h);
    sx.globalCompositeOperation = 'destination-out';
    sx.drawImage(fxScratchCanvas, 0, 0);

    // Draw inverted mask with shadow onto a second step masked by original alpha
    const innerStep = document.createElement('canvas');
    innerStep.width = w;
    innerStep.height = h;
    const ix = innerStep.getContext('2d')!;
    ix.shadowColor = ig.color;
    ix.shadowBlur = Math.max(1, ig.blur);
    ix.shadowOffsetX = 0;
    ix.shadowOffsetY = 0;
    ix.drawImage(fxSilCanvas, 0, 0);
    ix.globalCompositeOperation = 'destination-in';
    ix.drawImage(fxScratchCanvas, 0, 0);

    out.save();
    out.globalAlpha = ig.opacity;
    out.drawImage(innerStep, 0, 0);
    out.restore();
  }

  // 8. Bevel & Emboss (crisp top-left highlight & bottom-right shadow clipped to layer)
  if (effects.bevel?.enabled) {
    const bv = effects.bevel;
    const sz = Math.max(1, Math.min(8, Math.round(bv.size)));
    const rad = ((bv.angle || 135) * Math.PI) / 180;
    const dx = Math.round(Math.cos(rad) * sz);
    const dy = Math.round(Math.sin(rad) * sz);

    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;

    // Highlight edge
    sx.clearRect(0, 0, w, h);
    sx.drawImage(fxScratchCanvas, 0, 0);
    sx.globalCompositeOperation = 'destination-out';
    sx.drawImage(fxScratchCanvas, dx, dy);
    sx.globalCompositeOperation = 'source-in';
    sx.fillStyle = '#ffffff';
    sx.fillRect(0, 0, w, h);

    out.save();
    out.globalAlpha = bv.strength * 0.65;
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();

    // Shadow edge
    sx.globalCompositeOperation = 'source-over';
    sx.clearRect(0, 0, w, h);
    sx.drawImage(fxScratchCanvas, 0, 0);
    sx.globalCompositeOperation = 'destination-out';
    sx.drawImage(fxScratchCanvas, -dx, -dy);
    sx.globalCompositeOperation = 'source-in';
    sx.fillStyle = '#000000';
    sx.fillRect(0, 0, w, h);

    out.save();
    out.globalAlpha = bv.strength * 0.55;
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();
  }

  // 9. Chromatic Aberration (upgraded RGB tri-channel split)
  if (effects.chromaticAberration?.enabled && effects.chromaticAberration.shift > 0) {
    const ca = effects.chromaticAberration;
    const shift = Math.max(1, Math.min(20, Math.round(ca.shift)));
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;

    // Red-Magenta channel left
    sx.clearRect(0, 0, w, h);
    sx.globalCompositeOperation = 'source-over';
    sx.drawImage(fxScratchCanvas, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    sx.fillStyle = '#ff1f5a';
    sx.fillRect(0, 0, w, h);
    out.save();
    out.globalCompositeOperation = 'screen';
    out.globalAlpha = ca.opacity * 0.78;
    out.drawImage(fxSilCanvas, -shift, 0);

    // Cyan-Blue channel right
    sx.globalCompositeOperation = 'source-over';
    sx.clearRect(0, 0, w, h);
    sx.drawImage(fxScratchCanvas, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    sx.fillStyle = '#00f0ff';
    sx.fillRect(0, 0, w, h);
    out.drawImage(fxSilCanvas, shift, 0);

    // Subtle vertical green fringe for authentic lens optics
    sx.globalCompositeOperation = 'source-over';
    sx.clearRect(0, 0, w, h);
    sx.drawImage(fxScratchCanvas, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    sx.fillStyle = '#22c55e';
    sx.fillRect(0, 0, w, h);
    out.globalAlpha = ca.opacity * 0.25;
    out.drawImage(fxSilCanvas, 0, Math.max(1, Math.round(shift * 0.3)));
    out.restore();
  }

  // 10. Cinematic Duotone (clipped to layer alpha)
  if (effects.duotone?.enabled) {
    const dt = effects.duotone;
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;
    sx.clearRect(0, 0, w, h);
    sx.globalCompositeOperation = 'source-over';
    sx.drawImage(fxScratchCanvas, 0, 0);
    const id = sx.getImageData(0, 0, w, h);
    const d = id.data;
    const c1 = hexToRgb(dt.shadowColor || '#1e1b4b');
    const c2 = hexToRgb(dt.highlightColor || '#38bdf8');
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      d[i] = Math.round(c1.r + (c2.r - c1.r) * lum);
      d[i + 1] = Math.round(c1.g + (c2.g - c1.g) * lum);
      d[i + 2] = Math.round(c1.b + (c2.b - c1.b) * lum);
    }
    sx.putImageData(id, 0, 0);
    out.save();
    out.globalAlpha = dt.opacity;
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();
  }

  // 11. CRT / VHS Scanlines (upgraded with subtle phosphor sheen)
  if (effects.scanlines?.enabled) {
    const sl = effects.scanlines;
    const step = Math.max(2, Math.min(16, Math.round(sl.spacing || 4)));
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;
    sx.clearRect(0, 0, w, h);
    sx.globalCompositeOperation = 'source-over';
    sx.drawImage(fxScratchCanvas, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    const bandH = Math.max(1, Math.floor(step * 0.45));
    for (let y = 0; y < h; y += step) {
      sx.fillStyle = sl.color || '#000000';
      sx.fillRect(0, y, w, bandH);
      sx.fillStyle = 'rgba(255,255,255,0.08)';
      sx.fillRect(0, y + bandH, w, 1);
    }
    out.save();
    out.globalAlpha = sl.opacity;
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();
  }

  // 12. Vignette / Edge Aura (smoother multi-stop radial falloff)
  if (effects.vignette?.enabled) {
    const vg = effects.vignette;
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;
    sx.clearRect(0, 0, w, h);
    sx.globalCompositeOperation = 'source-over';
    sx.drawImage(fxScratchCanvas, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    const maxR = Math.hypot(w / 2, h / 2);
    const innerR = Math.max(0, maxR * Math.min(0.85, Math.max(0.15, vg.spread || 0.6)));
    const midR = innerR + (maxR - innerR) * 0.55;
    const rgb = hexToRgb(vg.color || '#000000');
    const grad = sx.createRadialGradient(w / 2, h / 2, innerR, w / 2, h / 2, maxR);
    grad.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
    grad.addColorStop((midR - innerR) / Math.max(1, maxR - innerR), `rgba(${rgb.r},${rgb.g},${rgb.b},0.35)`);
    grad.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},1)`);
    sx.fillStyle = grad;
    sx.fillRect(0, 0, w, h);
    out.save();
    out.globalAlpha = vg.strength;
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();
  }

  // 13. Bloom / Anime Glow (upgraded dual-radius core + wide soft halo)
  if (effects.bloom?.enabled) {
    const bl = effects.bloom;
    const baseRad = Math.max(2, bl.radius);
    const tint = bl.tint && bl.tint.toLowerCase() !== '#ffffff' ? bl.tint : null;
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;

    // Pass A: wide atmospheric halo
    sx.clearRect(0, 0, w, h);
    sx.globalCompositeOperation = 'source-over';
    sx.save();
    if ('filter' in sx) {
      sx.filter = `blur(${baseRad}px) brightness(1.3) saturate(1.35)`;
    }
    sx.drawImage(fxScratchCanvas, 0, 0);
    sx.restore();
    if (tint) {
      sx.save();
      sx.globalCompositeOperation = 'source-atop';
      sx.globalAlpha = 0.42;
      sx.fillStyle = tint;
      sx.fillRect(0, 0, w, h);
      sx.restore();
    }
    out.save();
    out.globalCompositeOperation = 'screen';
    out.globalAlpha = Math.max(0.05, Math.min(1, bl.intensity * 0.85));
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();

    // Pass B: tight luminous core bloom
    sx.clearRect(0, 0, w, h);
    sx.globalCompositeOperation = 'source-over';
    sx.save();
    if ('filter' in sx) {
      sx.filter = `blur(${Math.max(1, Math.round(baseRad * 0.36))}px) brightness(1.55) saturate(1.2)`;
    }
    sx.drawImage(fxScratchCanvas, 0, 0);
    sx.restore();
    out.save();
    out.globalCompositeOperation = 'screen';
    out.globalAlpha = Math.max(0.05, Math.min(1, bl.intensity * 0.6));
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();
  }

  // 14. Comic Halftone Dot Screen (clipped to layer alpha)
  if (effects.halftone?.enabled) {
    const ht = effects.halftone;
    const step = Math.max(3, Math.min(14, Math.round(ht.dotSize || 6)));
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;
    sx.clearRect(0, 0, w, h);
    sx.globalCompositeOperation = 'source-over';
    sx.drawImage(fxScratchCanvas, 0, 0);
    const id = sx.getImageData(0, 0, w, h).data;

    sx.clearRect(0, 0, w, h);
    sx.fillStyle = ht.color || '#111827';
    for (let y = Math.floor(step / 2); y < h; y += step) {
      const rowOffset = ((Math.floor(y / step) & 1) * step) / 2;
      for (let x = Math.floor(step / 2); x < w; x += step) {
        const px = Math.min(w - 1, Math.floor(x + rowOffset));
        const idx = (y * w + px) * 4;
        if (id[idx + 3] < 20) continue;
        const lum = (0.299 * id[idx] + 0.587 * id[idx + 1] + 0.114 * id[idx + 2]) / 255;
        const darkness = Math.max(0, 1 - lum);
        const rad = (step * 0.48) * Math.min(1, darkness * (0.65 + ht.contrast * 0.85));
        if (rad < 0.5) continue;
        sx.beginPath();
        sx.arc(px, y, rad, 0, Math.PI * 2);
        sx.fill();
      }
    }
    out.save();
    out.globalAlpha = Math.max(0.15, Math.min(1, ht.contrast));
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();
  }

  // 15. Posterize / Cel-Shade Levels
  if (effects.posterize?.enabled) {
    const pz = effects.posterize;
    const levels = Math.max(2, Math.min(8, Math.round(pz.levels || 4)));
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;
    sx.clearRect(0, 0, w, h);
    sx.globalCompositeOperation = 'source-over';
    sx.drawImage(fxScratchCanvas, 0, 0);
    const img = sx.getImageData(0, 0, w, h);
    const d = img.data;
    const q = 255 / Math.max(1, levels - 1);
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      d[i] = Math.round(d[i] / q) * q;
      d[i + 1] = Math.round(d[i + 1] / q) * q;
      d[i + 2] = Math.round(d[i + 2] / q) * q;
    }
    sx.putImageData(img, 0, 0);
    out.save();
    out.globalAlpha = Math.max(0.1, Math.min(1, pz.opacity ?? 1));
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();
  }

  // 16. Glitch Slices (upgraded VHS horizontal shear bands with RGB fringing)
  if (effects.glitchSlices?.enabled) {
    const gs = effects.glitchSlices;
    const sliceCount = Math.max(3, Math.min(24, Math.round(gs.slices || 8)));
    const amount = Math.max(2, Math.min(30, gs.amount || 10));
    const seed = gs.seed || 7;
    const bandH = Math.max(2, Math.floor(h / sliceCount));
    const fringe = Math.max(2, Math.round(amount * 0.35));
    ensureCanvasSize(fxSilCanvas, w, h);
    const gx = fxSilCanvas.getContext('2d')!;
    out.save();
    for (let i = 0; i < sliceCount; i++) {
      const sy = i * bandH;
      const sh = i === sliceCount - 1 ? h - sy : bandH;
      const n = Math.sin((i + 1) * 19.3 + seed * 7.1) * 43758.5453;
      const frac = n - Math.floor(n);
      if (frac > 0.56) {
        const shift = Math.round((frac - 0.78) * 4.8 * amount);
        out.clearRect(0, sy, w, sh);
        out.drawImage(fxScratchCanvas, 0, sy, w, sh, shift, sy, w, sh);

        // Red/Cyan horizontal fringe inside glitched band
        gx.globalCompositeOperation = 'source-over';
        gx.clearRect(0, sy, w, sh);
        gx.drawImage(fxScratchCanvas, 0, sy, w, sh, 0, sy, w, sh);
        gx.globalCompositeOperation = 'source-in';
        gx.fillStyle = i % 2 === 0 ? '#ff1f5a' : '#00f0ff';
        gx.fillRect(0, sy, w, sh);
        gx.globalCompositeOperation = 'source-over';

        out.save();
        out.globalCompositeOperation = 'screen';
        out.globalAlpha = 0.52;
        out.drawImage(fxSilCanvas, 0, sy, w, sh, shift + (i % 2 === 0 ? fringe : -fringe), sy, w, sh);
        out.restore();

        if (frac > 0.78) {
          out.fillStyle = i % 2 === 0 ? 'rgba(0,240,255,0.28)' : 'rgba(255,31,90,0.28)';
          out.fillRect(shift, sy, w, Math.max(1, Math.min(2, sh)));
        }
      }
    }
    out.restore();
  }

  // 17. Film Grain 35mm (upgraded deterministic non-flickering grain clipped to alpha)
  if (effects.filmGrain?.enabled) {
    const fg = effects.filmGrain;
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;
    sx.clearRect(0, 0, w, h);
    sx.globalCompositeOperation = 'source-over';
    sx.drawImage(fxScratchCanvas, 0, 0);
    const img = sx.getImageData(0, 0, w, h);
    const d = img.data;
    const amp = Math.max(4, Math.min(72, fg.amount * 68));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (!d[i + 3]) continue;
        if (fg.mono) {
          const n = detNoise(x, y, 17) * amp;
          d[i] = Math.max(0, Math.min(255, d[i] + n));
          d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
          d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
        } else {
          d[i] = Math.max(0, Math.min(255, d[i] + detNoise(x, y, 11) * amp));
          d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + detNoise(x, y, 23) * amp));
          d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + detNoise(x, y, 37) * amp));
        }
      }
    }
    sx.putImageData(img, 0, 0);
    out.save();
    out.globalAlpha = 0.85;
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();
  }

  // 18. Emboss / Relief Sculpt
  if (effects.embossRelief?.enabled) {
    const em = effects.embossRelief;
    const d = Math.max(1, Math.min(5, Math.round(em.depth || 2)));
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;
    sx.clearRect(0, 0, w, h);
    sx.globalCompositeOperation = 'source-over';
    sx.drawImage(fxScratchCanvas, 0, 0);
    const src = sx.getImageData(0, 0, w, h);
    const res = sx.createImageData(w, h);
    const sd = src.data;
    const od = res.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (!sd[idx + 3]) continue;
        const x1 = Math.max(0, x - d);
        const y1 = Math.max(0, y - d);
        const x2 = Math.min(w - 1, x + d);
        const y2 = Math.min(h - 1, y + d);
        const i1 = (y1 * w + x1) * 4;
        const i2 = (y2 * w + x2) * 4;
        const l1 = 0.299 * sd[i1] + 0.587 * sd[i1 + 1] + 0.114 * sd[i1 + 2];
        const l2 = 0.299 * sd[i2] + 0.587 * sd[i2 + 1] + 0.114 * sd[i2 + 2];
        const val = Math.max(0, Math.min(255, 128 + (l1 - l2) * 1.4));
        od[idx] = val;
        od[idx + 1] = val;
        od[idx + 2] = val;
        od[idx + 3] = sd[idx + 3];
      }
    }
    sx.putImageData(res, 0, 0);
    out.save();
    out.globalCompositeOperation = 'overlay';
    out.globalAlpha = Math.max(0.1, Math.min(1, em.strength));
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();
  }

  // 19) Sun Rays (upgraded dual-layer volumetric shafts + core glow)
  if (effects.sunRays?.enabled) {
    const sr = effects.sunRays;
    const rad = (sr.angle * Math.PI) / 180;
    const rgb = hexToRgb(sr.color || '#fde68a');
    const ox = w * 0.5 - Math.cos(rad) * w * 0.55;
    const oy = h * 0.5 - Math.sin(rad) * h * 0.55;
    const maxLen = Math.hypot(w, h) * 1.18;
    out.save();
    out.globalCompositeOperation = 'screen';

    // Atmospheric origin glow
    const coreG = out.createRadialGradient(ox, oy, 0, ox, oy, Math.max(w, h) * 0.65);
    coreG.addColorStop(0, `rgba(255,255,255,${Math.min(0.65, sr.intensity * 0.52).toFixed(3)})`);
    coreG.addColorStop(0.28, `rgba(${rgb.r},${rgb.g},${rgb.b},${Math.min(0.36, sr.intensity * 0.28).toFixed(3)})`);
    coreG.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
    out.fillStyle = coreG;
    out.fillRect(0, 0, w, h);

    // Wide soft outer shafts + crisp bright core beams
    const rayCount = 9;
    for (let i = 0; i < rayCount; i++) {
      const spread = (i / (rayCount - 1) - 0.5) * 0.96;
      const a = rad + spread;
      const tx = ox + Math.cos(a) * maxLen;
      const ty = oy + Math.sin(a) * maxLen;
      const px = -Math.sin(a);
      const py = Math.cos(a);
      const bw = Math.max(10, (w + h) * (0.042 + (i % 3) * 0.018));
      const g = out.createLinearGradient(ox, oy, tx, ty);
      g.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${Math.min(0.36, sr.intensity * 0.3).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(${rgb.r},${rgb.g},${rgb.b},${Math.min(0.22, sr.intensity * 0.18).toFixed(3)})`);
      g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
      out.fillStyle = g;
      out.beginPath();
      out.moveTo(ox + px * 3, oy + py * 3);
      out.lineTo(tx + px * bw, ty + py * bw);
      out.lineTo(tx - px * bw, ty - py * bw);
      out.lineTo(ox - px * 3, oy - py * 3);
      out.closePath();
      out.fill();

      // Crisp inner sunlit core beam on alternate shafts
      if (i % 2 === 0) {
        const cwBeam = Math.max(3, bw * 0.28);
        const cg = out.createLinearGradient(ox, oy, tx, ty);
        cg.addColorStop(0, `rgba(255,255,255,${Math.min(0.55, sr.intensity * 0.45).toFixed(3)})`);
        cg.addColorStop(0.55, `rgba(${rgb.r},${rgb.g},${rgb.b},${Math.min(0.24, sr.intensity * 0.2).toFixed(3)})`);
        cg.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        out.fillStyle = cg;
        out.beginPath();
        out.moveTo(ox + px, oy + py);
        out.lineTo(tx + px * cwBeam, ty + py * cwBeam);
        out.lineTo(tx - px * cwBeam, ty - py * cwBeam);
        out.lineTo(ox - px, oy - py);
        out.closePath();
        out.fill();
      }
    }
    out.restore();
  }

  // 20) Sepia Tone (Sepia Vintage)
  if (effects.sepiaTone?.enabled && effects.sepiaTone.amount > 0.01) {
    const amt = Math.max(0, Math.min(1, effects.sepiaTone.amount));
    const img = out.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const sr = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189);
      const sg = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168);
      const sb = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131);
      d[i] = Math.round(r + (sr - r) * amt);
      d[i + 1] = Math.round(g + (sg - g) * amt);
      d[i + 2] = Math.round(b + (sb - b) * amt);
    }
    out.putImageData(img, 0, 0);
  }

  // 21) Radial RGB Split (true per-channel radial chromatic split — Red outward, Blue inward)
  if (effects.rgbSplitRadial?.enabled && effects.rgbSplitRadial.amount >= 1) {
    const shift = Math.max(1, Math.min(12, effects.rgbSplitRadial.amount));
    const srcImg = out.getImageData(0, 0, w, h);
    const resImg = out.createImageData(w, h);
    const sd = srcImg.data;
    const od = resImg.data;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.max(1, Math.hypot(cx, cy));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.hypot(dx, dy);
        const factor = (dist / maxR) * shift;
        const ux = dist > 0.001 ? dx / dist : 0;
        const uy = dist > 0.001 ? dy / dist : 0;
        const rx = Math.max(0, Math.min(w - 1, Math.round(x - ux * factor)));
        const ry = Math.max(0, Math.min(h - 1, Math.round(y - uy * factor)));
        const bx = Math.max(0, Math.min(w - 1, Math.round(x + ux * factor)));
        const by = Math.max(0, Math.min(h - 1, Math.round(y + uy * factor)));
        const i = (y * w + x) * 4;
        const ri = (ry * w + rx) * 4;
        const bi = (by * w + bx) * 4;
        const maxA = Math.max(sd[i + 3], sd[ri + 3], sd[bi + 3]);
        if (!maxA) continue;
        od[i] = sd[ri];
        od[i + 1] = sd[i + 1];
        od[i + 2] = sd[bi + 2];
        od[i + 3] = maxA;
      }
    }
    out.putImageData(resImg, 0, 0);
  }

  // 22) Vignette Glow (Halo Angelical / Dreamy Mist)
  if (effects.vignetteGlow?.enabled && effects.vignetteGlow.intensity > 0.01) {
    const vg = effects.vignetteGlow;
    const rgb = hexToRgb(vg.color || '#fef3c7');
    const maxR = Math.hypot(w, h) * 0.52;
    const innerR = maxR * Math.max(0.15, Math.min(0.95, vg.radius * 0.72));
    const g = out.createRadialGradient(w / 2, h / 2, innerR, w / 2, h / 2, maxR);
    g.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
    g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},${Math.min(0.9, vg.intensity * 0.75).toFixed(3)})`);
    out.save();
    out.globalCompositeOperation = 'screen';
    out.fillStyle = g;
    out.fillRect(0, 0, w, h);
    out.restore();
  }

  // 23) Color Noise (Estática TV / Nieve RGB)
  if (effects.colorNoise?.enabled && effects.colorNoise.amount > 0.01) {
    const amt = Math.max(0.02, Math.min(0.9, effects.colorNoise.amount));
    const img = out.getImageData(0, 0, w, h);
    const d = img.data;
    const amp = amt * 115;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      if (((i >> 2) * 31 + 17) % 3 !== 0 && amt < 0.45) continue;
      d[i] = Math.max(0, Math.min(255, d[i] + (Math.random() - 0.5) * amp));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + (Math.random() - 0.5) * amp));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + (Math.random() - 0.5) * amp));
    }
    out.putImageData(img, 0, 0);
  }

  // 24) Edge Sketch (upgraded 3x3 Sobel edge ink detection)
  if (effects.edgeSketch?.enabled && effects.edgeSketch.strength > 0.01) {
    const es = effects.edgeSketch;
    const rgb = hexToRgb(es.color || '#1e293b');
    const sx = fxSilCanvas.getContext('2d')!;
    ensureCanvasSize(fxSilCanvas, w, h);
    sx.clearRect(0, 0, w, h);
    sx.drawImage(fxMainCanvas, 0, 0);
    const src = sx.getImageData(0, 0, w, h);
    const res = sx.createImageData(w, h);
    const sd = src.data;
    const od = res.data;
    const thr = Math.max(20, Math.round(115 - es.strength * 80));
    const lumAt = (px: number, py: number) => {
      const i = (py * w + px) * 4;
      return 0.299 * sd[i] + 0.587 * sd[i + 1] + 0.114 * sd[i + 2];
    };
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = (y * w + x) * 4;
        if (!sd[idx + 3]) continue;
        const tl = lumAt(x - 1, y - 1);
        const tc = lumAt(x, y - 1);
        const tr = lumAt(x + 1, y - 1);
        const ml = lumAt(x - 1, y);
        const mr = lumAt(x + 1, y);
        const bl = lumAt(x - 1, y + 1);
        const bc = lumAt(x, y + 1);
        const br = lumAt(x + 1, y + 1);
        const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        const mag = Math.hypot(gx, gy);
        if (mag > thr) {
          const edgeA = Math.min(255, Math.round(((mag - thr) / 140) * 255 * es.strength));
          od[idx] = rgb.r;
          od[idx + 1] = rgb.g;
          od[idx + 2] = rgb.b;
          od[idx + 3] = edgeA;
        }
      }
    }
    sx.putImageData(res, 0, 0);
    out.save();
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();
  }

  // 25) Neon Aura Dual (two-tone offset electric aura behind/around silhouette)
  if (effects.neonAura?.enabled && effects.neonAura.intensity > 0.01) {
    const na = effects.neonAura;
    const spread = Math.max(2, Math.min(20, na.spread || 8));
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;
    const drawHalo = (color: string, ox: number, oy: number) => {
      sx.clearRect(0, 0, w, h);
      sx.globalCompositeOperation = 'source-over';
      sx.drawImage(fxScratchCanvas, 0, 0);
      sx.globalCompositeOperation = 'source-in';
      sx.fillStyle = color;
      sx.fillRect(0, 0, w, h);
      sx.globalCompositeOperation = 'source-over';
      out.save();
      out.globalCompositeOperation = 'screen';
      out.globalAlpha = Math.min(0.95, na.intensity * 0.78);
      out.shadowColor = color;
      out.shadowBlur = Math.max(4, spread * 1.6);
      out.drawImage(fxSilCanvas, ox, oy);
      out.restore();
    };
    drawHalo(na.color1 || '#22d3ee', -Math.round(spread * 0.45), -Math.round(spread * 0.25));
    drawHalo(na.color2 || '#f472b6', Math.round(spread * 0.45), Math.round(spread * 0.25));
  }

  // 26) Motion Blur (directional trailing speed echoes)
  if (effects.motionBlur?.enabled && effects.motionBlur.distance >= 1) {
    const mb = effects.motionBlur;
    const rad = ((mb.angle || 0) * Math.PI) / 180;
    const dist = Math.max(2, Math.min(28, mb.distance));
    const steps = 6;
    const snapshot = fxAuxCanvas ?? document.createElement('canvas');
    ensureCanvasSize(snapshot, w, h);
    const snapCtx = snapshot.getContext('2d')!;
    snapCtx.clearRect(0, 0, w, h);
    snapCtx.drawImage(fxMainCanvas, 0, 0);
    out.save();
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      const dx = Math.cos(rad) * dist * f;
      const dy = Math.sin(rad) * dist * f;
      out.globalAlpha = Math.max(0.05, mb.opacity * (1 - f) * 0.48);
      out.drawImage(snapshot, dx, dy);
      out.drawImage(snapshot, -dx, -dy);
    }
    out.restore();
  }

  // 27) Star Glint (sparkling 8-point cross flares with soft bloom halo on bright highlights)
  if (effects.starGlint?.enabled && effects.starGlint.intensity > 0.01) {
    const sg = effects.starGlint;
    const thr = Math.max(0.3, Math.min(0.95, sg.threshold || 0.72)) * 255;
    const size = Math.max(6, Math.min(28, sg.size || 14));
    const rgb = hexToRgb(sg.color || '#fef9c3');
    const step = Math.max(6, Math.floor(Math.min(w, h) / 28));
    const id = out.getImageData(0, 0, w, h).data;
    const peaks: Array<{ x: number; y: number; lum: number }> = [];
    for (let y = 2; y < h - 2; y += step) {
      for (let x = 2; x < w - 2; x += step) {
        const i = (y * w + x) * 4;
        if (id[i + 3] < 120) continue;
        const lum = 0.299 * id[i] + 0.587 * id[i + 1] + 0.114 * id[i + 2];
        if (lum >= thr) peaks.push({ x, y, lum });
      }
    }
    peaks.sort((a, b) => b.lum - a.lum);
    const chosen = peaks.slice(0, 14);
    out.save();
    out.globalCompositeOperation = 'screen';
    for (const p of chosen) {
      const rGlow = size * 0.72;
      const g = out.createRadialGradient(p.x, p.y, 0, p.x, p.y, rGlow);
      g.addColorStop(0, `rgba(255,255,255,${Math.min(1, sg.intensity * 0.95).toFixed(3)})`);
      g.addColorStop(0.28, `rgba(${rgb.r},${rgb.g},${rgb.b},${Math.min(0.82, sg.intensity * 0.62).toFixed(3)})`);
      g.addColorStop(0.62, `rgba(${rgb.r},${rgb.g},${rgb.b},${Math.min(0.28, sg.intensity * 0.2).toFixed(3)})`);
      g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
      out.fillStyle = g;
      out.beginPath();
      out.arc(p.x, p.y, rGlow, 0, Math.PI * 2);
      out.fill();

      // Primary 4-point star spikes
      out.fillStyle = `rgba(255,255,255,${Math.min(0.98, sg.intensity * 0.9).toFixed(3)})`;
      for (const ang of [0, Math.PI / 2]) {
        out.save();
        out.translate(p.x, p.y);
        out.rotate(ang);
        out.beginPath();
        out.moveTo(-size * 1.08, 0);
        out.lineTo(0, -1.7);
        out.lineTo(size * 1.08, 0);
        out.lineTo(0, 1.7);
        out.closePath();
        out.fill();
        out.restore();
      }
      // Crisp secondary diagonal micro-spikes
      const diagLen = size * 0.56;
      out.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${Math.min(0.85, sg.intensity * 0.62).toFixed(3)})`;
      for (const ang of [Math.PI / 4, (3 * Math.PI) / 4]) {
        out.save();
        out.translate(p.x, p.y);
        out.rotate(ang);
        out.beginPath();
        out.moveTo(-diagLen, 0);
        out.lineTo(0, -1.0);
        out.lineTo(diagLen, 0);
        out.lineTo(0, 1.0);
        out.closePath();
        out.fill();
        out.restore();
      }
    }
    out.restore();
  }

  // 28) Prism Holo (iridescent multi-wave holographic sheen clipped to silhouette)
  if (effects.prismHolo?.enabled && effects.prismHolo.intensity > 0.01) {
    const ph = effects.prismHolo;
    const ang = (((ph.angle || 45) % 360) * Math.PI) / 180;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const m = Math.max(w, h);
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;
    sx.clearRect(0, 0, w, h);
    sx.globalCompositeOperation = 'source-over';
    sx.drawImage(fxMainCanvas, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    const grad = sx.createLinearGradient(
      cx - (Math.cos(ang) * m) / 2,
      cy - (Math.sin(ang) * m) / 2,
      cx + (Math.cos(ang) * m) / 2,
      cy + (Math.sin(ang) * m) / 2
    );
    grad.addColorStop(0, '#ff3cac');
    grad.addColorStop(0.18, '#fbbf24');
    grad.addColorStop(0.36, '#34d399');
    grad.addColorStop(0.5, '#f0f9ff');
    grad.addColorStop(0.64, '#38bdf8');
    grad.addColorStop(0.82, '#a78bfa');
    grad.addColorStop(1, '#f472b6');
    sx.fillStyle = grad;
    sx.fillRect(0, 0, w, h);
    sx.globalCompositeOperation = 'source-over';

    out.save();
    out.globalCompositeOperation = 'screen';
    out.globalAlpha = Math.min(0.88, ph.intensity * 0.68);
    out.drawImage(fxSilCanvas, 0, 0);
    out.restore();
  }

  // 29) Thermal Vision / IR (FLIR heatmap or phosphor night-vision ramp)
  if (effects.thermalVision?.enabled && effects.thermalVision.intensity > 0.01) {
    const tv = effects.thermalVision;
    const amt = Math.max(0.05, Math.min(1, tv.intensity));
    const img = out.getImageData(0, 0, w, h);
    const d = img.data;
    const stops =
      tv.mode === 'night'
        ? [
            [4, 24, 10],
            [18, 92, 34],
            [74, 222, 128],
            [220, 252, 231],
          ]
        : [
            [24, 12, 82],
            [180, 30, 120],
            [249, 115, 22],
            [254, 249, 195],
          ];
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const lum = Math.max(0, Math.min(1, (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255));
      const pos = lum * (stops.length - 1);
      const lo = Math.floor(pos);
      const hi = Math.min(stops.length - 1, lo + 1);
      const f = pos - lo;
      const tr = stops[lo][0] + (stops[hi][0] - stops[lo][0]) * f;
      const tg = stops[lo][1] + (stops[hi][1] - stops[lo][1]) * f;
      const tb = stops[lo][2] + (stops[hi][2] - stops[lo][2]) * f;
      d[i] = Math.round(d[i] + (tr - d[i]) * amt);
      d[i + 1] = Math.round(d[i + 1] + (tg - d[i + 1]) * amt);
      d[i + 2] = Math.round(d[i + 2] + (tb - d[i + 2]) * amt);
    }
    out.putImageData(img, 0, 0);
  }

  // 30) Ink Shadow / Comic Hatch (cross-hatched diagonal comic shadow behind silhouette)
  if (effects.inkShadow?.enabled) {
    const ik = effects.inkShadow;
    const step = Math.max(3, Math.min(10, Math.round(ik.spacing || 5)));
    ensureCanvasSize(fxSilCanvas, w, h);
    const sx = fxSilCanvas.getContext('2d')!;
    sx.clearRect(0, 0, w, h);
    sx.globalCompositeOperation = 'source-over';
    sx.drawImage(fxScratchCanvas, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    sx.clearRect(0, 0, w, h);
    // Re-draw mask using an offscreen hatch pattern
    const patCv = document.createElement('canvas');
    patCv.width = step * 2;
    patCv.height = step * 2;
    const px = patCv.getContext('2d')!;
    px.strokeStyle = ik.color || '#09090b';
    px.lineWidth = Math.max(1, step * 0.32);
    px.beginPath();
    px.moveTo(-step, step * 2);
    px.lineTo(step * 2, -step);
    px.moveTo(0, step * 3);
    px.lineTo(step * 3, 0);
    px.stroke();
    sx.globalCompositeOperation = 'source-over';
    sx.drawImage(fxScratchCanvas, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    const pat = sx.createPattern(patCv, 'repeat');
    sx.fillStyle = pat || ik.color || '#09090b';
    sx.fillRect(0, 0, w, h);
    sx.globalCompositeOperation = 'source-over';

    // Draw hatched shadow BEHIND existing layer pixels
    out.save();
    out.globalCompositeOperation = 'destination-over';
    out.drawImage(fxSilCanvas, ik.offsetX ?? 8, ik.offsetY ?? 8);
    out.restore();
  }

  if (canCache) {
    let entry = layerFxCache.get(sourceCanvas);
    if (!entry) {
      const c = document.createElement('canvas');
      entry = { canvas: c, fxSig, w, h };
      layerFxCache.set(sourceCanvas, entry);
    } else {
      entry.fxSig = fxSig;
      entry.w = w;
      entry.h = h;
    }
    ensureCanvasSize(entry.canvas, w, h);
    const ex = entry.canvas.getContext('2d')!;
    ex.clearRect(0, 0, w, h);
    ex.drawImage(fxMainCanvas, 0, 0);
    return entry.canvas;
  }

  return fxMainCanvas;
}

export function loadImageAsync(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function renderCompositeProjectFrame(
  project: Project,
  frameIndex: number,
  scale = 1,
  opts?: {
    includeBg?: boolean;
    overrideBg?: BackgroundConfig;
    maxDim?: number;
    timeSec?: number;
  }
): Promise<HTMLCanvasElement> {
  let W = Math.max(1, Math.round(project.width * scale));
  let H = Math.max(1, Math.round(project.height * scale));
  if (opts?.maxDim && Math.max(W, H) > opts.maxDim) {
    const r = opts.maxDim / Math.max(W, H);
    W = Math.max(1, Math.round(W * r));
    H = Math.max(1, Math.round(H * r));
  }

  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingEnabled = project.renderMode === 'hd';

  if (opts?.includeBg !== false) {
    const bg = opts?.overrideBg || (project.bgOptions.includeInExport ? project.background : null);
    if (bg && bg.type !== 'transparent') {
      drawBackgroundToCtx(ctx, 0, 0, W, H, bg, true);
    }
  }

  const frame = project.frames[frameIndex];
  if (!frame) return out;

  const groupVisibility = new Map<string, boolean>();
  const groupOpacity = new Map<string, number>();
  for (const l of project.layers) {
    if (l.isGroup) {
      groupVisibility.set(l.id, l.visible);
      groupOpacity.set(l.id, l.opacity);
    }
  }

  const isKeyframeProject = project.type === 'keyframe' || opts?.timeSec !== undefined;
  const sx = W / Math.max(1, project.width);
  const sy = H / Math.max(1, project.height);
  const timeSec = opts?.timeSec ?? 0;

  // Collect ALL visible light layers up-front so layers BOTH below and above a Light Layer receive light when Sun is ON
  const activeLights = project.layers
    .filter((l) => !l.isGroup && l.visible && !(l.groupId && groupVisibility.get(l.groupId) === false) && Boolean(l.lightConfig))
    .map((l) => {
      const gOp = l.groupId ? (groupOpacity.get(l.groupId) ?? 1) : 1;
      const alpha = Math.max(0, Math.min(1, l.opacity * gOp));
      return {
        layer: l,
        alpha,
        cfg: {
          ...l.lightConfig!,
          x: l.lightConfig!.x * sx,
          y: l.lightConfig!.y * sy,
        },
      };
    });

  const singleLayerCv = document.createElement('canvas');
  singleLayerCv.width = W;
  singleLayerCv.height = H;
  const singleLayerCtx = singleLayerCv.getContext('2d')!;

  let prevVisibleCanvas: HTMLCanvasElement | null = null;
  for (let i = 0; i < project.layers.length; i++) {
    const layer = project.layers[i];
    if (layer.isGroup) continue;
    if (!layer.visible) continue;
    if (layer.groupId && groupVisibility.get(layer.groupId) === false) continue;

    // Live dynamic Light Layer — draw atmospheric glow, god rays, dust motes, and lens flare at its stack position
    if (layer.lightConfig) {
      const gOp = layer.groupId ? (groupOpacity.get(layer.groupId) ?? 1) : 1;
      const lcv = document.createElement('canvas');
      lcv.width = W;
      lcv.height = H;
      const lcx = lcv.getContext('2d')!;
      renderLightEffectOnCanvas(
        lcx,
        null,
        {
          ...layer.lightConfig,
          x: layer.lightConfig.x * sx,
          y: layer.lightConfig.y * sy,
        },
        {
          drawIntoSeparateLightLayer: true,
          renderPass: 'atmosphere',
          timeSec,
        }
      );
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity * gOp));
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(lcv, 0, 0);
      ctx.restore();
      continue;
    }

    // Live animated particle / spotlight emitter layer
    if (layer.particleEmitter?.enabled) {
      const gOp = layer.groupId ? (groupOpacity.get(layer.groupId) ?? 1) : 1;
      const pcv = document.createElement('canvas');
      pcv.width = W;
      pcv.height = H;
      const pcx = pcv.getContext('2d')!;
      const totalFrames = Math.max(1, project.frames.length);
      const phase =
        opts?.timeSec !== undefined
          ? opts.timeSec / Math.max(0.5, project.keyframeDurationSec || 4)
          : frameIndex / totalFrames;
      renderParticleEmitterToCtx(
        pcx,
        W,
        H,
        layer.particleEmitter,
        phase,
        project.renderMode === 'pixel'
      );
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity * gOp));
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(pcv, 0, 0);
      ctx.restore();
      continue;
    }

    const sourceLayerId = layer.linkMasterId || layer.id;
    const url = frame.layerData[sourceLayerId] || frame.layerData[layer.id];
    if (!url) continue;

    try {
      const img = await loadImageAsync(url);
      const rawCv = document.createElement('canvas');
      rawCv.width = project.width;
      rawCv.height = project.height;
      rawCv
        .getContext('2d')!
        .drawImage(img, layer.linkMasterId ? layer.linkOffsetX || 0 : 0, layer.linkMasterId ? layer.linkOffsetY || 0 : 0);

      const rendered = renderLayerWithFX(rawCv, layer.effects);
      const layerFinal = document.createElement('canvas');
      layerFinal.width = project.width;
      layerFinal.height = project.height;
      const lfx = layerFinal.getContext('2d')!;
      lfx.drawImage(rendered, 0, 0);

      if (layer.clipped && prevVisibleCanvas) {
        lfx.globalCompositeOperation = 'destination-in';
        lfx.drawImage(prevVisibleCanvas, 0, 0);
      } else {
        prevVisibleCanvas = rawCv;
      }

      const gOp = layer.groupId ? (groupOpacity.get(layer.groupId) ?? 1) : 1;
      const kfTrack = isKeyframeProject ? project.keyframeTracks?.[layer.id] : undefined;
      const kfVal = isKeyframeProject
        ? evaluateLayerTrackAtTime(kfTrack, timeSec)
        : null;

      const drawInto = (targetCtx: CanvasRenderingContext2D, applyFilters: boolean) => {
        targetCtx.save();
        targetCtx.globalAlpha = Math.max(0, Math.min(1, layer.opacity * gOp * (kfVal ? kfVal.opacity : 1)));
        targetCtx.globalCompositeOperation = applyFilters
          ? ((layer.blend || 'source-over') as GlobalCompositeOperation)
          : 'source-over';

        if (kfVal) {
          if (applyFilters && 'filter' in targetCtx) {
            const filters: string[] = [];
            if (kfVal.blur > 0.05) filters.push(`blur(${(kfVal.blur * sx).toFixed(2)}px)`);
            if (kfVal.brightness !== undefined && Math.abs(kfVal.brightness - 1) > 0.02)
              filters.push(`brightness(${kfVal.brightness.toFixed(2)})`);
            if (kfVal.hueRotate !== undefined && Math.abs(kfVal.hueRotate) > 0.5)
              filters.push(`hue-rotate(${kfVal.hueRotate.toFixed(1)}deg)`);
            if (kfVal.saturate !== undefined && Math.abs(kfVal.saturate - 1) > 0.02)
              filters.push(`saturate(${kfVal.saturate.toFixed(2)})`);
            if (kfVal.contrast !== undefined && Math.abs(kfVal.contrast - 1) > 0.02)
              filters.push(`contrast(${kfVal.contrast.toFixed(2)})`);
            if (filters.length > 0) targetCtx.filter = filters.join(' ');
          }
          const ax = (kfTrack?.anchorX ?? 0.5) * W;
          const ay = (kfTrack?.anchorY ?? 0.5) * H;
          targetCtx.translate(ax + kfVal.x * sx, ay + kfVal.y * sy);
          if (kfVal.rotation !== 0) targetCtx.rotate((kfVal.rotation * Math.PI) / 180);
          if (kfVal.skewX && Math.abs(kfVal.skewX) > 0.1)
            targetCtx.transform(1, 0, Math.tan((kfVal.skewX * Math.PI) / 180), 1, 0, 0);
          targetCtx.scale(
            kfVal.scaleX * (kfVal.flipX ? -1 : 1),
            kfVal.scaleY * (kfVal.flipY ? -1 : 1)
          );
          targetCtx.translate(-ax, -ay);
        }

        targetCtx.drawImage(layerFinal, 0, 0, W, H);
        targetCtx.restore();
      };

      const receivesLight = activeLights.length > 0 && doesLayerReceiveLight(layer);
      if (receivesLight) {
        singleLayerCtx.clearRect(0, 0, W, H);
        drawInto(singleLayerCtx, false);
        // Phase 1: cast shadows BEHIND this lit layer
        for (const lt of activeLights) {
          renderLightEffectOnCanvas(
            ctx,
            singleLayerCv,
            {
              ...lt.cfg,
              shadowStrength: lt.cfg.shadowStrength * lt.alpha,
              intensity: lt.cfg.intensity * lt.alpha,
              rimStrength: (lt.cfg.rimStrength ?? 1) * lt.alpha,
            },
            {
              includeShadowOnLayer: true,
              drawIntoSeparateLightLayer: false,
              renderPass: 'shadow',
              timeSec,
            }
          );
        }
      }

      // Draw the layer itself
      drawInto(ctx, true);

      // Phase 2: shadow terminator + key-wrap diffuse + 2-pass rim highlight strictly ON this lit layer
      if (receivesLight) {
        for (const lt of activeLights) {
          renderLightEffectOnCanvas(
            ctx,
            singleLayerCv,
            {
              ...lt.cfg,
              shadowStrength: lt.cfg.shadowStrength * lt.alpha,
              intensity: lt.cfg.intensity * lt.alpha,
              rimStrength: (lt.cfg.rimStrength ?? 1) * lt.alpha,
            },
            {
              includeShadowOnLayer: true,
              drawIntoSeparateLightLayer: false,
              renderPass: 'lit',
              timeSec,
            }
          );
        }
      }
    } catch {
      // Skip invalid image data
    }
  }

  return out;
}

export function applyChromaticAberration(canvas: HTMLCanvasElement, shiftPx: number): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  const src = ctx.getImageData(0, 0, w, h);
  const out = ctx.createImageData(w, h);
  const sd = src.data;
  const od = out.data;
  const s = Math.round(shiftPx);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const rx = Math.max(0, Math.min(w - 1, x - s));
      const bx = Math.max(0, Math.min(w - 1, x + s));
      const rIdx = (y * w + rx) * 4;
      const bIdx = (y * w + bx) * 4;
      od[idx] = sd[rIdx];
      od[idx + 1] = sd[idx + 1];
      od[idx + 2] = sd[bIdx + 2];
      od[idx + 3] = Math.max(sd[idx + 3], Math.round((sd[rIdx + 3] + sd[bIdx + 3]) * 0.5));
    }
  }
  ctx.putImageData(out, 0, 0);
}

export function applyPixelateFilter(canvas: HTMLCanvasElement, blockSize: number): void {
  const sz = Math.max(2, Math.min(32, Math.round(blockSize)));
  const w = canvas.width;
  const h = canvas.height;
  const tmp = document.createElement('canvas');
  tmp.width = Math.max(1, Math.round(w / sz));
  tmp.height = Math.max(1, Math.round(h / sz));
  const tx = tmp.getContext('2d')!;
  tx.imageSmoothingEnabled = false;
  tx.drawImage(canvas, 0, 0, tmp.width, tmp.height);

  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, 0, 0, w, h);
  ctx.restore();
}

export function applySharpenFilter(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  const src = ctx.getImageData(0, 0, w, h);
  const out = ctx.createImageData(w, h);
  const d = src.data;
  const o = out.data;
  const kernel = [0, -1, 0, -1, 5, -1, 0, -1, 0];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (d[idx + 3] === 0) continue;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const sx = Math.max(0, Math.min(w - 1, x + kx));
          const sy = Math.max(0, Math.min(h - 1, y + ky));
          const si = (sy * w + sx) * 4;
          const wt = kernel[(ky + 1) * 3 + (kx + 1)];
          r += d[si] * wt;
          g += d[si + 1] * wt;
          b += d[si + 2] * wt;
        }
      }
      o[idx] = Math.max(0, Math.min(255, r));
      o[idx + 1] = Math.max(0, Math.min(255, g));
      o[idx + 2] = Math.max(0, Math.min(255, b));
      o[idx + 3] = d[idx + 3];
    }
  }
  ctx.putImageData(out, 0, 0);
}

export function applyPosterize(canvas: HTMLCanvasElement, levels: number): void {
  const ctx = canvas.getContext('2d')!;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const step = 255 / Math.max(1, levels - 1);
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    d[i] = Math.round(d[i] / step) * step;
    d[i + 1] = Math.round(d[i + 1] / step) * step;
    d[i + 2] = Math.round(d[i + 2] / step) * step;
  }
  ctx.putImageData(img, 0, 0);
}

export function applyFilmGrain(canvas: HTMLCanvasElement, amount: number): void {
  const ctx = canvas.getContext('2d')!;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const n = (Math.random() - 0.5) * 2 * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

export function applyAutoOutlineToCanvas(
  canvas: HTMLCanvasElement,
  color: string,
  thickness: number
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  const t = Math.max(1, Math.min(12, Math.round(thickness)));
  const sil = fxSilCanvas ?? document.createElement('canvas');
  ensureCanvasSize(sil, w, h);
  const sx = sil.getContext('2d')!;
  sx.clearRect(0, 0, w, h);
  sx.globalCompositeOperation = 'source-over';
  sx.drawImage(canvas, 0, 0);
  sx.globalCompositeOperation = 'source-in';
  sx.fillStyle = color;
  sx.fillRect(0, 0, w, h);
  sx.globalCompositeOperation = 'source-over';

  const orig = fxAuxCanvas ?? document.createElement('canvas');
  ensureCanvasSize(orig, w, h);
  const ox = orig.getContext('2d')!;
  ox.clearRect(0, 0, w, h);
  ox.drawImage(canvas, 0, 0);

  ctx.clearRect(0, 0, w, h);
  for (let dy = -t; dy <= t; dy++) {
    for (let dx = -t; dx <= t; dx++) {
      if (dx * dx + dy * dy <= t * t + 0.5) {
        ctx.drawImage(sil, dx, dy);
      }
    }
  }
  ctx.drawImage(orig, 0, 0);
}

export function applyDropShadowToCanvas(
  canvas: HTMLCanvasElement,
  color: string,
  offX: number,
  offY: number,
  blur: number
): void {
  const ctx = canvas.getContext('2d')!;
  const orig = fxAuxCanvas ?? document.createElement('canvas');
  ensureCanvasSize(orig, canvas.width, canvas.height);
  const ox = orig.getContext('2d')!;
  ox.clearRect(0, 0, orig.width, orig.height);
  ox.drawImage(canvas, 0, 0);

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowOffsetX = offX;
  ctx.shadowOffsetY = offY;
  ctx.shadowBlur = Math.max(0, blur);
  ctx.drawImage(orig, 0, 0);
  ctx.restore();
}

export function ensureLayerDefaults(layer: Layer): Layer {
  return {
    ...layer,
    alphaLock: layer.alphaLock ?? false,
    clipped: layer.clipped ?? false,
    blend: layer.blend || 'source-over',
    isGroup: layer.isGroup ?? false,
    collapsed: layer.collapsed ?? false,
    groupId: layer.groupId ?? null,
  };
}

export function hexWithAlpha(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  return `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`;
}
