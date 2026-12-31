import type { PaperSheetStyle } from '../types/studio';

export interface PaperSheetMeta {
  id: PaperSheetStyle;
  label: string;
  defaultColor: string;
  defaultWrinkles: number;
  supportsBinding: boolean;
  description: string;
  /** CSS preview swatch background for compact UI cards */
  previewBg: string;
}

export const PAPER_SHEET_STYLES: PaperSheetMeta[] = [
  {
    id: 'notebook',
    label: 'Libreta',
    defaultColor: '#f7f4eb',
    defaultWrinkles: 65,
    supportsBinding: true,
    description: 'Hoja rayada con margen rojo, perforaciones y arrugas realistas',
    previewBg:
      'repeating-linear-gradient(to bottom, transparent 0 5px, rgba(96,136,184,0.45) 5px 6px), linear-gradient(90deg, transparent 18%, rgba(214,88,108,0.6) 18% 20%, transparent 20%), #f7f4eb',
  },
  {
    id: 'notebook_grid',
    label: 'Cuadrícula',
    defaultColor: '#f6f7f2',
    defaultWrinkles: 55,
    supportsBinding: true,
    description: 'Cuaderno cuadriculado clásico con dobleces y fibra de papel',
    previewBg:
      'linear-gradient(rgba(96,136,184,0.38) 1px, transparent 1px), linear-gradient(90deg, rgba(96,136,184,0.38) 1px, transparent 1px), #f6f7f2',
  },
  {
    id: 'notebook_dotted',
    label: 'Puntos',
    defaultColor: '#f8f3e6',
    defaultWrinkles: 45,
    supportsBinding: true,
    description: 'Libreta Bullet Journal crema con puntos sutiles y pliegues',
    previewBg:
      'radial-gradient(rgba(120,113,108,0.55) 1px, transparent 1.2px), #f8f3e6',
  },
  {
    id: 'watercolor_paper',
    label: 'Papel Acuarela',
    defaultColor: '#f8f4e8',
    defaultWrinkles: 70,
    supportsBinding: false,
    description: 'Papel algodón 300g prensado en frío con grano y ondulación suave',
    previewBg:
      'radial-gradient(circle at 28% 35%, rgba(215,198,170,0.45), transparent 55%), radial-gradient(circle at 75% 70%, rgba(190,174,148,0.4), transparent 50%), #f8f4e8',
  },
  {
    id: 'parchment',
    label: 'Pergamino',
    defaultColor: '#e8d6b2',
    defaultWrinkles: 75,
    supportsBinding: false,
    description: 'Hoja envejecida con manchas cálidas, bordes tostados y dobleces',
    previewBg:
      'radial-gradient(circle at 50% 50%, #f1e2c2 25%, #cfb17f 100%)',
  },
  {
    id: 'crumpled_paper',
    label: 'Hoja Arrugada',
    defaultColor: '#f4f2ec',
    defaultWrinkles: 90,
    supportsBinding: false,
    description: 'Papel doblado y arrugado con pliegues marcados de luz y sombra',
    previewBg:
      'linear-gradient(128deg, #faf8f4 0%, #dcd7cd 32%, #f9f7f2 34%, #e5e0d7 68%, #fcfaf6 70%, #d4cec2 100%)',
  },
];

export function getPaperSheetMeta(id?: PaperSheetStyle): PaperSheetMeta {
  return PAPER_SHEET_STYLES.find((p) => p.id === id) || PAPER_SHEET_STYLES[0];
}

