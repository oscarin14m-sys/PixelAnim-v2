import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Diamond,
  FlipHorizontal2,
  FlipVertical2,
  Gauge,
  Link2,
  Link2Off,
  Repeat,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  KeyframeEasing,
  KeyframeTransform,
  Layer,
  LayerKeyframe,
  LayerKeyframeTrack,
} from '../types/studio';
import {
  EASING_OPTIONS,
  MOTION_PRESETS,
  MotionPresetId,
  applyEasing,
} from '../utils/keyframeEngine';

interface KeyframeInspectorPanelProps {
  activeLayer: Layer | undefined;
  track: LayerKeyframeTrack | undefined;
  currentTransform: KeyframeTransform;
  activeKeyframe: LayerKeyframe | null;
  playheadTime: number;
  canvasWidth: number;
  canvasHeight: number;
  autoKeyframe: boolean;
  hasCopiedKeyframe?: boolean;
  onChangeTransform: (next: KeyframeTransform) => void;
  onChangeAnchor: (ax: number, ay: number) => void;
  onChangeEasing: (easing: KeyframeEasing) => void;
  onAddOrUpdateKeyframe: () => void;
  onDeleteActiveKeyframe: () => void;
  onResetTransform: () => void;
  onApplyMotionPreset: (preset: MotionPresetId) => void;
  onCopyKeyframe?: () => void;
  onPasteKeyframe?: () => void;
  onDuplicateKeyframeForward?: () => void;
  onReverseTrack?: () => void;
  onStretchTrack?: (factor: number) => void;
  onCloseTrackLoop?: () => void;
  onMirrorTrackX?: () => void;
  onClearTrack?: () => void;
}

const ANCHOR_POINTS: { x: number; y: number; label: string }[] = [
  { x: 0, y: 0, label: 'Sup Izq' },
  { x: 0.5, y: 0, label: 'Sup Centro' },
  { x: 1, y: 0, label: 'Sup Der' },
  { x: 0, y: 0.5, label: 'Med Izq' },
  { x: 0.5, y: 0.5, label: 'Centro' },
  { x: 1, y: 0.5, label: 'Med Der' },
  { x: 0, y: 1, label: 'Inf Izq' },
  { x: 0.5, y: 1, label: 'Inf Centro' },
  { x: 1, y: 1, label: 'Inf Der' },
];

