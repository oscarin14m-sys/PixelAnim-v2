import React, { useMemo, useRef, useState } from 'react';
import {
  Diamond,
  Ghost,
  Magnet,
  Pause,
  Pencil,
  PencilOff,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Route,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sun,
  Trash2,
} from 'lucide-react';
import { Layer, LayerKeyframeTrack, PlayMode } from '../types/studio';
import {
  clampNum,
  findNearestKeyframeAtTime,
  formatTimecode,
  snapTimeToGrid,
} from '../utils/keyframeEngine';

interface KeyframeTimelinePanelProps {
  layers: Layer[];
  activeLayerIndex: number;
  tracks: Record<string, LayerKeyframeTrack>;
  durationSec: number;
  fps: number;
  playheadTime: number;
  isPlaying: boolean;
  playMode: PlayMode;
  autoKeyframe: boolean;
  kfOnionSkin?: boolean;
  snapToGrid?: boolean;
  showMotionPath?: boolean;
  selectedKeyframeId: string | null;
  onSelectLayer: (idx: number) => void;
  onToggleAllowDraw?: (idx: number) => void;
  onToggleReceiveLight?: (idx: number) => void;
  onSeekTime: (timeSec: number) => void;
  onTogglePlay: () => void;
  onTogglePlayMode: () => void;
  onCycleDuration: () => void;
  onCycleFps: () => void;
  onToggleAutoKeyframe: () => void;
  onToggleKfOnionSkin?: () => void;
  onToggleSnapToGrid?: () => void;
  onToggleMotionPath?: () => void;
  onAddOrUpdateKeyframe: () => void;
  onDeleteKeyframe: (layerId: string, kfId: string) => void;
  onStepKeyframe: (dir: -1 | 1) => void;
  onSelectKeyframe: (layerId: string, kfId: string, timeSec: number) => void;
  onMoveKeyframeTime: (layerId: string, kfId: string, nextTimeSec: number) => void;
  onOpenAnimTools?: () => void;
}

