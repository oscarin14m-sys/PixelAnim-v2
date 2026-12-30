import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import { PIXEL_ART_PALETTE_PRESETS } from '../data/brushesAndTools';
import {
  computeHarmonyColors,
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
  const [hsv, setHsv] = useState(() => {
    const rgb = hexToRgb(primaryColor);
    return rgbToHsv(rgb.r, rgb.g, rgb.b);
  });
  const [hexInput, setHexInput] = useState(primaryColor.toUpperCase());
  const [shadingRamp, setShadingRamp] = useState<string[]>([]);
  const [newPaletteName, setNewPaletteName] = useState('');
  const draggingRef = useRef(false);

  const rgb = useMemo(() => hexToRgb(primaryColor), [primaryColor]);
  const harmonies = useMemo(() => computeHarmonyColors(hsv), [hsv]);

  useEffect(() => {
    setHexInput(primaryColor.toUpperCase());
    const parsed = hexToRgb(primaryColor);
    setHsv(rgbToHsv(parsed.r, parsed.g, parsed.b));
  }, [primaryColor]);

  useEffect(() => {
    const cv = wheelRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const W = cv.width;
    const cx = W / 2;
    const cy = W / 2;
    const R = W / 2 - 2;
    const ir = R * 0.72;

    ctx.clearRect(0, 0, W, W);
    for (let a = 0; a < 360; a++) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R, ((a - 1) * Math.PI) / 180, ((a + 1) * Math.PI) / 180);
      ctx.closePath();
      ctx.fillStyle = `hsl(${a},100%,50%)`;
      ctx.fill();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(cx, cy, ir, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const sq = ir * 0.66;
    const x0 = cx - sq;
    const y0 = cy - sq;
    const sz = sq * 2;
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

    // Draw double-ring hue & SV markers for clear contrast over any color
    const hRad = (hsv.h * Math.PI) / 180;
    const hRadius = (R + ir) / 2;
    const hx = cx + Math.cos(hRad) * hRadius;
    const hy = cy + Math.sin(hRad) * hRadius;
    ctx.beginPath();
    ctx.arc(hx, hy, 5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hx, hy, 5, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const svX = x0 + hsv.s * sz;
    const svY = y0 + (1 - hsv.v) * sz;
    ctx.beginPath();
    ctx.arc(svX, svY, 5, 0, Math.PI * 2);
    ctx.strokeStyle = hsv.v > 0.55 ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(svX, svY, 5, 0, Math.PI * 2);
    ctx.strokeStyle = hsv.v > 0.55 ? '#000000' : '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }, [hsv]);

  const handleWheelPick = (e: React.PointerEvent<HTMLCanvasElement>, commit: boolean) => {
    const cv = wheelRef.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const dx = e.clientX - r.left - r.width / 2;
    const dy = e.clientY - r.top - r.height / 2;
    const R = r.width / 2;
    const ir = R * 0.72;
    const dist = Math.hypot(dx, dy);

    const nextHsv = { ...hsv };
    if (dist > ir) {
      let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      nextHsv.h = deg;
    } else {
      const sq = ir * 0.66;
      nextHsv.s = Math.max(0, Math.min(1, (dx + sq) / (sq * 2)));
      nextHsv.v = Math.max(0, Math.min(1, 1 - (dy + sq) / (sq * 2)));
    }
    setHsv(nextHsv);
    const nextRgb = hsvToRgb(nextHsv.h, nextHsv.s, nextHsv.v);
    onChangePrimary(rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b), commit);
  };

  return (
    <div className="studio-scroll flex h-full flex-col gap-3 overflow-y-auto pr-1">
      {/* HSV Wheel + Swatches */}
      <div className="flex items-center gap-2.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
        <canvas
          ref={wheelRef}
          width={126}
          height={126}
          onPointerDown={(e) => {
            draggingRef.current = true;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore capture errors on synthetic/restricted WebViews
            }
            handleWheelPick(e, false);
          }}
          onPointerMove={(e) => {
            if (draggingRef.current) handleWheelPick(e, false);
          }}
          onPointerUp={(e) => {
            if (draggingRef.current) {
              draggingRef.current = false;
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                // ignore release errors
              }
              handleWheelPick(e, true);
            }
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
          className="h-[92px] w-[92px] shrink-0 cursor-crosshair rounded-full touch-none"
        />

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="relative h-8 w-8 shrink-0">
              <button
                type="button"
                onClick={onSwapColors}
                title="Color secundario (X)"
                aria-label="Intercambiar color secundario"
                className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-[var(--studio-card-bg)]"
                style={{ backgroundColor: secondaryColor }}
              />
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => onChangePrimary(e.target.value, true)}
                aria-label="Selector de color primario"
                className="h-8 w-8 cursor-pointer rounded-lg border border-gray-600 bg-transparent"
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-center gap-1 min-w-0">
                <input
                  type="text"
                  value={hexInput}
                  maxLength={7}
                  onChange={(e) => setHexInput(e.target.value)}
                  onBlur={() => {
                    const norm = hexInput.trim();
                    if (/^#[0-9A-Fa-f]{6}$/.test(norm)) {
                      onChangePrimary(norm, true);
                    } else if (/^#[0-9A-Fa-f]{3}$/.test(norm)) {
                      const expanded = `#${norm[1]}${norm[1]}${norm[2]}${norm[2]}${norm[3]}${norm[3]}`;
                      onChangePrimary(expanded, true);
                    } else {
                      setHexInput(primaryColor.toUpperCase());
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return;
                    const norm = hexInput.trim();
                    if (/^#[0-9A-Fa-f]{6}$/.test(norm)) {
                      onChangePrimary(norm, true);
                    } else if (/^#[0-9A-Fa-f]{3}$/.test(norm)) {
                      const expanded = `#${norm[1]}${norm[1]}${norm[2]}${norm[2]}${norm[3]}${norm[3]}`;
                      onChangePrimary(expanded, true);
                    }
                  }}
                  aria-label="Código HEX"
                  className="min-w-0 flex-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1.5 py-1 font-mono text-[11px] uppercase text-[var(--studio-text)] outline-none focus:border-[var(--studio-accent)]"
                />
                <button
                  type="button"
                  onClick={onSwapColors}
                  title="Intercambiar (X)"
                  aria-label="Intercambiar primario y secundario"
                  className="shrink-0 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-gray-300 hover:text-white"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1">
                {harmonies.map((h, i) => (
                  <button
                    key={`${h}-${i}`}
                    type="button"
                    onClick={() => onChangePrimary(h, true)}
                    title={`Armonía ${h.toUpperCase()}`}
                    aria-label={`Color armonía ${h}`}
                    className="h-3.5 w-3.5 shrink-0 rounded border border-gray-600"
                    style={{ backgroundColor: h }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1 font-mono text-[10px]">
            {(['r', 'g', 'b'] as const).map((ch) => (
              <label key={ch} className="flex min-w-0 items-center gap-1.5">
                <span className="w-2.5 shrink-0 uppercase text-[var(--studio-muted)]">{ch}</span>
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={rgb[ch]}
                  onChange={(e) => {
                    const next = { ...rgb, [ch]: parseInt(e.target.value, 10) };
                    onChangePrimary(rgbToHex(next.r, next.g, next.b), true);
                  }}
                  className="min-w-0 flex-1"
                />
                <span className="w-6 shrink-0 text-right text-gray-200">{rgb[ch]}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Shading Ramp & Extract */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setShadingRamp(generateHueShiftedRamp(hsv))}
          className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-[var(--studio-hover)]"
        >
          Rampa 5 Tonos
        </button>
        <button
          type="button"
          onClick={() => onAddColorToPalette(primaryColor)}
          className="flex items-center gap-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--studio-accent)] hover:bg-[var(--studio-hover)]"
        >
          <Plus className="h-3 w-3" />
          Guardar Color
        </button>
        <label className="flex cursor-pointer items-center gap-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-[var(--studio-hover)]">
          <ImageIcon className="h-3 w-3" />
          Desde Imagen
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

      {shadingRamp.length > 0 && (
        <div className="flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2">
          <span className="text-[10px] font-semibold text-[var(--studio-muted)]">Rampa:</span>
          <div className="flex flex-1 gap-1">
            {shadingRamp.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onChangePrimary(c, true)}
                aria-label={`Tono de rampa ${c}`}
                className="h-6 flex-1 rounded border border-gray-600"
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => shadingRamp.forEach((c) => onAddColorToPalette(c))}
            className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-semibold text-gray-200 hover:text-white"
          >
            +Todas
          </button>
        </div>
      )}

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
                onClick={() => onChangePrimary(c, true)}
                aria-label={`Color reciente ${c}`}
                className="h-6 w-6 rounded border border-gray-600 transition hover:scale-110"
                style={{ backgroundColor: c }}
              />
            ))
          )}
        </div>
      </div>

      {/* Retro Pixel Art Presets */}
      <div>
        <div className="mb-1.5 text-[10px] font-bold text-[var(--studio-muted)]">
          Paletas Pixel Art Rápidas
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PIXEL_ART_PALETTE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => preset.colors.forEach((c) => onAddColorToPalette(c))}
              className="flex items-center gap-1.5 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-semibold text-gray-200 hover:bg-[var(--studio-hover)]"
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

      {/* Saved Custom Palette Collections */}
      {onSavePaletteCollection && (
        <div className="flex flex-col gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2">
          <div className="text-[10px] font-bold text-[var(--studio-muted)]">
            Mis Paletas Guardadas ({savedPalettes.length})
          </div>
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
              className="min-w-0 flex-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[11px] text-white placeholder-[var(--studio-muted)] outline-none focus:border-[var(--studio-accent)]"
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
                    <span className="truncate text-[10px] font-semibold text-white">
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
              Guarda tus colores recientes o usa «Desde Imagen».
            </span>
          )}
        </div>
      )}

      {/* Palette Grid */}
      <div>
        <div className="mb-1.5 text-[10px] font-bold text-[var(--studio-muted)]">Paleta del Estudio</div>
        <div className="grid grid-cols-8 gap-1.5">
          {palette.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onChangePrimary(c, true)}
              aria-label={`Color de paleta ${c}`}
              className={`aspect-square w-full rounded border transition hover:scale-105 ${
                primaryColor.toLowerCase() === c.toLowerCase()
                  ? 'border-white ring-2 ring-[var(--studio-accent)]'
                  : 'border-gray-600'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>
    </div>
  );
});
