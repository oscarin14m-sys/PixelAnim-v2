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
    description: 'Hoja rayada realista con margen rojo, anillado metálico, fibras y dobleces',
    previewBg:
      'repeating-linear-gradient(to bottom, transparent 0 5px, rgba(96,136,184,0.45) 5px 6px), linear-gradient(90deg, transparent 18%, rgba(214,88,108,0.6) 18% 20%, transparent 20%), linear-gradient(145deg, #fffdf8 0%, #efe9da 100%)',
  },
  {
    id: 'notebook_grid',
    label: 'Cuadrícula',
    defaultColor: '#f6f7f2',
    defaultWrinkles: 55,
    supportsBinding: true,
    description: 'Cuaderno cuadriculado clásico con sombra de lomo, pliegues y pulpa natural',
    previewBg:
      'linear-gradient(rgba(96,136,184,0.38) 1px, transparent 1px), linear-gradient(90deg, rgba(96,136,184,0.38) 1px, transparent 1px), linear-gradient(145deg, #fcfdf9 0%, #eaeee3 100%)',
  },
  {
    id: 'notebook_dotted',
    label: 'Puntos',
    defaultColor: '#f8f3e6',
    defaultWrinkles: 45,
    supportsBinding: true,
    description: 'Libreta Bullet Journal crema con puntos sutiles, motas y arrugas suaves',
    previewBg:
      'radial-gradient(rgba(120,113,108,0.55) 1px, transparent 1.2px), linear-gradient(145deg, #fdfaf2 0%, #eee6d4 100%)',
  },
  {
    id: 'watercolor_paper',
    label: 'Papel Acuarela',
    defaultColor: '#f8f4e8',
    defaultWrinkles: 70,
    supportsBinding: false,
    description: 'Algodón 300g prensado en frío con relieve de hoyuelos, luz rasante y fibra',
    previewBg:
      'radial-gradient(circle at 28% 35%, rgba(215,198,170,0.45), transparent 55%), radial-gradient(circle at 75% 70%, rgba(190,174,148,0.4), transparent 50%), #f8f4e8',
  },
  {
    id: 'parchment',
    label: 'Pergamino',
    defaultColor: '#e8d6b2',
    defaultWrinkles: 75,
    supportsBinding: false,
    description: 'Hoja antigua con cercos de café, grietas finas, bordes tostados y dobleces',
    previewBg:
      'radial-gradient(circle at 50% 50%, #f1e2c2 25%, #caa972 100%)',
  },
  {
    id: 'crumpled_paper',
    label: 'Hoja Arrugada',
    defaultColor: '#f4f2ec',
    defaultWrinkles: 90,
    supportsBinding: false,
    description: 'Papel estrujado y alisado con facetas 3D de luz y sombra marcadas',
    previewBg:
      'linear-gradient(128deg, #faf8f4 0%, #d4cec3 32%, #f9f7f2 34%, #ded8cd 68%, #fcfaf6 70%, #cbc3b6 100%)',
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
  const half = Math.max(2, width * 0.52);

  // Subtle organic curve so creases look like real bent paper instead of ruler lines
  const bend = (pHash(Math.round(x0), Math.round(y0), 91) - 0.5) * len * 0.04;
  const cx = (x0 + x1) * 0.5 + nx * bend;
  const cy = (y0 + y1) * 0.5 + ny * bend;

  ctx.save();
  // 1. Wide ambient valley shadow + bounce highlight across the fold plane
  const gShadow = ctx.createLinearGradient(
    cx - nx * half * 1.35,
    cy - ny * half * 1.35,
    cx + nx * half * 1.35,
    cy + ny * half * 1.35
  );
  gShadow.addColorStop(0, 'rgba(60, 48, 34, 0)');
  gShadow.addColorStop(0.36, `rgba(60, 48, 34, ${(0.09 * strength).toFixed(3)})`);
  gShadow.addColorStop(0.47, `rgba(52, 40, 28, ${(0.22 * strength).toFixed(3)})`);
  gShadow.addColorStop(0.53, `rgba(255, 254, 249, ${(0.42 * strength).toFixed(3)})`);
  gShadow.addColorStop(0.68, `rgba(255, 253, 246, ${(0.12 * strength).toFixed(3)})`);
  gShadow.addColorStop(1, 'rgba(255, 253, 246, 0)');
  ctx.strokeStyle = gShadow;
  ctx.lineWidth = width * 1.35;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();

  // 2. Crisp paper fiber ridge highlight right along the apex
  ctx.strokeStyle = `rgba(255, 255, 252, ${(0.52 * strength).toFixed(3)})`;
  ctx.lineWidth = Math.max(0.75, width * 0.08);
  ctx.beginPath();
  ctx.moveTo(x0 + nx * 0.85, y0 + ny * 0.85);
  ctx.quadraticCurveTo(cx + nx * 0.85, cy + ny * 0.85, x1 + nx * 0.85, y1 + ny * 0.85);
  ctx.stroke();

  // 3. Fine shadow trough alongside the ridge
  ctx.strokeStyle = `rgba(52, 42, 30, ${(0.24 * strength).toFixed(3)})`;
  ctx.lineWidth = Math.max(0.75, width * 0.075);
  ctx.beginPath();
  ctx.moveTo(x0 - nx * 0.85, y0 - ny * 0.85);
  ctx.quadraticCurveTo(cx - nx * 0.85, cy - ny * 0.85, x1 - nx * 0.85, y1 - ny * 0.85);
  ctx.stroke();
  ctx.restore();
}

function drawWavyLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  amp: number,
  freq: number,
  phase: number
): void {
  const segs = 14;
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI * freq + phase) * amp;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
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

  // 2. High-detail procedural tooth, cotton dimples, & organic undulating buckles
  const texW = Math.min(384, Math.max(96, Math.round(w * 0.5)));
  const texH = Math.min(384, Math.max(96, Math.round(h * 0.5)));
  const grainCv = document.createElement('canvas');
  grainCv.width = texW;
  grainCv.height = texH;
  const gctx = grainCv.getContext('2d')!;
  const img = gctx.createImageData(texW, texH);
  const d = img.data;
  const isWc = style === 'watercolor_paper';
  const isParch = style === 'parchment';
  const isCrumpled = style === 'crumpled_paper';
  const grainScale = isWc ? 22 : isParch ? 22 : isCrumpled ? 17 : 12;

  for (let py = 0; py < texH; py++) {
    const ny = py / texH;
    for (let px = 0; px < texW; px++) {
      const nx = px / texW;
      // Layered low-frequency paper buckles
      const wave1 = Math.sin(nx * Math.PI * 3.1 + Math.cos(ny * Math.PI * 2.4) * 1.15);
      const wave2 = Math.cos(ny * Math.PI * 4.7 + Math.sin(nx * Math.PI * 3.8) * 0.95);
      const wave3 = Math.sin((nx + ny) * Math.PI * 7.6) * 0.45;
      const wave4 = Math.cos((nx - ny * 1.3) * Math.PI * 10.2) * 0.25;
      const buckle =
        (wave1 * 0.42 + wave2 * 0.32 + wave3 * 0.16 + wave4 * 0.1) *
        (isWc || isCrumpled ? 17 : 11) *
        wr;

      // Micro tooth & multi-octave cold-press cotton dimples for watercolor paper
      let tooth = (pHash(px, py, 19) - 0.5) * grainScale;
      if (isWc) {
        const pit1 = Math.sin(px * 0.78 + Math.sin(py * 0.32) * 1.2) * Math.cos(py * 0.74);
        const pit2 = Math.sin(px * 1.65 + py * 1.28) * 0.52;
        const pit3 = Math.cos(px * 2.4 - py * 2.1) * 0.28;
        const cotton = (pit1 + pit2 + pit3) * 8.2;
        // Directional micro-relief shading so dimples catch raking studio light
        const dxRelief = Math.cos(px * 0.78) * 2.6;
        tooth += cotton + dxRelief;
      }

      // Organic mottling for aged parchment
      const mottle = isParch
        ? (Math.sin(nx * 9.5 + wave1) * Math.cos(ny * 8.2 + wave2) * 15 +
            Math.sin((nx * 19 + ny * 14) + wave3) * 5.5)
        : 0;

      // Gentle directional desk-lamp lighting (brighter top-left, softly shaded bottom-right)
      const lamp = ((1 - (nx * 0.55 + ny * 0.45)) - 0.48) * (isParch ? 18 : 13);

      const delta = buckle + tooth + mottle + lamp;
      const idx = (py * texW + px) * 4;
      d[idx] = clampByte(baseRgb.r + delta);
      d[idx + 1] = clampByte(baseRgb.g + delta * (isParch ? 0.91 : 0.985));
      d[idx + 2] = clampByte(baseRgb.b + delta * (isParch ? 0.76 : 0.955));
      d[idx + 3] = 255;
    }
  }
  gctx.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalAlpha = 0.84;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(grainCv, 0, 0, w, h);
  ctx.restore();

  // 3. Organic cellulose fibers + faint wood-pulp flecks
  const fiberCount = Math.min(340, Math.max(60, Math.round((w * h) / 1800)));
  ctx.save();
  ctx.lineWidth = Math.max(0.5, Math.min(1.25, Math.min(w, h) * 0.0014));
  for (let i = 0; i < fiberCount; i++) {
    const fx = pHash(i, w, 31) * w;
    const fy = pHash(i, h, 47) * h;
    const ang = pHash(i, w + h, 59) * Math.PI * 2;
    const flen = (4 + pHash(i, 7, 73) * 12) * Math.max(0.6, Math.min(1.6, Math.min(w, h) / 480));
    const dark = pHash(i, 3, 89) > 0.44;
    ctx.strokeStyle = dark
      ? isParch
        ? 'rgba(102, 64, 24, 0.14)'
        : 'rgba(108, 96, 80, 0.10)'
      : 'rgba(255, 255, 252, 0.20)';
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    const midX = fx + Math.cos(ang + 0.35) * flen * 0.5;
    const midY = fy + Math.sin(ang + 0.35) * flen * 0.5;
    ctx.quadraticCurveTo(midX, midY, fx + Math.cos(ang) * flen, fy + Math.sin(ang) * flen);
    ctx.stroke();
  }

  // Tiny warm pulp specks (authentic recycled/cotton paper feel)
  const speckCount = Math.min(140, Math.max(24, Math.round((w * h) / 4200)));
  for (let i = 0; i < speckCount; i++) {
    const sx = pHash(i, 19, 131) * w;
    const sy = pHash(i, 29, 137) * h;
    const sr = 0.5 + pHash(i, 41, 139) * 1.1;
    ctx.fillStyle = isParch
      ? 'rgba(92, 56, 20, 0.24)'
      : 'rgba(122, 106, 84, 0.16)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 4. Aged stains & capillary coffee/foxing rings on parchment
  if (isParch) {
    const stains = 7;
    for (let i = 0; i < stains; i++) {
      const sx = pHash(i, 11, 101) * w;
      const sy = pHash(i, 23, 103) * h;
      const sr = Math.min(w, h) * (0.12 + pHash(i, 37, 107) * 0.24);
      const sg = ctx.createRadialGradient(sx, sy, sr * 0.08, sx, sy, sr);
      sg.addColorStop(0, 'rgba(155, 104, 42, 0.08)');
      sg.addColorStop(0.68, 'rgba(130, 82, 28, 0.05)');
      sg.addColorStop(0.88, 'rgba(110, 62, 16, 0.13)');
      sg.addColorStop(1, 'rgba(110, 62, 16, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Delicate coffee cup / water ring stains
    for (let i = 0; i < 2; i++) {
      const rx = (0.28 + pHash(i, 5, 191) * 0.5) * w;
      const ry = (0.24 + pHash(i, 9, 193) * 0.52) * h;
      const rr = Math.min(w, h) * (0.1 + pHash(i, 13, 197) * 0.06);
      ctx.save();
      ctx.strokeStyle = 'rgba(112, 68, 22, 0.14)';
      ctx.lineWidth = Math.max(1.2, Math.min(w, h) * 0.004);
      ctx.beginPath();
      ctx.arc(rx, ry, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(150, 96, 36, 0.08)';
      ctx.lineWidth = Math.max(2.4, Math.min(w, h) * 0.01);
      ctx.beginPath();
      ctx.arc(rx, ry, rr * 0.96, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 5. Realistic paper folds & 3D polygonal crumpled facets
  if (wr > 0.02) {
    const baseThick = Math.max(9, Math.min(w, h) * 0.058);
    if (isCrumpled) {
      const facets: [number, number, number, number][] = [
        [0, 0.22, 0.44, 0.13],
        [0.44, 0.13, 1.0, 0.26],
        [0.44, 0.13, 0.35, 0.54],
        [0.0, 0.61, 0.35, 0.54],
        [0.35, 0.54, 0.76, 0.46],
        [0.76, 0.46, 1.0, 0.62],
        [0.76, 0.46, 0.68, 1.0],
        [0.35, 0.54, 0.22, 1.0],
        [0.14, 0.0, 0.44, 0.13],
        [0.82, 0.0, 0.76, 0.46],
        [0.0, 0.84, 0.35, 0.54],
        [0.52, 0.78, 1.0, 0.85],
        [0.2, 0.32, 0.62, 0.3],
        [0.62, 0.3, 0.52, 0.78],
        [0.2, 0.32, 0.0, 0.61],
        [0.52, 0.78, 0.22, 1.0],
      ];
      const shadeTris: [number, number, number, number, number, number, number][] = [
        [0, 0, 0.44, 0.13, 0, 0.22, 0.06],
        [0.44, 0.13, 0.82, 0, 0.76, 0.46, -0.055],
        [0.35, 0.54, 0.76, 0.46, 0.68, 1.0, 0.055],
        [0, 0.61, 0.35, 0.54, 0.22, 1.0, -0.05],
        [0.2, 0.32, 0.62, 0.3, 0.35, 0.54, 0.045],
        [0.76, 0.46, 1.0, 0.26, 1.0, 0.62, -0.048],
      ];
      for (const [ax, ay, bx, by, cx, cy, alpha] of shadeTris) {
        ctx.fillStyle =
          alpha > 0
            ? `rgba(255,255,252,${(alpha * wr * 2.4).toFixed(3)})`
            : `rgba(58,46,32,${(Math.abs(alpha) * wr * 2.1).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(ax * w, ay * h);
        ctx.lineTo(bx * w, by * h);
        ctx.lineTo(cx * w, cy * h);
        ctx.closePath();
        ctx.fill();
      }
      for (const [x0, y0, x1, y1] of facets) {
        drawCreaseLine(ctx, x0 * w, y0 * h, x1 * w, y1 * h, baseThick * 0.92, wr * 1.08);
      }
    } else if (style === 'notebook' || style === 'notebook_grid' || style === 'notebook_dotted') {
      drawCreaseLine(ctx, 0, h * 0.508, w, h * 0.492, baseThick * 1.18, wr * 0.92);
      drawCreaseLine(ctx, w * 0.74, 0, w, h * 0.23, baseThick * 0.88, wr * 0.82);
      drawCreaseLine(ctx, 0, h * 0.25, w * 0.38, h * 0.0, baseThick * 0.72, wr * 0.58);
      drawCreaseLine(ctx, w * 0.14, h * 0.85, w * 0.66, h * 0.65, baseThick * 0.72, wr * 0.62);
      drawCreaseLine(ctx, w * 0.58, h * 0.34, w * 0.99, h * 0.57, baseThick * 0.64, wr * 0.52);
    } else {
      drawCreaseLine(ctx, w * 0.04, h * 0.38, w * 0.54, h * 0.1, baseThick * 1.25, wr * 0.66);
      drawCreaseLine(ctx, w * 0.48, h * 0.68, w * 0.98, h * 0.34, baseThick * 1.15, wr * 0.58);
      drawCreaseLine(ctx, w * 0.18, h * 0.94, w * 0.82, h * 0.76, baseThick * 1.0, wr * 0.5);
    }
  }

  // 6. Notebook ruling / graph / dot pattern (subtly wavy so ink rides the paper creases!)
  const waveAmp = wr * Math.max(0.2, Math.min(1.6, h * 0.0018));
  if (style === 'notebook') {
    const lineGap = Math.max(12, Math.round(h / 24));
    const topMargin = Math.round(h * 0.115);
    const marginX = Math.round(w * (showBinding ? 0.148 : 0.11));

    ctx.save();
    for (let ly = topMargin, li = 0; ly < h - lineGap * 0.4; ly += lineGap, li++) {
      const inkVar = 0.3 + pHash(li, w, 173) * 0.12;
      ctx.strokeStyle = `rgba(68, 122, 184, ${inkVar.toFixed(3)})`;
      ctx.lineWidth = Math.max(0.7, h * 0.0018);
      drawWavyLine(ctx, 0, ly + 0.5, w, ly + 0.5, waveAmp, 2.2, li * 0.7);
    }
    // Classic school double top header line
    ctx.strokeStyle = 'rgba(68, 122, 184, 0.52)';
    ctx.lineWidth = Math.max(1, h * 0.0024);
    drawWavyLine(ctx, 0, topMargin - 2.5, w, topMargin - 2.5, waveAmp, 2.0, 0.2);

    // Double red margin rule
    ctx.strokeStyle = 'rgba(212, 74, 96, 0.62)';
    ctx.lineWidth = Math.max(1, w * 0.0022);
    drawWavyLine(ctx, marginX, 0, marginX, h, waveAmp * 0.85, 1.8, 0.4);
    ctx.strokeStyle = 'rgba(212, 74, 96, 0.26)';
    ctx.lineWidth = Math.max(0.7, w * 0.0012);
    drawWavyLine(
      ctx,
      marginX + Math.max(2.6, w * 0.0046),
      0,
      marginX + Math.max(2.6, w * 0.0046),
      h,
      waveAmp * 0.85,
      1.8,
      0.4
    );
    ctx.restore();
  } else if (style === 'notebook_grid') {
    const step = Math.max(10, Math.round(Math.min(w, h) / 26));
    const marginX = Math.round(w * (showBinding ? 0.132 : 0.095));
    ctx.save();
    for (let gx = 0; gx <= w; gx += step) {
      const major = Math.round(gx / step) % 5 === 0;
      ctx.strokeStyle = major ? 'rgba(64, 114, 172, 0.36)' : 'rgba(96, 144, 194, 0.23)';
      ctx.lineWidth = major ? Math.max(0.9, w * 0.0018) : Math.max(0.6, w * 0.001);
      drawWavyLine(ctx, gx + 0.5, 0, gx + 0.5, h, waveAmp * 0.6, 2.0, gx * 0.05);
    }
    for (let gy = 0; gy <= h; gy += step) {
      const major = Math.round(gy / step) % 5 === 0;
      ctx.strokeStyle = major ? 'rgba(64, 114, 172, 0.36)' : 'rgba(96, 144, 194, 0.23)';
      ctx.lineWidth = major ? Math.max(0.9, h * 0.0018) : Math.max(0.6, h * 0.001);
      drawWavyLine(ctx, 0, gy + 0.5, w, gy + 0.5, waveAmp * 0.6, 2.0, gy * 0.05);
    }
    ctx.strokeStyle = 'rgba(212, 74, 96, 0.48)';
    ctx.lineWidth = Math.max(0.9, w * 0.002);
    drawWavyLine(ctx, marginX, 0, marginX, h, waveAmp * 0.65, 1.8, 0.3);
    ctx.restore();
  } else if (style === 'notebook_dotted') {
    const step = Math.max(12, Math.round(Math.min(w, h) / 22));
    const dotR = Math.max(0.95, Math.min(2.6, step * 0.078));
    ctx.save();
    for (let gy = step; gy < h; gy += step) {
      for (let gx = step; gx < w; gx += step) {
        if (showBinding && gx < w * 0.088) continue;
        const a = 0.38 + pHash(gx, gy, 151) * 0.14;
        ctx.fillStyle = `rgba(112, 102, 92, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(gx, gy, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 7. Realistic twin-wire metallic spiral coils, cast shadows & punched holes
  if (showBinding && (style === 'notebook' || style === 'notebook_grid' || style === 'notebook_dotted')) {
    const spineW = Math.max(16, w * 0.075);
    const spineGrad = ctx.createLinearGradient(0, 0, spineW, 0);
    spineGrad.addColorStop(0, 'rgba(26, 22, 18, 0.32)');
    spineGrad.addColorStop(0.45, 'rgba(26, 22, 18, 0.10)');
    spineGrad.addColorStop(1, 'rgba(26, 22, 18, 0)');
    ctx.fillStyle = spineGrad;
    ctx.fillRect(0, 0, spineW, h);

    const holes = Math.max(6, Math.min(18, Math.round(h / 46)));
    const hx = Math.max(11, w * 0.044);
    const hr = Math.max(3.2, Math.min(10.5, Math.min(w, h) * 0.0135));
    const gap = h / (holes + 0.6);

    for (let i = 0; i < holes; i++) {
      const hy = gap * (i + 0.8);

      // Soft cast shadow from punch hole & wire onto sheet
      ctx.fillStyle = 'rgba(20, 18, 16, 0.22)';
      ctx.beginPath();
      ctx.ellipse(hx + hr * 0.28, hy + hr * 0.35, hr * 1.15, hr * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deep punched hole cavity
      ctx.fillStyle = 'rgba(24, 27, 34, 0.84)';
      ctx.beginPath();
      ctx.arc(hx, hy, hr, 0, Math.PI * 2);
      ctx.fill();

      // Crisp inner rim highlight on lower-right edge of punched paper
      ctx.strokeStyle = 'rgba(255, 255, 248, 0.72)';
      ctx.lineWidth = Math.max(0.85, hr * 0.22);
      ctx.beginPath();
      ctx.arc(hx, hy, hr * 1.06, Math.PI * 0.08, Math.PI * 0.92);
      ctx.stroke();

      // Metallic twin-wire shadow on paper
      ctx.strokeStyle = 'rgba(15, 18, 22, 0.28)';
      ctx.lineWidth = Math.max(1.8, hr * 0.42);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, hy + hr * 0.12);
      ctx.quadraticCurveTo(hx * 0.52, hy - hr * 0.35, hx - hr * 0.12, hy + hr * 0.25);
      ctx.stroke();

      // Metallic coil body (gunmetal gradient)
      const wireGrad = ctx.createLinearGradient(0, hy - hr * 0.8, 0, hy + hr * 0.4);
      wireGrad.addColorStop(0, '#eef2f7');
      wireGrad.addColorStop(0.45, '#64748b');
      wireGrad.addColorStop(1, '#1e293b');
      ctx.strokeStyle = wireGrad;
      ctx.lineWidth = Math.max(1.5, hr * 0.34);
      for (const offset of [-hr * 0.2, hr * 0.16]) {
        ctx.beginPath();
        ctx.moveTo(0, hy + offset - hr * 0.22);
        ctx.quadraticCurveTo(hx * 0.54, hy + offset - hr * 0.85, hx - hr * 0.12, hy + offset);
        ctx.stroke();
      }
      // Bright specular wire gleam
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = Math.max(0.7, hr * 0.11);
      ctx.beginPath();
      ctx.moveTo(hx * 0.12, hy - hr * 0.46);
      ctx.quadraticCurveTo(hx * 0.48, hy - hr * 0.82, hx * 0.72, hy - hr * 0.38);
      ctx.stroke();
    }
  }

  // 8. Soft realistic edge vignette & aged border scorching
  const edgeR = Math.hypot(w, h) * 0.62;
  const vig = ctx.createRadialGradient(w * 0.48, h * 0.46, edgeR * 0.44, w * 0.5, h * 0.5, edgeR);
  if (isParch) {
    vig.addColorStop(0, 'rgba(92, 56, 20, 0)');
    vig.addColorStop(0.68, 'rgba(92, 56, 20, 0.14)');
    vig.addColorStop(0.92, 'rgba(72, 40, 12, 0.36)');
    vig.addColorStop(1, 'rgba(54, 28, 8, 0.56)');
  } else if (isWc) {
    vig.addColorStop(0, 'rgba(65, 55, 42, 0)');
    vig.addColorStop(0.84, 'rgba(65, 55, 42, 0.06)');
    vig.addColorStop(1, 'rgba(58, 46, 32, 0.20)');
  } else {
    const edgeA = 0.09 + wr * 0.13;
    vig.addColorStop(0, 'rgba(60, 50, 38, 0)');
    vig.addColorStop(0.78, `rgba(60, 50, 38, ${(edgeA * 0.38).toFixed(3)})`);
    vig.addColorStop(1, `rgba(48, 38, 26, ${edgeA.toFixed(3)})`);
  }
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 9. Authentic dog-eared curled bottom-right corner with soft underside shadow
  if (wr > 0.22 && (style === 'notebook' || style === 'notebook_grid' || style === 'crumpled_paper' || style === 'parchment')) {
    const corner = Math.min(w, h) * 0.105;
    ctx.save();
    // Soft cast shadow behind fold
    const sh = ctx.createLinearGradient(w - corner, h - corner, w, h);
    sh.addColorStop(0, 'rgba(40,32,22,0)');
    sh.addColorStop(0.56, `rgba(40,32,22,${(0.2 * wr).toFixed(3)})`);
    sh.addColorStop(0.68, `rgba(255,253,246,${(0.45 * wr).toFixed(3)})`);
    sh.addColorStop(1, `rgba(218,210,196,${(0.32 * wr).toFixed(3)})`);
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.moveTo(w - corner, h);
    ctx.lineTo(w, h - corner);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Subtle crisp curl fold crease
    ctx.strokeStyle = `rgba(255,255,252,${(0.6 * wr).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.8, corner * 0.018);
    ctx.beginPath();
    ctx.moveTo(w - corner, h);
    ctx.lineTo(w, h - corner);
    ctx.stroke();
    ctx.restore();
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
  const wr =
    typeof wrinkles === 'number' && Number.isFinite(wrinkles)
      ? Math.max(0, Math.min(100, Math.round(wrinkles)))
      : meta.defaultWrinkles;
  const showBind = binding ?? meta.supportsBinding;

  if (typeof document === 'undefined') {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, safeW, safeH);
    return;
  }

  // Balanced cache resolution so sheets look sharp while staying light on RAM
  const maxCacheDim = 1280;
  const scale = Math.min(1, maxCacheDim / Math.max(safeW, safeH));
  const cw = Math.max(16, Math.round(safeW * scale));
  const ch = Math.max(16, Math.round(safeH * scale));
  const key = `${style}|${cw}x${ch}|${color}|${wr}|${showBind ? 1 : 0}`;

  let cached = sheetCache.get(key);
  if (cached) {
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
