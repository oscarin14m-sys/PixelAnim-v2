import React from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ClipboardPaste,
  Copy,
  Layers,
  Maximize2,
  Music,
  Pause,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Frame, PlayMode, RenderMode } from '../types/studio';

interface AudioGuideState {
  name: string;
  durationSec: number;
  volume: number;
  muted: boolean;
  peaks: number[];
}

interface TimelinePanelProps {
  frames: Frame[];
  activeFrameIndex: number;
  frameThumbnails: Record<string, string>;
  renderMode: RenderMode;
  isPlaying: boolean;
  playMode: PlayMode;
  playFps: number;
  onionSkinEnabled: boolean;
  onionSkinOpacity: number;
  onionPrevCount?: number;
  onionNextCount?: number;
  hasCopiedFrame: boolean;
  audioGuide?: AudioGuideState | null;
  onSelectFrame: (idx: number) => void;
  onTogglePlay: () => void;
  onTogglePlayMode: () => void;
  onCycleFps: () => void;
  onToggleOnionSkin: () => void;
  onChangeOnionOpacity: (op: number) => void;
  onChangeOnionPrevCount?: (count: number) => void;
  onChangeOnionNextCount?: (count: number) => void;
  onCycleFrameDuration: () => void;
  onMoveFrame: (dir: -1 | 1) => void;
  onReverseFrames: () => void;
  onCopyFrame: () => void;
  onPasteFrame: () => void;
  onOpenPreviewModal: () => void;
  onAddTweenFrame: () => void;
  onDuplicateFrame: () => void;
  onAddFrame: () => void;
  onDeleteFrame: () => void;
  onImportAudio?: (file: File) => void;
  onToggleAudioMute?: () => void;
  onChangeAudioVolume?: (vol: number) => void;
  onClearAudio?: () => void;
  onOpenAnimTools?: () => void;
}

