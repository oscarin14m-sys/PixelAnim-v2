import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Image as ImageIcon,
  Plus,
  Trash2,
} from 'lucide-react';
import { PIXEL_ART_PALETTE_PRESETS } from '../data/brushesAndTools';
import {
  HSV,
  generateHueShiftedRamp,
  hexToRgb,
  hsvToRgb,
  rgbToHex,
  rgbToHsv,
} from '../utils/color';
import { SavedPaletteCollection } from '../utils/storage';

interface ColorInspectorProps {
  primaryColor: string;
  secondaryColor: string;
  recentColors: string[];
  palette: string[];
  savedPalettes?: SavedPaletteCollection[];
  onChangePrimary: (hex: string, commit?: boolean) => void;
  onSwapColors: () => void;
  onAddColorToPalette: (hex: string) => void;
  onExtractPaletteFromImage: (file: File) => void;
  onSavePaletteCollection?: (name: string, colors: string[]) => void;
  onDeletePaletteCollection?: (id: string) => void;
  onLoadPaletteCollection?: (colors: string[]) => void;
}

type PickerMode = 'wheel' | 'square' | 'sliders';
type HarmonyKind = 'complementary' | 'analogous' | 'triadic' | 'split';

const WHEEL_CANVAS_SIZE = 240;
const RING_OUTER = WHEEL_CANVAS_SIZE / 2 - 4;
const RING_INNER = RING_OUTER * 0.74;
const SQUARE_HALF = Math.floor(RING_INNER * 0.66);

// Single-pass static HSV ring cache (zero per-frame 360-wedge lag)
let sharedHueRingCanvas: HTMLCanvasElement | null = null;

