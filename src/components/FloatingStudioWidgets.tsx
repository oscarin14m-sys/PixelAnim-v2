import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  GripVertical,
  Image as ImageIcon,
  Pipette,
  RotateCcw,
  Volume2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Point } from '../types/studio';
import {
  CanvasRulerConfig,
  sampleCubicBezier,
} from '../utils/studioExtras';
import { hexToRgb, rgbToHex } from '../utils/color';

// #46 Floating Reference Window
interface FloatingReferenceWindowProps {
  open: boolean;
  onClose: () => void;
  onPickColor: (hex: string) => void;
}

export const FloatingReferenceWindow: React.FC<FloatingReferenceWindowProps> = ({
  open,
  onClose,
  onPickColor,
}) => {
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [opacity, setOpacity] = useState(0.95);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 88, y: 84 });
  const [eyedropperOn, setEyedropperOn] = useState(false);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleHeaderDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
  };
  const handleHeaderMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    setPos({
      x: Math.max(8, Math.min(window.innerWidth - 220, e.clientX - dragRef.current.dx)),
      y: Math.max(8, Math.min(window.innerHeight - 140, e.clientY - dragRef.current.dy)),
    });
  };
  const handleHeaderUp = () => {
    dragRef.current = null;
  };

  const handlePickPixel = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!eyedropperOn || !imgRef.current) return;
    const img = imgRef.current;
    const rect = img.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ry = (e.clientY - rect.top) / Math.max(1, rect.height);
    const cv = document.createElement('canvas');
    cv.width = img.naturalWidth || 1;
    cv.height = img.naturalHeight || 1;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    const px = Math.min(cv.width - 1, Math.max(0, Math.floor(rx * cv.width)));
    const py = Math.min(cv.height - 1, Math.max(0, Math.floor(ry * cv.height)));
    const d = ctx.getImageData(px, py, 1, 1).data;
    onPickColor(rgbToHex(d[0], d[1], d[2]));
    setEyedropperOn(false);
  };

  return (
    <div
      data-testid="floating-reference-window"
      style={{ left: pos.x, top: pos.y, opacity }}
      className="fixed z-40 w-56 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)] shadow-2xl overflow-hidden"
    >
      <div
        onPointerDown={handleHeaderDown}
        onPointerMove={handleHeaderMove}
        onPointerUp={handleHeaderUp}
        className="flex cursor-move items-center justify-between border-b border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1.5 select-none"
      >
        <span className="flex items-center gap-1 text-[11px] font-bold text-[var(--studio-text)]">
          <GripVertical className="h-3.5 w-3.5 text-[var(--studio-muted)]" />
          Referencia
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Cuentagotas en referencia"
            onClick={() => setEyedropperOn((v) => !v)}
            className={`rounded p-1 ${
              eyedropperOn
                ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                : 'text-[var(--studio-muted)] hover:text-white'
            }`}
          >
            <Pipette className="h-3 w-3" />
          </button>
          <button
            type="button"
            title="Cerrar referencia"
            onClick={onClose}
            className="rounded p-1 text-[var(--studio-muted)] hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="flex h-44 items-center justify-center overflow-hidden bg-black/35">
        {imgUrl ? (
          <img
            ref={imgRef}
            src={imgUrl}
            alt="Referencia"
            onClick={handlePickPixel}
            style={{ transform: `scale(${zoom})` }}
            className={`max-h-full max-w-full object-contain transition-transform ${
              eyedropperOn ? 'cursor-crosshair' : ''
            }`}
          />
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex flex-col items-center gap-1.5 rounded-lg border border-dashed border-[var(--studio-border)] px-4 py-3 text-[11px] text-[var(--studio-muted)] hover:border-[var(--studio-accent)] hover:text-white"
          >
            <ImageIcon className="h-5 w-5" />
            Cargar imagen
          </button>
        )}
      </div>

      <div className="flex flex-col gap-1.5 border-t border-[var(--studio-border)] p-2 text-[10px]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
            className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1"
            aria-label="Alejar referencia"
          >
            <ZoomOut className="h-3 w-3" />
          </button>
          <span className="flex-1 text-center font-mono text-[var(--studio-muted)]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, z + 0.25))}
            className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1"
            aria-label="Acercar referencia"
          >
            <ZoomIn className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] px-1.5 py-1 font-semibold"
          >
            Cambiar
          </button>
        </div>
        <label className="flex items-center gap-2 text-[var(--studio-muted)]">
          <span>Opac.</span>
          <input
            type="range"
            min={0.2}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) => setOpacity(parseFloat(e.target.value))}
            className="flex-1"
          />
        </label>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const reader = new FileReader();
            reader.onload = () => setImgUrl(String(reader.result || ''));
            reader.readAsDataURL(f);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
};