// Fast deterministic hash in [0, 1]
function pHash(x: number, y: number, seed = 17): number {
  let h = Math.imul((x | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (y | 0), 0xc2b2ae35);
  h = Math.imul(h ^ (seed | 0), 0x27d4eb2f);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || '#f7f4eb').replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, 'f').slice(0, 6);
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return { r: 247, g: 244, b: 235 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

// Bounded LRU cache so redrawing the canvas at 60 FPS never regenerates the sheet texture
const SHEET_CACHE_MAX = 8;
const sheetCache = new Map<string, HTMLCanvasElement>();

export function clearPaperSheetCache(): void {
  sheetCache.clear();
}

function drawCreaseLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  strength: number
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const half = Math.max(1.5, width * 0.5);

  ctx.save();
  // Soft shaded valley side
  const gShadow = ctx.createLinearGradient(
    x0 - nx * half,
    y0 - ny * half,
    x0 + nx * half,
    y0 + ny * half
  );
  gShadow.addColorStop(0, 'rgba(65, 52, 38, 0)');
  gShadow.addColorStop(0.45, `rgba(65, 52, 38, ${(0.16 * strength).toFixed(3)})`);
  gShadow.addColorStop(0.51, `rgba(255, 253, 248, ${(0.34 * strength).toFixed(3)})`);
  gShadow.addColorStop(1, 'rgba(255, 253, 248, 0)');
  ctx.strokeStyle = gShadow;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  // Subtle organic mid-fold bend
  const mx = (x0 + x1) * 0.5 + nx * (len * 0.015);
  const my = (y0 + y1) * 0.5 + ny * (len * 0.015);
  ctx.quadraticCurveTo(mx, my, x1, y1);
  ctx.stroke();

  // Sharp micro-highlight ridge right on the crease apex
  ctx.strokeStyle = `rgba(255, 254, 250, ${(0.42 * strength).toFixed(3)})`;
  ctx.lineWidth = Math.max(0.7, width * 0.09);
  ctx.beginPath();
  ctx.moveTo(x0 + nx * 0.8, y0 + ny * 0.8);
  ctx.quadraticCurveTo(mx + nx * 0.8, my + ny * 0.8, x1 + nx * 0.8, y1 + ny * 0.8);
  ctx.stroke();

  // Thin shadow trough adjacent to ridge
  ctx.strokeStyle = `rgba(55, 44, 32, ${(0.18 * strength).toFixed(3)})`;
  ctx.lineWidth = Math.max(0.7, width * 0.08);
  ctx.beginPath();
  ctx.moveTo(x0 - nx * 0.8, y0 - ny * 0.8);
  ctx.quadraticCurveTo(mx - nx * 0.8, my - ny * 0.8, x1 - nx * 0.8, y1 - ny * 0.8);
  ctx.stroke();
  ctx.restore();
}