export const KeyframeTimelinePanel: React.FC<KeyframeTimelinePanelProps> = ({
  layers,
  activeLayerIndex,
  tracks,
  durationSec,
  fps,
  playheadTime,
  isPlaying,
  playMode,
  autoKeyframe,
  kfOnionSkin = false,
  snapToGrid = false,
  showMotionPath = true,
  selectedKeyframeId,
  onSelectLayer,
  onToggleAllowDraw,
  onToggleReceiveLight,
  onSeekTime,
  onTogglePlay,
  onTogglePlayMode,
  onCycleDuration,
  onCycleFps,
  onToggleAutoKeyframe,
  onToggleKfOnionSkin,
  onToggleSnapToGrid,
  onToggleMotionPath,
  onAddOrUpdateKeyframe,
  onDeleteKeyframe,
  onStepKeyframe,
  onSelectKeyframe,
  onMoveKeyframeTime,
  onOpenAnimTools,
}) => {
  const trackAreaRef = useRef<HTMLDivElement | null>(null);
  const [showOptions, setShowOptions] = useState(false);
  const draggingRef = useRef<{
    type: 'playhead' | 'keyframe';
    layerId?: string;
    kfId?: string;
  } | null>(null);

  const safeDuration = Math.max(0.5, durationSec || 4);
  const playheadPct = clampNum((playheadTime / safeDuration) * 100, 0, 100);

  const activeLayer = layers[activeLayerIndex];
  const activeTrack = activeLayer ? tracks[activeLayer.id] : undefined;
  const activeKfAtTime = findNearestKeyframeAtTime(activeTrack, playheadTime);

  const displayLayers = useMemo(
    () =>
      layers
        .map((layer, index) => ({ layer, index }))
        .filter(({ layer }) => !layer.isGroup)
        .reverse(),
    [layers]
  );

  const rulerTicks = useMemo(() => {
    const step = safeDuration <= 4 ? 0.5 : safeDuration <= 8 ? 1 : 2;
    const ticks: number[] = [];
    for (let t = 0; t <= safeDuration + 0.001; t += step) {
      ticks.push(Math.round(t * 10) / 10);
    }
    return ticks;
  }, [safeDuration]);

  const clientXToTime = (clientX: number): number => {
    const el = trackAreaRef.current;
    if (!el) return playheadTime;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 1) return 0;
    const ratio = clampNum((clientX - rect.left) / rect.width, 0, 1);
    const raw = ratio * safeDuration;
    const snapped = snapToGrid ? snapTimeToGrid(raw, 0.25) : raw;
    return Math.round(clampNum(snapped, 0, safeDuration) * 1000) / 1000;
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    draggingRef.current = { type: 'playhead' };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    onSeekTime(clientXToTime(e.clientX));
  };

  const handleRulerPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!draggingRef.current) return;
    const t = clientXToTime(e.clientX);
    if (draggingRef.current.type === 'playhead') {
      onSeekTime(t);
    } else if (
      draggingRef.current.type === 'keyframe' &&
      draggingRef.current.layerId &&
      draggingRef.current.kfId
    ) {
      onMoveKeyframeTime(draggingRef.current.layerId, draggingRef.current.kfId, t);
    }
  };

  const handlePointerUpOrCancel = () => {
    draggingRef.current = null;
  };

  const deletableKf =
    activeLayer && activeKfAtTime
      ? { layerId: activeLayer.id, kfId: activeKfAtTime.id }
      : activeLayer && selectedKeyframeId && activeTrack?.keyframes.some((k) => k.id === selectedKeyframeId)
        ? { layerId: activeLayer.id, kfId: selectedKeyframeId }
        : null;

  return (
    <section
      aria-label="Línea de tiempo por keyframes"
      className="flex shrink-0 flex-col border-t border-[var(--studio-border)] bg-[var(--studio-panel)] select-none"
    >
      {/* NLE Transport Controls */}
      <div className="no-scrollbar flex items-center justify-between gap-2 overflow-x-auto border-b border-[var(--studio-border)] px-2 sm:px-3 py-1.5">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pausar animación' : 'Reproducir animación'}
            className={`flex min-h-[32px] items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-bold transition ${
              isPlaying
                ? 'border-amber-400 bg-amber-400 text-slate-950'
                : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
            }`}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isPlaying ? 'Pausa' : 'Play'}
          </button>

          <button
            type="button"
            onClick={() => onSeekTime(0)}
            aria-label="Ir al inicio"
            title="Volver al inicio (0s)"
            className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onStepKeyframe(-1)}
            aria-label="Keyframe anterior"
            title="Ir al keyframe anterior"
            className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200 hover:text-white"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onStepKeyframe(1)}
            aria-label="Siguiente keyframe"
            title="Ir al siguiente keyframe"
            className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200 hover:text-white"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>

          <div
            data-testid="keyframe-timecode"
            className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1 font-mono text-[11px] font-bold text-amber-300 whitespace-nowrap"
          >
            {formatTimecode(playheadTime, fps)}{' '}
            <span className="text-[var(--studio-muted)]">/ {formatTimecode(safeDuration, fps)}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleAutoKeyframe}
            title="Grabar keyframe automáticamente al mover o editar propiedades"
            className={`flex min-h-[32px] items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-bold transition ${
              autoKeyframe
                ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-white'
            }`}
          >
            <Diamond className="h-3 w-3" />
            Auto-Key
          </button>

          <button
            type="button"
            onClick={onAddOrUpdateKeyframe}
            disabled={!activeLayer || activeLayer.isGroup}
            className="flex min-h-[32px] items-center gap-1 rounded-md bg-[var(--studio-accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--studio-accent-fg)] hover:brightness-110 disabled:opacity-40 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            {activeKfAtTime ? 'Actualizar ◆' : 'Keyframe ◆'}
          </button>

          <button
            type="button"
            onClick={() => deletableKf && onDeleteKeyframe(deletableKf.layerId, deletableKf.kfId)}
            disabled={!deletableKf}
            aria-label="Eliminar keyframe actual"
            title="Eliminar keyframe seleccionado"
            className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] text-red-400 hover:bg-red-500/15 disabled:opacity-35"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowOptions((v) => !v)}
            aria-label="Opciones de línea de tiempo"
            title="Fantasma, Imán, Ruta, Bucle, Duración y FPS"
            className={`flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap ${
              showOptions
                ? 'border-[var(--studio-accent)]/60 bg-[var(--studio-accent)]/15 text-white'
                : 'border-white/[0.08] bg-white/[0.04] text-gray-300 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="font-mono text-[10px] text-[var(--studio-muted)] tabular-nums">
              {safeDuration}s · {fps}
            </span>
          </button>
          {onOpenAnimTools && (
            <button
              type="button"
              data-testid="btn-open-kf-anim-tools"
              onClick={onOpenAnimTools}
              title="Curvas Bézier, Audio, Cámara Virtual, Estela, Cebolla avanzada y Esqueleto 2D"
              className="flex min-h-[32px] items-center gap-1 rounded-md border border-[var(--studio-accent)]/40 bg-[var(--studio-accent)]/10 px-2.5 py-1 text-[11px] font-bold text-[var(--studio-accent)] hover:bg-[var(--studio-accent)]/20 whitespace-nowrap"
            >
              <Route className="h-3.5 w-3.5" />
              Curvas+
            </button>
          )}
        </div>
      </div>

      {showOptions && (
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-white/[0.06] bg-black/20 px-2.5 sm:px-3 py-1.5">
          {onToggleKfOnionSkin && (
            <button
              type="button"
              onClick={onToggleKfOnionSkin}
              title="Mostrar fantasma de keyframes anterior y siguiente"
              aria-label="Fantasma de keyframes"
              className={`flex min-h-[30px] shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                kfOnionSkin
                  ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                  : 'border-white/[0.08] bg-white/[0.03] text-gray-300 hover:text-white'
              }`}
            >
              <Ghost className="h-3.5 w-3.5" />
              Fantasma
            </button>
          )}
          {onToggleSnapToGrid && (
            <button
              type="button"
              onClick={onToggleSnapToGrid}
              title="Ajustar keyframes a cuadrícula de 0.25s"
              aria-label="Imán de tiempo"
              className={`flex min-h-[30px] shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                snapToGrid
                  ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/[0.08] bg-white/[0.03] text-gray-300 hover:text-white'
              }`}
            >
              <Magnet className="h-3.5 w-3.5" />
              Imán
            </button>
          )}
          {onToggleMotionPath && (
            <button
              type="button"
              onClick={onToggleMotionPath}
              title="Mostrar u ocultar ruta de movimiento en el lienzo"
              aria-label="Mostrar ruta"
              className={`flex min-h-[30px] shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                showMotionPath
                  ? 'border-amber-400/70 bg-amber-400/20 text-amber-200'
                  : 'border-white/[0.08] bg-white/[0.03] text-gray-300 hover:text-white'
              }`}
            >
              <Route className="h-3.5 w-3.5" />
              Ruta
            </button>
          )}
          <div className="mx-1 h-4 w-px bg-white/10 shrink-0" />
          <button
            type="button"
            onClick={onTogglePlayMode}
            title="Modo de reproducción"
            className="flex min-h-[30px] shrink-0 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-semibold text-gray-200 hover:bg-white/[0.08]"
          >
            <Repeat className="h-3 w-3" />
            {playMode === 'normal' ? 'Bucle' : 'Ping-Pong'}
          </button>
          <button
            type="button"
            onClick={onCycleDuration}
            title="Cambiar duración total del clip"
            className="min-h-[30px] shrink-0 rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] font-bold text-amber-300 hover:bg-white/[0.08]"
          >
            {safeDuration}s
          </button>
          <button
            type="button"
            onClick={onCycleFps}
            title="Cambiar FPS del clip"
            className="min-h-[30px] shrink-0 rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] font-bold text-[var(--studio-accent)] hover:bg-white/[0.08]"
          >
            {fps} FPS
          </button>
        </div>
      )}

      {/* Multi-Track NLE Ruler & Layer Lanes */}
      <div className="studio-scroll flex max-h-[156px] sm:max-h-[180px] flex-col overflow-y-auto">
        {/* Time Ruler Row */}
        <div className="sticky top-0 z-20 flex h-7 shrink-0 border-b border-[var(--studio-border)] bg-[var(--studio-card-bg)]">
          <div className="flex w-24 sm:w-44 shrink-0 items-center justify-between border-r border-[var(--studio-border)] px-2 text-[10px] font-bold uppercase tracking-wider text-[var(--studio-muted)]">
            <span className="truncate">Pistas ({displayLayers.length})</span>
            <span className="hidden sm:inline font-mono text-[9px] text-amber-300">◆ Keys</span>
          </div>

          <div
            onPointerDown={handleRulerPointerDown}
            onPointerMove={handleRulerPointerMove}
            onPointerUp={handlePointerUpOrCancel}
            onPointerCancel={handlePointerUpOrCancel}
            className="relative flex-1 cursor-ew-resize touch-none overflow-hidden px-3"
          >
            <div ref={trackAreaRef} data-testid="keyframe-ruler" className="relative h-full w-full">
              {rulerTicks.map((tick) => {
                const leftPct = (tick / safeDuration) * 100;
                const alignClass =
                  tick === 0
                    ? 'translate-x-1'
                    : Math.abs(tick - safeDuration) < 0.001
                      ? '-translate-x-full'
                      : '-translate-x-1/2';
                return (
                  <div
                    key={tick}
                    className="pointer-events-none absolute top-0 bottom-0 flex flex-col justify-between"
                    style={{ left: `${leftPct}%` }}
                  >
                    <span className="h-2 w-px bg-white/25" />
                    <span className={`${alignClass} pb-0.5 font-mono text-[9px] text-[var(--studio-muted)]`}>
                      {tick}s
                    </span>
                  </div>
                );
              })}

              {/* Playhead Cap Handle */}
              <div
                className="pointer-events-none absolute top-0 bottom-0 z-10 -translate-x-1/2"
                style={{ left: `${playheadPct}%` }}
              >
                <div className="mx-auto h-3 w-2.5 rounded-b-sm bg-amber-400 shadow" />
                <div className="mx-auto h-full w-[1.5px] bg-amber-400" />
              </div>
            </div>
          </div>
        </div>

        {/* Layer Keyframe Track Rows */}
        {displayLayers.map(({ layer, index }) => {
          const isActive = index === activeLayerIndex;
          const track = tracks[layer.id];
          const keyframes = track?.keyframes || [];

          return (
            <div
              key={layer.id}
              className={`flex h-10 shrink-0 border-b border-white/[0.06] transition ${
                isActive ? 'bg-[var(--studio-surface)]/80' : 'bg-black/15 hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex w-28 sm:w-48 shrink-0 items-center justify-between gap-1 border-r border-[var(--studio-border)] px-1.5 sm:px-2 text-left">
                <button
                  type="button"
                  onClick={() => onSelectLayer(index)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                >
                  <span
                    className={`truncate text-[11px] font-semibold ${
                      isActive ? 'text-white' : 'text-gray-300'
                    }`}
                  >
                    {layer.name}
                  </span>
                </button>
                <span className="shrink-0 font-mono text-[9px] sm:text-[10px] text-amber-300/90">
                  {keyframes.length}◆
                </span>
                {!layer.isGroup && !layer.lightConfig && onToggleReceiveLight && (
                  <button
                    type="button"
                    data-testid={`kf-sun-toggle-${index}`}
                    data-light-on={layer.receiveLight === false ? 'false' : 'true'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleReceiveLight(index);
                    }}
                    aria-label={
                      layer.receiveLight === false
                        ? `Activar luz en ${layer.name}`
                        : `Apagar luz en ${layer.name}`
                    }
                    aria-pressed={layer.receiveLight !== false}
                    title={
                      layer.receiveLight === false
                        ? 'Luz apagada en esta capa (clic para encender)'
                        : 'Luz encendida en esta capa (clic para apagar)'
                    }
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition ${
                      layer.receiveLight === false
                        ? 'border border-white/10 bg-black/30 text-gray-600 opacity-60 hover:opacity-100 hover:text-gray-300'
                        : 'border border-amber-300/70 bg-amber-400/25 text-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.55)] hover:bg-amber-400/35'
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5" />
                  </button>
                )}
                {onToggleAllowDraw && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleAllowDraw(index);
                    }}
                    aria-label={
                      layer.allowDraw === false
                        ? `Permitir dibujar en ${layer.name}`
                        : `No permitir dibujar en ${layer.name}`
                    }
                    title={
                      layer.allowDraw === false
                        ? 'Dibujo desactivado (clic para permitir)'
                        : 'Dibujo permitido (clic para bloquear dibujo)'
                    }
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded transition ${
                      layer.allowDraw === false
                        ? 'bg-rose-500/20 text-rose-400 hover:bg-rose-500/35'
                        : 'text-emerald-400 hover:bg-emerald-500/15'
                    }`}
                  >
                    {layer.allowDraw === false ? (
                      <PencilOff className="h-3.5 w-3.5" />
                    ) : (
                      <Pencil className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>

              <div
                onPointerDown={(e) => {
                  if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.laneBg === '1') {
                    onSelectLayer(index);
                    const rect = trackAreaRef.current?.getBoundingClientRect();
                    if (rect && rect.width > 1) {
                      const ratio = clampNum((e.clientX - rect.left) / rect.width, 0, 1);
                      onSeekTime(Math.round(ratio * safeDuration * 1000) / 1000);
                    }
                  }
                }}
                onPointerMove={handleRulerPointerMove}
                onPointerUp={handlePointerUpOrCancel}
                onPointerCancel={handlePointerUpOrCancel}
                className="relative flex-1 px-3"
              >
                <div data-lane-bg="1" className="relative h-full w-full">
                  {/* Horizontal track centerline */}
                  <div
                    data-lane-bg="1"
                    className="pointer-events-none absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-white/10"
                  />

                  {/* Interpolation span bar between first and last keyframe */}
                  {keyframes.length >= 2 && (
                    <div
                      data-lane-bg="1"
                      className="pointer-events-none absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-amber-400/20"
                      style={{
                        left: `${clampNum((keyframes[0].time / safeDuration) * 100, 0, 100)}%`,
                        width: `${Math.max(
                          1,
                          clampNum(
                            ((keyframes[keyframes.length - 1].time - keyframes[0].time) / safeDuration) *
                              100,
                            0,
                            100
                          )
                        )}%`,
                      }}
                    />
                  )}

                  {/* Vertical Playhead Needle */}
                  <div
                    className="pointer-events-none absolute top-0 bottom-0 z-10 w-[1.5px] -translate-x-1/2 bg-amber-400/80"
                    style={{ left: `${playheadPct}%` }}
                  />

                  {/* Keyframe Diamond Markers */}
                  {keyframes.map((kf) => {
                    const leftPct = clampNum((kf.time / safeDuration) * 100, 0, 100);
                    const isSelected =
                      selectedKeyframeId === kf.id ||
                      (isActive && Math.abs(kf.time - playheadTime) <= 0.03);
                    return (
                      <button
                        key={kf.id}
                        type="button"
                        aria-label={`Keyframe ${layer.name} en ${kf.time}s`}
                        title={`${kf.time.toFixed(2)}s · ${kf.easing} (Arrastra para mover)`}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onSelectLayer(index);
                          onSelectKeyframe(layer.id, kf.id, kf.time);
                          draggingRef.current = {
                            type: 'keyframe',
                            layerId: layer.id,
                            kfId: kf.id,
                          };
                          try {
                            e.currentTarget.setPointerCapture(e.pointerId);
                          } catch {
                            // ignore
                          }
                        }}
                        onPointerMove={handleRulerPointerMove}
                        onPointerUp={handlePointerUpOrCancel}
                        onPointerCancel={handlePointerUpOrCancel}
                        style={{ left: `${leftPct}%` }}
                        className="absolute top-1/2 z-20 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center active:cursor-grabbing"
                      >
                        <span
                          className={`h-2.5 w-2.5 rotate-45 border transition ${
                            isSelected
                              ? 'scale-125 border-white bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.85)]'
                              : 'border-amber-300 bg-[var(--studio-chip-bg)] hover:bg-amber-300'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