// #47 Floating Navigator Minimap
interface FloatingNavigatorProps {
  open: boolean;
  previewSrc: string | null;
  zoom: number;
  onResetView: () => void;
  onClose: () => void;
}

export const FloatingNavigator: React.FC<FloatingNavigatorProps> = ({
  open,
  previewSrc,
  zoom,
  onResetView,
  onClose,
}) => {
  if (!open) return null;
  const boxScale = Math.max(22, Math.min(100, Math.round(100 / Math.max(0.5, zoom))));

  return (
    <div
      data-testid="floating-navigator"
      className="fixed bottom-16 right-4 z-30 w-36 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-1.5 shadow-xl"
    >
      <div className="mb-1 flex items-center justify-between px-1 text-[10px] font-bold text-[var(--studio-text)]">
        <span>Navegador</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onResetView}
            title="Centrar vista"
            className="text-[var(--studio-muted)] hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Cerrar navegador"
            className="text-[var(--studio-muted)] hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>
      <div className="relative flex h-24 items-center justify-center overflow-hidden rounded-lg border border-[var(--studio-border)] checker-bg">
        {previewSrc ? (
          <img src={previewSrc} alt="Miniatura" className="max-h-full max-w-full object-contain" />
        ) : (
          <span className="text-[9px] text-[var(--studio-muted)]">Lienzo</span>
        )}
        <div
          style={{ width: `${boxScale}%`, height: `${boxScale}%` }}
          className="pointer-events-none absolute rounded border border-[var(--studio-accent)] bg-[var(--studio-accent)]/10"
        />
      </div>
      <div className="mt-1 text-center font-mono text-[9px] text-[var(--studio-muted)]">
        Zoom {Math.round(zoom * 100)}%
      </div>
    </div>
  );
};

// #50 Before/After Split Comparator Overlay
interface BeforeAfterOverlayProps {
  open: boolean;
  beforeSrc: string | null;
  onClose: () => void;
}

export const BeforeAfterOverlay: React.FC<BeforeAfterOverlayProps> = ({
  open,
  beforeSrc,
  onClose,
}) => {
  const [split, setSplit] = useState(50);
  if (!open || !beforeSrc) return null;

  return (
    <div
      data-testid="before-after-overlay"
      className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center"
    >
      <div className="pointer-events-auto relative h-[68vh] w-[72vw] max-w-3xl overflow-hidden rounded-xl border border-[var(--studio-accent)] bg-black/20 shadow-2xl">
        <img
          src={beforeSrc}
          alt="Antes"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain bg-[var(--studio-bg)]"
        />
        <div
          style={{ left: `${split}%` }}
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--studio-accent)] shadow"
        />
        <div className="absolute left-3 top-3 rounded bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white">
          ANTES ({split}%)
        </div>
        <div className="absolute right-3 top-3 flex items-center gap-2 rounded bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white">
          DESPUÉS
          <button type="button" onClick={onClose} className="text-red-300 hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={split}
          onChange={(e) => setSplit(parseInt(e.target.value, 10))}
          aria-label="Comparador antes y después"
          className="absolute bottom-3 left-6 right-6 accent-[var(--studio-accent)]"
        />
      </div>
    </div>
  );
};

// #2 Editable Bezier Pen Curve Overlay
interface BezierPenOverlayProps {
  open: boolean;
  canvasW: number;
  canvasH: number;
  onRasterize: (points: Point[]) => void;
  onClose: () => void;
}

