import React, { useEffect, useState } from 'react';
import { Check, Clapperboard, Plus, Sparkles, X } from 'lucide-react';
import { Project } from '../types/studio';
import { formatDimensionsPair } from '../utils/canvasScale';
import { MOTION_PRESETS, MotionPresetId } from '../utils/keyframeEngine';

interface ExportToKeyframeModalProps {
  open: boolean;
  cutoutDataUrl: string | null;
  cutoutWidth: number;
  cutoutHeight: number;
  trimmedByAutoFit: boolean;
  autoModeUsed: 'alpha-fit' | 'bg-edge-snap' | 'exact';
  defaultLayerName: string;
  keyframeProjects: Project[];
  onClose: () => void;
  onConfirmExport: (opts: {
    targetProjectId: string;
    newProjectName: string;
    newProjectWidth: number;
    newProjectHeight: number;
    layerName: string;
    initialPreset: MotionPresetId | 'none';
    openTargetAfter: boolean;
  }) => void;
}

const NEW_KF_SIZES: [number, number, string][] = [
  [1280, 720, 'HD 720p'],
  [1080, 1080, 'Cuadrado 1:1'],
  [1080, 1920, 'Reels 9:16'],
  [1920, 1080, 'Full HD'],
];

export const ExportToKeyframeModal: React.FC<ExportToKeyframeModalProps> = ({
  open,
  cutoutDataUrl,
  cutoutWidth,
  cutoutHeight,
  trimmedByAutoFit,
  autoModeUsed,
  defaultLayerName,
  keyframeProjects,
  onClose,
  onConfirmExport,
}) => {
  const [targetProjectId, setTargetProjectId] = useState<string>(
    keyframeProjects[0]?.id || '__new__'
  );
  const [layerName, setLayerName] = useState(defaultLayerName || 'Recorte');
  const [newProjName, setNewProjName] = useState('Escena Keyframe Nueva');
  const [newW, setNewW] = useState(1280);
  const [newH, setNewH] = useState(720);
  const [initialPreset, setInitialPreset] = useState<MotionPresetId | 'none'>('floatLoop');
  const [openTargetAfter, setOpenTargetAfter] = useState(true);

  useEffect(() => {
    if (!open) return;
    setLayerName(defaultLayerName || 'Recorte');
    setTargetProjectId(keyframeProjects[0]?.id || '__new__');
  }, [open, defaultLayerName, keyframeProjects]);

  if (!open || !cutoutDataUrl) return null;

  const autoLabel =
    autoModeUsed === 'bg-edge-snap'
      ? 'Borde auto-ajustado y fondo recortado'
      : autoModeUsed === 'alpha-fit' && trimmedByAutoFit
        ? 'Ajustado automáticamente al contorno'
        : 'Trazo exacto';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-kf-title"
        className="flex max-h-[92dvh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-t-2xl sm:rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-5 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--studio-border)] pb-3">
          <div className="flex items-center gap-2">
            <Clapperboard className="h-4 w-4 text-amber-400" />
            <h2 id="export-kf-title" className="text-sm font-bold text-white">
              Exportar Recorte a Proyecto Keyframe
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar exportación a Keyframe"
            className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-[var(--studio-muted)] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Cutout Preview + Layer Name */}
        <div className="flex items-center gap-3 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-3">
          <div className="checker-bg flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-amber-400/50 p-1">
            <img
              src={cutoutDataUrl}
              alt="Vista previa del recorte"
              className="max-h-full max-w-full object-contain"
              style={{ imageRendering: cutoutWidth <= 160 ? 'pixelated' : 'auto' }}
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-amber-400/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                {cutoutWidth}×{cutoutHeight} px
              </span>
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                {autoLabel}
              </span>
            </div>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-gray-300">
              Nombre de la capa en destino
              <input
                type="text"
                value={layerName}
                onChange={(e) => setLayerName(e.target.value)}
                placeholder="Ej. Personaje, Sol, Slime..."
                className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400"
              />
            </label>
          </div>
        </div>

        {/* Destination Keyframe Project List */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs font-bold text-gray-200">
            <span>Elige la obra Keyframe de destino</span>
            <span className="font-mono text-[10px] text-[var(--studio-muted)]">
              {keyframeProjects.length} disponibles
            </span>
          </div>

          <div className="studio-scroll flex max-h-48 flex-col gap-1.5 overflow-y-auto pr-0.5">
            {keyframeProjects.map((kp) => {
              const selected = targetProjectId === kp.id;
              return (
                <button
                  key={kp.id}
                  type="button"
                  onClick={() => setTargetProjectId(kp.id)}
                  className={`flex items-center gap-2.5 rounded-lg border p-2 text-left transition ${
                    selected
                      ? 'border-amber-400 bg-amber-400/10'
                      : 'border-[var(--studio-border)] bg-[var(--studio-card-bg)] hover:bg-[var(--studio-surface)]'
                  }`}
                >
                  <div className="checker-bg h-11 w-14 shrink-0 overflow-hidden rounded border border-[var(--studio-border)]">
                    {kp.thumbnail && (
                      <img
                        src={kp.thumbnail}
                        alt={kp.name}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-white">{kp.name}</div>
                    <div className="font-mono text-[10px] text-[var(--studio-muted)]">
                      {formatDimensionsPair(kp.origW, kp.origH)} · {kp.keyframeDurationSec || 4}s@
                      {kp.keyframeFps || 30}fps · {kp.layers.filter((l) => !l.isGroup).length} capas
                    </div>
                  </div>
                  <div
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      selected
                        ? 'border-amber-400 bg-amber-400 text-slate-950'
                        : 'border-white/20 bg-transparent text-transparent'
                    }`}
                  >
                    <Check className="h-3 w-3" />
                  </div>
                </button>
              );
            })}

            {/* Create New Keyframe Destination Option */}
            <button
              type="button"
              onClick={() => setTargetProjectId('__new__')}
              className={`flex items-center gap-2.5 rounded-lg border p-2.5 text-left transition ${
                targetProjectId === '__new__'
                  ? 'border-amber-400 bg-amber-400/10'
                  : 'border-dashed border-[var(--studio-border)] bg-[var(--studio-card-bg)] hover:border-amber-400/50'
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-amber-300">
                <Plus className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-amber-300">
                  Crear nuevo proyecto Keyframe con este recorte
                </div>
                <div className="text-[10px] text-[var(--studio-muted)]">
                  Abre una escena de animación nueva lista para animar
                </div>
              </div>
            </button>
          </div>

          {targetProjectId === '__new__' && (
            <div className="flex flex-col gap-2 rounded-lg border border-amber-400/40 bg-[var(--studio-card-bg)] p-3">
              <input
                type="text"
                value={newProjName}
                onChange={(e) => setNewProjName(e.target.value)}
                placeholder="Nombre del nuevo proyecto Keyframe"
                className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400"
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {NEW_KF_SIZES.map(([pw, ph, label]) => {
                  const active = newW === pw && newH === ph;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setNewW(pw);
                        setNewH(ph);
                      }}
                      className={`rounded border px-2 py-1 text-[10px] font-semibold ${
                        active
                          ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                          : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Initial Motion Preset */}
        <div className="flex flex-col gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            Animación inicial para la capa exportada
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setInitialPreset('none')}
              className={`rounded-md border px-2 py-1 text-[10px] font-semibold ${
                initialPreset === 'none'
                  ? 'border-amber-400 bg-amber-400 text-slate-950'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200'
              }`}
            >
              Estática (Sin preset)
            </button>
            {MOTION_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setInitialPreset(p.id)}
                className={`rounded-md border px-2 py-1 text-[10px] font-semibold ${
                  initialPreset === p.id
                    ? 'border-amber-400 bg-amber-400 text-slate-950'
                    : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] px-3 py-2 text-xs text-gray-200">
          <span>Abrir el proyecto Keyframe inmediatamente al exportar</span>
          <input
            type="checkbox"
            checked={openTargetAfter}
            onChange={(e) => setOpenTargetAfter(e.target.checked)}
          />
        </label>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 border-t border-[var(--studio-border)] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3.5 py-2 text-xs font-semibold text-gray-200 hover:bg-[var(--studio-hover)]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() =>
              onConfirmExport({
                targetProjectId,
                newProjectName: newProjName.trim() || 'Escena Keyframe',
                newProjectWidth: newW,
                newProjectHeight: newH,
                layerName: layerName.trim() || 'Recorte',
                initialPreset,
                openTargetAfter,
              })
            }
            className="flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:brightness-110"
          >
            <Check className="h-4 w-4" />
            Exportar a Keyframe
          </button>
        </div>
      </div>
    </div>
  );
};