export const TimelinePanel: React.FC<TimelinePanelProps> = React.memo(({
  frames,
  activeFrameIndex,
  frameThumbnails,
  renderMode,
  isPlaying,
  playMode,
  playFps,
  onionSkinEnabled,
  onionSkinOpacity,
  onionPrevCount = 1,
  onionNextCount = 1,
  hasCopiedFrame,
  audioGuide = null,
  onSelectFrame,
  onTogglePlay,
  onTogglePlayMode,
  onCycleFps,
  onToggleOnionSkin,
  onChangeOnionOpacity,
  onChangeOnionPrevCount,
  onChangeOnionNextCount,
  onCycleFrameDuration,
  onMoveFrame,
  onReverseFrames,
  onCopyFrame,
  onPasteFrame,
  onOpenPreviewModal,
  onAddTweenFrame,
  onDuplicateFrame,
  onAddFrame,
  onDeleteFrame,
  onImportAudio,
  onToggleAudioMute,
  onChangeAudioVolume,
  onClearAudio,
  onOpenAnimTools,
}) => {
  const currentFrame = frames[activeFrameIndex];

  return (
    <section
      aria-label="Línea de tiempo de animación"
      className="flex shrink-0 flex-col gap-1.5 border-t border-[var(--studio-border)] bg-[var(--studio-panel)] px-2 sm:px-3 py-1.5 sm:py-2"
    >
      <div className="no-scrollbar flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onTogglePlay}
            className={`flex min-h-[32px] items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-bold transition ${
              isPlaying
                ? 'border-emerald-500 bg-emerald-500 text-slate-950'
                : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-emerald-300 hover:bg-[var(--studio-hover)]'
            }`}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isPlaying ? 'Stop' : 'Play'}
          </button>

          <button
            type="button"
            onClick={onTogglePlayMode}
            className="min-h-[32px] rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1 text-[11px] font-semibold text-gray-200 hover:bg-[var(--studio-hover)]"
          >
            {playMode === 'normal' ? 'Normal' : 'Ping-Pong'}
          </button>

          <button
            type="button"
            onClick={onCycleFps}
            className="min-h-[32px] rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1 font-mono text-[11px] font-bold text-[var(--studio-accent)] hover:bg-[var(--studio-hover)]"
          >
            {playFps} FPS
          </button>

          <button
            type="button"
            onClick={onToggleOnionSkin}
            className={`flex min-h-[32px] items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
              onionSkinEnabled
                ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/20 text-white'
                : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
            }`}
          >
            <Layers className="h-3 w-3" />
            Cebolla
          </button>

          {onionSkinEnabled && (
            <div className="flex min-h-[32px] items-center gap-2 rounded-md border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-0.5">
              <div className="flex items-center gap-1" title="Cuadros anteriores (rojo)">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                <button
                  type="button"
                  onClick={() => onChangeOnionPrevCount?.(Math.max(0, onionPrevCount - 1))}
                  aria-label="Menos cuadros anteriores"
                  className="rounded px-1 font-mono text-[10px] text-[var(--studio-muted)] hover:bg-[var(--studio-hover)] hover:text-white"
                >
                  −
                </button>
                <span className="font-mono text-[10px] font-bold text-white">{onionPrevCount}</span>
                <button
                  type="button"
                  onClick={() => onChangeOnionPrevCount?.(Math.min(4, onionPrevCount + 1))}
                  aria-label="Más cuadros anteriores"
                  className="rounded px-1 font-mono text-[10px] text-[var(--studio-muted)] hover:bg-[var(--studio-hover)] hover:text-white"
                >
                  +
                </button>
              </div>
              <div className="flex items-center gap-1" title="Cuadros siguientes (azul)">
                <span className="h-2 w-2 rounded-full bg-sky-500" />
                <button
                  type="button"
                  onClick={() => onChangeOnionNextCount?.(Math.max(0, onionNextCount - 1))}
                  aria-label="Menos cuadros siguientes"
                  className="rounded px-1 font-mono text-[10px] text-[var(--studio-muted)] hover:bg-[var(--studio-hover)] hover:text-white"
                >
                  −
                </button>
                <span className="font-mono text-[10px] font-bold text-[var(--studio-text)]">{onionNextCount}</span>
                <button
                  type="button"
                  onClick={() => onChangeOnionNextCount?.(Math.min(4, onionNextCount + 1))}
                  aria-label="Más cuadros siguientes"
                  className="rounded px-1 font-mono text-[10px] text-[var(--studio-muted)] hover:bg-[var(--studio-hover)] hover:text-white"
                >
                  +
                </button>
              </div>
              <input
                type="range"
                min={10}
                max={90}
                value={Math.round(onionSkinOpacity * 100)}
                onChange={(e) => onChangeOnionOpacity(parseInt(e.target.value, 10) / 100)}
                aria-label="Opacidad papel cebolla"
                className="w-14"
              />
              <span className="font-mono text-[10px] text-[var(--studio-accent)]">
                {Math.round(onionSkinOpacity * 100)}%
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onCycleFrameDuration}
            title="Duración del fotograma actual (Hold)"
            className="min-h-[32px] rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1 font-mono text-[11px] font-bold text-amber-300 hover:bg-[var(--studio-hover)]"
          >
            Hold {currentFrame?.duration || 1}x
          </button>

          {onImportAudio && (
            <label
              title="Importar pista de audio guía (.mp3/.wav)"
              className={`flex min-h-[32px] cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                audioGuide
                  ? 'border-[var(--studio-accent)]/60 bg-[var(--studio-accent)]/15 text-[var(--studio-accent)]'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300 hover:bg-[var(--studio-hover)]'
              }`}
            >
              <Music className="h-3 w-3" />
              <span className="hidden sm:inline">{audioGuide ? 'Cambiar Audio' : 'Audio guía'}</span>
              <input
                type="file"
                accept="audio/*,.mp3,.wav,.ogg,.m4a"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) onImportAudio(f);
                }}
              />
            </label>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className="px-1.5 font-mono text-[11px] text-[var(--studio-muted)]">
            {activeFrameIndex + 1}/{frames.length}
          </span>

          <button
            type="button"
            onClick={() => onMoveFrame(-1)}
            aria-label="Mover fotograma a la izquierda"
            className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-gray-300 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onMoveFrame(1)}
            aria-label="Mover fotograma a la derecha"
            className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-gray-300 hover:text-white"
          >
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onReverseFrames}
            title="Invertir orden de fotogramas"
            aria-label="Invertir orden"
            className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-amber-300 hover:bg-[var(--studio-hover)]"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onCopyFrame}
            title="Copiar fotograma"
            aria-label="Copiar fotograma"
            className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-gray-300 hover:text-white"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onPasteFrame}
            disabled={!hasCopiedFrame}
            title="Pegar fotograma"
            aria-label="Pegar fotograma"
            className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-[var(--studio-accent)] disabled:opacity-35"
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenPreviewModal}
            title="Vista previa en ventana"
            aria-label="Vista previa animación"
            className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-amber-300 hover:bg-[var(--studio-hover)]"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onAddTweenFrame}
            title="Interpolar fotograma intermedio"
            className="flex min-h-[32px] items-center gap-1 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1 text-[11px] font-semibold text-gray-200 hover:bg-[var(--studio-hover)]"
          >
            <Sparkles className="h-3 w-3" />
            Tween
          </button>
          <button
            type="button"
            onClick={onDuplicateFrame}
            title="Clonar fotograma actual al siguiente"
            className="min-h-[32px] rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1 text-[11px] font-semibold text-gray-200 hover:bg-[var(--studio-hover)]"
          >
            +Clonar
          </button>
          <button
            type="button"
            onClick={onAddFrame}
            className="flex min-h-[32px] items-center gap-1 rounded bg-[var(--studio-accent)] px-3 py-1 text-[11px] font-bold text-[var(--studio-accent-fg)] hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" />
            Frame
          </button>
          <button
            type="button"
            onClick={onDeleteFrame}
            aria-label="Eliminar fotograma actual"
            className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-red-400 hover:bg-red-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          {onOpenAnimTools && (
            <button
              type="button"
              data-testid="btn-open-anim-tools"
              onClick={onOpenAnimTools}
              title="Curvas Bézier, Audio, Ruta, Estela, Cámara Virtual, Cebolla avanzada, Esqueleto 2D y Wrap"
              className="flex min-h-[32px] items-center gap-1 rounded border border-[var(--studio-accent)]/40 bg-[var(--studio-accent)]/10 px-2.5 py-1 text-[11px] font-bold text-[var(--studio-accent)] hover:bg-[var(--studio-accent)]/20 whitespace-nowrap"
            >
              <Sparkles className="h-3 w-3" />
              Animar+
            </button>
          )}
        </div>
      </div>

      {/* Frames Strip */}
      <div className="no-scrollbar flex h-14 items-center gap-2 overflow-x-auto py-0.5">
        {frames.map((fr, idx) => {
          const thumb = frameThumbnails[fr.id];
          const isActive = idx === activeFrameIndex;
          return (
            <button
              key={fr.id}
              type="button"
              onClick={() => onSelectFrame(idx)}
              aria-label={`Fotograma ${idx + 1}`}
              className={`checker-bg relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border transition ${
                isActive
                  ? 'border-2 border-[var(--studio-accent)] ring-2 ring-[var(--studio-accent)]/30'
                  : 'border-[var(--studio-border)] opacity-80 hover:opacity-100'
              }`}
            >
              {thumb && (
                <img
                  src={thumb}
                  alt={`Frame ${idx + 1}`}
                  className="h-full w-full object-contain"
                  style={{ imageRendering: renderMode === 'pixel' ? 'pixelated' : 'auto' }}
                />
              )}
              <span className="absolute bottom-0.5 left-0.5 rounded bg-black/75 px-1 font-mono text-[9px] font-bold text-white">
                {idx + 1}
              </span>
              {(fr.duration || 1) > 1 && (
                <span className="absolute right-0.5 top-0.5 rounded bg-amber-400 px-1 font-mono text-[8px] font-extrabold text-black">
                  {fr.duration}x
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Optional Audio Guide Track Lane */}
      {audioGuide && (
        <div
          data-testid="audio-guide-lane"
          className="flex h-8 items-center gap-2 rounded-md border border-[var(--studio-border)] bg-[var(--studio-card-bg)] px-2"
        >
          <Music className="h-3.5 w-3.5 shrink-0 text-[var(--studio-accent)]" />
          <span className="max-w-[140px] truncate text-[10px] font-semibold text-white">
            {audioGuide.name}
          </span>
          <span className="shrink-0 font-mono text-[9px] text-[var(--studio-muted)]">
            {audioGuide.durationSec.toFixed(1)}s
          </span>
          <div className="flex h-5 flex-1 items-center gap-[2px] overflow-hidden rounded bg-[var(--studio-bg)] px-1.5">
            {audioGuide.peaks.map((amp, i) => (
              <span
                key={i}
                className={`w-full rounded-sm transition-opacity ${
                  audioGuide.muted ? 'bg-[var(--studio-muted)] opacity-35' : 'bg-[var(--studio-accent)] opacity-80'
                }`}
                style={{ height: `${Math.max(15, Math.round(amp * 100))}%` }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={onToggleAudioMute}
            aria-label={audioGuide.muted ? 'Activar audio' : 'Silenciar audio'}
            className="rounded p-1 text-[var(--studio-muted)] hover:bg-[var(--studio-hover)] hover:text-white"
          >
            {audioGuide.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(audioGuide.volume * 100)}
            onChange={(e) => onChangeAudioVolume?.(parseInt(e.target.value, 10) / 100)}
            aria-label="Volumen de audio guía"
            className="hidden sm:block w-16"
          />
          <button
            type="button"
            onClick={onClearAudio}
            aria-label="Quitar audio guía"
            className="rounded p-1 text-[var(--studio-muted)] hover:bg-rose-500/20 hover:text-rose-400"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </section>
  );
});
