import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import {
  QUICK_STRIP_MAX_SIZE,
  opacityToStripProgress,
  pointerYToVerticalProgress,
  sizeToStripProgress,
  stepBrushSize,
  stripProgressToOpacity,
  stripProgressToSize,
} from '../utils/quickStrip';

interface QuickBrushStripProps {
  brushSize: number;
  brushOpacity: number;
  primaryColor: string;
  secondaryColor: string;
  recentColors: string[];
  palette: string[];
  leftHanded?: boolean;
  compact?: boolean;
  maxBrushSize?: number;
  onChangeSize: (size: number) => void;
  onChangeOpacity: (opacity: number) => void;
  onChangeColor: (hex: string, commit?: boolean) => void;
  onSwapColors: () => void;
}

/**
 * Floating vertical sidebar matching the classic 3-piece sketch:
 * - Top vertical bar: stroke size (grosor)
 * - Middle circle: color selector (bola de color)
 * - Bottom vertical bar: stroke intensity / opacity (opacidad)
 */
export const QuickBrushStrip: React.FC<QuickBrushStripProps> = React.memo(({
  brushSize,
  brushOpacity,
  primaryColor,
  secondaryColor,
  recentColors,
  palette,
  leftHanded = false,
  compact = false,
  maxBrushSize = QUICK_STRIP_MAX_SIZE,
  onChangeSize,
  onChangeOpacity,
  onChangeColor,
  onSwapColors,
}) => {
  const [colorOpen, setColorOpen] = useState(false);
  const [dragging, setDragging] = useState<'size' | 'opacity' | null>(null);
  const draggingRef = useRef<'size' | 'opacity' | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sizeTrackRef = useRef<HTMLDivElement | null>(null);
  const opacityTrackRef = useRef<HTMLDivElement | null>(null);

  const sizeProgress = sizeToStripProgress(brushSize, maxBrushSize);
  const opacityProgress = opacityToStripProgress(brushOpacity);
  const opacityPct = Math.round(opacityProgress * 100);

  // Close color popover on outside click / Escape
  useEffect(() => {
    if (!colorOpen) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setColorOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setColorOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [colorOpen]);

  const updateSizeFromY = (clientY: number) => {
    const el = sizeTrackRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const t = pointerYToVerticalProgress(clientY, r.top, r.height);
    onChangeSize(stripProgressToSize(t, maxBrushSize));
  };

  const updateOpacityFromY = (clientY: number) => {
    const el = opacityTrackRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const t = pointerYToVerticalProgress(clientY, r.top, r.height);
    onChangeOpacity(stripProgressToOpacity(t));
  };

  // Ensure dragging always clears even if pointerup happens outside the track without capture
  useEffect(() => {
    if (!dragging) return;
    const clear = () => {
      draggingRef.current = null;
      setDragging(null);
    };
    window.addEventListener('pointerup', clear);
    window.addEventListener('pointercancel', clear);
    return () => {
      window.removeEventListener('pointerup', clear);
      window.removeEventListener('pointercancel', clear);
    };
  }, [dragging]);

  const handleSizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    setColorOpen(false);
    draggingRef.current = 'size';
    setDragging('size');
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic pointer events or restricted WebViews
    }
    updateSizeFromY(e.clientY);
  };

  const handleSizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingRef.current !== 'size') return;
    e.stopPropagation();
    updateSizeFromY(e.clientY);
  };

  const handleOpacityPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    setColorOpen(false);
    draggingRef.current = 'opacity';
    setDragging('opacity');
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic pointer events or restricted WebViews
    }
    updateOpacityFromY(e.clientY);
  };

  const handleOpacityPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingRef.current !== 'opacity') return;
    e.stopPropagation();
    updateOpacityFromY(e.clientY);
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingRef.current) {
      e.stopPropagation();
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release if not captured
      }
      draggingRef.current = null;
      setDragging(null);
    }
  };

  const trackWidthClass = compact ? 'w-7' : 'w-8';
  const trackHeightClass = compact ? 'h-24' : 'h-32';
  const ballSizeClass = compact ? 'h-9 w-9' : 'h-10 w-10';
  const popoverSideClass = leftHanded ? 'right-[calc(100%+10px)]' : 'left-[calc(100%+10px)]';
  const tooltipSideClass = leftHanded ? 'right-[calc(100%+10px)]' : 'left-[calc(100%+10px)]';

  const uniqueRecent = Array.from(new Set(recentColors.map((c) => c.toLowerCase()))).slice(0, 6);
  const quickPalette = palette.slice(0, 18);

  return (
    <div
      ref={rootRef}
      data-testid="quick-brush-strip"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className={`pointer-events-auto absolute top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-2.5 select-none ${
        leftHanded ? 'right-2 sm:right-3' : 'left-2 sm:left-3'
      }`}
    >
      {/* Top Vertical Box — Grosor del trazo (Brush Size) */}
      <div className="relative flex flex-col items-center">
        <div
          ref={sizeTrackRef}
          role="slider"
          tabIndex={0}
          aria-label="Grosor del trazo"
          aria-orientation="vertical"
          aria-valuemin={1}
          aria-valuemax={maxBrushSize}
          aria-valuenow={brushSize}
          data-testid="quick-strip-size"
          title={`Grosor: ${brushSize}px (arrastra arriba/abajo)`}
          onPointerDown={handleSizePointerDown}
          onPointerMove={handleSizePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
              e.preventDefault();
              onChangeSize(stepBrushSize(brushSize, 1, maxBrushSize));
            } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
              e.preventDefault();
              onChangeSize(stepBrushSize(brushSize, -1, maxBrushSize));
            }
          }}
          className={`relative ${trackHeightClass} ${trackWidthClass} cursor-ns-resize touch-none overflow-hidden rounded-lg border-2 border-[var(--studio-accent)] bg-[var(--studio-panel)]/92 shadow-xl backdrop-blur-md transition focus:outline-none focus:ring-2 focus:ring-[var(--studio-accent)]/60 ${
            dragging === 'size' ? 'scale-105 shadow-[0_0_16px_rgba(74,144,217,0.45)]' : 'hover:border-sky-300'
          }`}
        >
          {/* Active size fill rising from bottom */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 bg-[var(--studio-accent)]/35 transition-[height] duration-75"
            style={{ height: `${Math.max(4, sizeProgress * 100)}%` }}
          />
          {/* Subtle top-to-bottom tapered stroke indicator */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center"
            style={{ height: '100%' }}
          >
            <svg viewBox="0 0 24 100" className="h-full w-full opacity-45" preserveAspectRatio="none">
              <polygon points="4,6 20,6 13,94 11,94" fill="currentColor" className="text-[var(--studio-accent)]" />
            </svg>
          </div>
          {/* Specular glass reflection sheen */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-white/15 to-transparent" />
          {/* Crisp thumb line */}
          <div
            className="pointer-events-none absolute inset-x-1 h-1 -translate-y-1/2 rounded-full bg-white shadow-[0_0_6px_rgba(0,0,0,0.85)]"
            style={{ bottom: `${Math.max(4, Math.min(94, sizeProgress * 88 + 6))}%` }}
          />
        </div>

        {/* Live tooltip & dot preview while dragging size */}
        {dragging === 'size' && (
          <div
            className={`pointer-events-none absolute top-1/2 ${tooltipSideClass} z-30 flex -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--studio-accent)] bg-[var(--studio-panel)]/95 px-2.5 py-1.5 shadow-2xl backdrop-blur-md`}
          >
            <span
              className="inline-block rounded-full border border-white/60"
              style={{
                width: Math.max(4, Math.min(28, brushSize)),
                height: Math.max(4, Math.min(28, brushSize)),
                backgroundColor: primaryColor,
                opacity: brushOpacity,
              }}
            />
            <span className="font-mono text-xs font-bold text-white">{brushSize}px</span>
          </div>
        )}
      </div>

      {/* Middle Circle — Color selector (Bola de color) */}
      <div className="relative flex flex-col items-center">
        <button
          type="button"
          data-testid="quick-strip-color"
          aria-label={`Elegir color (actual ${primaryColor.toUpperCase()})`}
          aria-expanded={colorOpen}
          title={`Color: ${primaryColor.toUpperCase()} (clic para elegir)`}
          onClick={() => setColorOpen((o) => !o)}
          onContextMenu={(e) => {
            e.preventDefault();
            onSwapColors();
          }}
          className={`relative ${ballSizeClass} flex items-center justify-center rounded-full border-[3px] border-[var(--studio-accent)] bg-[var(--studio-panel)]/95 p-0.5 shadow-xl transition hover:scale-105 hover:border-sky-300 active:scale-95 ${
            colorOpen ? 'ring-2 ring-sky-300/70' : ''
          }`}
        >
          <span
            className="checker-bg relative h-full w-full overflow-hidden rounded-full border border-white/25"
          >
            <span
              className="absolute inset-0"
              style={{ backgroundColor: primaryColor }}
            />
          </span>
        </button>

        {/* Compact floating Color Picker popover */}
        {colorOpen && (
          <div
            data-testid="quick-strip-color-popover"
            className={`absolute top-1/2 ${popoverSideClass} z-40 flex w-52 -translate-y-1/2 flex-col gap-2 rounded-xl border border-[var(--studio-accent)]/60 bg-[var(--studio-panel)]/98 p-2.5 shadow-2xl backdrop-blur-xl`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-white">Color del trazo</span>
              <button
                type="button"
                aria-label="Cerrar selector de color"
                onClick={() => setColorOpen(false)}
                className="rounded p-0.5 text-[var(--studio-muted)] hover:bg-[var(--studio-hover)] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label className="relative h-9 w-11 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-white/20">
                <input
                  type="color"
                  aria-label="Selector de color del sistema"
                  value={primaryColor}
                  onChange={(e) => onChangeColor(e.target.value, false)}
                  onBlur={(e) => onChangeColor(e.target.value, true)}
                  className="absolute -inset-2 h-14 w-16 cursor-pointer border-0 bg-transparent p-0"
                />
              </label>
              <span className="flex-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1.5 text-center font-mono text-[11px] font-bold uppercase text-[var(--studio-text)]">
                {primaryColor}
              </span>
              <button
                type="button"
                title="Intercambiar con color secundario"
                aria-label="Intercambiar colores"
                onClick={onSwapColors}
                className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200 hover:border-[var(--studio-accent)] hover:text-white"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Dual swatch preview */}
            <div className="flex items-center justify-between text-[10px] text-[var(--studio-muted)]">
              <span>Secundario</span>
              <button
                type="button"
                onClick={onSwapColors}
                className="flex items-center gap-1.5 rounded px-1.5 py-0.5 hover:bg-white/10"
              >
                <span
                  className="h-3 w-3 rounded-full border border-white/30"
                  style={{ backgroundColor: secondaryColor }}
                />
                <span className="font-mono uppercase">{secondaryColor}</span>
              </button>
            </div>

            {uniqueRecent.length > 0 && (
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-semibold text-[var(--studio-muted)]">Recientes</span>
                <div className="flex flex-wrap gap-1">
                  {uniqueRecent.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      title={hex.toUpperCase()}
                      onClick={() => onChangeColor(hex, true)}
                      className={`h-5 w-5 rounded-md border transition hover:scale-110 ${
                        hex.toLowerCase() === primaryColor.toLowerCase()
                          ? 'border-white ring-1 ring-[var(--studio-accent)]'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            )}

            {quickPalette.length > 0 && (
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-semibold text-[var(--studio-muted)]">Paleta</span>
                <div className="grid grid-cols-6 gap-1">
                  {quickPalette.map((hex, i) => (
                    <button
                      key={`${hex}-${i}`}
                      type="button"
                      title={hex.toUpperCase()}
                      onClick={() => onChangeColor(hex, true)}
                      className={`h-5 w-full rounded border transition hover:scale-110 ${
                        hex.toLowerCase() === primaryColor.toLowerCase()
                          ? 'border-white ring-1 ring-[var(--studio-accent)]'
                          : 'border-white/15'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Vertical Box — Intensidad / Opacidad del trazo */}
      <div className="relative flex flex-col items-center">
        <div
          ref={opacityTrackRef}
          role="slider"
          tabIndex={0}
          aria-label="Intensidad u opacidad del trazo"
          aria-orientation="vertical"
          aria-valuemin={1}
          aria-valuemax={100}
          aria-valuenow={opacityPct}
          data-testid="quick-strip-opacity"
          title={`Opacidad: ${opacityPct}% (arrastra arriba/abajo)`}
          onPointerDown={handleOpacityPointerDown}
          onPointerMove={handleOpacityPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
              e.preventDefault();
              onChangeOpacity(Math.min(1, Math.round((brushOpacity + 0.05) * 100) / 100));
            } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
              e.preventDefault();
              onChangeOpacity(Math.max(0.01, Math.round((brushOpacity - 0.05) * 100) / 100));
            }
          }}
          className={`checker-bg relative ${trackHeightClass} ${trackWidthClass} cursor-ns-resize touch-none overflow-hidden rounded-lg border-2 border-[var(--studio-accent)] shadow-xl transition focus:outline-none focus:ring-2 focus:ring-[var(--studio-accent)]/60 ${
            dragging === 'opacity' ? 'scale-105 shadow-[0_0_16px_rgba(74,144,217,0.45)]' : 'hover:border-sky-300'
          }`}
        >
          {/* Full gradient preview of opacity inside the track */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `linear-gradient(to top, rgba(0,0,0,0) 0%, ${primaryColor} 100%)`,
              opacity: 0.45,
            }}
          />
          {/* Active filled opacity level */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 transition-[height] duration-75"
            style={{
              height: `${Math.max(4, opacityProgress * 100)}%`,
              background: `linear-gradient(to top, ${primaryColor}66 0%, ${primaryColor} 100%)`,
            }}
          />
          {/* Specular glass reflection sheen */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-white/15 to-transparent" />
          {/* Crisp thumb line */}
          <div
            className="pointer-events-none absolute inset-x-1 h-1 -translate-y-1/2 rounded-full bg-white shadow-[0_0_6px_rgba(0,0,0,0.85)]"
            style={{ bottom: `${Math.max(4, Math.min(94, opacityProgress * 88 + 6))}%` }}
          />
        </div>

        {/* Live tooltip while dragging opacity */}
        {dragging === 'opacity' && (
          <div
            className={`pointer-events-none absolute top-1/2 ${tooltipSideClass} z-30 flex -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--studio-accent)] bg-[var(--studio-panel)]/95 px-2.5 py-1.5 shadow-2xl backdrop-blur-md`}
          >
            <span
              className="checker-bg relative h-3.5 w-3.5 overflow-hidden rounded-full border border-white/50"
            >
              <span
                className="absolute inset-0"
                style={{ backgroundColor: primaryColor, opacity: brushOpacity }}
              />
            </span>
            <span className="font-mono text-xs font-bold text-white">{opacityPct}%</span>
          </div>
        )}
      </div>
    </div>
  );
});