function getCachedHueRingCanvas(): HTMLCanvasElement | null {
  if (sharedHueRingCanvas) return sharedHueRingCanvas;
  if (typeof document === 'undefined') return null;

  const cv = document.createElement('canvas');
  cv.width = WHEEL_CANVAS_SIZE;
  cv.height = WHEEL_CANVAS_SIZE;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(WHEEL_CANVAS_SIZE, WHEEL_CANVAS_SIZE);
  const data = img.data;
  const cx = WHEEL_CANVAS_SIZE / 2;
  const cy = WHEEL_CANVAS_SIZE / 2;

  for (let y = 0; y < WHEEL_CANVAS_SIZE; y++) {
    const dy = y + 0.5 - cy;
    for (let x = 0; x < WHEEL_CANVAS_SIZE; x++) {
      const dx = x + 0.5 - cx;
      const dist = Math.hypot(dx, dy);
      if (dist < RING_INNER - 1.2 || dist > RING_OUTER + 1.2) continue;

      let alpha = 1;
      if (dist > RING_OUTER - 0.8) {
        alpha = Math.max(0, Math.min(1, (RING_OUTER + 1 - dist) / 1.8));
      } else if (dist < RING_INNER + 0.8) {
        alpha = Math.max(0, Math.min(1, (dist - (RING_INNER - 1)) / 1.8));
      }

      let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      const rgb = hsvToRgb(deg, 1, 1);
      const idx = (y * WHEEL_CANVAS_SIZE + x) * 4;
      data[idx] = rgb.r;
      data[idx + 1] = rgb.g;
      data[idx + 2] = rgb.b;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle glass bevel rim around ring edges
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, RING_OUTER, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.arc(cx, cy, RING_INNER, 0, Math.PI * 2);
  ctx.stroke();

  sharedHueRingCanvas = cv;
  return cv;
}

function computeTypedHarmonies(hsv: HSV, kind: HarmonyKind): string[] {
  const mk = (dh: number, s = hsv.s, v = hsv.v) => {
    const c = hsvToRgb((hsv.h + dh + 360) % 360, Math.max(0.28, s), Math.max(0.32, v));
    return rgbToHex(c.r, c.g, c.b);
  };
  switch (kind) {
    case 'complementary':
      return [
        mk(0, hsv.s, Math.max(0.2, hsv.v * 0.72)),
        mk(0),
        mk(180, hsv.s, Math.max(0.2, hsv.v * 0.75)),
        mk(180),
        mk(180, Math.max(0.2, hsv.s * 0.65), Math.min(1, hsv.v * 1.15)),
      ];
    case 'analogous':
      return [mk(-36), mk(-18), mk(0), mk(18), mk(36)];
    case 'triadic':
      return [mk(0), mk(120), mk(240), mk(120, hsv.s * 0.7, Math.min(1, hsv.v * 1.12)), mk(240, hsv.s * 0.7, Math.min(1, hsv.v * 1.12))];
    case 'split':
      return [mk(0), mk(150), mk(210), mk(150, hsv.s * 0.65, Math.min(1, hsv.v * 1.12)), mk(210, hsv.s * 0.65, Math.min(1, hsv.v * 1.12))];
  }
}

export const ColorInspector: React.FC<ColorInspectorProps> = React.memo(({
  primaryColor,
  secondaryColor,
  recentColors,
  palette,
  savedPalettes = [],
  onChangePrimary,
  onSwapColors,
  onAddColorToPalette,
  onExtractPaletteFromImage,
  onSavePaletteCollection,
  onDeletePaletteCollection,
  onLoadPaletteCollection,
}) => {
  const wheelRef = useRef<HTMLCanvasElement | null>(null);
  const squareRef = useRef<HTMLCanvasElement | null>(null);
  const wheelDragZoneRef = useRef<'none' | 'hue' | 'sv'>('none');
  const squareDraggingRef = useRef(false);

  // Refs for lag-free throttled live emission to parent StudioView
  const lastEmittedHexRef = useRef<string>(primaryColor.toLowerCase());
  const pendingHexRef = useRef<string | null>(null);
  const rafEmitRef = useRef<number | null>(null);
  const lastEmitTimeRef = useRef<number>(0);

  const [mode, setMode] = useState<PickerMode>('wheel');
  const [harmonyKind, setHarmonyKind] = useState<HarmonyKind>('complementary');
  const [hsv, setHsv] = useState<HSV>(() => {
    const rgb = hexToRgb(primaryColor);
    return rgbToHsv(rgb.r, rgb.g, rgb.b);
  });
  const hsvRef = useRef<HSV>(hsv);
  hsvRef.current = hsv;

  const [hexInput, setHexInput] = useState(primaryColor.toUpperCase());
  const [copiedHex, setCopiedHex] = useState(false);
  const [newPaletteName, setNewPaletteName] = useState('');
  const [activeSubTab, setActiveSubTab] = useState<'harmonies' | 'palettes' | 'saved'>('palettes');

  const localRgb = useMemo(() => hsvToRgb(hsv.h, hsv.s, hsv.v), [hsv]);
  const localHex = useMemo(
    () => rgbToHex(localRgb.r, localRgb.g, localRgb.b).toLowerCase(),
    [localRgb]
  );
  const harmonies = useMemo(() => computeTypedHarmonies(hsv, harmonyKind), [hsv, harmonyKind]);
  const shadingRamp = useMemo(() => generateHueShiftedRamp(hsv), [hsv]);

  // Cancel any pending rAF on unmount
  useEffect(() => {
    return () => {
      if (rafEmitRef.current !== null) {
        cancelAnimationFrame(rafEmitRef.current);
      }
    };
  }, []);

  // Only sync from parent when an external change occurs (eyedropper, swap, canvas pick),
  // preserving hue when saturation or value drops to 0 during drags.
  useEffect(() => {
    const incoming = primaryColor.toLowerCase();
    if (wheelDragZoneRef.current !== 'none' || squareDraggingRef.current) return;
    if (incoming === lastEmittedHexRef.current) {
      setHexInput(incoming.toUpperCase());
      return;
    }
    lastEmittedHexRef.current = incoming;
    setHexInput(incoming.toUpperCase());
    const parsed = hexToRgb(incoming);
    const next = rgbToHsv(parsed.r, parsed.g, parsed.b);
    setHsv((prev) => ({
      h: next.s < 0.01 || next.v < 0.01 ? prev.h : next.h,
      s: next.s,
      v: next.v,
    }));
  }, [primaryColor]);

  // Smooth rAF + minimum interval throttle so parent StudioView never lags while dragging
  const emitColor = useCallback(
    (hex: string, commit: boolean) => {
      const clean = hex.toLowerCase();
      setHexInput(clean.toUpperCase());
      if (commit) {
        if (rafEmitRef.current !== null) {
          cancelAnimationFrame(rafEmitRef.current);
          rafEmitRef.current = null;
        }
        pendingHexRef.current = null;
        lastEmittedHexRef.current = clean;
        lastEmitTimeRef.current = performance.now();
        onChangePrimary(clean, true);
        return;
      }

      if (clean === lastEmittedHexRef.current && pendingHexRef.current === null) return;
      pendingHexRef.current = clean;

      const flush = () => {
        rafEmitRef.current = null;
        const nextHex = pendingHexRef.current;
        if (!nextHex) return;
        const now = performance.now();
        if (now - lastEmitTimeRef.current < 48) {
          rafEmitRef.current = requestAnimationFrame(flush);
          return;
        }
        pendingHexRef.current = null;
        if (nextHex !== lastEmittedHexRef.current) {
          lastEmittedHexRef.current = nextHex;
          lastEmitTimeRef.current = now;
          onChangePrimary(nextHex, false);
        }
      };

      if (rafEmitRef.current === null) {
        rafEmitRef.current = requestAnimationFrame(flush);
      }
    },
    [onChangePrimary]
  );

  const applyHsv = useCallback(
    (nextHsv: HSV, commit: boolean) => {
      hsvRef.current = nextHsv;
      setHsv(nextHsv);
      const nextRgb = hsvToRgb(nextHsv.h, nextHsv.s, nextHsv.v);
      emitColor(rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b), commit);
    },
    [emitColor]
  );

  const applyHexDirect = useCallback(
    (hex: string, commit = true) => {
      const parsed = hexToRgb(hex);
      const next = rgbToHsv(parsed.r, parsed.g, parsed.b);
      const clean = rgbToHex(parsed.r, parsed.g, parsed.b).toLowerCase();
      setHsv((prev) => ({
        h: next.s < 0.01 || next.v < 0.01 ? prev.h : next.h,
        s: next.s,
        v: next.v,
      }));
      emitColor(clean, commit);
    },
    [emitColor]
  );

  // Paint the fast cached HSV Wheel + SV Square
  useEffect(() => {
    if (mode !== 'wheel') return;
    const cv = wheelRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const W = WHEEL_CANVAS_SIZE;
    const cx = W / 2;
    const cy = W / 2;
    ctx.clearRect(0, 0, W, W);

    // 1. Blit pre-rendered hue ring (~0.1ms)
    const ring = getCachedHueRingCanvas();
    if (ring) ctx.drawImage(ring, 0, 0);

    // 2. SV square
    const x0 = cx - SQUARE_HALF;
    const y0 = cy - SQUARE_HALF;
    const sz = SQUARE_HALF * 2;
    ctx.fillStyle = `hsl(${hsv.h},100%,50%)`;
    ctx.fillRect(x0, y0, sz, sz);

    const gW = ctx.createLinearGradient(x0, y0, x0 + sz, y0);
    gW.addColorStop(0, '#ffffff');
    gW.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gW;
    ctx.fillRect(x0, y0, sz, sz);

    const gB = ctx.createLinearGradient(x0, y0, x0, y0 + sz);
    gB.addColorStop(0, 'rgba(0,0,0,0)');
    gB.addColorStop(1, '#000000');
    ctx.fillStyle = gB;
    ctx.fillRect(x0, y0, sz, sz);

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, sz - 1, sz - 1);

    // 3. Hue indicator ring
    const hRad = (hsv.h * Math.PI) / 180;
    const hRadius = (RING_OUTER + RING_INNER) / 2;
    const hx = cx + Math.cos(hRad) * hRadius;
    const hy = cy + Math.sin(hRad) * hRadius;
    ctx.beginPath();
    ctx.arc(hx, hy, 8, 0, Math.PI * 2);
    ctx.fillStyle = `hsl(${hsv.h},100%,50%)`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 4. SV indicator ring
    const svX = x0 + hsv.s * sz;
    const svY = y0 + (1 - hsv.v) * sz;
    ctx.beginPath();
    ctx.arc(svX, svY, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = localHex;
    ctx.fill();
    ctx.strokeStyle = hsv.v > 0.58 && hsv.s < 0.45 ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.72)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = hsv.v > 0.58 && hsv.s < 0.45 ? '#0f172a' : '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [hsv, localHex, mode]);

  // Paint the full-width SV Square when in 'square' mode
  useEffect(() => {
    if (mode !== 'square') return;
    const cv = squareRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const w = cv.width;
    const h = cv.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = `hsl(${hsv.h},100%,50%)`;
    ctx.fillRect(0, 0, w, h);

    const gW = ctx.createLinearGradient(0, 0, w, 0);
    gW.addColorStop(0, '#ffffff');
    gW.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gW;
    ctx.fillRect(0, 0, w, h);

    const gB = ctx.createLinearGradient(0, 0, 0, h);
    gB.addColorStop(0, 'rgba(0,0,0,0)');
    gB.addColorStop(1, '#000000');
    ctx.fillStyle = gB;
    ctx.fillRect(0, 0, w, h);

    const sx = hsv.s * w;
    const sy = (1 - hsv.v) * h;
    ctx.beginPath();
    ctx.arc(sx, sy, 8, 0, Math.PI * 2);
    ctx.fillStyle = localHex;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.68)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [hsv, localHex, mode]);

  const updateWheelFromEvent = (e: React.PointerEvent<HTMLCanvasElement>, commit: boolean) => {
    const cv = wheelRef.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const scale = WHEEL_CANVAS_SIZE / Math.max(1, r.width);
    const dx = (e.clientX - r.left - r.width / 2) * scale;
    const dy = (e.clientY - r.top - r.height / 2) * scale;
    const dist = Math.hypot(dx, dy);

    if (wheelDragZoneRef.current === 'none') {
      wheelDragZoneRef.current = dist >= RING_INNER - 4 ? 'hue' : 'sv';
    }

    const cur = hsvRef.current;
    if (wheelDragZoneRef.current === 'hue') {
      let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      applyHsv({ h: deg, s: cur.s, v: cur.v }, commit);
    } else {
      const sz = SQUARE_HALF * 2;
      const s = Math.max(0, Math.min(1, (dx + SQUARE_HALF) / sz));
      const v = Math.max(0, Math.min(1, 1 - (dy + SQUARE_HALF) / sz));
      applyHsv({ h: cur.h, s, v }, commit);
    }
  };

  const updateSquareFromEvent = (e: React.PointerEvent<HTMLCanvasElement>, commit: boolean) => {
    const cv = squareRef.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const s = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
    const v = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / Math.max(1, r.height)));
    applyHsv({ h: hsvRef.current.h, s, v }, commit);
  };

  const handleCopyHex = () => {
    const text = localHex.toUpperCase();
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      // ignore clipboard errors in restricted iframes
    }
    setCopiedHex(true);
    window.setTimeout(() => setCopiedHex(false), 1200);
  };

  const commitHexInput = () => {
    const raw = hexInput.trim();
    const norm = raw.startsWith('#') ? raw : `#${raw}`;
    if (/^#[0-9A-Fa-f]{6}$/.test(norm)) {
      applyHexDirect(norm, true);
    } else if (/^#[0-9A-Fa-f]{3}$/.test(norm)) {
      const expanded = `#${norm[1]}${norm[1]}${norm[2]}${norm[2]}${norm[3]}${norm[3]}`;
      applyHexDirect(expanded, true);
    } else {
      setHexInput(localHex.toUpperCase());
    }
  };

  const hueTrack =
    'linear-gradient(90deg,#ff0000 0%,#ffff00 17%,#00ff00 33%,#00ffff 50%,#0000ff 67%,#ff00ff 83%,#ff0000 100%)';
  const satTrack = `linear-gradient(90deg, ${rgbToHex(...Object.values(hsvToRgb(hsv.h, 0, hsv.v)) as [number, number, number])}, ${rgbToHex(...Object.values(hsvToRgb(hsv.h, 1, hsv.v)) as [number, number, number])})`;
  const valTrack = `linear-gradient(90deg, #000000, ${rgbToHex(...Object.values(hsvToRgb(hsv.h, hsv.s, 1)) as [number, number, number])})`;
  const rTrack = `linear-gradient(90deg, rgb(0,${localRgb.g},${localRgb.b}), rgb(255,${localRgb.g},${localRgb.b}))`;
  const gTrack = `linear-gradient(90deg, rgb(${localRgb.r},0,${localRgb.b}), rgb(${localRgb.r},255,${localRgb.b}))`;
  const bTrack = `linear-gradient(90deg, rgb(${localRgb.r},${localRgb.g},0), rgb(${localRgb.r},${localRgb.g},255))`;

  return (
    <div className="studio-scroll flex h-full flex-col gap-3 overflow-y-auto pr-1">
      {/* Live Primary / Secondary Bar + HEX + Copy */}
      <div className="flex items-center gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
        <div className="relative h-10 w-12 shrink-0 overflow-hidden rounded-lg border border-white/25 shadow-inner">
          {/* Top-left: current live color */}
          <input
            type="color"
            value={localHex}
            onChange={(e) => applyHexDirect(e.target.value, true)}
            aria-label="Selector de color primario"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
          <div className="h-full w-full flex">
            <div className="h-full flex-1" style={{ backgroundColor: localHex }} title={`Activo ${localHex.toUpperCase()}`} />
            <div
              className="h-full w-4 border-l border-black/25"
              style={{ backgroundColor: secondaryColor }}
              title={`Secundario ${secondaryColor.toUpperCase()}`}
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-1">
            <input
              type="text"
              value={hexInput}
              maxLength={7}
              onChange={(e) => setHexInput(e.target.value)}
              onBlur={commitHexInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitHexInput();
              }}
              aria-label="Código HEX"
              className="min-w-0 flex-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 font-mono text-[11px] font-bold uppercase text-[var(--studio-text)] tabular-nums outline-none focus:border-[var(--studio-accent)]"
            />
            <button
              type="button"
              onClick={handleCopyHex}
              title="Copiar HEX"
              aria-label="Copiar código HEX"
              className="shrink-0 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1.5 text-[var(--studio-muted)] transition hover:text-[var(--studio-text)]"
            >
              {copiedHex ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onSwapColors}
              title="Intercambiar primario y secundario (X)"
              aria-label="Intercambiar primario y secundario"
              className="shrink-0 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1.5 text-[var(--studio-muted)] transition hover:text-[var(--studio-text)]"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex items-center justify-between font-mono text-[10px] text-[var(--studio-muted)] tabular-nums">
            <span>RGB {localRgb.r},{localRgb.g},{localRgb.b}</span>
            <span>HSV {Math.round(hsv.h)}° {Math.round(hsv.s * 100)}% {Math.round(hsv.v * 100)}%</span>
          </div>
        </div>
      </div>

      {/* Mode Switcher: Rueda / Cuadro / Sliders */}
      <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1">
        {(
          [
            ['wheel', 'Rueda'],
            ['square', 'Cuadro'],
            ['sliders', 'Sliders'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            data-testid={`color-mode-${id}`}
            onClick={() => setMode(id)}
            className={`rounded-md py-1 text-[11px] font-bold transition ${
              mode === id
                ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-sm'
                : 'text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Main Picker Surface */}
      <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3">
        {mode === 'wheel' && (
          <div className="flex flex-col items-center gap-2.5">
            <canvas
              ref={wheelRef}
              width={WHEEL_CANVAS_SIZE}
              height={WHEEL_CANVAS_SIZE}
              onPointerDown={(e) => {
                wheelDragZoneRef.current = 'none';
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore capture errors on restricted WebViews
                }
                updateWheelFromEvent(e, false);
              }}
              onPointerMove={(e) => {
                if (wheelDragZoneRef.current !== 'none') {
                  updateWheelFromEvent(e, false);
                }
              }}
              onPointerUp={(e) => {
                if (wheelDragZoneRef.current !== 'none') {
                  updateWheelFromEvent(e, true);
                  wheelDragZoneRef.current = 'none';
                  try {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                }
              }}
              onPointerCancel={() => {
                wheelDragZoneRef.current = 'none';
              }}
              className="h-[176px] w-[176px] cursor-crosshair select-none touch-none"
            />

            {/* Quick inline Hue / Sat / Val spectrum bars under wheel */}
            <div className="flex w-full flex-col gap-1.5 font-mono text-[10px]">
              <SpectrumSlider
                label="S"
                value={Math.round(hsv.s * 100)}
                min={0}
                max={100}
                suffix="%"
                track={satTrack}
                onInput={(val) => applyHsv({ h: hsvRef.current.h, s: val / 100, v: hsvRef.current.v }, false)}
                onCommit={(val) => applyHsv({ h: hsvRef.current.h, s: val / 100, v: hsvRef.current.v }, true)}
              />
              <SpectrumSlider
                label="V"
                value={Math.round(hsv.v * 100)}
                min={0}
                max={100}
                suffix="%"
                track={valTrack}
                onInput={(val) => applyHsv({ h: hsvRef.current.h, s: hsvRef.current.s, v: val / 100 }, false)}
                onCommit={(val) => applyHsv({ h: hsvRef.current.h, s: hsvRef.current.s, v: val / 100 }, true)}
              />
            </div>
          </div>
        )}

        {mode === 'square' && (
          <div className="flex flex-col gap-2.5">
            <canvas
              ref={squareRef}
              width={240}
              height={160}
              onPointerDown={(e) => {
                squareDraggingRef.current = true;
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                updateSquareFromEvent(e, false);
              }}
              onPointerMove={(e) => {
                if (squareDraggingRef.current) updateSquareFromEvent(e, false);
              }}
              onPointerUp={(e) => {
                if (squareDraggingRef.current) {
                  updateSquareFromEvent(e, true);
                  squareDraggingRef.current = false;
                  try {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                }
              }}
              onPointerCancel={() => {
                squareDraggingRef.current = false;
              }}
              className="h-[154px] w-full cursor-crosshair rounded-lg border border-white/20 select-none touch-none"
            />
            <SpectrumSlider
              label="H"
              value={Math.round(hsv.h)}
              min={0}
              max={360}
              suffix="°"
              track={hueTrack}
              onInput={(val) => applyHsv({ h: val, s: hsvRef.current.s, v: hsvRef.current.v }, false)}
              onCommit={(val) => applyHsv({ h: val, s: hsvRef.current.s, v: hsvRef.current.v }, true)}
            />
          </div>
        )}

        {mode === 'sliders' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--studio-muted)]">HSV</div>
              <SpectrumSlider
                label="H"
                value={Math.round(hsv.h)}
                min={0}
                max={360}
                suffix="°"
                track={hueTrack}
                onInput={(val) => applyHsv({ h: val, s: hsvRef.current.s, v: hsvRef.current.v }, false)}
                onCommit={(val) => applyHsv({ h: val, s: hsvRef.current.s, v: hsvRef.current.v }, true)}
              />
              <SpectrumSlider
                label="S"
                value={Math.round(hsv.s * 100)}
                min={0}
                max={100}
                suffix="%"
                track={satTrack}
                onInput={(val) => applyHsv({ h: hsvRef.current.h, s: val / 100, v: hsvRef.current.v }, false)}
                onCommit={(val) => applyHsv({ h: hsvRef.current.h, s: val / 100, v: hsvRef.current.v }, true)}
              />
              <SpectrumSlider
                label="V"
                value={Math.round(hsv.v * 100)}
                min={0}
                max={100}
                suffix="%"
                track={valTrack}
                onInput={(val) => applyHsv({ h: hsvRef.current.h, s: hsvRef.current.s, v: val / 100 }, false)}
                onCommit={(val) => applyHsv({ h: hsvRef.current.h, s: hsvRef.current.s, v: val / 100 }, true)}
              />
            </div>

            <div className="h-px bg-[var(--studio-border)]" />

            <div className="flex flex-col gap-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--studio-muted)]">RGB</div>
              <SpectrumSlider
                label="R"
                value={localRgb.r}
                min={0}
                max={255}
                track={rTrack}
                onInput={(val) => applyHexDirect(rgbToHex(val, localRgb.g, localRgb.b), false)}
                onCommit={(val) => applyHexDirect(rgbToHex(val, localRgb.g, localRgb.b), true)}
              />
              <SpectrumSlider
                label="G"
                value={localRgb.g}
                min={0}
                max={255}
                track={gTrack}
                onInput={(val) => applyHexDirect(rgbToHex(localRgb.r, val, localRgb.b), false)}
                onCommit={(val) => applyHexDirect(rgbToHex(localRgb.r, val, localRgb.b), true)}
              />
              <SpectrumSlider
                label="B"
                value={localRgb.b}
                min={0}
                max={255}
                track={bTrack}
                onInput={(val) => applyHexDirect(rgbToHex(localRgb.r, localRgb.g, val), false)}
                onCommit={(val) => applyHexDirect(rgbToHex(localRgb.r, localRgb.g, val), true)}
              />
            </div>
          </div>
        )}
      </div>

      {/* Live 5-Tone Hue-Shifted Shading Ramp */}
      <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold text-[var(--studio-muted)]">Rampa 5 Tonos</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onAddColorToPalette(localHex)}
              className="flex items-center gap-0.5 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--studio-accent)] hover:bg-[var(--studio-hover)]"
            >
              <Plus className="h-2.5 w-2.5" />
              Guardar
            </button>
            <button
              type="button"
              onClick={() => shadingRamp.forEach((c) => onAddColorToPalette(c))}
              className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--studio-text)] hover:bg-[var(--studio-hover)]"
            >
              +Rampa
            </button>
          </div>
        </div>
        <div className="flex h-6 overflow-hidden rounded-lg border border-white/15">
          {shadingRamp.map((c, idx) => (
            <button
              key={`${c}-${idx}`}
              type="button"
              onClick={() => applyHexDirect(c, true)}
              title={`Tono ${c.toUpperCase()}`}
              aria-label={`Tono de rampa ${c}`}
              className="h-full flex-1 transition hover:brightness-110"
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>

      {/* Secondary Actions Row */}
      <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1">
        {(
          [
            ['palettes', 'Paleta'],
            ['harmonies', 'Armonía'],
            ['saved', 'Guardadas'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveSubTab(id)}
            className={`rounded-md py-1 text-[10px] font-bold transition ${
              activeSubTab === id
                ? 'bg-[var(--studio-hover)] text-[var(--studio-text)]'
                : 'text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeSubTab === 'harmonies' && (
        <div className="flex flex-col gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
          <div className="grid grid-cols-2 gap-1">
            {(
              [
                ['complementary', 'Complementaria'],
                ['analogous', 'Análoga'],
                ['triadic', 'Triádica'],
                ['split', 'Dividida'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setHarmonyKind(k)}
                className={`rounded-md border px-2 py-1 text-[10px] font-semibold transition ${
                  harmonyKind === k
                    ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/15 text-[var(--studio-text)]'
                    : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="flex h-8 overflow-hidden rounded-lg border border-white/15">
            {harmonies.map((h, i) => (
              <button
                key={`${h}-${i}`}
                type="button"
                onClick={() => applyHexDirect(h, true)}
                title={h.toUpperCase()}
                aria-label={`Color armonía ${h}`}
                className="h-full flex-1 transition hover:brightness-110"
                style={{ backgroundColor: h }}
              />
            ))}
          </div>
          <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-[var(--studio-hover)]">
            <ImageIcon className="h-3.5 w-3.5" />
            Extraer paleta desde imagen
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) onExtractPaletteFromImage(f);
              }}
            />
          </label>
        </div>
      )}

      {activeSubTab === 'saved' && (
        <div className="flex flex-col gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
          {onSavePaletteCollection && (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newPaletteName}
                onChange={(e) => setNewPaletteName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newPaletteName.trim()) {
                    const baseColors =
                      recentColors.length > 0 ? recentColors.slice(0, 12) : palette.slice(-12);
                    onSavePaletteCollection(newPaletteName.trim(), baseColors);
                    setNewPaletteName('');
                  }
                }}
                placeholder="Nombre de colección..."
                aria-label="Nombre de paleta guardada"
                className="min-w-0 flex-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[11px] text-[var(--studio-text)] placeholder-[var(--studio-muted)] outline-none focus:border-[var(--studio-accent)]"
              />
              <button
                type="button"
                onClick={() => {
                  const name = newPaletteName.trim() || `Paleta ${savedPalettes.length + 1}`;
                  const baseColors =
                    recentColors.length > 0 ? recentColors.slice(0, 12) : palette.slice(-12);
                  onSavePaletteCollection(name, baseColors);
                  setNewPaletteName('');
                }}
                className="flex shrink-0 items-center gap-1 rounded-md bg-[var(--studio-accent)] px-2 py-1 text-[10px] font-bold text-[var(--studio-accent-fg)] hover:brightness-110"
              >
                <Plus className="h-3 w-3" />
                Guardar
              </button>
            </div>
          )}

          {savedPalettes.length > 0 ? (
            <div className="flex flex-col gap-1">
              {savedPalettes.map((col) => (
                <div
                  key={col.id}
                  className="flex items-center gap-1.5 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onLoadPaletteCollection
                        ? onLoadPaletteCollection(col.colors)
                        : col.colors.forEach((c) => onAddColorToPalette(c))
                    }
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                    title="Cargar paleta en el estudio"
                  >
                    <span className="truncate text-[10px] font-semibold text-[var(--studio-text)]">
                      {col.name}
                    </span>
                    <span className="ml-auto flex shrink-0 -space-x-0.5">
                      {col.colors.slice(0, 6).map((c, idx) => (
                        <span
                          key={`${col.id}-${idx}`}
                          className="h-2.5 w-2.5 rounded-sm border border-black/40"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </span>
                  </button>
                  {onDeletePaletteCollection && (
                    <button
                      type="button"
                      onClick={() => onDeletePaletteCollection(col.id)}
                      aria-label={`Eliminar paleta ${col.name}`}
                      className="rounded p-0.5 text-[var(--studio-muted)] hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <span className="text-[10px] text-[var(--studio-muted)]">
              Guarda tus colores recientes o extrae una paleta desde imagen.
            </span>
          )}

          <div className="pt-1">
            <div className="mb-1 text-[10px] font-bold text-[var(--studio-muted)]">
              Paletas Pixel Art Rápidas
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PIXEL_ART_PALETTE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => preset.colors.forEach((c) => onAddColorToPalette(c))}
                  className="flex items-center gap-1.5 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-semibold text-[var(--studio-text)] hover:bg-[var(--studio-hover)]"
                >
                  <span className="flex -space-x-0.5">
                    {preset.colors.slice(0, 4).map((col) => (
                      <span
                        key={col}
                        className="h-2.5 w-2.5 rounded-full border border-black/50"
                        style={{ backgroundColor: col }}
                      />
                    ))}
                  </span>
                  {preset.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'palettes' && (
        <>
          {/* Recent Colors */}
          <div>
            <div className="mb-1.5 text-[10px] font-bold text-[var(--studio-muted)]">Recientes</div>
            <div className="flex flex-wrap gap-1.5">
              {recentColors.length === 0 ? (
                <span className="text-[11px] text-[var(--studio-muted)]">Sin colores recientes</span>
              ) : (
                recentColors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => applyHexDirect(c, true)}
                    aria-label={`Color reciente ${c}`}
                    title={c.toUpperCase()}
                    className={`h-6 w-6 rounded-md border transition hover:scale-110 ${
                      localHex === c.toLowerCase()
                        ? 'border-white ring-2 ring-[var(--studio-accent)]'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))
              )}
            </div>
          </div>

          {/* Palette Grid */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[10px] font-bold text-[var(--studio-muted)]">Paleta del Estudio</span>
              <span className="font-mono text-[10px] text-[var(--studio-muted)] tabular-nums">{palette.length}</span>
            </div>
            <div className="grid grid-cols-8 gap-1.5">
              {palette.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => applyHexDirect(c, true)}
                  aria-label={`Color de paleta ${c}`}
                  title={c.toUpperCase()}
                  className={`aspect-square w-full rounded-md border transition hover:scale-105 ${
                    localHex === c.toLowerCase()
                      ? 'border-white ring-2 ring-[var(--studio-accent)]'
                      : 'border-white/15'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
});

interface SpectrumSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix?: string;
  track: string;
  onInput: (val: number) => void;
  onCommit: (val: number) => void;
}

const SpectrumSlider: React.FC<SpectrumSliderProps> = ({
  label,
  value,
  min,
  max,
  suffix = '',
  track,
  onInput,
  onCommit,
}) => {
  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(1, max - min)) * 100));
  return (
    <label className="flex items-center gap-2 font-mono text-[10px]">
      <span className="w-3 shrink-0 font-bold text-[var(--studio-muted)]">{label}</span>
      <div className="relative flex h-4 min-w-0 flex-1 items-center">
        <div
          className="pointer-events-none h-2.5 w-full rounded-full border border-white/20 shadow-inner"
          style={{ background: track }}
        />
        <span
          className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-white shadow-[0_1px_4px_rgba(0,0,0,0.65)]"
          style={{ left: `${pct}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onInput(parseInt(e.target.value, 10))}
          onPointerUp={(e) => onCommit(parseInt(e.currentTarget.value, 10))}
          onKeyUp={(e) => onCommit(parseInt(e.currentTarget.value, 10))}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
      <span className="w-8 shrink-0 text-right font-semibold text-[var(--studio-text)] tabular-nums">
        {value}{suffix}
      </span>
    </label>
  );
};
