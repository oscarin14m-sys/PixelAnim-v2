import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Grid3X3, PenTool, Search, Star } from 'lucide-react';
import { BRUSHES, BRUSH_CATEGORIES } from '../data/brushesAndTools';
import { BrushCategory, BrushDef, RenderMode, ToolId } from '../types/studio';
import { drawQuadraticSmooth, isEraserBrush } from '../utils/brushEngine';
import {
  QUICK_STRIP_MAX_SIZE,
  clampBrushSize,
  sizeToStripProgress,
  stripProgressToSize,
} from '../utils/quickStrip';

interface BrushStudioPanelProps {
  renderMode?: RenderMode;
  currentTool: ToolId;
  currentBrush: string;
  favoriteBrushes: string[];
  brushSize: number;
  brushOpacity: number;
  brushSpacing: number;
  stabilizer: number;
  scatter: number;
  bucketTolerance: number;
  smoothStrokes: boolean;
  shapeFilled: boolean;
  onSelectBrush: (brushId: string) => void;
  onToggleFavorite: (brushId: string) => void;
  onChangeSize: (size: number) => void;
  onChangeOpacity: (op: number) => void;
  onChangeSpacing: (val: number) => void;
  onChangeStabilizer: (val: number) => void;
  onChangeScatter: (val: number) => void;
  onChangeBucketTolerance: (val: number) => void;
  onToggleSmoothStrokes: () => void;
  onToggleShapeFilled: () => void;
  onOpenDrawTools?: () => void;
  onOpenPixelTools?: () => void;
}

const brushPreviewCache = new Map<string, string>();

