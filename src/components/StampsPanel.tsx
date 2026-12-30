import React, { useMemo, useState } from 'react';
import { Plus, Search, Stamp, Trash2, X } from 'lucide-react';
import { StampCategory, StampItem } from '../data/stamps';

interface StampsPanelProps {
  stamps: StampItem[];
  selectedStampId: string | null;
  stampScale: number;
  stampRotation: number;
  onSelectStamp: (stamp: StampItem) => void;
  onChangeScale: (scale: number) => void;
  onChangeRotation: (deg: number) => void;
  onStampCenter: (stamp: StampItem) => void;
  onSaveCurrentLayerAsStamp: (name: string) => void;
  onDeleteUserStamp: (id: string) => void;
  onClose: () => void;
}

const CATS: ('Todos' | StampCategory)[] = ['Todos', 'Efectos', 'Vegetación', 'Iconos', 'Mis Sellos'];

export const StampsPanel: React.FC<StampsPanelProps> = React.memo(({
  stamps,
  selectedStampId,
  stampScale,
  stampRotation,
  onSelectStamp,
  onChangeScale,
  onChangeRotation,
  onStampCenter,
  onSaveCurrentLayerAsStamp,
  onDeleteUserStamp,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'Todos' | StampCategory>('Todos');
  const [newName, setNewName] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stamps.filter((s) => {
      if (cat !== 'Todos' && s.category !== cat) return false;
      if (q && !s.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [stamps, cat, query]);

  const activeStamp = stamps.find((s) => s.id === selectedStampId) || filtered[0] || null;

  return (
    <div
      data-testid="stamps-panel"
      className="flex w-72 max-w-[92vw] flex-col gap-2 rounded-xl border border-[var(--studio-accent)]/50 bg-[var(--studio-panel)]/95 p-3 text-xs shadow-2xl backdrop-blur"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-[var(--studio-text)]">
          <Stamp className="h-4 w-4 text-[var(--studio-accent)]" />
          <span>Sellos y Sprites</span>
          <span className="rounded bg-[var(--studio-chip-bg)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--studio-muted)]">
            {stamps.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel de sellos"
          className="rounded p-1 text-[var(--studio-muted)] hover:bg-[var(--studio-hover)] hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--studio-muted)]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar sello..."
          className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1.5 pl-7 pr-2 text-[11px] text-white outline-none focus:border-[var(--studio-accent)]"
        />
      </div>

      <div className="flex flex-wrap gap-1 pb-0.5">
        {CATS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
              cat === c
                ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-white'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid max-h-48 grid-cols-4 gap-1.5 overflow-y-auto pr-0.5 studio-scroll">
        {filtered.map((s) => {
          const isSel = s.id === activeStamp?.id;
          return (
            <div
              key={s.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/x-pixelanim-stamp', s.id);
              }}
              className={`group relative flex flex-col items-center justify-center gap-1 rounded-lg border p-1.5 transition cursor-pointer ${
                isSel
                  ? 'border-[var(--studio-accent)] bg-[var(--studio-selected-bg)]'
                  : 'border-[var(--studio-border)] bg-[var(--studio-card-bg)] hover:border-[var(--studio-accent)]/60'
              }`}
              onClick={() => onSelectStamp(s)}
              title={`Clic para seleccionar · Arrastra o pulsa Estampar (${s.name})`}
            >
              <img
                src={s.dataUrl}
                alt={s.name}
                style={{ imageRendering: 'pixelated' }}
                className="h-9 w-9 object-contain"
              />
              <span className="w-full truncate text-center text-[9px] text-[var(--studio-muted)]">
                {s.name}
              </span>
              {!s.builtIn && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteUserStamp(s.id);
                  }}
                  aria-label={`Eliminar sello ${s.name}`}
                  className={`absolute right-0.5 top-0.5 rounded bg-rose-600/90 p-0.5 text-white transition ${
                    isSel ? 'block opacity-95' : 'hidden group-hover:block'
                  }`}
                >
                  <Trash2 className="h-2.5 w-2.5" />
                </button>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="col-span-4 py-5 text-center text-[10px] text-[var(--studio-muted)]">
            No hay sellos en esta categoría.
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-[var(--studio-border)] pt-2">
        <label className="flex flex-col gap-0.5 text-[10px] text-[var(--studio-muted)]">
          <span>Escala: {stampScale.toFixed(1)}×</span>
          <input
            type="range"
            min={0.5}
            max={4}
            step={0.1}
            value={stampScale}
            onChange={(e) => onChangeScale(Number(e.target.value))}
          />
        </label>
        <label className="flex flex-col gap-0.5 text-[10px] text-[var(--studio-muted)]">
          <span>Rotación: {stampRotation}°</span>
          <input
            type="range"
            min={-180}
            max={180}
            step={5}
            value={stampRotation}
            onChange={(e) => onChangeRotation(Number(e.target.value))}
          />
        </label>
      </div>

      {activeStamp && (
        <button
          type="button"
          data-testid="btn-stamp-center"
          onClick={() => onStampCenter(activeStamp)}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--studio-accent)] bg-[var(--studio-accent)] px-3 py-1.5 text-[11px] font-bold text-[var(--studio-accent-fg)] transition hover:brightness-110"
        >
          <Stamp className="h-3.5 w-3.5" />
          <span>Estampar «{activeStamp.name}» al centro</span>
        </button>
      )}

      <div className="flex items-center gap-1.5 border-t border-[var(--studio-border)] pt-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Nombre para tu sello..."
          className="min-w-0 flex-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[10px] text-white outline-none focus:border-[var(--studio-accent)]"
        />
        <button
          type="button"
          data-testid="btn-save-layer-stamp"
          onClick={() => {
            onSaveCurrentLayerAsStamp(newName.trim() || `Mi Sello ${stamps.filter((s) => !s.builtIn).length + 1}`);
            setNewName('');
          }}
          className="flex shrink-0 items-center gap-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-bold text-white hover:border-[var(--studio-accent)]"
        >
          <Plus className="h-3 w-3" />
          <span>Guardar</span>
        </button>
      </div>
      <div className="text-[9px] text-[var(--studio-muted)]">
        Tip: con la herramienta Sellos activa, haz clic o arrastra sobre el lienzo para estampar rápido.
      </div>
    </div>
  );
});