export const BezierPenOverlay: React.FC<BezierPenOverlayProps> = ({
  open,
  canvasW,
  canvasH,
  onRasterize,
  onClose,
}) => {
  const [pts, setPts] = useState<[Point, Point, Point, Point]>([
    { x: 0.15, y: 0.7 },
    { x: 0.35, y: 0.2 },
    { x: 0.65, y: 0.8 },
    { x: 0.85, y: 0.25 },
  ]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const boxRef = useRef<SVGSVGElement | null>(null);

  if (!open) return null;

  const handleMove = (e: React.PointerEvent) => {
    if (dragIdx === null || !boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    const nx = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height));
    setPts((prev) => {
      const next = [...prev] as [Point, Point, Point, Point];
      next[dragIdx] = { x: nx, y: ny };
      return next;
    });
  };

  const handleApply = () => {
    const scaled = sampleCubicBezier(
      { x: pts[0].x * canvasW, y: pts[0].y * canvasH },
      { x: pts[1].x * canvasW, y: pts[1].y * canvasH },
      { x: pts[2].x * canvasW, y: pts[2].y * canvasH },
      { x: pts[3].x * canvasW, y: pts[3].y * canvasH },
      48
    );
    onRasterize(scaled);
    onClose();
  };

  return (
    <div
      data-testid="bezier-pen-overlay"
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/25"
    >
      <div className="flex w-[80vw] max-w-2xl flex-col gap-2 rounded-xl border border-[var(--studio-accent)] bg-[var(--studio-panel)]/95 p-3 shadow-2xl">
        <div className="flex items-center justify-between text-xs font-bold text-[var(--studio-text)]">
          <span>Pluma Bézier — Arrastra los 4 nodos y rasteriza</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={handleApply}
              className="flex items-center gap-1 rounded-md bg-[var(--studio-accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--studio-accent-fg)]"
            >
              <Check className="h-3.5 w-3.5" /> Rasterizar
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[11px]"
            >
              Cancelar
            </button>
          </div>
        </div>
        <svg
          ref={boxRef}
          viewBox="0 0 100 60"
          onPointerMove={handleMove}
          onPointerUp={() => setDragIdx(null)}
          onPointerLeave={() => setDragIdx(null)}
          className="h-72 w-full rounded-lg border border-[var(--studio-border)] bg-black/35 touch-none"
        >
          <line
            x1={pts[0].x * 100}
            y1={pts[0].y * 60}
            x2={pts[1].x * 100}
            y2={pts[1].y * 60}
            stroke="#38bdf8"
            strokeWidth={0.4}
            strokeDasharray="1.5 1.5"
          />
          <line
            x1={pts[3].x * 100}
            y1={pts[3].y * 60}
            x2={pts[2].x * 100}
            y2={pts[2].y * 60}
            stroke="#38bdf8"
            strokeWidth={0.4}
            strokeDasharray="1.5 1.5"
          />
          <path
            d={`M ${pts[0].x * 100} ${pts[0].y * 60} C ${pts[1].x * 100} ${pts[1].y * 60}, ${pts[2].x * 100} ${pts[2].y * 60}, ${pts[3].x * 100} ${pts[3].y * 60}`}
            fill="none"
            stroke="var(--studio-accent)"
            strokeWidth={1.2}
            strokeLinecap="round"
          />
          {pts.map((p, i) => (
            <circle
              key={i}
              cx={p.x * 100}
              cy={p.y * 60}
              r={i === 0 || i === 3 ? 2.4 : 1.9}
              fill={i === 0 || i === 3 ? '#facc15' : '#38bdf8'}
              stroke="#0f172a"
              strokeWidth={0.6}
              className="cursor-grab"
              onPointerDown={(e) => {
                (e.currentTarget as SVGCircleElement).setPointerCapture(e.pointerId);
                setDragIdx(i);
              }}
            />
          ))}
        </svg>
      </div>
    </div>
  );
};

// #37 4-Corner Warp Overlay
interface WarpOverlayProps {
  open: boolean;
  layerPreviewSrc: string | null;
  canvasW: number;
  canvasH: number;
  onApply: (corners: {
    tl: Point;
    tr: Point;
    br: Point;
    bl: Point;
  }) => void;
  onClose: () => void;
}