function getBrushPreviewDataUrl(brush: BrushDef): string {
  const cached = brushPreviewCache.get(brush.id);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';

  const isPixel = brush.cat === 'Pixel Art' && brush.id !== 'beadchain' && brush.id !== 'chain';
  const w = isPixel ? 116 : 240;
  const h = isPixel ? 38 : 72;
  const scale = isPixel ? 1 : 2;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  if (!ctx) return '';

  const eraser = isEraserBrush(brush.id);
  const color = eraser
    ? '#fb7185'
    : brush.id === 'glow' || brush.id === 'watercolorbloom' || brush.id === 'bubbles' || brush.id === 'wcbloom' || brush.id === 'wcwetedge'
      ? '#38bdf8'
      : brush.id === 'snowflakes'
        ? '#e0f2fe'
        : brush.id === 'nebula' || brush.id === 'velvet' || brush.id === 'velvetwash'
          ? '#c084fc'
          : brush.id === 'ribbon'
            ? '#f472b6'
            : brush.id === 'sunbeam' || brush.id === 'bokehsoft'
              ? '#fde047'
              : brush.id === 'sparks' || brush.id === 'pixelspark'
                ? '#fb923c'
                : brush.id === 'pixeliso'
                  ? '#34d399'
                  : brush.id === 'pixeltile'
                    ? '#f97316'
                    : brush.id === 'smokewisp'
                      ? '#cbd5e1'
                      : brush.id === 'leaf' || brush.id === 'foliage' || brush.id === 'moss'
                        ? '#4ade80'
                        : brush.id === 'glitter' || brush.id === 'sparkles' || brush.id === 'stardust'
                          ? '#fde047'
                          : brush.id === 'chromatic'
                            ? '#f43f5e'
                            : brush.id === 'aurora'
                              ? '#2dd4bf'
                              : brush.id === 'goldleaf'
                                ? '#facc15'
                                : brush.id === 'lightning'
                                  ? '#38bdf8'
                                  : brush.id === 'pixelglow'
                                    ? '#22d3ee'
                                    : brush.id === 'markerchisel'
                                      ? '#fb7185'
                                      : brush.id === 'pastelcrayon'
                                        ? '#fdba74'
                                        : brush.id === 'wetblender'
                                          ? '#7dd3fc'
                                          : brush.id === 'pixelbevel'
                                            ? '#a3e635'
                                            : brush.id === 'wcwash' || brush.id === 'wcbleed' || brush.id === 'wcflat' || brush.id === 'wcdry'
                                              ? '#60a5fa'
                                              : brush.id === 'oilimpasto' || brush.id === 'canvasoil' || brush.id === 'knifeimpasto'
                                                ? '#fbbf24'
                                                : '#f1f5f9';

  // For eraser brushes draw a crisp diagonal hatch strip so the cut reads immediately
  if (eraser) {
    ctx.fillStyle = 'rgba(148,163,184,0.34)';
    ctx.fillRect(6 * scale, 6 * scale, w - 12 * scale, h - 12 * scale);
    ctx.strokeStyle = 'rgba(226,232,240,0.16)';
    ctx.lineWidth = scale;
    for (let x = 0; x < w + h; x += 7 * scale) {
      ctx.beginPath();
      ctx.moveTo(x, 6 * scale);
      ctx.lineTo(x - h, h - 6 * scale);
      ctx.stroke();
    }
  }

  const baseSize =
    brush.cat === 'Pixel Art'
      ? brush.id === 'dither50' || brush.id.startsWith('bayer') || brush.id === 'halftone'
        ? 10
        : brush.id === 'beadchain' || brush.id === 'chain' || brush.id === 'pixeliso' || brush.id === 'pixeltile' || brush.id === 'pixelglow' || brush.id === 'pixelbevel'
          ? 7
          : 5
      : brush.id === 'watercolor' || brush.id === 'wetwatercolor' || brush.id === 'watercolorbloom' || brush.id === 'wcwash' || brush.id === 'wcbloom' || brush.id === 'cloud' || brush.id === 'airbrush' || brush.id === 'nebula' || brush.id === 'sunbeam' || brush.id === 'smokewisp' || brush.id === 'velvet' || brush.id === 'velvetwash' || brush.id === 'aurora'
        ? 16 * scale
        : brush.id === 'impasto' || brush.id === 'oilimpasto' || brush.id === 'canvasoil' || brush.id === 'knifeimpasto' || brush.id === 'gouache' || brush.id === 'fur' || brush.id === 'foliage' || brush.id === 'moss' || brush.id === 'rain' || brush.id === 'glitch' || brush.id === 'ribbon' || brush.id === 'sparks' || brush.id === 'prism' || brush.id === 'snowflakes' || brush.id === 'bubbles' || brush.id === 'goldleaf' || brush.id === 'lightning' || brush.id === 'speedline' || brush.id === 'markerchisel' || brush.id === 'pastelcrayon'
          ? 12.5 * scale
          : brush.id === 'gpen' || brush.id === 'mangaink' || brush.id === 'finebrush' || brush.id === 'nibquill' || brush.id === 'splitpen' || brush.id === 'brushstroke' || brush.id === 'silkink' || brush.id === 'micronpen'
            ? 8 * scale
            : 9.5 * scale;

  const baseOpts = {
    brushId: brush.id,
    size: baseSize,
    color,
    opacity:
      brush.id === 'bayer2x2' || brush.id === 'bayer4x4' || brush.id === 'bayer8x8'
        ? 0.65
        : brush.id === 'marker' || brush.id === 'markerchisel'
          ? 0.88
          : 0.96,
    alphaLock: false,
    symmetry: 'OFF' as const,
    canvasWidth: w,
    canvasHeight: h,
    hueShiftStep: 0,
  };

  if (isPixel) {
    ctx.imageSmoothingEnabled = false;
  } else {
    ctx.imageSmoothingEnabled = true;
  }

  // Expressive tapered S-curve stroke (8 sub-segments with smooth pressure bell curve)
  const useTaper = brush.cat !== 'Pixel Art' && !eraser;
  const pts: { x: number; y: number; ws: number }[] = [];
  const segCount = 10;
  for (let i = 0; i <= segCount; i++) {
    const t = i / segCount;
    const x = (10 + t * 96) * scale;
    const y = (19 - Math.sin(t * Math.PI * 2) * 10.5) * scale;
    // Graceful thin-thick-thin pressure envelope
    const env = useTaper ? 0.36 + Math.sin(t * Math.PI) * 0.84 : 1;
    pts.push({ x, y, ws: env });
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const mid = { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
    drawQuadraticSmooth(
      ctx,
      a,
      { x: mid.x, y: a.y * 0.3 + b.y * 0.7 },
      b,
      { ...baseOpts, widthScale: (a.ws + b.ws) * 0.5, hueShiftStep: i * 18 },
      isPixel ? 0.25 : 0.16
    );
  }

  const url = cv.toDataURL('image/png');
  brushPreviewCache.set(brush.id, url);
  return url;
}

const BrushStrokePreview = React.memo(function BrushStrokePreview({ brush }: { brush: BrushDef }) {
  const src = useMemo(() => getBrushPreviewDataUrl(brush), [brush]);
  return (
    <div className="flex h-[32px] w-[78px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[radial-gradient(circle_at_30%_25%,rgba(30,41,59,0.72),rgba(2,6,23,0.88))] border border-white/[0.1] shadow-inner">
      {src ? (
        <img
          src={src}
          alt=""
          className="h-full w-full object-contain"
          style={{ imageRendering: brush.cat === 'Pixel Art' ? 'pixelated' : 'auto' }}
        />
      ) : null}
    </div>
  );
});

export const BrushStudioPanel: React.FC<BrushStudioPanelProps> = React.memo(({
  renderMode = 'hd',
  currentTool,
  currentBrush,
  favoriteBrushes,
  brushSize,
  brushOpacity,
  brushSpacing,
  stabilizer,
  scatter,
  bucketTolerance,
  smoothStrokes,
  shapeFilled,
  onSelectBrush,
  onToggleFavorite,
  onChangeSize,
  onChangeOpacity,
  onChangeSpacing,
  onChangeStabilizer,
  onChangeScatter,
  onChangeBucketTolerance,
  onToggleSmoothStrokes,
  onToggleShapeFilled,
  onOpenDrawTools,
  onOpenPixelTools,
}) => {
  const [activeCat, setActiveCat] = useState<'Favoritos' | 'Todos' | BrushCategory>(
    renderMode === 'pixel' ? 'Pixel Art' : 'Todos'
  );
  const [query, setQuery] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    setActiveCat(renderMode === 'pixel' ? 'Pixel Art' : 'Todos');
  }, [renderMode]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = BRUSHES.filter((b) => {
      if (activeCat === 'Favoritos' && !favoriteBrushes.includes(b.id)) return false;
      if (activeCat !== 'Todos' && activeCat !== 'Favoritos' && b.cat !== activeCat) return false;
      if (q && !b.name.toLowerCase().includes(q) && !b.description.toLowerCase().includes(q)) return false;
      return true;
    });

    const groups: { category: BrushCategory; items: BrushDef[] }[] = [];
    for (const cat of BRUSH_CATEGORIES) {
      const items = list.filter((b) => b.cat === cat);
      if (items.length > 0) groups.push({ category: cat, items });
    }
    return groups;
  }, [activeCat, query, favoriteBrushes]);

  return (
    <div className="flex h-full flex-col gap-3.5 overflow-hidden">
      {/* Dynamics Controls (Clean: Size + Opacity always visible; advanced inside 1-click toggle) */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-white/[0.07] bg-black/20 p-3 shrink-0">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-medium text-gray-300">Tamaño</span>
            <label className="flex items-center gap-1 rounded-md border border-white/15 bg-black/30 px-1.5 py-0.5">
              <input
                type="number"
                min={1}
                max={QUICK_STRIP_MAX_SIZE}
                value={brushSize}
                aria-label="Tamaño de pincel (px)"
                data-testid="input-brush-size-2d"
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (!Number.isNaN(v)) onChangeSize(clampBrushSize(v));
                }}
                className="w-14 bg-transparent text-right font-mono font-bold text-[var(--studio-accent)] tabular-nums outline-none"
              />
              <span className="font-mono text-[10px] text-gray-400">px</span>
            </label>
          </div>
          <input
            type="range"
            min={0}
            max={1000}
            step={1}
            value={Math.round(sizeToStripProgress(brushSize, QUICK_STRIP_MAX_SIZE) * 1000)}
            aria-label="Control de tamaño de pincel"
            onChange={(e) =>
              onChangeSize(stripProgressToSize(parseInt(e.target.value, 10) / 1000, QUICK_STRIP_MAX_SIZE))
            }
            className="w-full"
          />
          <div className="grid grid-cols-6 gap-1">
            {[
              { sz: 1, label: '1' },
              { sz: 4, label: '4' },
              { sz: 16, label: '16' },
              { sz: 64, label: '64' },
              { sz: 500, label: '500' },
              { sz: 10000, label: '10K' },
            ].map(({ sz, label }) => (
              <button
                key={sz}
                type="button"
                onClick={() => onChangeSize(sz)}
                className={`min-h-[26px] rounded-md font-mono text-[10px] font-semibold transition ${
                  brushSize === sz
                    ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                    : 'bg-white/[0.05] text-gray-300 hover:bg-white/[0.1]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-gray-300">Opacidad</span>
            <span className="font-mono font-bold text-[var(--studio-accent)] tabular-nums">{Math.round(brushOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={5}
            max={100}
            value={Math.round(brushOpacity * 100)}
            onChange={(e) => onChangeOpacity(parseInt(e.target.value, 10) / 100)}
            className="w-full"
          />
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-gray-300">Distancia de pincel</span>
            <span className="font-mono font-bold text-[var(--studio-accent)] tabular-nums">
              {brushSpacing >= 100 ? '100 · Normal' : `${brushSpacing}`}
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={100}
            aria-label="Distancia de pincel"
            data-testid="brush-spacing-slider"
            value={brushSpacing}
            onChange={(e) => onChangeSpacing(parseInt(e.target.value, 10))}
            className="w-full"
          />
          <div className="grid grid-cols-4 gap-1">
            {[10, 25, 50, 100].map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => onChangeSpacing(sp)}
                className={`min-h-[22px] rounded-md font-mono text-[10px] font-semibold transition ${
                  brushSpacing === sp
                    ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                    : 'bg-white/[0.05] text-gray-300 hover:bg-white/[0.1]'
                }`}
              >
                {sp === 100 ? 'Normal' : sp}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex items-center justify-between rounded-lg px-1 py-1 text-[11px] font-medium text-[var(--studio-muted)] transition hover:text-white"
        >
          <span>Ajustes avanzados</span>
          <span className="flex items-center gap-1.5 font-mono text-[10px]">
            Estab {stabilizer}
            <ChevronDown className={`h-3.5 w-3.5 transition ${showAdvanced ? 'rotate-180' : ''}`} />
          </span>
        </button>

        {showAdvanced && (
          <div className="flex flex-col gap-2.5 border-t border-white/[0.06] pt-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1 text-[10px] text-[var(--studio-muted)]">
                <span>Estabilizador: <b className="font-mono text-white">{stabilizer}</b></span>
                <input
                  type="range"
                  min={0}
                  max={10}
                  value={stabilizer}
                  onChange={(e) => onChangeStabilizer(parseInt(e.target.value, 10))}
                  className="min-w-0 w-full"
                />
              </label>
              <label className="flex flex-col gap-1 text-[10px] text-[var(--studio-muted)]">
                <span>Dispersión: <b className="font-mono text-white">{Math.round(scatter * 100)}%</b></span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(scatter * 100)}
                  onChange={(e) => onChangeScatter(parseInt(e.target.value, 10) / 100)}
                  className="min-w-0 w-full"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-[10px] text-[var(--studio-muted)]">
              <span>Tolerancia Bote / Varita: <b className="font-mono text-white">{bucketTolerance}</b></span>
              <input
                type="range"
                min={0}
                max={100}
                value={bucketTolerance}
                onChange={(e) => onChangeBucketTolerance(parseInt(e.target.value, 10))}
                className="min-w-0 w-full"
              />
            </label>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onToggleSmoothStrokes}
                className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                  smoothStrokes
                    ? 'border-[var(--studio-accent)]/60 bg-[var(--studio-accent)]/15 text-white'
                    : 'border-white/[0.08] bg-white/[0.03] text-[var(--studio-muted)]'
                }`}
              >
                Suavizado: {smoothStrokes ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={onToggleShapeFilled}
                className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                  shapeFilled
                    ? 'border-[var(--studio-accent)]/60 bg-[var(--studio-accent)]/15 text-white'
                    : 'border-white/[0.08] bg-white/[0.03] text-[var(--studio-muted)]'
                }`}
              >
                Relleno: {shapeFilled ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        )}

        {(onOpenDrawTools || onOpenPixelTools) && (
          <div className="grid grid-cols-2 gap-1.5 border-t border-white/[0.06] pt-2">
            {onOpenDrawTools && (
              <button
                type="button"
                data-testid="btn-open-draw-tools"
                onClick={onOpenDrawTools}
                className="flex items-center justify-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1.5 text-[10px] font-semibold text-gray-200 transition hover:border-[var(--studio-accent)]/60 hover:text-white"
                title="Licuar, Pluma Bézier, Clonar, Perspectiva, Reglas, Stylus y Creador de Pincel"
              >
                <PenTool className="h-3 w-3 text-[var(--studio-accent)]" />
                <span>Dibujo+</span>
              </button>
            )}
            {onOpenPixelTools && (
              <button
                type="button"
                data-testid="btn-open-pixel-tools"
                onClick={onOpenPixelTools}
                className="flex items-center justify-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1.5 text-[10px] font-semibold text-gray-200 transition hover:border-[var(--studio-accent)]/60 hover:text-white"
                title="Tilemap 3×3, Subdivisión, Auto-Outline, Reemplazar Color, RotSprite y Auditor"
              >
                <Grid3X3 className="h-3 w-3 text-emerald-400" />
                <span>Pixel+</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Search & Category Tabs */}
      <div className="flex flex-col gap-2 shrink-0">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--studio-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar pincel..."
            aria-label="Buscar pincel"
            className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] py-1.5 pl-8 pr-2.5 text-xs text-white placeholder-[var(--studio-muted)] outline-none focus:border-[var(--studio-accent)]"
          />
        </div>

        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {(['Todos', 'Favoritos', ...BRUSH_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCat(cat)}
              className={`min-h-[30px] rounded-md px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap shrink-0 transition ${
                activeCat === cat
                  ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                  : 'bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Organized Categorized Brush List */}
      <div className="studio-scroll flex-1 overflow-y-auto pr-1 flex flex-col gap-3">
        {grouped.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--studio-muted)]">
            No se encontraron pinceles.
          </p>
        ) : (
          grouped.map((group) => (
            <div key={group.category} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between border-b border-[var(--studio-border)] pb-1">
                <span className="text-[11px] font-bold text-gray-300">{group.category}</span>
                <span className="font-mono text-[10px] text-[var(--studio-muted)]">{group.items.length}</span>
              </div>
              <div className="flex flex-col gap-1">
                {group.items.map((brush) => {
                  const isActive =
                    (currentTool === 'brush' || currentTool === 'eraser') &&
                    currentBrush === brush.id;
                  const isFav = favoriteBrushes.includes(brush.id);

                  return (
                    <div
                      key={brush.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                        isActive
                          ? 'border-[var(--studio-accent)]/70 bg-[var(--studio-accent)]/12 text-white'
                          : 'border-white/[0.05] bg-white/[0.025] text-gray-200 hover:bg-white/[0.06]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectBrush(brush.id)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <div className={isActive ? 'text-[var(--studio-accent)]' : 'text-gray-300'}>
                          <BrushStrokePreview brush={brush} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-semibold">{brush.name}</span>
                            {brush.isNew && (
                              <span className="text-[10px] font-bold text-[var(--studio-accent)]">Nuevo</span>
                            )}
                          </div>
                          <p className="truncate text-[10px] text-[var(--studio-muted)]">
                            {brush.description}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleFavorite(brush.id)}
                        aria-label={`Marcar ${brush.name} como favorito`}
                        className={`p-1 rounded transition ${
                          isFav ? 'text-amber-400' : 'text-gray-500 hover:text-gray-300'
                        }`}
                      >
                        <Star className="h-3.5 w-3.5" fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
});