export const KeyframeInspectorPanel: React.FC<KeyframeInspectorPanelProps> = ({
  activeLayer,
  track,
  currentTransform,
  activeKeyframe,
  playheadTime,
  canvasWidth,
  canvasHeight,
  autoKeyframe,
  hasCopiedKeyframe = false,
  onChangeTransform,
  onChangeAnchor,
  onChangeEasing,
  onAddOrUpdateKeyframe,
  onDeleteActiveKeyframe,
  onResetTransform,
  onApplyMotionPreset,
  onCopyKeyframe,
  onPasteKeyframe,
  onDuplicateKeyframeForward,
  onReverseTrack,
  onStretchTrack,
  onCloseTrackLoop,
  onMirrorTrackX,
  onClearTrack,
}) => {
  const [uniformScale, setUniformScale] = useState(true);
  const [openColor, setOpenColor] = useState(false);
  const [openPresets, setOpenPresets] = useState(false);
  const easing: KeyframeEasing = activeKeyframe?.easing || 'easeInOut';

  const easingCurvePath = useMemo(() => {
    const pts: string[] = [];
    const steps = 32;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const v = applyEasing(t, easing);
      const px = 4 + t * 92;
      const py = 30 - Math.max(-0.25, Math.min(1.28, v)) * 22;
      pts.push(`${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [easing]);

  if (!activeLayer || activeLayer.isGroup) {
    return (
      <div className="flex h-full items-center justify-center rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-4 text-center text-xs text-[var(--studio-muted)]">
        Selecciona una capa de dibujo para animar sus keyframes.
      </div>
    );
  }

  const maxX = Math.max(120, Math.round(canvasWidth));
  const maxY = Math.max(120, Math.round(canvasHeight));
  const anchorX = track?.anchorX ?? 0.5;
  const anchorY = track?.anchorY ?? 0.5;
  const skewX = currentTransform.skewX ?? 0;
  const brightnessPct = Math.round((currentTransform.brightness ?? 1) * 100);
  const hueRotateDeg = Math.round(currentTransform.hueRotate ?? 0);
  const saturatePct = Math.round((currentTransform.saturate ?? 1) * 100);
  const contrastPct = Math.round((currentTransform.contrast ?? 1) * 100);

  return (
    <div className="studio-scroll flex h-full flex-col gap-3 overflow-y-auto pr-0.5">
      {/* Header & Keyframe Record Actions */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-white/[0.07] bg-black/20 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-white">{activeLayer.name}</div>
            <div className="font-mono text-[10px] text-[var(--studio-muted)]">
              t={playheadTime.toFixed(2)}s ·{' '}
              <span className={activeKeyframe ? 'text-amber-300' : 'text-sky-300'}>
                {activeKeyframe ? 'En Keyframe ◆' : autoKeyframe ? 'Auto-Key listo' : 'Interpolado'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onAddOrUpdateKeyframe}
              title="Grabar keyframe en este instante"
              className="flex items-center gap-1 rounded bg-amber-400 px-2 py-1 text-[10px] font-bold text-slate-950 hover:brightness-110"
            >
              <Diamond className="h-3 w-3" />
              {activeKeyframe ? 'Fijar' : '+ Key'}
            </button>
            {activeKeyframe && (
              <button
                type="button"
                onClick={onDeleteActiveKeyframe}
                aria-label="Eliminar keyframe"
                className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-red-400 hover:bg-red-500/15"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onResetTransform}
              aria-label="Restablecer transformación"
              title="Restablecer posición, escala y rotación"
              className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-gray-300 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Copy / Paste / Duplicate Keyframe Quick Actions */}
        {(onCopyKeyframe || onPasteKeyframe || onDuplicateKeyframeForward) && (
          <div className="grid grid-cols-3 gap-1 border-t border-[var(--studio-border)]/60 pt-1.5">
            <button
              type="button"
              onClick={onCopyKeyframe}
              title="Copiar estado actual del keyframe"
              className="flex items-center justify-center gap-1 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1 text-[10px] font-semibold text-gray-200 hover:text-white"
            >
              <Copy className="h-3 w-3" />
              Copiar
            </button>
            <button
              type="button"
              onClick={onPasteKeyframe}
              disabled={!hasCopiedKeyframe}
              title="Pegar estado copiado en este instante"
              className="flex items-center justify-center gap-1 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1 text-[10px] font-semibold text-sky-300 hover:text-white disabled:opacity-35"
            >
              <ClipboardPaste className="h-3 w-3" />
              Pegar
            </button>
            <button
              type="button"
              onClick={onDuplicateKeyframeForward}
              title="Duplicar keyframe +0.5s adelante"
              className="flex items-center justify-center gap-1 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1 text-[10px] font-semibold text-amber-300 hover:bg-amber-500/15"
            >
              <CopyPlus className="h-3 w-3" />
              +0.5s
            </button>
          </div>
        )}
      </div>

      {/* Transform Property Sliders */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-white/[0.07] bg-black/20 p-3 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="font-bold text-gray-200">Transformación de Capa</span>
          <span className="font-mono text-[10px] text-[var(--studio-muted)]">
            {track?.keyframes.length || 0} keyframes
          </span>
        </div>

        {/* Position X */}
        <div className="flex flex-col gap-0.5">
          <div className="flex justify-between">
            <span className="text-[var(--studio-muted)]">Posición X</span>
            <span className="font-mono text-sky-300">{Math.round(currentTransform.x)} px</span>
          </div>
          <input
            type="range"
            min={-maxX}
            max={maxX}
            step={1}
            value={Math.round(currentTransform.x)}
            onChange={(e) =>
              onChangeTransform({ ...currentTransform, x: parseFloat(e.target.value) })
            }
          />
        </div>

        {/* Position Y */}
        <div className="flex flex-col gap-0.5">
          <div className="flex justify-between">
            <span className="text-[var(--studio-muted)]">Posición Y</span>
            <span className="font-mono text-sky-300">{Math.round(currentTransform.y)} px</span>
          </div>
          <input
            type="range"
            min={-maxY}
            max={maxY}
            step={1}
            value={Math.round(currentTransform.y)}
            onChange={(e) =>
              onChangeTransform({ ...currentTransform, y: parseFloat(e.target.value) })
            }
          />
        </div>

        {/* Scale X & Y with Uniform Lock */}
        <div className="flex flex-col gap-1 border-t border-[var(--studio-border)]/60 pt-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[var(--studio-muted)]">
              Escala {uniformScale ? 'Uniforme' : 'X / Y'}
            </span>
            <button
              type="button"
              onClick={() => setUniformScale((u) => !u)}
              className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                uniformScale
                  ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/15 text-[var(--studio-accent)]'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
              }`}
            >
              {uniformScale ? <Link2 className="h-3 w-3" /> : <Link2Off className="h-3 w-3" />}
              {uniformScale ? 'Unido' : 'Libre'}
            </button>
          </div>

          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between text-[10px]">
              <span className="text-[var(--studio-muted)]">{uniformScale ? 'Escala' : 'Escala X'}</span>
              <span className="font-mono text-emerald-300">
                {Math.round(currentTransform.scaleX * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={300}
              step={1}
              value={Math.round(currentTransform.scaleX * 100)}
              onChange={(e) => {
                const s = parseInt(e.target.value, 10) / 100;
                onChangeTransform({
                  ...currentTransform,
                  scaleX: s,
                  scaleY: uniformScale ? s : currentTransform.scaleY,
                });
              }}
            />
          </div>

          {!uniformScale && (
            <div className="flex flex-col gap-0.5">
              <div className="flex justify-between text-[10px]">
                <span className="text-[var(--studio-muted)]">Escala Y</span>
                <span className="font-mono text-emerald-300">
                  {Math.round(currentTransform.scaleY * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={300}
                step={1}
                value={Math.round(currentTransform.scaleY * 100)}
                onChange={(e) =>
                  onChangeTransform({
                    ...currentTransform,
                    scaleY: parseInt(e.target.value, 10) / 100,
                  })
                }
              />
            </div>
          )}
        </div>

        {/* Rotation & Mirror Flip */}
        <div className="flex flex-col gap-1 border-t border-[var(--studio-border)]/60 pt-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[var(--studio-muted)]">Rotación</span>
            <span className="font-mono text-amber-300">
              {Math.round(currentTransform.rotation)}°
            </span>
          </div>
          <input
            type="range"
            min={-360}
            max={360}
            step={1}
            value={Math.round(currentTransform.rotation)}
            onChange={(e) =>
              onChangeTransform({
                ...currentTransform,
                rotation: parseFloat(e.target.value),
              })
            }
          />
          <div className="flex gap-1">
            {[0, 90, 180, 360].map((deg) => (
              <button
                key={deg}
                type="button"
                onClick={() => onChangeTransform({ ...currentTransform, rotation: deg })}
                className="flex-1 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-0.5 font-mono text-[10px] text-gray-200 hover:bg-[var(--studio-hover)]"
              >
                {deg}°
              </button>
            ))}
          </div>
          <div className="mt-0.5 grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() =>
                onChangeTransform({ ...currentTransform, flipX: !currentTransform.flipX })
              }
              className={`flex items-center justify-center gap-1 rounded border py-1 text-[10px] font-semibold ${
                currentTransform.flipX
                  ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
              }`}
            >
              <FlipHorizontal2 className="h-3 w-3" />
              Voltear H
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeTransform({ ...currentTransform, flipY: !currentTransform.flipY })
              }
              className={`flex items-center justify-center gap-1 rounded border py-1 text-[10px] font-semibold ${
                currentTransform.flipY
                  ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
              }`}
            >
              <FlipVertical2 className="h-3 w-3" />
              Voltear V
            </button>
          </div>
        </div>

        {/* Collapsible Color & Optics */}
        <div className="border-t border-white/[0.06] pt-2">
          <button
            type="button"
            onClick={() => setOpenColor((v) => !v)}
            className="flex w-full items-center justify-between py-0.5 text-[11px] font-medium text-gray-300 transition hover:text-white"
          >
            <span>Color, Opacidad y Óptica</span>
            <span className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--studio-muted)] tabular-nums">
              {Math.round(currentTransform.opacity * 100)}%
              <ChevronDown className={`h-3.5 w-3.5 transition ${openColor ? 'rotate-180' : ''}`} />
            </span>
          </button>
          {openColor && (
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between text-[10px]">
              <span className="text-[var(--studio-muted)]">Opacidad</span>
              <span className="font-mono text-white">
                {Math.round(currentTransform.opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(currentTransform.opacity * 100)}
              onChange={(e) =>
                onChangeTransform({
                  ...currentTransform,
                  opacity: parseInt(e.target.value, 10) / 100,
                })
              }
            />
          </div>

          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between text-[10px]">
              <span className="text-[var(--studio-muted)]">Desenfoque</span>
              <span className="font-mono text-white">
                {Math.round(currentTransform.blur)}px
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              value={Math.round(currentTransform.blur)}
              onChange={(e) =>
                onChangeTransform({
                  ...currentTransform,
                  blur: parseFloat(e.target.value),
                })
              }
            />
          </div>

          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between text-[10px]">
              <span className="text-[var(--studio-muted)]">Inclinación</span>
              <span className="font-mono text-purple-300">{Math.round(skewX)}°</span>
            </div>
            <input
              type="range"
              min={-45}
              max={45}
              value={Math.round(skewX)}
              onChange={(e) =>
                onChangeTransform({
                  ...currentTransform,
                  skewX: parseFloat(e.target.value),
                })
              }
            />
          </div>

          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between text-[10px]">
              <span className="text-[var(--studio-muted)]">Brillo</span>
              <span className="font-mono text-amber-200">{brightnessPct}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={200}
              value={brightnessPct}
              onChange={(e) =>
                onChangeTransform({
                  ...currentTransform,
                  brightness: parseInt(e.target.value, 10) / 100,
                })
              }
            />
          </div>

          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between text-[10px]">
              <span className="text-[var(--studio-muted)]">Matiz (Hue)</span>
              <span className="font-mono text-pink-300">{hueRotateDeg}°</span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              value={hueRotateDeg}
              onChange={(e) =>
                onChangeTransform({
                  ...currentTransform,
                  hueRotate: parseFloat(e.target.value),
                })
              }
            />
          </div>

          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between text-[10px]">
              <span className="text-[var(--studio-muted)]">Saturación</span>
              <span className="font-mono text-emerald-300">{saturatePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={250}
              value={saturatePct}
              onChange={(e) =>
                onChangeTransform({
                  ...currentTransform,
                  saturate: parseInt(e.target.value, 10) / 100,
                })
              }
            />
          </div>

          <div className="col-span-2 flex flex-col gap-0.5">
            <div className="flex justify-between text-[10px]">
              <span className="text-[var(--studio-muted)]">Contraste</span>
              <span className="font-mono text-sky-300">{contrastPct}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={220}
              value={contrastPct}
              onChange={(e) =>
                onChangeTransform({
                  ...currentTransform,
                  contrast: parseInt(e.target.value, 10) / 100,
                })
              }
            />
          </div>
            </div>
          )}
        </div>
      </div>

      {/* Easing Curve & Pivot Point */}
      <div className="grid grid-cols-[1fr_auto] gap-3 rounded-xl border border-white/[0.07] bg-black/20 p-3">
        <div className="flex flex-col gap-1.5 min-w-0">
          <span className="text-[11px] font-bold text-gray-200">Curva Easing</span>
          <select
            value={easing}
            onChange={(e) => onChangeEasing(e.target.value as KeyframeEasing)}
            aria-label="Curva de interpolación easing"
            className="rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[11px] text-white outline-none focus:border-amber-400"
          >
            {EASING_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          <svg
            viewBox="0 0 100 36"
            className="h-9 w-full rounded border border-[var(--studio-border)] bg-[var(--studio-bg)]"
          >
            <line x1="4" y1="32" x2="96" y2="6" stroke="rgba(255,255,255,0.1)" strokeDasharray="2 2" />
            <path d={easingCurvePath} fill="none" stroke="#fbbf24" strokeWidth="2" />
          </svg>
        </div>

        {/* 3x3 Pivot Anchor Selector */}
        <div className="flex flex-col items-center gap-1">
          <span className="text-[10px] font-bold text-gray-200">Pivote</span>
          <div className="grid grid-cols-3 gap-1 rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] p-1">
            {ANCHOR_POINTS.map((ap) => {
              const selected =
                Math.abs(anchorX - ap.x) < 0.05 && Math.abs(anchorY - ap.y) < 0.05;
              return (
                <button
                  key={ap.label}
                  type="button"
                  title={ap.label}
                  aria-label={`Pivote ${ap.label}`}
                  onClick={() => onChangeAnchor(ap.x, ap.y)}
                  className={`h-4 w-4 rounded-sm border transition ${
                    selected
                      ? 'border-amber-300 bg-amber-400'
                      : 'border-white/15 bg-[var(--studio-surface)] hover:border-white/50'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Collapsible Track Actions & 1-Tap Motion Presets */}
      <div className="flex flex-col rounded-xl border border-white/[0.07] bg-black/20 p-3">
        <button
          type="button"
          onClick={() => setOpenPresets((v) => !v)}
          className="flex w-full items-center justify-between text-[11px] font-semibold text-amber-300 transition hover:text-amber-200"
        >
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            Presets y Acciones de Pista
          </span>
          <ChevronDown className={`h-3.5 w-3.5 text-[var(--studio-muted)] transition ${openPresets ? 'rotate-180' : ''}`} />
        </button>

        {openPresets && (
          <div className="mt-3 flex flex-col gap-3 border-t border-white/[0.06] pt-3">
            {(onReverseTrack || onStretchTrack || onCloseTrackLoop || onMirrorTrackX || onClearTrack) && (
              <div className="flex flex-col gap-1.5">
                <span className="flex items-center gap-1.5 text-[10px] font-semibold text-sky-300">
                  <Gauge className="h-3 w-3" />
                  Acciones de Pista
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {onReverseTrack && (
                    <button
                      type="button"
                      onClick={onReverseTrack}
                      title="Invertir el orden temporal de la pista"
                      className="flex items-center justify-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] py-1.5 text-[10px] font-semibold text-gray-200 hover:border-amber-400/50 hover:text-amber-200"
                    >
                      <ArrowLeftRight className="h-3 w-3" />
                      Inv.
                    </button>
                  )}
                  {onStretchTrack && (
                    <>
                      <button
                        type="button"
                        onClick={() => onStretchTrack(0.5)}
                        title="Acelerar animación al doble (0.5× duración)"
                        className="rounded-lg border border-white/[0.08] bg-white/[0.04] py-1.5 font-mono text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/15"
                      >
                        0.5×
                      </button>
                      <button
                        type="button"
                        onClick={() => onStretchTrack(2)}
                        title="Ralentizar animación a la mitad (2× duración)"
                        className="rounded-lg border border-white/[0.08] bg-white/[0.04] py-1.5 font-mono text-[10px] font-semibold text-sky-300 hover:bg-sky-500/15"
                      >
                        2×
                      </button>
                    </>
                  )}
                  {onCloseTrackLoop && (
                    <button
                      type="button"
                      data-testid="btn-kf-loop"
                      onClick={onCloseTrackLoop}
                      title="Cerrar bucle perfecto (igualar fin al inicio)"
                      className="flex items-center justify-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] py-1.5 text-[10px] font-semibold text-violet-300 hover:bg-violet-500/15"
                    >
                      <Repeat className="h-3 w-3" />
                      Bucle
                    </button>
                  )}
                  {onMirrorTrackX && (
                    <button
                      type="button"
                      data-testid="btn-kf-mirror-x"
                      onClick={onMirrorTrackX}
                      title="Espejar horizontalmente toda la pista"
                      className="flex items-center justify-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] py-1.5 text-[10px] font-semibold text-pink-300 hover:bg-pink-500/15"
                    >
                      <FlipHorizontal2 className="h-3 w-3" />
                      Espejo X
                    </button>
                  )}
                  {onClearTrack && (
                    <button
                      type="button"
                      onClick={onClearTrack}
                      title="Limpiar todos los keyframes de esta capa"
                      className="flex items-center justify-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] py-1.5 text-[10px] font-semibold text-red-400 hover:bg-red-500/15"
                    >
                      <Trash2 className="h-3 w-3" />
                      Vac.
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              {MOTION_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyMotionPreset(preset.id)}
                  className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1.5 text-[10px] font-semibold text-gray-200 transition hover:border-amber-400/50 hover:text-amber-200"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