export const WarpQuadOverlay: React.FC<WarpOverlayProps> = ({
  open,
  layerPreviewSrc,
  canvasW,
  canvasH,
  onApply,
  onClose,
}) => {
  const [corners, setCorners] = useState([
    { x: 0.1, y: 0.1 },
    { x: 0.9, y: 0.1 },
    { x: 0.9, y: 0.9 },
    { x: 0.1, y: 0.9 },
  ]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (open) {
      setCorners([
        { x: 0.1, y: 0.1 },
        { x: 0.9, y: 0.1 },
        { x: 0.9, y: 0.9 },
        { x: 0.1, y: 0.9 },
      ]);
    }
  }, [open]);

  if (!open) return null;

  const handleMove = (e: React.PointerEvent) => {
    if (dragIdx === null || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setCorners((prev) => prev.map((c, i) => (i === dragIdx ? { x: nx, y: ny } : c)));
  };

  return (
    <div
      data-testid="warp-quad-overlay"
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/40"
    >
      <div className="flex w-[80vw] max-w-xl flex-col gap-2 rounded-xl border border-[var(--studio-accent)] bg-[var(--studio-panel)] p-3 shadow-2xl">
        <div className="flex items-center justify-between text-xs font-bold text-[var(--studio-text)]">
          <span>Warp / Perspectiva 4 Esquinas</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                onApply({
                  tl: { x: corners[0].x * canvasW, y: corners[0].y * canvasH },
                  tr: { x: corners[1].x * canvasW, y: corners[1].y * canvasH },
                  br: { x: corners[2].x * canvasW, y: corners[2].y * canvasH },
                  bl: { x: corners[3].x * canvasW, y: corners[3].y * canvasH },
                });
                onClose();
              }}
              className="flex items-center gap-1 rounded-md bg-[var(--studio-accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--studio-accent-fg)]"
            >
              <Check className="h-3.5 w-3.5" /> Aplicar
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[11px]"
            >
              Cancelar
            </button>
          </div>
        </div>
        <div className="relative h-72 w-full overflow-hidden rounded-lg border border-[var(--studio-border)] checker-bg">
          {layerPreviewSrc && (
            <img
              src={layerPreviewSrc}
              alt="Capa"
              className="pointer-events-none absolute inset-0 h-full w-full object-contain opacity-35"
            />
          )}
          <svg
            ref={svgRef}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            onPointerMove={handleMove}
            onPointerUp={() => setDragIdx(null)}
            onPointerLeave={() => setDragIdx(null)}
            className="relative h-full w-full touch-none"
          >
            <polygon
              points={corners.map((c) => `${c.x * 100},${c.y * 100}`).join(' ')}
              fill="rgba(56,189,248,0.12)"
              stroke="var(--studio-accent)"
              strokeWidth={0.9}
            />
            {corners.map((c, i) => (
              <circle
                key={i}
                cx={c.x * 100}
                cy={c.y * 100}
                r={3.2}
                fill="#facc15"
                stroke="#0f172a"
                strokeWidth={0.8}
                className="cursor-grab"
                onPointerDown={(e) => {
                  (e.currentTarget as SVGCircleElement).setPointerCapture(e.pointerId);
                  setDragIdx(i);
                }}
              />
            ))}
          </svg>
        </div>
      </div>
    </div>
  );
};

// #19 Audio Waveform Strip
interface AudioWaveformStripProps {
  peaks: number[];
  audioName: string | null;
  progress: number; // 0..1
  onRemove: () => void;
}

export const AudioWaveformStrip: React.FC<AudioWaveformStripProps> = ({
  peaks,
  audioName,
  progress,
  onRemove,
}) => {
  if (!audioName || peaks.length === 0) return null;
  return (
    <div
      data-testid="audio-waveform-strip"
      className="flex h-9 items-center gap-2 border-t border-[var(--studio-border)] bg-[var(--studio-surface)] px-3"
    >
      <Volume2 className="h-3.5 w-3.5 shrink-0 text-[var(--studio-accent)]" />
      <span className="max-w-[110px] truncate text-[10px] font-semibold text-[var(--studio-text)]">
        {audioName}
      </span>
      <div className="relative flex h-6 flex-1 items-center gap-[1px] overflow-hidden rounded bg-black/25 px-1">
        {peaks.map((p, i) => {
          const active = i / peaks.length <= progress;
          return (
            <div
              key={i}
              style={{ height: `${Math.max(12, Math.round(p * 100))}%` }}
              className={`flex-1 rounded-sm ${
                active ? 'bg-[var(--studio-accent)]' : 'bg-[var(--studio-muted)]/45'
              }`}
            />
          );
        })}
      </div>
      <button
        type="button"
        onClick={onRemove}
        className="rounded p-0.5 text-[var(--studio-muted)] hover:text-red-400"
        title="Quitar audio"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

// #4 Compact Ruler Indicator SVG overlay
export const CanvasRulerGuideBadge: React.FC<{
  ruler: CanvasRulerConfig;
  onChange: (r: CanvasRulerConfig) => void;
}> = ({ ruler, onChange }) => {
  if (ruler.kind === 'off') return null;
  const rgb = hexToRgb('#38bdf8');
  return (
    <div
      style={{
        borderColor: `rgba(${rgb.r},${rgb.g},${rgb.b},0.55)`,
      }}
      className="pointer-events-auto fixed bottom-16 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border bg-[var(--studio-panel)]/95 px-3 py-1 text-[10px] font-bold text-[var(--studio-text)] shadow-lg"
    >
      <span>
        Regla: {ruler.kind === 'circle' ? 'Círculo' : ruler.kind === 'ellipse' ? 'Elipse' : 'Escuadra'}
      </span>
      <input
        type="range"
        min={0.08}
        max={0.48}
        step={0.02}
        value={ruler.rx}
        onChange={(e) => onChange({ ...ruler, rx: parseFloat(e.target.value) })}
        className="w-16"
        aria-label="Tamaño de regla"
      />
      <button
        type="button"
        onClick={() => onChange({ ...ruler, kind: 'off' })}
        className="text-red-300 hover:text-white"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
};
