import React, { useEffect, useState } from 'react';
import {
  Clipboard,
  Clapperboard,
  Download,
  Film,
  FileJson,
  Keyboard,
  Scissors,
  X,
} from 'lucide-react';
import { BG_PRESETS, BG_QUICK_COLORS } from '../data/brushesAndTools';
import { STUDIO_THEMES, themePresetToConfig } from '../data/themes';
import { BackgroundConfig, BgOptions, Project, ThemeConfig } from '../types/studio';
import { clampCanvasDim, formatDimCompact, formatDimensionsPair } from '../utils/canvasScale';
import { useI18n } from '../utils/i18n';
import { bgDisplayName } from '../utils/storage';
import { PAPER_SHEET_STYLES, getPaperSheetMeta } from '../utils/paperStyles';

interface BackgroundModalProps {
  open: boolean;
  project: Project;
  onClose: () => void;
  onChangeBg: (bg: BackgroundConfig) => void;
  onChangeBgOptions: (opts: BgOptions) => void;
  onFillLayerWithBg: () => void;
  onClearAllLayers: () => void;
  onCropToContent: () => void;
  onResizeCanvas: (w: number, h: number) => void;
}

export const BackgroundModal: React.FC<BackgroundModalProps> = ({
  open,
  project,
  onClose,
  onChangeBg,
  onChangeBgOptions,
  onFillLayerWithBg,
  onClearAllLayers,
  onCropToContent,
  onResizeCanvas,
}) => {
  const [resizeW, setResizeW] = useState(project.origW);
  const [resizeH, setResizeH] = useState(project.origH);

  useEffect(() => {
    if (open) {
      setResizeW(project.origW);
      setResizeH(project.origH);
    }
  }, [open, project.origW, project.origH]);

  if (!open) return null;

  const bg = project.background;
  const bo = project.bgOptions;
  const maxDim = 100000;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-t-2xl sm:rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--studio-border)] pb-3">
          <h2 className="text-sm font-bold text-white">Fondo y Dimensiones del Lienzo</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar fondo"
            className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-[var(--studio-muted)] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {BG_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() =>
                onChangeBg({
                  type: p.type,
                  color: p.color,
                  color2: p.color2,
                  angle: p.angle,
                  presetId: p.id,
                })
              }
              className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-[10px] font-semibold ${
                bg.presetId === p.id
                  ? 'border-[var(--studio-accent)] bg-[var(--studio-surface)] text-white'
                  : 'border-[var(--studio-border)] bg-[var(--studio-card-bg)] text-[var(--studio-muted)]'
              }`}
            >
              <span
                className={`h-6 w-full rounded border border-gray-600 ${
                  p.type === 'transparent' ? 'checker-bg' : ''
                }`}
                style={
                  p.type === 'solid'
                    ? { backgroundColor: p.color }
                    : p.type === 'gradient'
                      ? { background: `linear-gradient(${p.angle}deg, ${p.color}, ${p.color2})` }
                      : undefined
                }
              />
              {p.label}
            </button>
          ))}
        </div>

        {/* Estilo de la hoja (Libreta, Cuadrícula, Puntos, Papel Acuarela, Pergamino, Hoja Arrugada) */}
        <div className="flex flex-col gap-2.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-gray-200">Estilo de la hoja</span>
            {bg.type === 'paper' && (
              <span className="text-[10px] font-semibold text-[var(--studio-accent)]">
                {getPaperSheetMeta(bg.paperStyle).label}
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {PAPER_SHEET_STYLES.map((sheet) => {
              const active = bg.type === 'paper' && (bg.paperStyle || 'notebook') === sheet.id;
              return (
                <button
                  key={sheet.id}
                  type="button"
                  data-testid={`btn-paper-${sheet.id}`}
                  title={sheet.description}
                  onClick={() =>
                    onChangeBg({
                      type: 'paper',
                      color: sheet.defaultColor,
                      color2: sheet.defaultColor,
                      angle: 135,
                      presetId: `paper_${sheet.id}`,
                      paperStyle: sheet.id,
                      paperWrinkles: sheet.defaultWrinkles,
                      paperBinding: sheet.supportsBinding,
                    })
                  }
                  className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 text-[10px] font-semibold transition ${
                    active
                      ? 'border-[var(--studio-accent)] bg-[var(--studio-surface)] text-white'
                      : 'border-[var(--studio-border)] bg-[var(--studio-bg)]/50 text-[var(--studio-muted)] hover:text-gray-200'
                  }`}
                >
                  <span
                    className="h-8 w-full rounded border border-black/25 shadow-inner"
                    style={{
                      background: sheet.previewBg,
                      backgroundSize:
                        sheet.id === 'notebook_grid'
                          ? '8px 8px, 8px 8px, auto'
                          : sheet.id === 'notebook_dotted'
                            ? '7px 7px, auto'
                            : 'auto',
                    }}
                  />
                  <span className="truncate w-full text-center">{sheet.label}</span>
                </button>
              );
            })}
          </div>
          {bg.type === 'paper' && (
            <div className="flex flex-col gap-2 border-t border-[var(--studio-border)] pt-2 text-[11px]">
              <label className="flex items-center justify-between gap-2 text-gray-200">
                <span>Arrugas y dobleces</span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={bg.paperWrinkles ?? getPaperSheetMeta(bg.paperStyle).defaultWrinkles}
                    aria-label="Intensidad de arrugas de la hoja"
                    onChange={(e) =>
                      onChangeBg({
                        ...bg,
                        paperWrinkles: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-28"
                  />
                  <span className="w-8 text-right font-mono text-[10px] text-[var(--studio-accent)] tabular-nums">
                    {bg.paperWrinkles ?? getPaperSheetMeta(bg.paperStyle).defaultWrinkles}%
                  </span>
                </div>
              </label>
              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-gray-200">
                  <span>Tono del papel</span>
                  <input
                    type="color"
                    value={bg.color || getPaperSheetMeta(bg.paperStyle).defaultColor}
                    aria-label="Color base del papel"
                    onChange={(e) =>
                      onChangeBg({
                        ...bg,
                        color: e.target.value,
                        color2: e.target.value,
                      })
                    }
                    className="h-6 w-6 rounded bg-transparent"
                  />
                </label>
                {getPaperSheetMeta(bg.paperStyle).supportsBinding && (
                  <label className="flex cursor-pointer items-center gap-1.5 text-gray-200">
                    <input
                      type="checkbox"
                      checked={bg.paperBinding ?? true}
                      onChange={(e) =>
                        onChangeBg({
                          ...bg,
                          paperBinding: e.target.checked,
                        })
                      }
                    />
                    <span>Espiral y hoyos</span>
                  </label>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3">
            <span className="text-xs font-bold text-gray-200">Color sólido</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={bg.color || '#ffffff'}
                onChange={(e) =>
                  onChangeBg({
                    type: 'solid',
                    color: e.target.value,
                    color2: e.target.value,
                    angle: 135,
                    presetId: 'custom',
                  })
                }
                className="h-8 w-8 rounded bg-transparent"
              />
              <div className="flex flex-wrap gap-1">
                {BG_QUICK_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() =>
                      onChangeBg({
                        type: 'solid',
                        color: c,
                        color2: c,
                        angle: 135,
                        presetId: 'custom',
                      })
                    }
                    className="h-5 w-5 rounded border border-gray-600"
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3">
            <div className="flex items-center justify-between text-xs font-bold text-gray-200">
              <span>Gradiente</span>
              <span className="font-mono text-[var(--studio-accent)]">{bg.angle || 135}°</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={bg.color || '#4a90d9'}
                onChange={(e) =>
                  onChangeBg({
                    type: 'gradient',
                    color: e.target.value,
                    color2: bg.color2 || '#1e293b',
                    angle: bg.angle || 135,
                    presetId: 'custom-grad',
                  })
                }
                className="h-7 w-7 rounded bg-transparent"
              />
              <span>→</span>
              <input
                type="color"
                value={bg.color2 || '#1e293b'}
                onChange={(e) =>
                  onChangeBg({
                    type: 'gradient',
                    color: bg.color || '#4a90d9',
                    color2: e.target.value,
                    angle: bg.angle || 135,
                    presetId: 'custom-grad',
                  })
                }
                className="h-7 w-7 rounded bg-transparent"
              />
              <input
                type="range"
                min={0}
                max={360}
                value={bg.angle || 135}
                onChange={(e) =>
                  onChangeBg({
                    type: 'gradient',
                    color: bg.color || '#4a90d9',
                    color2: bg.color2 || '#1e293b',
                    angle: parseInt(e.target.value, 10),
                    presetId: 'custom-grad',
                  })
                }
                className="flex-1"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3 text-xs">
          <label className="flex cursor-pointer items-center justify-between">
            <span>Mostrar fondo en el editor</span>
            <input
              type="checkbox"
              checked={bo.showInCanvas}
              onChange={(e) => onChangeBgOptions({ ...bo, showInCanvas: e.target.checked })}
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between">
            <span>Incluir fondo al exportar</span>
            <input
              type="checkbox"
              checked={bo.includeInExport}
              onChange={(e) => onChangeBgOptions({ ...bo, includeInExport: e.target.checked })}
            />
          </label>
        </div>

        {/* Resize / Crop */}
        <div className="flex flex-col gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-200">Redimensionar lienzo</span>
            <span className="font-mono text-[10px] text-[var(--studio-muted)]">
              {project.renderMode === 'pixel' ? 'Pixel Art: 1 – 100K' : 'Normal HD: 1 – 16K'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={1}
              max={maxDim}
              value={resizeW}
              onChange={(e) =>
                setResizeW(clampCanvasDim(parseInt(e.target.value, 10) || 1, project.renderMode))
              }
              aria-label="Nuevo ancho"
              className="w-24 flex-1 sm:flex-none rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1.5 font-mono text-xs text-white"
            />
            <span className="text-xs text-[var(--studio-muted)]">×</span>
            <input
              type="number"
              min={1}
              max={maxDim}
              value={resizeH}
              onChange={(e) =>
                setResizeH(clampCanvasDim(parseInt(e.target.value, 10) || 1, project.renderMode))
              }
              aria-label="Nuevo alto"
              className="w-24 flex-1 sm:flex-none rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1.5 font-mono text-xs text-white"
            />
            <span className="font-mono text-[10px] text-[var(--studio-accent)]">
              {formatDimCompact(resizeW)}×{formatDimCompact(resizeH)}
            </span>
            <button
              type="button"
              onClick={() => {
                onResizeCanvas(
                  clampCanvasDim(resizeW, project.renderMode),
                  clampCanvasDim(resizeH, project.renderMode)
                );
                onClose();
              }}
              className="w-full sm:w-auto sm:ml-auto rounded-md bg-[var(--studio-accent)] px-3 py-2 text-xs font-bold text-[var(--studio-accent-fg)]"
            >
              Aplicar tamaño
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onFillLayerWithBg}
            className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3 py-2.5 text-xs font-semibold text-[var(--studio-accent)] hover:bg-[var(--studio-hover)]"
          >
            Rellenar Capa
          </button>
          <button
            type="button"
            onClick={() => {
              onCropToContent();
              onClose();
            }}
            className="flex items-center justify-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3 py-2.5 text-xs font-semibold text-emerald-300 hover:bg-[var(--studio-hover)]"
          >
            <Scissors className="h-3.5 w-3.5" />
            Recortar Contenido
          </button>
          <button
            type="button"
            onClick={onClearAllLayers}
            className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3 py-2.5 text-xs font-semibold text-red-400 hover:bg-red-500/15"
          >
            Limpiar Todo
          </button>
        </div>
      </div>
    </div>
  );
};

interface ExportModalProps {
  open: boolean;
  project: Project;
  exportScale: number;
  exportBgMode: 'project' | 'transparent' | 'white' | 'black';
  onClose: () => void;
  onChangeScale: (s: number) => void;
  onChangeBgMode: (m: 'project' | 'transparent' | 'white' | 'black') => void;
  onExportPng: () => void;
  onExportJpg: () => void;
  onExportWebp: () => void;
  onExportSpriteSheet: () => void;
  onExportGif: () => void;
  onExportVideo?: () => void;
  onExportMp4?: () => void;
  onExportSvg?: () => void;
  onExportSpriteSheetJson?: () => void;
  onExportJson: () => void;
  onCopyPng: () => void;
  onExportPngSequence: () => void;
  onStartExportToKeyframe?: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  project,
  exportScale,
  exportBgMode,
  onClose,
  onChangeScale,
  onChangeBgMode,
  onExportPng,
  onExportJpg,
  onExportWebp,
  onExportSpriteSheet,
  onExportGif,
  onExportVideo,
  onExportMp4,
  onExportSvg,
  onExportSpriteSheetJson,
  onExportJson,
  onCopyPng,
  onExportPngSequence,
  onStartExportToKeyframe,
}) => {
  if (!open) return null;
  const isKf = project.type === 'keyframe';
  const kfDur = project.keyframeDurationSec || 4;
  const kfFps = project.keyframeFps || 30;
  const kfFrameCount = Math.max(2, Math.round(kfDur * kfFps));

  const effectiveBgName =
    exportBgMode === 'transparent'
      ? 'Transparente'
      : exportBgMode === 'white'
        ? 'Blanco'
        : exportBgMode === 'black'
          ? 'Negro'
          : project.bgOptions.includeInExport
            ? bgDisplayName(project.background)
            : 'Transparente';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
      <div className="flex max-h-[90dvh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-t-2xl sm:rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--studio-border)] pb-3">
          <h2 className="text-sm font-bold text-white">Exportar Obra</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar exportación"
            className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-[var(--studio-muted)] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3">
          <div>
            <div className="text-xs font-semibold text-gray-200">
              Salida ({Math.min(4096, project.width * exportScale)}×{Math.min(4096, project.height * exportScale)}px)
            </div>
            {(project.origW !== project.width || project.origH !== project.height) && (
              <div className="font-mono text-[10px] text-emerald-300">
                Escala lógica: {formatDimensionsPair(project.origW, project.origH)} ({project.renderMode === 'pixel' ? 'Pixel Art' : 'HD'})
              </div>
            )}
          </div>
          <div className="flex gap-1">
            {[1, 2, 4, 8].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onChangeScale(s)}
                className={`rounded-md px-2.5 py-1 font-mono text-xs font-bold ${
                  exportScale === s
                    ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                    : 'border border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-gray-200">Fondo de exportación</span>
            <span className="font-mono text-[var(--studio-accent)]">{effectiveBgName}</span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                ['project', 'Proyecto'],
                ['transparent', 'Transp.'],
                ['white', 'Blanco'],
                ['black', 'Negro'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeBgMode(id)}
                className={`rounded-md py-1.5 text-[11px] font-semibold ${
                  exportBgMode === id
                    ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                    : 'border border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onExportPng}
            className="flex flex-col items-start rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] p-3 text-left hover:bg-[var(--studio-hover)]"
          >
            <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--studio-accent)]">
              <Download className="h-3.5 w-3.5" />
              PNG Actual
            </span>
            <span className="mt-0.5 text-[10px] text-[var(--studio-muted)]">Sin pérdida y alfa</span>
          </button>

          <button
            type="button"
            onClick={onExportGif}
            className="flex flex-col items-start rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] p-3 text-left hover:bg-[var(--studio-hover)]"
          >
            <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
              <Film className="h-3.5 w-3.5" />
              GIF89a Animado
            </span>
            <span className="mt-0.5 text-[10px] text-[var(--studio-muted)]">
              {isKf ? `${kfDur}s interpolados` : `${project.frames.length} fotogramas reales`}
            </span>
          </button>

          {onExportVideo && (
            <button
              type="button"
              onClick={onExportVideo}
              className="flex flex-col items-start rounded-lg border border-amber-400/40 bg-amber-500/10 p-3 text-left hover:bg-amber-500/20"
            >
              <span className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Clapperboard className="h-3.5 w-3.5" />
                Video .WEBM
              </span>
              <span className="mt-0.5 text-[10px] text-[var(--studio-muted)]">
                {isKf ? `${kfDur}s @ ${kfFps}fps en HD` : 'Clip animado continuo'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onExportWebp}
            className="flex flex-col items-start rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] p-3 text-left hover:bg-[var(--studio-hover)]"
          >
            <span className="text-xs font-bold text-emerald-300">WebP Moderno</span>
            <span className="mt-0.5 text-[10px] text-[var(--studio-muted)]">Compacto con alfa</span>
          </button>

          <button
            type="button"
            onClick={onExportJpg}
            className="flex flex-col items-start rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] p-3 text-left hover:bg-[var(--studio-hover)]"
          >
            <span className="text-xs font-bold text-amber-300">JPG Actual</span>
            <span className="mt-0.5 text-[10px] text-[var(--studio-muted)]">Ligero para compartir</span>
          </button>

          <button
            type="button"
            onClick={onExportSpriteSheet}
            className="flex flex-col items-start rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] p-3 text-left hover:bg-[var(--studio-hover)]"
          >
            <span className="text-xs font-bold text-white">Sprite Sheet</span>
            <span className="mt-0.5 text-[10px] text-[var(--studio-muted)]">Tira horizontal PNG</span>
          </button>

          <button
            type="button"
            onClick={onExportJson}
            className="flex flex-col items-start rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] p-3 text-left hover:bg-[var(--studio-hover)]"
          >
            <span className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <FileJson className="h-3.5 w-3.5" />
              Proyecto .JSON
            </span>
            <span className="mt-0.5 text-[10px] text-[var(--studio-muted)]">Respaldo con capas y FX</span>
          </button>

          {onExportSvg && (
            <button
              type="button"
              data-testid="btn-export-svg"
              onClick={onExportSvg}
              className="flex flex-col items-start rounded-lg border border-cyan-400/35 bg-cyan-500/10 p-3 text-left hover:bg-cyan-500/20"
            >
              <span className="text-xs font-bold text-cyan-300">SVG Vector</span>
              <span className="mt-0.5 text-[10px] text-[var(--studio-muted)]">Escalable sin pérdida</span>
            </button>
          )}

          {onExportSpriteSheetJson && (
            <button
              type="button"
              data-testid="btn-export-spritesheet-json"
              onClick={onExportSpriteSheetJson}
              className="flex flex-col items-start rounded-lg border border-violet-400/35 bg-violet-500/10 p-3 text-left hover:bg-violet-500/20"
            >
              <span className="text-xs font-bold text-violet-300">Sheet + JSON</span>
              <span className="mt-0.5 text-[10px] text-[var(--studio-muted)]">Godot / Unity meta</span>
            </button>
          )}

          {onExportMp4 && (
            <button
              type="button"
              data-testid="btn-export-mp4"
              onClick={onExportMp4}
              className="flex flex-col items-start rounded-lg border border-emerald-400/35 bg-emerald-500/10 p-3 text-left hover:bg-emerald-500/20"
            >
              <span className="text-xs font-bold text-emerald-300">Video MP4/HD</span>
              <span className="mt-0.5 text-[10px] text-[var(--studio-muted)]">Alta compatibilidad</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onCopyPng}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] py-2 text-xs font-semibold hover:bg-[var(--studio-hover)]"
        >
          <Clipboard className="h-3.5 w-3.5" />
          Copiar PNG al portapapeles
        </button>

        <button
          type="button"
          onClick={onExportPngSequence}
          className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] py-2 text-xs font-semibold hover:bg-[var(--studio-hover)]"
        >
          Secuencia PNG ({isKf ? `${kfFrameCount} fotogramas @ ${kfFps}fps` : `${project.frames.length} archivos`})
        </button>

        {!isKf && onStartExportToKeyframe && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onStartExportToKeyframe();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-amber-400/50 bg-amber-400/15 py-2.5 text-xs font-bold text-amber-300 hover:bg-amber-400/25"
          >
            <Clapperboard className="h-4 w-4" />
            Recortar y Exportar a Keyframe (Auto-Ajuste)
          </button>
        )}
      </div>
    </div>
  );
};

interface ThemeModalProps {
  open: boolean;
  theme: ThemeConfig;
  onClose: () => void;
  onUpdateTheme: (theme: ThemeConfig) => void;
}

export const ThemeModal: React.FC<ThemeModalProps> = ({
  open,
  theme,
  onClose,
  onUpdateTheme,
}) => {
  const [cat, setCat] = useState<'all' | 'dark' | 'neon' | 'cozy' | 'light' | 'glass'>('all');
  const gridRef = React.useRef<HTMLDivElement | null>(null);
  const { t } = useI18n();
  if (!open) return null;

  const filteredThemes =
    cat === 'all' ? STUDIO_THEMES : STUDIO_THEMES.filter((item) => item.category === cat);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
      <div className="flex max-h-[90dvh] w-full sm:max-w-xl flex-col gap-3 rounded-t-2xl sm:rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-4 sm:p-5 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-5 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--studio-border)] pb-3">
          <div>
            <h2 className="text-sm font-bold text-[var(--studio-text)]">{t('theme.title')}</h2>
            <p className="text-[11px] text-[var(--studio-muted)]">{t('theme.subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar tema"
            className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1.5 text-[var(--studio-muted)] hover:text-[var(--studio-text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Pills */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              ['all', t('theme.catAll')],
              ['dark', t('theme.catDark')],
              ['neon', t('theme.catNeon')],
              ['cozy', t('theme.catCozy')],
              ['light', t('theme.catLight')],
              ['glass', t('theme.catGlass')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`theme-cat-${id}`}
              onClick={() => {
                setCat(id);
                if (gridRef.current) gridRef.current.scrollTop = 0;
              }}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition whitespace-nowrap shrink-0 ${
                cat === id
                  ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Curated Theme Cards */}
        <div
          ref={gridRef}
          className="studio-scroll grid grid-cols-2 sm:grid-cols-3 gap-2 overflow-y-auto pr-1 max-h-[58dvh]"
        >
          {filteredThemes.map((preset) => {
            const active = theme.preset === preset.id;
            const isGlassCard = preset.category === 'glass';
            const isLightGlass = isGlassCard && preset.mode === 'light';
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`theme-preset-${preset.id}`}
                onClick={() => onUpdateTheme(themePresetToConfig(preset, theme.scale || 1))}
                className={`group flex flex-col gap-2 rounded-xl border p-2.5 text-left transition ${
                  active
                    ? 'border-[var(--studio-accent)] ring-2 ring-[var(--studio-accent)]/35 bg-[var(--studio-surface)]'
                    : 'border-[var(--studio-border)] bg-[var(--studio-surface)]/55 hover:border-[var(--studio-accent)]/60'
                }`}
              >
                {/* Live mini app swatch preview */}
                <div
                  className="flex h-12 w-full flex-col justify-between overflow-hidden rounded-lg border p-1.5"
                  style={{
                    background: isGlassCard ? preset.glassBackdrop || preset.bg : preset.bg,
                    borderColor: isGlassCard
                      ? isLightGlass
                        ? 'rgba(255,255,255,0.88)'
                        : preset.border
                      : preset.border,
                    boxShadow: isGlassCard
                      ? `inset 0 1px 0 ${isLightGlass ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.42)'}`
                      : undefined,
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: preset.accent }} />
                      <span
                        className="h-1.5 w-7 rounded-full"
                        style={{
                          backgroundColor: isGlassCard
                            ? isLightGlass
                              ? 'rgba(15,23,42,0.18)'
                              : 'rgba(255,255,255,0.32)'
                            : preset.panel,
                        }}
                      />
                    </div>
                    <span
                      className="h-2 w-5 rounded-sm"
                      style={{ backgroundColor: preset.accent }}
                    />
                  </div>
                  <div className="flex gap-1">
                    <div
                      className="h-4 w-5 rounded"
                      style={{
                        backgroundColor: isGlassCard
                          ? isLightGlass
                            ? 'rgba(255,255,255,0.62)'
                            : 'rgba(255,255,255,0.18)'
                          : preset.panel,
                        border: `1px solid ${
                          isGlassCard
                            ? isLightGlass
                              ? 'rgba(255,255,255,0.92)'
                              : 'rgba(255,255,255,0.38)'
                            : preset.border
                        }`,
                      }}
                    />
                    <div
                      className="h-4 flex-1 rounded"
                      style={{
                        backgroundColor: isGlassCard
                          ? isLightGlass
                            ? 'rgba(255,255,255,0.44)'
                            : 'rgba(255,255,255,0.12)'
                          : preset.surface,
                        border: `1px solid ${
                          isGlassCard
                            ? isLightGlass
                              ? 'rgba(255,255,255,0.78)'
                              : 'rgba(255,255,255,0.28)'
                            : preset.border
                        }`,
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1 min-w-0">
                  <span className="truncate text-[11px] font-bold text-[var(--studio-text)]">
                    {t(preset.nameKey)}
                  </span>
                  <span
                    className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold uppercase ${
                      isGlassCard
                        ? isLightGlass
                          ? 'bg-sky-500/15 text-sky-700'
                          : 'bg-cyan-400/20 text-cyan-300'
                        : preset.mode === 'light'
                          ? 'bg-amber-400/20 text-amber-500'
                          : 'bg-sky-400/15 text-sky-400'
                    }`}
                  >
                    {isGlassCard ? 'Glass' : preset.mode === 'light' ? 'Día' : 'Noche'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Overrides */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 border-t border-[var(--studio-border)] pt-3">
          <label className="flex items-center justify-between rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-2 text-[11px] font-semibold text-[var(--studio-text)]">
            <span className="truncate">{t('theme.customAccent')}</span>
            <input
              type="color"
              value={theme.accent}
              onChange={(e) => onUpdateTheme({ ...theme, accent: e.target.value })}
              className="h-6 w-6 cursor-pointer rounded bg-transparent"
            />
          </label>
          <label className="flex items-center justify-between rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-2 text-[11px] font-semibold text-[var(--studio-text)]">
            <span className="truncate">{t('theme.customBg')}</span>
            <input
              type="color"
              value={theme.bg}
              onChange={(e) => onUpdateTheme({ ...theme, bg: e.target.value })}
              className="h-6 w-6 cursor-pointer rounded bg-transparent"
            />
          </label>
          <button
            type="button"
            onClick={onClose}
            className="col-span-2 sm:col-span-1 rounded-lg bg-[var(--studio-accent)] px-3 py-2 text-xs font-bold text-[var(--studio-accent-fg)] hover:brightness-110"
          >
            {t('theme.close')}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ShortcutsModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  if (!open) return null;
  const rows = [
    ['Clic Izq / 1 Dedo', 'Pintar / usar herramienta activa'],
    ['Clic Der / 2 Dedos', 'Mover vista y pellizcar para Zoom (en móvil)'],
    ['Toque 2 / 3 Dedos', 'Deshacer / Rehacer rápido en pantalla táctil'],
    ['Rueda del ratón', 'Zoom hacia el cursor'],
    ['Shift + Línea / Forma', 'Restringir ángulo recto o proporción 1:1'],
    ['Alt + Clic Izquierdo', 'Cuentagotas rápido'],
    ['B / E / G / I', 'Pincel / Borrador / Bote / Cuentagotas'],
    ['[ / ]', 'Reducir / aumentar tamaño del pincel'],
    ['X', 'Intercambiar color primario y secundario'],
    ['Ctrl+Z / Ctrl+Y', 'Deshacer / Rehacer'],
    ['Ctrl+T / Esc', 'Transformar / Quitar selección o cancelar'],
    ['F / V / Espacio', 'Ajustar vista / Espejo / Play animación'],
    ['O', 'Herramienta Luz (Simulador solar, rayos y sombras)'],
    ['Clic en regla (Keyframes)', 'Mover cabezal de tiempo (Playhead)'],
    ['Arrastrar ◆ / Gizmo', 'Mover keyframe en tiempo o transformar capa en lienzo'],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
      <div className="flex max-h-[88dvh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-t-2xl sm:rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--studio-border)] pb-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Keyboard className="h-4 w-4 text-[var(--studio-accent)]" />
            Controles y Atajos · v0.81
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar atajos"
            className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-[var(--studio-muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-col divide-y divide-[var(--studio-border)] text-xs">
          {rows.map(([key, desc]) => (
            <div key={key} className="flex items-center justify-between py-2 gap-3">
              <span className="font-mono font-bold text-[var(--studio-accent)] shrink-0">{key}</span>
              <span className="text-right text-gray-300">{desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