function renderPaperSheetIntoCanvas(
  w: number,
  h: number,
  style: PaperSheetStyle,
  baseHex: string,
  wrinkleAmt: number,
  showBinding: boolean
): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  const baseRgb = parseHexRgb(baseHex);
  const wr = Math.max(0, Math.min(1, wrinkleAmt / 100));

  // 1. Base paper tone
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // 2. Soft low-frequency shading / undulating paper tooth & watercolor dimples
  const texW = Math.min(256, Math.max(64, Math.round(w * 0.5)));
  const texH = Math.min(256, Math.max(64, Math.round(h * 0.5)));
  const grainCv = document.createElement('canvas');
  grainCv.width = texW;
  grainCv.height = texH;
  const gctx = grainCv.getContext('2d')!;
  const img = gctx.createImageData(texW, texH);
  const d = img.data;
  const isWc = style === 'watercolor_paper';
  const isParch = style === 'parchment';
  const isCrumpled = style === 'crumpled_paper';
  const grainScale = isWc ? 18 : isParch ? 20 : isCrumpled ? 15 : 10;

  for (let py = 0; py < texH; py++) {
    const ny = py / texH;
    for (let px = 0; px < texW; px++) {
      const nx = px / texW;
      // Layered undulating paper waves (simulate soft buckles & crinkles)
      const wave1 = Math.sin(nx * Math.PI * 3.1 + Math.cos(ny * Math.PI * 2.4) * 1.1);
      const wave2 = Math.cos(ny * Math.PI * 4.7 + Math.sin(nx * Math.PI * 3.8) * 0.9);
      const wave3 = Math.sin((nx + ny) * Math.PI * 7.2) * 0.5;
      const buckle = (wave1 * 0.45 + wave2 * 0.35 + wave3 * 0.2) * (isWc || isCrumpled ? 14 : 9) * wr;

      // Cold-press dimpled cotton tooth for watercolor paper
      let tooth = (pHash(px, py, 19) - 0.5) * grainScale;
      if (isWc) {
        const dCell = Math.sin(px * 0.85) * Math.cos(py * 0.82) * 6.5;
        const dCell2 = Math.sin(px * 1.7 + py * 1.3) * 3.2;
        tooth += dCell + dCell2;
      }

      // Organic aged mottling for parchment
      const mottle = isParch
        ? Math.sin(nx * 9.5 + wave1) * Math.cos(ny * 8.2 + wave2) * 14
        : 0;

      const delta = buckle + tooth + mottle;
      const idx = (py * texW + px) * 4;
      d[idx] = clampByte(baseRgb.r + delta);
      d[idx + 1] = clampByte(baseRgb.g + delta * (isParch ? 0.92 : 0.98));
      d[idx + 2] = clampByte(baseRgb.b + delta * (isParch ? 0.78 : 0.95));
      d[idx + 3] = 255;
    }
  }
  gctx.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(grainCv, 0, 0, w, h);
  ctx.restore();

  // 3. Subtle microscopic cellulose fibers (real paper look!)
  const fiberCount = Math.min(260, Math.max(40, Math.round((w * h) / 2200)));
  ctx.save();
  ctx.lineWidth = Math.max(0.5, Math.min(1.2, Math.min(w, h) * 0.0014));
  for (let i = 0; i < fiberCount; i++) {
    const fx = pHash(i, w, 31) * w;
    const fy = pHash(i, h, 47) * h;
    const ang = pHash(i, w + h, 59) * Math.PI * 2;
    const flen = (4 + pHash(i, 7, 73) * 10) * Math.max(0.6, Math.min(1.6, Math.min(w, h) / 480));
    const dark = pHash(i, 3, 89) > 0.45;
    ctx.strokeStyle = dark
      ? isParch
        ? 'rgba(110, 74, 34, 0.12)'
        : 'rgba(115, 102, 86, 0.09)'
      : 'rgba(255, 255, 252, 0.16)';
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + Math.cos(ang) * flen, fy + Math.sin(ang) * flen);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Aged stains / mottling on parchment
  if (isParch) {
    const stains = 6;
    for (let i = 0; i < stains; i++) {
      const sx = pHash(i, 11, 101) * w;
      const sy = pHash(i, 23, 103) * h;
      const sr = Math.min(w, h) * (0.14 + pHash(i, 37, 107) * 0.24);
      const sg = ctx.createRadialGradient(sx, sy, sr * 0.05, sx, sy, sr);
      sg.addColorStop(0, 'rgba(155, 104, 42, 0.11)');
      sg.addColorStop(0.7, 'rgba(130, 82, 28, 0.05)');
      sg.addColorStop(1, 'rgba(130, 82, 28, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 5. Realistic diagonal/horizontal paper folds & creases (controlled by wrinkleAmt!)
  if (wr > 0.02) {
    const baseThick = Math.max(8, Math.min(w, h) * 0.055);
    if (isCrumpled) {
      // Heavily crumpled polygonal facets
      const facets = [
        [0, 0.22, 0.45, 0.12],
        [0.45, 0.12, 1.0, 0.28],
        [0.45, 0.12, 0.36, 0.56],
        [0.0, 0.62, 0.36, 0.56],
        [0.36, 0.56, 0.78, 0.48],
        [0.78, 0.48, 1.0, 0.64],
        [0.78, 0.48, 0.68, 1.0],
        [0.36, 0.56, 0.24, 1.0],
        [0.14, 0.0, 0.45, 0.12],
        [0.82, 0.0, 0.78, 0.48],
        [0.0, 0.85, 0.36, 0.56],
        [0.52, 0.78, 1.0, 0.86],
      ];
      // Subtle triangular facet shading for strong 3D crumpled feel
      const shadeTris: [number, number, number, number, number, number, number][] = [
        [0, 0, 0.45, 0.12, 0, 0.22, 0.05],
        [0.45, 0.12, 0.82, 0, 0.78, 0.48, -0.05],
        [0.36, 0.56, 0.78, 0.48, 0.68, 1.0, 0.045],
        [0, 0.62, 0.36, 0.56, 0.24, 1.0, -0.04],
      ];
      for (const [ax, ay, bx, by, cx, cy, alpha] of shadeTris) {
        ctx.fillStyle =
          alpha > 0
            ? `rgba(255,255,252,${(alpha * wr * 2.2).toFixed(3)})`
            : `rgba(60,48,34,${(Math.abs(alpha) * wr * 1.9).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(ax * w, ay * h);
        ctx.lineTo(bx * w, by * h);
        ctx.lineTo(cx * w, cy * h);
        ctx.closePath();
        ctx.fill();
      }
      for (const [x0, y0, x1, y1] of facets) {
        drawCreaseLine(ctx, x0 * w, y0 * h, x1 * w, y1 * h, baseThick * 0.95, wr * 1.05);
      }
    } else if (style === 'notebook' || style === 'notebook_grid' || style === 'notebook_dotted') {
      // Authentic folded notebook creases: soft center fold + corner dog-ear + subtle crinkles
      drawCreaseLine(ctx, 0, h * 0.51, w, h * 0.495, baseThick * 1.15, wr * 0.88);
      drawCreaseLine(ctx, w * 0.74, 0, w, h * 0.24, baseThick * 0.85, wr * 0.8);
      drawCreaseLine(ctx, 0, h * 0.24, w * 0.38, h * 0.0, baseThick * 0.72, wr * 0.55);
      drawCreaseLine(ctx, w * 0.16, h * 0.84, w * 0.66, h * 0.64, baseThick * 0.7, wr * 0.58);
      drawCreaseLine(ctx, w * 0.56, h * 0.34, w * 0.98, h * 0.58, baseThick * 0.62, wr * 0.48);
    } else {
      // Gentle natural folds for watercolor paper & parchment
      drawCreaseLine(ctx, w * 0.04, h * 0.38, w * 0.54, h * 0.1, baseThick * 1.25, wr * 0.65);
      drawCreaseLine(ctx, w * 0.48, h * 0.68, w * 0.98, h * 0.34, baseThick * 1.15, wr * 0.58);
      drawCreaseLine(ctx, w * 0.18, h * 0.94, w * 0.82, h * 0.76, baseThick * 1.0, wr * 0.48);
    }
  }

  // 6. Notebook ruling / graph / dot pattern (drawn OVER base creases so ink subtly rides paper!)
  if (style === 'notebook') {
    const lineGap = Math.max(12, Math.round(h / 24));
    const topMargin = Math.round(h * 0.115);
    const marginX = Math.round(w * (showBinding ? 0.145 : 0.11));

    // Subtle soft header band
    ctx.save();
    ctx.strokeStyle = 'rgba(72, 126, 186, 0.34)';
    ctx.lineWidth = Math.max(0.7, h * 0.0018);
    for (let ly = topMargin; ly < h - lineGap * 0.4; ly += lineGap) {
      ctx.beginPath();
      ctx.moveTo(0, ly + 0.5);
      ctx.lineTo(w, ly + 0.5);
      ctx.stroke();
    }
    // Slight double header rule near top like a classic school notebook
    ctx.strokeStyle = 'rgba(72, 126, 186, 0.48)';
    ctx.lineWidth = Math.max(1, h * 0.0024);
    ctx.beginPath();
    ctx.moveTo(0, topMargin - 2);
    ctx.lineTo(w, topMargin - 2);
    ctx.stroke();

    // Red vertical margin line
    ctx.strokeStyle = 'rgba(214, 78, 98, 0.58)';
    ctx.lineWidth = Math.max(1, w * 0.0022);
    ctx.beginPath();
    ctx.moveTo(marginX, 0);
    ctx.lineTo(marginX, h);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(214, 78, 98, 0.25)';
    ctx.lineWidth = Math.max(0.7, w * 0.0012);
    ctx.beginPath();
    ctx.moveTo(marginX + Math.max(2.5, w * 0.0045), 0);
    ctx.lineTo(marginX + Math.max(2.5, w * 0.0045), h);
    ctx.stroke();
    ctx.restore();
  } else if (style === 'notebook_grid') {
    const step = Math.max(10, Math.round(Math.min(w, h) / 26));
    const marginX = Math.round(w * (showBinding ? 0.13 : 0.095));
    ctx.save();
    for (let gx = 0; gx <= w; gx += step) {
      const major = Math.round(gx / step) % 5 === 0;
      ctx.strokeStyle = major ? 'rgba(66, 118, 174, 0.34)' : 'rgba(96, 144, 194, 0.22)';
      ctx.lineWidth = major ? Math.max(0.9, w * 0.0018) : Math.max(0.6, w * 0.001);
      ctx.beginPath();
      ctx.moveTo(gx + 0.5, 0);
      ctx.lineTo(gx + 0.5, h);
      ctx.stroke();
    }
    for (let gy = 0; gy <= h; gy += step) {
      const major = Math.round(gy / step) % 5 === 0;
      ctx.strokeStyle = major ? 'rgba(66, 118, 174, 0.34)' : 'rgba(96, 144, 194, 0.22)';
      ctx.lineWidth = major ? Math.max(0.9, h * 0.0018) : Math.max(0.6, h * 0.001);
      ctx.beginPath();
      ctx.moveTo(0, gy + 0.5);
      ctx.lineTo(w, gy + 0.5);
      ctx.stroke();
    }
    // Red margin line
    ctx.strokeStyle = 'rgba(214, 78, 98, 0.44)';
    ctx.lineWidth = Math.max(0.9, w * 0.002);
    ctx.beginPath();
    ctx.moveTo(marginX, 0);
    ctx.lineTo(marginX, h);
    ctx.stroke();
    ctx.restore();
  } else if (style === 'notebook_dotted') {
    const step = Math.max(12, Math.round(Math.min(w, h) / 22));
    const dotR = Math.max(0.9, Math.min(2.6, step * 0.075));
    ctx.save();
    ctx.fillStyle = 'rgba(116, 108, 98, 0.44)';
    for (let gy = step; gy < h; gy += step) {
      for (let gx = step; gx < w; gx += step) {
        if (showBinding && gx < w * 0.085) continue;
        ctx.beginPath();
        ctx.arc(gx, gy, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 7. Optional notebook spiral punch holes & left spine shadow
  if (showBinding && (style === 'notebook' || style === 'notebook_grid' || style === 'notebook_dotted')) {
    const spineW = Math.max(14, w * 0.068);
    const spineGrad = ctx.createLinearGradient(0, 0, spineW, 0);
    spineGrad.addColorStop(0, 'rgba(30, 26, 22, 0.24)');
    spineGrad.addColorStop(0.55, 'rgba(30, 26, 22, 0.06)');
    spineGrad.addColorStop(1, 'rgba(30, 26, 22, 0)');
    ctx.fillStyle = spineGrad;
    ctx.fillRect(0, 0, spineW, h);

    // Punched spiral/ring holes evenly along left side
    const holes = Math.max(6, Math.min(18, Math.round(h / 46)));
    const hx = Math.max(10, w * 0.042);
    const hr = Math.max(3, Math.min(10, Math.min(w, h) * 0.013));
    const gap = h / (holes + 0.6);
    for (let i = 0; i < holes; i++) {
      const hy = gap * (i + 0.8);
      // Inner shadow rim
      ctx.fillStyle = 'rgba(28, 30, 38, 0.72)';
      ctx.beginPath();
      ctx.arc(hx, hy, hr, 0, Math.PI * 2);
      ctx.fill();
      // Crisp lower-right paper bevel highlight
      ctx.strokeStyle = 'rgba(255, 255, 250, 0.65)';
      ctx.lineWidth = Math.max(0.8, hr * 0.2);
      ctx.beginPath();
      ctx.arc(hx, hy, hr * 1.06, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();
      // Subtle metallic wire loop connecting left edge to hole
      ctx.strokeStyle = 'rgba(100, 108, 120, 0.58)';
      ctx.lineWidth = Math.max(1.1, hr * 0.3);
      ctx.beginPath();
      ctx.moveTo(0, hy - hr * 0.22);
      ctx.quadraticCurveTo(hx * 0.5, hy - hr * 0.68, hx - hr * 0.15, hy);
      ctx.stroke();
    }
  }

  // 8. Soft realistic edge shading / aged border vignette
  const edgeR = Math.hypot(w, h) * 0.62;
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, edgeR * 0.45, w * 0.5, h * 0.5, edgeR);
  if (isParch) {
    vig.addColorStop(0, 'rgba(92, 56, 20, 0)');
    vig.addColorStop(0.72, 'rgba(92, 56, 20, 0.12)');
    vig.addColorStop(1, 'rgba(72, 40, 12, 0.44)');
  } else {
    const edgeA = 0.08 + wr * 0.12;
    vig.addColorStop(0, 'rgba(60, 50, 38, 0)');
    vig.addColorStop(0.8, `rgba(60, 50, 38, ${(edgeA * 0.35).toFixed(3)})`);
    vig.addColorStop(1, `rgba(52, 42, 30, ${edgeA.toFixed(3)})`);
  }
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 9. Extra gentle curled bottom-right corner highlight for tactile notebook feel
  if (wr > 0.25 && (style === 'notebook' || style === 'crumpled_paper' || style === 'parchment')) {
    const corner = Math.min(w, h) * 0.11;
    const cg = ctx.createLinearGradient(w - corner, h - corner, w, h);
    cg.addColorStop(0, 'rgba(255,255,255,0)');
    cg.addColorStop(0.65, `rgba(60,48,34,${(0.1 * wr).toFixed(3)})`);
    cg.addColorStop(1, `rgba(255,252,244,${(0.28 * wr).toFixed(3)})`);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(w - corner, h);
    ctx.lineTo(w, h - corner);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  return cv;
}

/**
 * Draws a cached procedural paper sheet (notebook, grid, dotted, watercolor, parchment, crumpled)
 * onto the given 2D canvas context. Safe in Node unit tests (no-ops if DOM/document unavailable).
 */
export function drawPaperSheetToCtx(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  style: PaperSheetStyle,
  baseColor?: string,
  wrinkles?: number,
  binding?: boolean
): void {
  const safeW = Math.max(1, Math.round(w));
  const safeH = Math.max(1, Math.round(h));
  const meta = getPaperSheetMeta(style);
  const color = baseColor || meta.defaultColor;
  const wr = typeof wrinkles === 'number' && Number.isFinite(wrinkles)
    ? Math.max(0, Math.min(100, Math.round(wrinkles)))
    : meta.defaultWrinkles;
  const showBind = binding ?? meta.supportsBinding;

  if (typeof document === 'undefined') {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, safeW, safeH);
    return;
  }

  // Cap cache texture resolution so giant 100K/16K canvases stay super light on RAM
  const maxCacheDim = 1024;
  const scale = Math.min(1, maxCacheDim / Math.max(safeW, safeH));
  const cw = Math.max(16, Math.round(safeW * scale));
  const ch = Math.max(16, Math.round(safeH * scale));
  const key = `${style}|${cw}x${ch}|${color}|${wr}|${showBind ? 1 : 0}`;

  let cached = sheetCache.get(key);
  if (cached) {
    // Refresh LRU order
    sheetCache.delete(key);
    sheetCache.set(key, cached);
  } else {
    cached = renderPaperSheetIntoCanvas(cw, ch, style, color, wr, showBind);
    sheetCache.set(key, cached);
    if (sheetCache.size > SHEET_CACHE_MAX) {
      const oldest = sheetCache.keys().next().value;
      if (oldest) sheetCache.delete(oldest);
    }
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(cached, x, y, safeW, safeH);
  ctx.restore();
}
