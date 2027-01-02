import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  Folder,
  FolderPlus,
  ImagePlus,
  Layers as LayersIcon,
  Link2,
  Lock,
  Merge,
  Pencil,
  PencilOff,
  Plus,
  Scissors,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
} from 'lucide-react';
import { BLEND_MODES } from '../data/brushesAndTools';
import {
  BlendMode,
  Layer,
  LayerEffects,
  createDefaultLayerEffects,
} from '../types/studio';
import { hasActiveLayerEffects } from '../utils/layerRenderer';
import {
  ParticleEmitterConfig,
  ParticleEmitterKind,
  createDefaultParticleEmitter,
  wouldCreateParentCycle,
} from '../utils/studioV061';

interface LayersPanelProps {
  layers: Layer[];
  activeLayerIndex: number;
  layerThumbnails: Record<string, string>;
  copiedEffects: LayerEffects | null;
  onSelectLayer: (idx: number) => void;
  onAddLayer: () => void;
  onAddGroup: () => void;
  onDuplicateLayer: (idx: number) => void;
  onDuplicateOffsetLayer: () => void;
  onDeleteLayer: (idx: number) => void;
  onMoveLayer: (idx: number, delta: number) => void;
  onMergeDown: (idx: number) => void;
  onFlattenVisible: () => void;
  onToggleVisibility: (idx: number) => void;
  onSoloLayer: (idx: number) => void;
  onToggleLock: (idx: number) => void;
  onToggleAllowDraw?: (idx: number) => void;
  onToggleReceiveLight?: (idx: number) => void;
  onToggleCollapse: (idx: number) => void;
  onToggleGroupAssign?: (idx: number) => void;
  onToggleAlphaLock: () => void;
  onToggleClipMask: () => void;
  onRenameLayer: (idx: number, name: string) => void;
  onSetOpacity: (op: number) => void;
  onSetBlend: (blend: BlendMode) => void;
  onUpdateEffects: (effects: LayerEffects) => void;
  onCopyEffects: () => void;
  onPasteEffects: () => void;
  onBakeEffects: () => void;
  onClearEffects: () => void;
  onImportImageLayer: (file: File) => void;
  onApplyQuickTransform: (type: 'flipH' | 'flipV' | 'rot90' | 'gray' | 'invert' | 'sharpen') => void;
  onPreviewLiveFilter: (vals: { bright: number; contrast: number; hue: number; sat: number; blur: number }) => void;
  onApplyLiveFilter: () => void;
  onCancelLiveFilter: () => void;
  onApplySpecialFilter: (
    type: 'posterize' | 'grain' | 'chromatic' | 'pixelate' | 'vignette' | 'duotone' | 'despeckle' | 'quantize',
    param: number
  ) => void;
  onAutoOutline?: () => void;
  onTrimCanvas?: () => void;
  onCreateLinkedInstance?: (masterLayerIdx: number) => void;
  onUpdateLayerMeta?: (idx: number, patch: Partial<Layer>) => void;
  onAddParticleLayer?: (kind: ParticleEmitterKind) => void;
  onOpenLayerTools?: () => void;
}

export const LayersPanel: React.FC<LayersPanelProps> = ({
  layers,
  activeLayerIndex,
  layerThumbnails,
  copiedEffects,
  onSelectLayer,
  onAddLayer,
  onAddGroup,
  onDuplicateLayer,
  onDuplicateOffsetLayer,
  onDeleteLayer,
  onMoveLayer,
  onMergeDown,
  onFlattenVisible,
  onToggleVisibility,
  onSoloLayer,
  onToggleLock,
  onToggleAllowDraw,
  onToggleReceiveLight,
  onToggleCollapse,
  onToggleGroupAssign,
  onToggleAlphaLock,
  onToggleClipMask,
  onAutoOutline,
  onTrimCanvas,
  onCreateLinkedInstance,
  onUpdateLayerMeta,
  onAddParticleLayer,
  onRenameLayer,
  onSetOpacity,
  onSetBlend,
  onUpdateEffects,
  onCopyEffects,
  onPasteEffects,
  onBakeEffects,
  onClearEffects,
  onImportImageLayer,
  onApplyQuickTransform,
  onPreviewLiveFilter,
  onApplyLiveFilter,
  onCancelLiveFilter,
  onApplySpecialFilter,
  onOpenLayerTools,
}) => {
  const [subTab, setSubTab] = useState<'stack' | 'fx' | 'filters'>('stack');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [showObjectProps, setShowObjectProps] = useState(false);

  // Live filter state
  const [bright, setBright] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [hue, setHue] = useState(0);
  const [sat, setSat] = useState(100);
  const [blur, setBlur] = useState(0);

  // Special filter parameters
  const [posterLevels, setPosterLevels] = useState(4);
  const [grainAmount, setGrainAmount] = useState(18);
  const [chromaShift, setChromaShift] = useState(3);
  const [pixelateSize, setPixelateSize] = useState(4);
  const [vignetteStrength, setVignetteStrength] = useState(55);
  const [duotoneAmount, setDuotoneAmount] = useState(80);
  const [quantizeColors, setQuantizeColors] = useState(8);

  React.useEffect(() => {
    setBright(100);
    setContrast(100);
    setHue(0);
    setSat(100);
    setBlur(0);
  }, [activeLayerIndex]);

  const activeLayer = layers[activeLayerIndex];
  const hasAnyGroup = layers.some((l) => l.isGroup);
  const fx: LayerEffects = {
    ...createDefaultLayerEffects(),
    ...(activeLayer?.effects || {}),
  };

  const applyVfxPreset = (presetId: string) => {
    const base = createDefaultLayerEffects();
    if (presetId === 'anime') {
      base.bloom = { enabled: true, intensity: 0.72, radius: 16, tint: '#bae6fd' };
      base.outerGlow = { enabled: true, color: '#38bdf8', opacity: 0.55, blur: 14 };
      base.vignette = { enabled: true, color: '#0f172a', strength: 0.35, spread: 0.65 };
    } else if (presetId === 'cyber') {
      base.chromaticAberration = { enabled: true, shift: 4, opacity: 0.9 };
      base.scanlines = { enabled: true, spacing: 3, opacity: 0.42, color: '#000000' };
      base.bloom = { enabled: true, intensity: 0.55, radius: 12, tint: '#f472b6' };
    } else if (presetId === 'comic') {
      base.halftone = { enabled: true, dotSize: 6, contrast: 0.78, color: '#111827' };
      base.posterize = { enabled: true, levels: 4, opacity: 0.9 };
      base.stroke = { enabled: true, color: '#000000', width: 2, opacity: 1 };
    } else if (presetId === 'cinema') {
      base.filmGrain = { enabled: true, amount: 0.34, mono: true };
      base.vignette = { enabled: true, color: '#09090b', strength: 0.65, spread: 0.55 };
      base.duotone = { enabled: true, shadowColor: '#0f172a', highlightColor: '#fbbf24', opacity: 0.35 };
    } else if (presetId === 'glitch') {
      base.glitchSlices = { enabled: true, amount: 14, slices: 10, seed: 11 };
      base.chromaticAberration = { enabled: true, shift: 6, opacity: 0.95 };
    } else if (presetId === 'pixel8') {
      base.pixelate = { enabled: true, blockSize: 6 };
      base.posterize = { enabled: true, levels: 3, opacity: 1 };
    } else if (presetId === 'sunset') {
      base.sunRays = { enabled: true, angle: 28, intensity: 0.72, color: '#fdba74' };
      base.vignetteGlow = { enabled: true, radius: 0.62, intensity: 0.52, color: '#fb923c' };
      base.sepiaTone = { enabled: true, amount: 0.28 };
    } else if (presetId === 'ice') {
      base.vignetteGlow = { enabled: true, radius: 0.55, intensity: 0.68, color: '#bae6fd' };
      base.outerGlow = { enabled: true, color: '#38bdf8', opacity: 0.6, blur: 12 };
      base.rgbSplitRadial = { enabled: true, amount: 3 };
    } else if (presetId === 'holo') {
      base.prismHolo = { enabled: true, intensity: 0.78, angle: 35 };
      base.neonAura = { enabled: true, color1: '#22d3ee', color2: '#f472b6', spread: 8, intensity: 0.75 };
      base.starGlint = { enabled: true, threshold: 0.68, intensity: 0.8, size: 15, color: '#e0f2fe' };
    } else if (presetId === 'manga') {
      base.inkShadow = { enabled: true, offsetX: 9, offsetY: 9, spacing: 5, color: '#09090b' };
      base.edgeSketch = { enabled: true, strength: 0.82, color: '#09090b' };
      base.halftone = { enabled: true, dotSize: 5, contrast: 0.65, color: '#111827' };
    } else if (presetId === 'thermal') {
      base.thermalVision = { enabled: true, intensity: 0.92, mode: 'heat' };
      base.scanlines = { enabled: true, spacing: 3, opacity: 0.25, color: '#000000' };
      base.bloom = { enabled: true, intensity: 0.45, radius: 10, tint: '#fb923c' };
    } else if (presetId === 'starlight') {
      base.starGlint = { enabled: true, threshold: 0.6, intensity: 0.92, size: 18, color: '#fef08a' };
      base.bloom = { enabled: true, intensity: 0.65, radius: 18, tint: '#fef9c3' };
      base.motionBlur = { enabled: true, angle: 12, distance: 8, opacity: 0.52 };
    }
    onUpdateEffects(base);
  };

  const updateFxSection = <K extends keyof LayerEffects>(
    key: K,
    patch: Partial<LayerEffects[K]>
  ) => {
    const next: LayerEffects = {
      ...fx,
      [key]: {
        ...fx[key],
        ...patch,
      },
    };
    onUpdateEffects(next);
  };

  const handleFilterSlider = (
    nextVals: Partial<{ bright: number; contrast: number; hue: number; sat: number; blur: number }>
  ) => {
    const merged = {
      bright: nextVals.bright ?? bright,
      contrast: nextVals.contrast ?? contrast,
      hue: nextVals.hue ?? hue,
      sat: nextVals.sat ?? sat,
      blur: nextVals.blur ?? blur,
    };
    setBright(merged.bright);
    setContrast(merged.contrast);
    setHue(merged.hue);
    setSat(merged.sat);
    setBlur(merged.blur);
    onPreviewLiveFilter(merged);
  };

  const resetFilterSliders = () => {
    setBright(100);
    setContrast(100);
    setHue(0);
    setSat(100);
    setBlur(0);
    onCancelLiveFilter();
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      {/* Sub-Tabs: Capas / Efectos FX / Filtros */}
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/[0.07] bg-black/25 p-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            if (subTab === 'filters') resetFilterSliders();
            setSubTab('stack');
          }}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-bold transition ${
            subTab === 'stack'
              ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
              : 'text-[var(--studio-muted)] hover:text-white'
          }`}
        >
          <LayersIcon className="h-3.5 w-3.5" />
          Capas ({layers.length})
        </button>
        <button
          type="button"
          onClick={() => {
            if (subTab === 'filters') resetFilterSliders();
            setSubTab('fx');
          }}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-bold transition ${
            subTab === 'fx'
              ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
              : 'text-[var(--studio-muted)] hover:text-white'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Efectos FX
        </button>
        <button
          type="button"
          onClick={() => setSubTab('filters')}
          className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-bold transition ${
            subTab === 'filters'
              ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
              : 'text-[var(--studio-muted)] hover:text-white'
          }`}
        >
          <Sliders className="h-3.5 w-3.5" />
          Filtros
        </button>
      </div>

      {/* Active Layer Properties Bar (shown on Capas tab so FX & Filtros stay spacious) */}
      {activeLayer && subTab === 'stack' && (
        <div className="flex flex-col gap-2 rounded-xl border border-white/[0.07] bg-black/20 p-3 shrink-0">
          <div className="flex items-center gap-2">
            <select
              value={activeLayer.blend || 'source-over'}
              onChange={(e) => onSetBlend(e.target.value as BlendMode)}
              aria-label="Modo de fusión de capa"
              className="flex-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[11px] font-semibold text-white outline-none focus:border-[var(--studio-accent)]"
            >
              {BLEND_MODES.map((bm) => (
                <option key={bm.value} value={bm.value}>
                  {bm.label}
                </option>
              ))}
            </select>

            <span className="font-mono text-[11px] font-bold text-[var(--studio-accent)] w-9 text-right">
              {Math.round(activeLayer.opacity * 100)}%
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(activeLayer.opacity * 100)}
            onChange={(e) => onSetOpacity(parseInt(e.target.value, 10) / 100)}
            aria-label="Opacidad de capa"
            className="w-full"
          />

          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={onToggleAlphaLock}
              title="Bloquear píxeles transparentes (Alpha Lock)"
              className={`rounded-md border px-2 py-1 text-[10px] font-bold transition ${
                activeLayer.alphaLock
                  ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/20 text-white'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
              }`}
            >
              α Alfa
            </button>
            <button
              type="button"
              onClick={onToggleClipMask}
              title="Máscara de recorte sobre capa inferior"
              className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold transition ${
                activeLayer.clipped
                  ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/20 text-white'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
              }`}
            >
              <Scissors className="h-3 w-3" />
              Recorte
            </button>
            <button
              type="button"
              onClick={onDuplicateOffsetLayer}
              title="Duplicar y desplazar"
              className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-bold text-emerald-300 hover:bg-[var(--studio-hover)]"
            >
              +↗ Dup
            </button>
            <button
              type="button"
              onClick={onFlattenVisible}
              title="Combinar capas visibles"
              className="ml-auto rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-semibold text-gray-300 hover:text-white"
            >
              Acoplar
            </button>
            {onOpenLayerTools && (
              <button
                type="button"
                data-testid="btn-open-layer-tools"
                onClick={onOpenLayerTools}
                title="Máscara, Gap Close, Warp 4 esquinas, Ajustes/Niveles, Texto Vectorial, Alineación e Historial"
                className="flex items-center gap-1 rounded-md border border-[var(--studio-accent)]/40 bg-[var(--studio-accent)]/10 px-2 py-1 text-[10px] font-bold text-[var(--studio-accent)] hover:bg-[var(--studio-accent)]/20"
              >
                <Sliders className="h-3 w-3" />
                Ajustes+
              </button>
            )}
          </div>
          {(onAutoOutline || onTrimCanvas) && (
            <div className="flex items-center gap-1.5 border-t border-[var(--studio-border)] pt-1.5">
              {onAutoOutline && (
                <button
                  type="button"
                  onClick={onAutoOutline}
                  data-testid="btn-auto-outline"
                  title="Añadir contorno automático de 1 px con el color primario (fijo)"
                  className="flex flex-1 items-center justify-center gap-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-semibold text-amber-300 hover:bg-[var(--studio-hover)]"
                >
                  <Sparkles className="h-3 w-3" />
                  Contorno 1px
                </button>
              )}
              {onTrimCanvas && (
                <button
                  type="button"
                  onClick={onTrimCanvas}
                  data-testid="btn-trim-canvas"
                  title="Recortar márgenes transparentes sobrantes del lienzo"
                  className="flex flex-1 items-center justify-center gap-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-semibold text-sky-300 hover:bg-[var(--studio-hover)]"
                >
                  <Scissors className="h-3 w-3" />
                  Recortar
                </button>
              )}
            </div>
          )}

          {/* Live non-destructive modifiers row */}
          <div className="flex flex-wrap items-center gap-1 border-t border-[var(--studio-border)] pt-1.5">
            <button
              type="button"
              data-testid="btn-live-outline"
              onClick={() => {
                const next = { ...fx, stroke: { ...fx.stroke, enabled: !fx.stroke.enabled, width: Math.max(1, fx.stroke.width || 1) } };
                onUpdateEffects(next);
              }}
              title="Modificador en tiempo real: Contorno exterior sin alterar píxeles"
              className={`rounded-md border px-1.5 py-0.5 text-[9px] font-bold transition ${
                fx.stroke.enabled
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-white'
              }`}
            >
              Contorno FX
            </button>
            {fx.stroke.enabled && (
              <input
                type="color"
                value={fx.stroke.color || '#000000'}
                onChange={(e) => onUpdateEffects({ ...fx, stroke: { ...fx.stroke, color: e.target.value } })}
                aria-label="Color contorno FX"
                className="h-5 w-5 cursor-pointer rounded border border-[var(--studio-border)] bg-transparent"
              />
            )}
            <button
              type="button"
              data-testid="btn-live-shadow"
              onClick={() => {
                const next = { ...fx, dropShadow: { ...fx.dropShadow, enabled: !fx.dropShadow.enabled } };
                onUpdateEffects(next);
              }}
              title="Modificador en tiempo real: Sombra paralela sin alterar píxeles"
              className={`rounded-md border px-1.5 py-0.5 text-[9px] font-bold transition ${
                fx.dropShadow.enabled
                  ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-white'
              }`}
            >
              Sombra FX
            </button>
            {onUpdateLayerMeta && (
              <button
                type="button"
                data-testid="btn-toggle-object-props"
                onClick={() => setShowObjectProps((v) => !v)}
                className={`ml-auto flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[9px] font-bold transition ${
                  showObjectProps || activeLayer.parentLayerId || activeLayer.linkMasterId || activeLayer.particleEmitter?.enabled
                    ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/20 text-white'
                    : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-white'
                }`}
              >
                <Link2 className="h-2.5 w-2.5" />
                Objeto
              </button>
            )}
          </div>

          {showObjectProps && onUpdateLayerMeta && (
            <div className="flex flex-col gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)]/80 p-2 text-[10px]">
              {/* Linked instance button */}
              {onCreateLinkedInstance && !activeLayer.isGroup && !activeLayer.particleEmitter && !activeLayer.lightConfig && (
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold text-[var(--studio-muted)]">
                    {activeLayer.linkMasterId ? 'Copia vinculada' : 'Instancias'}
                  </span>
                  {activeLayer.linkMasterId ? (
                    <button
                      type="button"
                      onClick={() => onUpdateLayerMeta(activeLayerIndex, { linkMasterId: null, linkOffsetX: 0, linkOffsetY: 0 })}
                      className="rounded border border-rose-500/50 bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold text-rose-200"
                    >
                      Desvincular
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="btn-create-linked-instance"
                      onClick={() => onCreateLinkedInstance(activeLayerIndex)}
                      className="rounded border border-[var(--studio-accent)] bg-[var(--studio-accent)]/20 px-1.5 py-0.5 text-[9px] font-bold text-white hover:bg-[var(--studio-accent)]/35"
                    >
                      + Copia vinculada
                    </button>
                  )}
                </div>
              )}

              {/* Parent-Child Hierarchy */}
              <label className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--studio-muted)]">Padre:</span>
                <select
                  data-testid="select-layer-parent"
                  value={activeLayer.parentLayerId || ''}
                  onChange={(e) => {
                    const cand = e.target.value || null;
                    if (!wouldCreateParentCycle(layers, activeLayer.id, cand)) {
                      onUpdateLayerMeta(activeLayerIndex, { parentLayerId: cand });
                    }
                  }}
                  className="max-w-[140px] rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1.5 py-0.5 text-[10px] text-white"
                >
                  <option value="">Ninguno</option>
                  {layers
                    .filter((l) => l.id !== activeLayer.id && !l.isGroup && !wouldCreateParentCycle(layers, activeLayer.id, l.id))
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                </select>
              </label>

              {/* Joint Pivot Point */}
              <div className="grid grid-cols-2 gap-1.5">
                <label className="flex flex-col gap-0.5 text-[9px] text-[var(--studio-muted)]">
                  <span>Pivote X: {Math.round((activeLayer.pivotX ?? 0.5) * 100)}%</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round((activeLayer.pivotX ?? 0.5) * 100)}
                    onChange={(e) => onUpdateLayerMeta(activeLayerIndex, { pivotX: Number(e.target.value) / 100 })}
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[9px] text-[var(--studio-muted)]">
                  <span>Pivote Y: {Math.round((activeLayer.pivotY ?? 0.5) * 100)}%</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round((activeLayer.pivotY ?? 0.5) * 100)}
                    onChange={(e) => onUpdateLayerMeta(activeLayerIndex, { pivotY: Number(e.target.value) / 100 })}
                  />
                </label>
              </div>

              {/* Animated Particle Emitter config */}
              {activeLayer.particleEmitter ? (
                <div className="flex flex-col gap-1 border-t border-[var(--studio-border)] pt-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-300">Partículas animadas</span>
                    <button
                      type="button"
                      onClick={() => onUpdateLayerMeta(activeLayerIndex, { particleEmitter: null })}
                      className="text-[9px] text-rose-300 hover:underline"
                    >
                      Quitar
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <select
                      value={activeLayer.particleEmitter.kind}
                      onChange={(e) => {
                        const kind = e.target.value as ParticleEmitterKind;
                        onUpdateLayerMeta(activeLayerIndex, {
                          particleEmitter: {
                            ...createDefaultParticleEmitter(kind),
                            x: activeLayer.particleEmitter?.x ?? 0.5,
                            y: activeLayer.particleEmitter?.y ?? 0.5,
                          },
                        });
                      }}
                      className="rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1 py-0.5 text-[9px] text-white"
                    >
                      <option value="fire">Fuego</option>
                      <option value="rain">Lluvia</option>
                      <option value="sparks">Chispas</option>
                      <option value="snow">Nieve</option>
                      <option value="petals">Pétalos</option>
                      <option value="bubbles">Burbujas</option>
                      <option value="spotlight">Foco / Luz</option>
                    </select>
                    <select
                      value={activeLayer.particleEmitter.blendMode}
                      onChange={(e) =>
                        onUpdateLayerMeta(activeLayerIndex, {
                          particleEmitter: {
                            ...(activeLayer.particleEmitter as ParticleEmitterConfig),
                            blendMode: e.target.value as 'screen' | 'lighter' | 'source-over',
                          },
                        })
                      }
                      className="rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1 py-0.5 text-[9px] text-white"
                    >
                      <option value="lighter">Aditivo</option>
                      <option value="screen">Trama</option>
                      <option value="source-over">Normal</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <label className="text-[9px] text-[var(--studio-muted)]">
                      Cant: {activeLayer.particleEmitter.count}
                      <input
                        type="range"
                        min={6}
                        max={100}
                        value={activeLayer.particleEmitter.count}
                        onChange={(e) =>
                          onUpdateLayerMeta(activeLayerIndex, {
                            particleEmitter: {
                              ...(activeLayer.particleEmitter as ParticleEmitterConfig),
                              count: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full"
                      />
                    </label>
                    <label className="text-[9px] text-[var(--studio-muted)]">
                      Vel: {activeLayer.particleEmitter.speed.toFixed(1)}×
                      <input
                        type="range"
                        min={0.3}
                        max={3}
                        step={0.1}
                        value={activeLayer.particleEmitter.speed}
                        onChange={(e) =>
                          onUpdateLayerMeta(activeLayerIndex, {
                            particleEmitter: {
                              ...(activeLayer.particleEmitter as ParticleEmitterConfig),
                              speed: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full"
                      />
                    </label>
                  </div>
                </div>
              ) : (
                onAddParticleLayer && (
                  <div className="flex flex-wrap items-center gap-1 border-t border-[var(--studio-border)] pt-1.5">
                    <span className="mr-auto text-[9px] font-semibold text-[var(--studio-muted)]">+ Emisor:</span>
                    {(['fire', 'rain', 'sparks', 'snow', 'petals', 'bubbles', 'spotlight'] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        data-testid={`btn-add-particle-${k}`}
                        onClick={() => onAddParticleLayer(k)}
                        className="rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1.5 py-0.5 text-[9px] font-semibold text-amber-200 hover:border-[var(--studio-accent)]"
                      >
                        {k === 'fire'
                          ? 'Fuego'
                          : k === 'rain'
                            ? 'Lluvia'
                            : k === 'sparks'
                              ? 'Chispas'
                              : k === 'snow'
                                ? 'Nieve'
                                : k === 'petals'
                                  ? 'Pétalos'
                                  : k === 'bubbles'
                                    ? 'Burbujas'
                                    : 'Foco'}
                      </button>
                    ))}
                  </div>
                )
              )}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 1: LAYER STACK */}
      {subTab === 'stack' && (
        <>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onAddLayer}
              className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-[var(--studio-accent)] py-1.5 text-[11px] font-bold text-[var(--studio-accent-fg)] hover:brightness-110"
            >
              <Plus className="h-3.5 w-3.5" />
              Nueva Capa
            </button>
            <button
              type="button"
              onClick={onAddGroup}
              title="Nueva carpeta de capas"
              aria-label="Nueva carpeta"
              className="flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-gray-200 hover:bg-[var(--studio-hover)]"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              Grupo
            </button>
            <label
              title="Importar imagen como capa"
              className="flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-[var(--studio-hover)]"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Img
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) onImportImageLayer(f);
                }}
              />
            </label>
          </div>

          <div className="studio-scroll flex-1 overflow-y-auto pr-1 flex flex-col gap-1.5">
            {[...layers]
              .map((l, idx) => ({ l, idx }))
              .reverse()
              .filter(({ l }) => {
                if (!l.groupId) return true;
                const parent = layers.find((g) => g.isGroup && g.id === l.groupId);
                return !parent?.collapsed;
              })
              .map(({ l, idx }) => {
                const isActive = idx === activeLayerIndex;
                const fxOn = hasActiveLayerEffects(l.effects);
                const thumb = layerThumbnails[l.id];

                return (
                  <div
                    key={l.id}
                    className={`flex flex-col gap-1.5 rounded-lg border p-2 transition ${
                      isActive
                        ? 'border-[var(--studio-accent)] bg-[var(--studio-selected-bg)]'
                        : 'border-[var(--studio-border)] bg-[var(--studio-card-bg)] hover:bg-[var(--studio-hover)]'
                    } ${l.groupId ? 'ml-4' : ''}`}
                  >
                    <div className="flex items-center gap-2">
                      {l.isGroup ? (
                        <button
                          type="button"
                          onClick={() => onToggleCollapse(idx)}
                          aria-label={l.collapsed ? 'Expandir grupo' : 'Contraer grupo'}
                          className="p-0.5 text-gray-300"
                        >
                          {l.collapsed ? (
                            <ChevronRight className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </button>
                      ) : l.clipped ? (
                        <span className="text-xs font-bold text-[var(--studio-accent)]">↳</span>
                      ) : null}

                      {/* Thumbnail or Folder Icon */}
                      <button
                        type="button"
                        onClick={() => onSelectLayer(idx)}
                        className="checker-bg flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded border border-gray-600"
                      >
                        {l.isGroup ? (
                          <Folder className="h-4 w-4 text-amber-300" />
                        ) : l.lightConfig ? (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-amber-500/35 via-orange-500/20 to-slate-900">
                            <Sun className="h-4 w-4 text-amber-300 drop-shadow-[0_0_6px_rgba(252,211,77,0.8)]" />
                          </div>
                        ) : thumb ? (
                          <img
                            src={thumb}
                            alt={l.name}
                            className="h-full w-full object-contain"
                          />
                        ) : null}
                      </button>

                      {/* Name */}
                      <div className="min-w-0 flex-1">
                        {editingIdx === idx ? (
                          <input
                            type="text"
                            autoFocus
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onBlur={() => {
                              if (editName.trim()) onRenameLayer(idx, editName.trim());
                              setEditingIdx(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                if (editName.trim()) onRenameLayer(idx, editName.trim());
                                setEditingIdx(null);
                              } else if (e.key === 'Escape') {
                                setEditingIdx(null);
                              }
                            }}
                            className="w-full rounded border border-[var(--studio-accent)] bg-[var(--studio-bg)] px-1.5 py-0.5 text-xs text-white outline-none"
                          />
                        ) : (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => onSelectLayer(idx)}
                              onDoubleClick={() => {
                                setEditingIdx(idx);
                                setEditName(l.name);
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="truncate text-xs font-bold text-white">
                                {l.name}
                              </div>
                              <div className="truncate font-mono text-[10px] text-[var(--studio-muted)]">
                                {BLEND_MODES.find((b) => b.value === l.blend)?.label || 'Normal'} ·{' '}
                                {Math.round(l.opacity * 100)}%
                                {l.alphaLock ? ' · α' : ''}
                              </div>
                            </button>
                            {fxOn && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectLayer(idx);
                                  setSubTab('fx');
                                }}
                                title="Editar efectos de capa"
                                className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300 hover:bg-amber-500/35"
                              >
                                FX
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Draw toggle / Receive Light / Visibility / Solo / Lock */}
                      <div className="flex items-center gap-0.5 shrink-0">
                        {!l.isGroup && !l.lightConfig && onToggleReceiveLight && (
                          <button
                            type="button"
                            data-testid={`layer-sun-toggle-${idx}`}
                            data-light-on={l.receiveLight === false ? 'false' : 'true'}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleReceiveLight(idx);
                            }}
                            aria-label={
                              l.receiveLight === false
                                ? `Activar luz en ${l.name}`
                                : `Apagar luz en ${l.name}`
                            }
                            aria-pressed={l.receiveLight !== false}
                            title={
                              l.receiveLight === false
                                ? 'Luz apagada en esta capa (clic para encender)'
                                : 'Luz encendida en esta capa (clic para apagar)'
                            }
                            className={`rounded-md p-1 transition ${
                              l.receiveLight === false
                                ? 'border border-white/10 bg-black/30 text-gray-600 opacity-60 hover:opacity-100 hover:text-gray-300'
                                : 'border border-amber-300/70 bg-amber-400/25 text-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.55)] hover:bg-amber-400/35'
                            }`}
                          >
                            <Sun className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {!l.isGroup && onToggleAllowDraw && (
                          <button
                            type="button"
                            onClick={() => onToggleAllowDraw(idx)}
                            aria-label={
                              l.allowDraw === false
                                ? `Permitir dibujar en ${l.name}`
                                : `Bloquear dibujo en ${l.name}`
                            }
                            title={
                              l.allowDraw === false
                                ? 'Dibujo desactivado (clic para permitir dibujar)'
                                : 'Dibujo permitido (clic para impedir dibujar)'
                            }
                            className={`rounded p-1 transition ${
                              l.allowDraw === false
                                ? 'bg-rose-500/20 text-rose-400 hover:bg-rose-500/30'
                                : 'text-emerald-400 hover:bg-emerald-500/15'
                            }`}
                          >
                            {l.allowDraw === false ? (
                              <PencilOff className="h-3.5 w-3.5" />
                            ) : (
                              <Pencil className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onToggleVisibility(idx)}
                          aria-label={l.visible ? `Ocultar ${l.name}` : `Mostrar ${l.name}`}
                          className={`rounded p-1 transition ${
                            l.visible ? 'text-gray-200 hover:bg-white/10' : 'text-gray-600'
                          }`}
                        >
                          {l.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSoloLayer(idx)}
                          title="Solo esta capa"
                          className="rounded px-1 py-0.5 text-[10px] font-bold text-gray-400 hover:bg-white/10 hover:text-white"
                        >
                          S
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleLock(idx)}
                          aria-label={l.locked ? `Desbloquear ${l.name}` : `Bloquear ${l.name}`}
                          className={`rounded p-1 transition ${
                            l.locked ? 'text-amber-400' : 'text-gray-500 hover:text-gray-200'
                          }`}
                        >
                          {l.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>

                    {/* Row Actions when selected */}
                    {isActive && (
                      <div className="flex items-center justify-between border-t border-white/10 pt-1.5">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onMoveLayer(idx, 1)}
                            title="Subir capa"
                            aria-label="Subir capa"
                            className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-gray-300 hover:text-white"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onMoveLayer(idx, -1)}
                            title="Bajar capa"
                            aria-label="Bajar capa"
                            className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-gray-300 hover:text-white"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicateLayer(idx)}
                            title="Duplicar capa"
                            aria-label="Duplicar capa"
                            className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-gray-300 hover:text-white"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                          {!l.isGroup && idx > 0 && (
                            <button
                              type="button"
                              onClick={() => onMergeDown(idx)}
                              title="Combinar hacia abajo"
                              aria-label="Combinar hacia abajo"
                              className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-gray-300 hover:text-white"
                            >
                              <Merge className="h-3 w-3" />
                            </button>
                          )}
                          {!l.isGroup && hasAnyGroup && onToggleGroupAssign && (
                            <button
                              type="button"
                              onClick={() => onToggleGroupAssign(idx)}
                              title={l.groupId ? 'Sacar del grupo' : 'Meter en grupo'}
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                l.groupId
                                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300 hover:text-white'
                              }`}
                            >
                              {l.groupId ? 'Sacar' : '+Grupo'}
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingIdx(idx);
                              setEditName(l.name);
                            }}
                            className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-0.5 text-[10px] font-semibold text-gray-300 hover:text-white"
                          >
                            Renombrar
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteLayer(idx)}
                            aria-label={`Eliminar ${l.name}`}
                            className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1 text-red-400 hover:bg-red-500/20"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </>
      )}

      {/* SUBTAB 2: PROFESSIONAL NON-DESTRUCTIVE LAYER EFFECTS (FX) */}
      {subTab === 'fx' && activeLayer && (
        <div className="studio-scroll flex-1 overflow-y-auto pr-1 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2">
            <button
              type="button"
              onClick={onCopyEffects}
              className="flex items-center gap-1 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-semibold text-gray-200 hover:bg-[var(--studio-hover)]"
            >
              <Copy className="h-3 w-3" />
              Copiar FX
            </button>
            <button
              type="button"
              onClick={onPasteEffects}
              disabled={!copiedEffects}
              className="flex items-center gap-1 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-semibold text-[var(--studio-accent)] disabled:opacity-40"
            >
              <ClipboardPaste className="h-3 w-3" />
              Pegar FX
            </button>
            <button
              type="button"
              onClick={onBakeEffects}
              className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-semibold text-emerald-300 hover:bg-[var(--studio-hover)]"
            >
              Rasterizar
            </button>
            <button
              type="button"
              onClick={onClearEffects}
              className="ml-auto rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-semibold text-red-400 hover:bg-red-500/15"
            >
              Limpiar
            </button>
          </div>

          {/* 1-Tap VFX Presets */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--studio-muted)]">
              <span>Presets VFX (1 clic)</span>
              <span className="font-mono text-[var(--studio-accent)]">30 FX</span>
            </div>
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
              {[
                ['anime', 'Anime Glow'],
                ['cyber', 'Cyber VHS'],
                ['comic', 'Cómic Retro'],
                ['cinema', 'Cine 35mm'],
                ['glitch', 'Glitch Pop'],
                ['pixel8', 'Píxel 8-Bit'],
                ['sunset', 'Atardecer'],
                ['ice', 'Cristal Hielo'],
                ['holo', 'Holograma'],
                ['manga', 'Manga Pro'],
                ['thermal', 'Térmico'],
                ['starlight', 'Estelar'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => applyVfxPreset(id)}
                  className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-1.5 py-1.5 text-[10px] font-bold text-gray-200 transition hover:border-[var(--studio-accent)] hover:text-white"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* 1. Drop Shadow */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Sombra Paralela (Drop Shadow)</span>
              <input
                type="checkbox"
                checked={fx.dropShadow.enabled}
                onChange={(e) => updateFxSection('dropShadow', { enabled: e.target.checked })}
              />
            </label>
            {fx.dropShadow.enabled && (
              <div className="mt-2 flex flex-col gap-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="color"
                    value={fx.dropShadow.color}
                    onChange={(e) => updateFxSection('dropShadow', { color: e.target.value })}
                    className="h-6 w-8 rounded bg-transparent"
                  />
                  <label className="flex flex-1 items-center gap-2">
                    <span className="text-[var(--studio-muted)]">Opac.</span>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      value={Math.round(fx.dropShadow.opacity * 100)}
                      onChange={(e) =>
                        updateFxSection('dropShadow', { opacity: parseInt(e.target.value, 10) / 100 })
                      }
                      className="flex-1"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
                  <label className="flex min-w-0 flex-col gap-0.5">
                    <span>X: {fx.dropShadow.offsetX}</span>
                    <input
                      type="range"
                      min={-40}
                      max={40}
                      value={fx.dropShadow.offsetX}
                      onChange={(e) =>
                        updateFxSection('dropShadow', { offsetX: parseInt(e.target.value, 10) })
                      }
                      className="w-full min-w-0"
                    />
                  </label>
                  <label className="flex min-w-0 flex-col gap-0.5">
                    <span>Y: {fx.dropShadow.offsetY}</span>
                    <input
                      type="range"
                      min={-40}
                      max={40}
                      value={fx.dropShadow.offsetY}
                      onChange={(e) =>
                        updateFxSection('dropShadow', { offsetY: parseInt(e.target.value, 10) })
                      }
                      className="w-full min-w-0"
                    />
                  </label>
                  <label className="flex min-w-0 flex-col gap-0.5">
                    <span>Blur: {fx.dropShadow.blur}</span>
                    <input
                      type="range"
                      min={0}
                      max={32}
                      value={fx.dropShadow.blur}
                      onChange={(e) =>
                        updateFxSection('dropShadow', { blur: parseInt(e.target.value, 10) })
                      }
                      className="w-full min-w-0"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* 2. Stroke / Outline */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Trazo / Contorno (Stroke)</span>
              <input
                type="checkbox"
                checked={fx.stroke.enabled}
                onChange={(e) => updateFxSection('stroke', { enabled: e.target.checked })}
              />
            </label>
            {fx.stroke.enabled && (
              <div className="mt-2 flex flex-col gap-1.5 text-[11px]">
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={fx.stroke.color}
                    onChange={(e) => updateFxSection('stroke', { color: e.target.value })}
                    className="h-6 w-8 rounded bg-transparent"
                  />
                  <label className="flex flex-1 items-center gap-2 font-mono text-[10px]">
                    <span>Grosor: {fx.stroke.width}px</span>
                    <input
                      type="range"
                      min={1}
                      max={16}
                      value={fx.stroke.width}
                      onChange={(e) =>
                        updateFxSection('stroke', { width: parseInt(e.target.value, 10) })
                      }
                      className="flex-1"
                    />
                  </label>
                </div>
                <label className="flex items-center gap-2 font-mono text-[10px]">
                  <span>Opacidad: {Math.round(fx.stroke.opacity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.stroke.opacity * 100)}
                    onChange={(e) =>
                      updateFxSection('stroke', { opacity: parseInt(e.target.value, 10) / 100 })
                    }
                    className="flex-1"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 3. Outer Glow */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Resplandor Exterior (Outer Glow)</span>
              <input
                type="checkbox"
                checked={fx.outerGlow.enabled}
                onChange={(e) => updateFxSection('outerGlow', { enabled: e.target.checked })}
              />
            </label>
            {fx.outerGlow.enabled && (
              <div className="mt-2 flex items-center gap-2 font-mono text-[10px]">
                <input
                  type="color"
                  value={fx.outerGlow.color}
                  onChange={(e) => updateFxSection('outerGlow', { color: e.target.value })}
                  className="h-6 w-8 shrink-0 rounded bg-transparent"
                />
                <label className="flex min-w-0 flex-1 flex-col">
                  <span>Radio: {fx.outerGlow.blur}px</span>
                  <input
                    type="range"
                    min={1}
                    max={40}
                    value={fx.outerGlow.blur}
                    onChange={(e) =>
                      updateFxSection('outerGlow', { blur: parseInt(e.target.value, 10) })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-1 flex-col">
                  <span>Int.: {Math.round(fx.outerGlow.opacity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.outerGlow.opacity * 100)}
                    onChange={(e) =>
                      updateFxSection('outerGlow', { opacity: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 4. Inner Glow */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Resplandor Interior (Inner Glow)</span>
              <input
                type="checkbox"
                checked={fx.innerGlow.enabled}
                onChange={(e) => updateFxSection('innerGlow', { enabled: e.target.checked })}
              />
            </label>
            {fx.innerGlow.enabled && (
              <div className="mt-2 flex items-center gap-2 font-mono text-[10px]">
                <input
                  type="color"
                  value={fx.innerGlow.color}
                  onChange={(e) => updateFxSection('innerGlow', { color: e.target.value })}
                  className="h-6 w-8 shrink-0 rounded bg-transparent"
                />
                <label className="flex min-w-0 flex-1 flex-col">
                  <span>Radio: {fx.innerGlow.blur}px</span>
                  <input
                    type="range"
                    min={1}
                    max={30}
                    value={fx.innerGlow.blur}
                    onChange={(e) =>
                      updateFxSection('innerGlow', { blur: parseInt(e.target.value, 10) })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-1 flex-col">
                  <span>Opac.: {Math.round(fx.innerGlow.opacity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.innerGlow.opacity * 100)}
                    onChange={(e) =>
                      updateFxSection('innerGlow', { opacity: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 5. Color Overlay */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Superposición de Color</span>
              <input
                type="checkbox"
                checked={fx.colorOverlay.enabled}
                onChange={(e) => updateFxSection('colorOverlay', { enabled: e.target.checked })}
              />
            </label>
            {fx.colorOverlay.enabled && (
              <div className="mt-2 flex items-center gap-2 font-mono text-[10px]">
                <input
                  type="color"
                  value={fx.colorOverlay.color}
                  onChange={(e) => updateFxSection('colorOverlay', { color: e.target.value })}
                  className="h-6 w-8 rounded bg-transparent"
                />
                <label className="flex flex-1 items-center gap-2">
                  <span>Opacidad: {Math.round(fx.colorOverlay.opacity * 100)}%</span>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={Math.round(fx.colorOverlay.opacity * 100)}
                    onChange={(e) =>
                      updateFxSection('colorOverlay', { opacity: parseInt(e.target.value, 10) / 100 })
                    }
                    className="flex-1"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 6. Gradient Overlay */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Superposición de Degradado</span>
              <input
                type="checkbox"
                checked={fx.gradientOverlay.enabled}
                onChange={(e) => updateFxSection('gradientOverlay', { enabled: e.target.checked })}
              />
            </label>
            {fx.gradientOverlay.enabled && (
              <div className="mt-2 flex flex-col gap-1.5 font-mono text-[10px]">
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={fx.gradientOverlay.color1}
                    onChange={(e) => updateFxSection('gradientOverlay', { color1: e.target.value })}
                    className="h-6 w-8 rounded bg-transparent"
                  />
                  <span className="text-[var(--studio-muted)]">→</span>
                  <input
                    type="color"
                    value={fx.gradientOverlay.color2}
                    onChange={(e) => updateFxSection('gradientOverlay', { color2: e.target.value })}
                    className="h-6 w-8 rounded bg-transparent"
                  />
                  <span className="ml-auto">{fx.gradientOverlay.angle}°</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex min-w-0 flex-col">
                    <span>Ángulo</span>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      value={fx.gradientOverlay.angle}
                      onChange={(e) =>
                        updateFxSection('gradientOverlay', { angle: parseInt(e.target.value, 10) })
                      }
                      className="w-full min-w-0"
                    />
                  </label>
                  <label className="flex min-w-0 flex-col">
                    <span>Opacidad ({Math.round(fx.gradientOverlay.opacity * 100)}%)</span>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      value={Math.round(fx.gradientOverlay.opacity * 100)}
                      onChange={(e) =>
                        updateFxSection('gradientOverlay', {
                          opacity: parseInt(e.target.value, 10) / 100,
                        })
                      }
                      className="w-full min-w-0"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* 7. Bevel & Emboss */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Bisel y Relieve (Bevel)</span>
              <input
                type="checkbox"
                checked={fx.bevel.enabled}
                onChange={(e) => updateFxSection('bevel', { enabled: e.target.checked })}
              />
            </label>
            {fx.bevel.enabled && (
              <div className="mt-2 grid grid-cols-3 gap-1.5 font-mono text-[10px]">
                <label className="flex min-w-0 flex-col">
                  <span>Tam: {fx.bevel.size}px</span>
                  <input
                    type="range"
                    min={1}
                    max={8}
                    value={fx.bevel.size}
                    onChange={(e) =>
                      updateFxSection('bevel', { size: parseInt(e.target.value, 10) })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Fuerza: {Math.round(fx.bevel.strength * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.bevel.strength * 100)}
                    onChange={(e) =>
                      updateFxSection('bevel', { strength: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Áng: {fx.bevel.angle}°</span>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={fx.bevel.angle}
                    onChange={(e) =>
                      updateFxSection('bevel', { angle: parseInt(e.target.value, 10) })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 8. Chromatic Aberration (RGB Split) */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span className="flex items-center gap-1.5">
                Aberración Cromática (RGB)
                <span className="text-[9px] font-bold text-[var(--studio-accent)]">VFX</span>
              </span>
              <input
                type="checkbox"
                checked={Boolean(fx.chromaticAberration?.enabled)}
                onChange={(e) =>
                  updateFxSection('chromaticAberration', { enabled: e.target.checked })
                }
              />
            </label>
            {fx.chromaticAberration?.enabled && (
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[10px]">
                <label className="flex min-w-0 flex-col">
                  <span>Desplaz.: {fx.chromaticAberration.shift}px</span>
                  <input
                    type="range"
                    min={1}
                    max={14}
                    value={fx.chromaticAberration.shift}
                    onChange={(e) =>
                      updateFxSection('chromaticAberration', {
                        shift: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Opac.: {Math.round(fx.chromaticAberration.opacity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.chromaticAberration.opacity * 100)}
                    onChange={(e) =>
                      updateFxSection('chromaticAberration', {
                        opacity: parseInt(e.target.value, 10) / 100,
                      })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 9. CRT / VHS Scanlines */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span className="flex items-center gap-1.5">
                Líneas CRT / VHS
                <span className="text-[9px] font-bold text-[var(--studio-accent)]">VFX</span>
              </span>
              <input
                type="checkbox"
                checked={Boolean(fx.scanlines?.enabled)}
                onChange={(e) => updateFxSection('scanlines', { enabled: e.target.checked })}
              />
            </label>
            {fx.scanlines?.enabled && (
              <div className="mt-2 flex items-center gap-2 font-mono text-[10px]">
                <input
                  type="color"
                  value={fx.scanlines.color}
                  onChange={(e) => updateFxSection('scanlines', { color: e.target.value })}
                  className="h-6 w-8 shrink-0 rounded bg-transparent"
                />
                <label className="flex min-w-0 flex-1 flex-col">
                  <span>Espacio: {fx.scanlines.spacing}px</span>
                  <input
                    type="range"
                    min={2}
                    max={12}
                    value={fx.scanlines.spacing}
                    onChange={(e) =>
                      updateFxSection('scanlines', { spacing: parseInt(e.target.value, 10) })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-1 flex-col">
                  <span>Opac.: {Math.round(fx.scanlines.opacity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={95}
                    value={Math.round(fx.scanlines.opacity * 100)}
                    onChange={(e) =>
                      updateFxSection('scanlines', {
                        opacity: parseInt(e.target.value, 10) / 100,
                      })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 10. Retro Pixelate FX */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span className="flex items-center gap-1.5">
                Pixelado Retro FX
                <span className="text-[9px] font-bold text-[var(--studio-accent)]">VFX</span>
              </span>
              <input
                type="checkbox"
                checked={Boolean(fx.pixelate?.enabled)}
                onChange={(e) => updateFxSection('pixelate', { enabled: e.target.checked })}
              />
            </label>
            {fx.pixelate?.enabled && (
              <label className="mt-2 flex items-center gap-2 font-mono text-[10px]">
                <span>Bloque: {fx.pixelate.blockSize}px</span>
                <input
                  type="range"
                  min={2}
                  max={24}
                  value={fx.pixelate.blockSize}
                  onChange={(e) =>
                    updateFxSection('pixelate', { blockSize: parseInt(e.target.value, 10) })
                  }
                  className="flex-1"
                />
              </label>
            )}
          </div>

          {/* 11. Cinematic Duotone */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span className="flex items-center gap-1.5">
                Duotono Cinematográfico
                <span className="text-[9px] font-bold text-[var(--studio-accent)]">VFX</span>
              </span>
              <input
                type="checkbox"
                checked={Boolean(fx.duotone?.enabled)}
                onChange={(e) => updateFxSection('duotone', { enabled: e.target.checked })}
              />
            </label>
            {fx.duotone?.enabled && (
              <div className="mt-2 flex items-center gap-2 font-mono text-[10px]">
                <input
                  type="color"
                  value={fx.duotone.shadowColor}
                  onChange={(e) => updateFxSection('duotone', { shadowColor: e.target.value })}
                  className="h-6 w-8 shrink-0 rounded bg-transparent"
                  title="Sombras"
                />
                <span className="shrink-0 text-[var(--studio-muted)]">→</span>
                <input
                  type="color"
                  value={fx.duotone.highlightColor}
                  onChange={(e) => updateFxSection('duotone', { highlightColor: e.target.value })}
                  className="h-6 w-8 shrink-0 rounded bg-transparent"
                  title="Luces"
                />
                <label className="flex min-w-0 flex-1 flex-col">
                  <span>Int.: {Math.round(fx.duotone.opacity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.duotone.opacity * 100)}
                    onChange={(e) =>
                      updateFxSection('duotone', { opacity: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 12. Vignette / Edge Aura */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span className="flex items-center gap-1.5">
                Viñeta / Aura Oscura
                <span className="text-[9px] font-bold text-[var(--studio-accent)]">VFX</span>
              </span>
              <input
                type="checkbox"
                checked={Boolean(fx.vignette?.enabled)}
                onChange={(e) => updateFxSection('vignette', { enabled: e.target.checked })}
              />
            </label>
            {fx.vignette?.enabled && (
              <div className="mt-2 flex items-center gap-2 font-mono text-[10px]">
                <input
                  type="color"
                  value={fx.vignette.color}
                  onChange={(e) => updateFxSection('vignette', { color: e.target.value })}
                  className="h-6 w-8 shrink-0 rounded bg-transparent"
                />
                <label className="flex min-w-0 flex-1 flex-col">
                  <span>Fuerza: {Math.round(fx.vignette.strength * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.vignette.strength * 100)}
                    onChange={(e) =>
                      updateFxSection('vignette', {
                        strength: parseInt(e.target.value, 10) / 100,
                      })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-1 flex-col">
                  <span>Radio: {Math.round(fx.vignette.spread * 100)}%</span>
                  <input
                    type="range"
                    min={20}
                    max={85}
                    value={Math.round(fx.vignette.spread * 100)}
                    onChange={(e) =>
                      updateFxSection('vignette', {
                        spread: parseInt(e.target.value, 10) / 100,
                      })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>
          {/* 13. Bloom / Anime Glow */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span className="flex items-center gap-1.5">
                Bloom / Brillo Anime
                <span className="text-[9px] font-bold text-amber-300">NUEVO</span>
              </span>
              <input
                type="checkbox"
                checked={Boolean(fx.bloom?.enabled)}
                onChange={(e) => updateFxSection('bloom', { enabled: e.target.checked })}
              />
            </label>
            {fx.bloom?.enabled && (
              <div className="mt-2 flex items-center gap-2 font-mono text-[10px]">
                <input
                  type="color"
                  value={fx.bloom.tint}
                  onChange={(e) => updateFxSection('bloom', { tint: e.target.value })}
                  className="h-6 w-8 shrink-0 rounded bg-transparent"
                  title="Tinte del brillo"
                />
                <label className="flex min-w-0 flex-1 flex-col">
                  <span>Int.: {Math.round(fx.bloom.intensity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.bloom.intensity * 100)}
                    onChange={(e) =>
                      updateFxSection('bloom', { intensity: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-1 flex-col">
                  <span>Radio: {fx.bloom.radius}px</span>
                  <input
                    type="range"
                    min={2}
                    max={36}
                    value={fx.bloom.radius}
                    onChange={(e) =>
                      updateFxSection('bloom', { radius: parseInt(e.target.value, 10) })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 14. Comic Halftone */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span className="flex items-center gap-1.5">
                Trama Cómic (Halftone)
                <span className="text-[9px] font-bold text-amber-300">NUEVO</span>
              </span>
              <input
                type="checkbox"
                checked={Boolean(fx.halftone?.enabled)}
                onChange={(e) => updateFxSection('halftone', { enabled: e.target.checked })}
              />
            </label>
            {fx.halftone?.enabled && (
              <div className="mt-2 flex items-center gap-2 font-mono text-[10px]">
                <input
                  type="color"
                  value={fx.halftone.color}
                  onChange={(e) => updateFxSection('halftone', { color: e.target.value })}
                  className="h-6 w-8 shrink-0 rounded bg-transparent"
                />
                <label className="flex min-w-0 flex-1 flex-col">
                  <span>Puntos: {fx.halftone.dotSize}px</span>
                  <input
                    type="range"
                    min={3}
                    max={14}
                    value={fx.halftone.dotSize}
                    onChange={(e) =>
                      updateFxSection('halftone', { dotSize: parseInt(e.target.value, 10) })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-1 flex-col">
                  <span>Contr.: {Math.round(fx.halftone.contrast * 100)}%</span>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={Math.round(fx.halftone.contrast * 100)}
                    onChange={(e) =>
                      updateFxSection('halftone', { contrast: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 15. Posterize / Cel-Shade */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span className="flex items-center gap-1.5">
                Posterizar / Cel-Shade
                <span className="text-[9px] font-bold text-amber-300">NUEVO</span>
              </span>
              <input
                type="checkbox"
                checked={Boolean(fx.posterize?.enabled)}
                onChange={(e) => updateFxSection('posterize', { enabled: e.target.checked })}
              />
            </label>
            {fx.posterize?.enabled && (
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[10px]">
                <label className="flex min-w-0 flex-col">
                  <span>Niveles: {fx.posterize.levels}</span>
                  <input
                    type="range"
                    min={2}
                    max={8}
                    value={fx.posterize.levels}
                    onChange={(e) =>
                      updateFxSection('posterize', { levels: parseInt(e.target.value, 10) })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Opac.: {Math.round(fx.posterize.opacity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.posterize.opacity * 100)}
                    onChange={(e) =>
                      updateFxSection('posterize', { opacity: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 16. Glitch Slices */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span className="flex items-center gap-1.5">
                Cortes Glitch (VHS)
                <span className="text-[9px] font-bold text-amber-300">NUEVO</span>
              </span>
              <input
                type="checkbox"
                checked={Boolean(fx.glitchSlices?.enabled)}
                onChange={(e) => updateFxSection('glitchSlices', { enabled: e.target.checked })}
              />
            </label>
            {fx.glitchSlices?.enabled && (
              <div className="mt-2 grid grid-cols-3 gap-1.5 font-mono text-[10px]">
                <label className="flex min-w-0 flex-col">
                  <span>Fuerza: {fx.glitchSlices.amount}</span>
                  <input
                    type="range"
                    min={2}
                    max={30}
                    value={fx.glitchSlices.amount}
                    onChange={(e) =>
                      updateFxSection('glitchSlices', { amount: parseInt(e.target.value, 10) })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Bandas: {fx.glitchSlices.slices}</span>
                  <input
                    type="range"
                    min={3}
                    max={24}
                    value={fx.glitchSlices.slices}
                    onChange={(e) =>
                      updateFxSection('glitchSlices', { slices: parseInt(e.target.value, 10) })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Patrón: {fx.glitchSlices.seed}</span>
                  <input
                    type="range"
                    min={1}
                    max={40}
                    value={fx.glitchSlices.seed}
                    onChange={(e) =>
                      updateFxSection('glitchSlices', { seed: parseInt(e.target.value, 10) })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 17. Film Grain 35mm */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span className="flex items-center gap-1.5">
                Grano de Cine 35mm
                <span className="text-[9px] font-bold text-amber-300">NUEVO</span>
              </span>
              <input
                type="checkbox"
                checked={Boolean(fx.filmGrain?.enabled)}
                onChange={(e) => updateFxSection('filmGrain', { enabled: e.target.checked })}
              />
            </label>
            {fx.filmGrain?.enabled && (
              <div className="mt-2 flex items-center gap-2 font-mono text-[10px]">
                <label className="flex min-w-0 flex-1 flex-col">
                  <span>Grano: {Math.round(fx.filmGrain.amount * 100)}%</span>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={Math.round(fx.filmGrain.amount * 100)}
                    onChange={(e) =>
                      updateFxSection('filmGrain', { amount: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => updateFxSection('filmGrain', { mono: !fx.filmGrain?.mono })}
                  className="shrink-0 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-bold text-gray-200"
                >
                  {fx.filmGrain.mono ? 'B/N' : 'RGB'}
                </button>
              </div>
            )}
          </div>

          {/* 18. Emboss / Relief */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span className="flex items-center gap-1.5">
                Relieve Esculpido
                <span className="text-[9px] font-bold text-amber-300">NUEVO</span>
              </span>
              <input
                type="checkbox"
                checked={Boolean(fx.embossRelief?.enabled)}
                onChange={(e) => updateFxSection('embossRelief', { enabled: e.target.checked })}
              />
            </label>
            {fx.embossRelief?.enabled && (
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[10px]">
                <label className="flex min-w-0 flex-col">
                  <span>Fuerza: {Math.round(fx.embossRelief.strength * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.embossRelief.strength * 100)}
                    onChange={(e) =>
                      updateFxSection('embossRelief', { strength: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Prof.: {fx.embossRelief.depth}px</span>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={fx.embossRelief.depth}
                    onChange={(e) =>
                      updateFxSection('embossRelief', { depth: parseInt(e.target.value, 10) })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 19. Sun Rays */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Rayos Solares (God Rays)</span>
              <input
                type="checkbox"
                checked={Boolean(fx.sunRays?.enabled)}
                onChange={(e) => updateFxSection('sunRays', { enabled: e.target.checked })}
              />
            </label>
            {fx.sunRays?.enabled && (
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[10px]">
                <label className="flex min-w-0 flex-col">
                  <span>Ángulo: {fx.sunRays.angle}°</span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={fx.sunRays.angle}
                    onChange={(e) =>
                      updateFxSection('sunRays', { angle: parseInt(e.target.value, 10) })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Intens.: {Math.round(fx.sunRays.intensity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.sunRays.intensity * 100)}
                    onChange={(e) =>
                      updateFxSection('sunRays', { intensity: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="col-span-2 flex items-center justify-between">
                  <span>Color del rayo</span>
                  <input
                    type="color"
                    value={fx.sunRays.color}
                    onChange={(e) => updateFxSection('sunRays', { color: e.target.value })}
                    className="h-5 w-10 rounded"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 20. Sepia Tone */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Sepia Vintage</span>
              <input
                type="checkbox"
                checked={Boolean(fx.sepiaTone?.enabled)}
                onChange={(e) => updateFxSection('sepiaTone', { enabled: e.target.checked })}
              />
            </label>
            {fx.sepiaTone?.enabled && (
              <div className="mt-2 font-mono text-[10px]">
                <label className="flex min-w-0 flex-col">
                  <span>Intensidad: {Math.round(fx.sepiaTone.amount * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.sepiaTone.amount * 100)}
                    onChange={(e) =>
                      updateFxSection('sepiaTone', { amount: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 21. Radial RGB Split */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Aberración Radial (Zoom)</span>
              <input
                type="checkbox"
                checked={Boolean(fx.rgbSplitRadial?.enabled)}
                onChange={(e) => updateFxSection('rgbSplitRadial', { enabled: e.target.checked })}
              />
            </label>
            {fx.rgbSplitRadial?.enabled && (
              <div className="mt-2 font-mono text-[10px]">
                <label className="flex min-w-0 flex-col">
                  <span>Desplaz.: {fx.rgbSplitRadial.amount}px</span>
                  <input
                    type="range"
                    min={1}
                    max={12}
                    value={fx.rgbSplitRadial.amount}
                    onChange={(e) =>
                      updateFxSection('rgbSplitRadial', { amount: parseInt(e.target.value, 10) })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 22. Vignette Glow */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Halo Angelical (Mist)</span>
              <input
                type="checkbox"
                checked={Boolean(fx.vignetteGlow?.enabled)}
                onChange={(e) => updateFxSection('vignetteGlow', { enabled: e.target.checked })}
              />
            </label>
            {fx.vignetteGlow?.enabled && (
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[10px]">
                <label className="flex min-w-0 flex-col">
                  <span>Radio: {Math.round(fx.vignetteGlow.radius * 100)}%</span>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={Math.round(fx.vignetteGlow.radius * 100)}
                    onChange={(e) =>
                      updateFxSection('vignetteGlow', { radius: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Intens.: {Math.round(fx.vignetteGlow.intensity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.vignetteGlow.intensity * 100)}
                    onChange={(e) =>
                      updateFxSection('vignetteGlow', { intensity: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="col-span-2 flex items-center justify-between">
                  <span>Color del halo</span>
                  <input
                    type="color"
                    value={fx.vignetteGlow.color}
                    onChange={(e) => updateFxSection('vignetteGlow', { color: e.target.value })}
                    className="h-5 w-10 rounded"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 23. Color Noise */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Estática TV (Nieve RGB)</span>
              <input
                type="checkbox"
                checked={Boolean(fx.colorNoise?.enabled)}
                onChange={(e) => updateFxSection('colorNoise', { enabled: e.target.checked })}
              />
            </label>
            {fx.colorNoise?.enabled && (
              <div className="mt-2 font-mono text-[10px]">
                <label className="flex min-w-0 flex-col">
                  <span>Nivel: {Math.round(fx.colorNoise.amount * 100)}%</span>
                  <input
                    type="range"
                    min={5}
                    max={90}
                    value={Math.round(fx.colorNoise.amount * 100)}
                    onChange={(e) =>
                      updateFxSection('colorNoise', { amount: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 24. Edge Sketch */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Contorno Boceto (Ink)</span>
              <input
                type="checkbox"
                checked={Boolean(fx.edgeSketch?.enabled)}
                onChange={(e) => updateFxSection('edgeSketch', { enabled: e.target.checked })}
              />
            </label>
            {fx.edgeSketch?.enabled && (
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[10px]">
                <label className="flex min-w-0 flex-col">
                  <span>Fuerza: {Math.round(fx.edgeSketch.strength * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.edgeSketch.strength * 100)}
                    onChange={(e) =>
                      updateFxSection('edgeSketch', { strength: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span>Tinta</span>
                  <input
                    type="color"
                    value={fx.edgeSketch.color}
                    onChange={(e) => updateFxSection('edgeSketch', { color: e.target.value })}
                    className="h-5 w-10 rounded"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 25. Neon Aura Dual */}
          <div className="rounded-lg border border-cyan-500/30 bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Aura Neón Dual</span>
              <input
                type="checkbox"
                checked={Boolean(fx.neonAura?.enabled)}
                onChange={(e) => updateFxSection('neonAura', { enabled: e.target.checked })}
              />
            </label>
            {fx.neonAura?.enabled && (
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[10px]">
                <label className="flex items-center justify-between">
                  <span>Color 1</span>
                  <input
                    type="color"
                    value={fx.neonAura.color1}
                    onChange={(e) => updateFxSection('neonAura', { color1: e.target.value })}
                    className="h-5 w-10 rounded"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span>Color 2</span>
                  <input
                    type="color"
                    value={fx.neonAura.color2}
                    onChange={(e) => updateFxSection('neonAura', { color2: e.target.value })}
                    className="h-5 w-10 rounded"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Alcance: {fx.neonAura.spread}px</span>
                  <input
                    type="range"
                    min={2}
                    max={20}
                    value={fx.neonAura.spread}
                    onChange={(e) => updateFxSection('neonAura', { spread: parseInt(e.target.value, 10) })}
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Int: {Math.round(fx.neonAura.intensity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.neonAura.intensity * 100)}
                    onChange={(e) =>
                      updateFxSection('neonAura', { intensity: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 26. Motion Blur */}
          <div className="rounded-lg border border-sky-500/30 bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Desenfoque Movimiento</span>
              <input
                type="checkbox"
                checked={Boolean(fx.motionBlur?.enabled)}
                onChange={(e) => updateFxSection('motionBlur', { enabled: e.target.checked })}
              />
            </label>
            {fx.motionBlur?.enabled && (
              <div className="mt-2 grid grid-cols-3 gap-2 font-mono text-[10px]">
                <label className="flex min-w-0 flex-col">
                  <span>Ángulo: {fx.motionBlur.angle}°</span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={fx.motionBlur.angle}
                    onChange={(e) => updateFxSection('motionBlur', { angle: parseInt(e.target.value, 10) })}
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Dist: {fx.motionBlur.distance}px</span>
                  <input
                    type="range"
                    min={2}
                    max={28}
                    value={fx.motionBlur.distance}
                    onChange={(e) => updateFxSection('motionBlur', { distance: parseInt(e.target.value, 10) })}
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Opac: {Math.round(fx.motionBlur.opacity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.motionBlur.opacity * 100)}
                    onChange={(e) =>
                      updateFxSection('motionBlur', { opacity: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 27. Star Glint */}
          <div className="rounded-lg border border-amber-400/30 bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Destellos Estelares</span>
              <input
                type="checkbox"
                checked={Boolean(fx.starGlint?.enabled)}
                onChange={(e) => updateFxSection('starGlint', { enabled: e.target.checked })}
              />
            </label>
            {fx.starGlint?.enabled && (
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[10px]">
                <label className="flex min-w-0 flex-col">
                  <span>Umbral: {Math.round(fx.starGlint.threshold * 100)}%</span>
                  <input
                    type="range"
                    min={30}
                    max={95}
                    value={Math.round(fx.starGlint.threshold * 100)}
                    onChange={(e) =>
                      updateFxSection('starGlint', { threshold: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Fuerza: {Math.round(fx.starGlint.intensity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.starGlint.intensity * 100)}
                    onChange={(e) =>
                      updateFxSection('starGlint', { intensity: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Tamaño: {fx.starGlint.size}px</span>
                  <input
                    type="range"
                    min={6}
                    max={28}
                    value={fx.starGlint.size}
                    onChange={(e) => updateFxSection('starGlint', { size: parseInt(e.target.value, 10) })}
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span>Brillo</span>
                  <input
                    type="color"
                    value={fx.starGlint.color}
                    onChange={(e) => updateFxSection('starGlint', { color: e.target.value })}
                    className="h-5 w-10 rounded"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 28. Prism Holo */}
          <div className="rounded-lg border border-fuchsia-500/30 bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Holograma Prismático</span>
              <input
                type="checkbox"
                checked={Boolean(fx.prismHolo?.enabled)}
                onChange={(e) => updateFxSection('prismHolo', { enabled: e.target.checked })}
              />
            </label>
            {fx.prismHolo?.enabled && (
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[10px]">
                <label className="flex min-w-0 flex-col">
                  <span>Intensidad: {Math.round(fx.prismHolo.intensity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.prismHolo.intensity * 100)}
                    onChange={(e) =>
                      updateFxSection('prismHolo', { intensity: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Ángulo: {fx.prismHolo.angle}°</span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={fx.prismHolo.angle}
                    onChange={(e) => updateFxSection('prismHolo', { angle: parseInt(e.target.value, 10) })}
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 29. Thermal Vision / IR */}
          <div className="rounded-lg border border-orange-500/30 bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Visión Térmica / IR</span>
              <input
                type="checkbox"
                checked={Boolean(fx.thermalVision?.enabled)}
                onChange={(e) => updateFxSection('thermalVision', { enabled: e.target.checked })}
              />
            </label>
            {fx.thermalVision?.enabled && (
              <div className="mt-2 flex flex-col gap-2 font-mono text-[10px]">
                <div className="grid grid-cols-2 gap-1">
                  {(['heat', 'night'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => updateFxSection('thermalVision', { mode: m })}
                      className={`rounded border px-2 py-1 text-[10px] font-bold ${
                        fx.thermalVision?.mode === m
                          ? 'border-orange-400 bg-orange-500/20 text-orange-200'
                          : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-gray-300'
                      }`}
                    >
                      {m === 'heat' ? 'Calor FLIR' : 'Nocturna IR'}
                    </button>
                  ))}
                </div>
                <label className="flex min-w-0 flex-col">
                  <span>Intensidad: {Math.round(fx.thermalVision.intensity * 100)}%</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(fx.thermalVision.intensity * 100)}
                    onChange={(e) =>
                      updateFxSection('thermalVision', { intensity: parseInt(e.target.value, 10) / 100 })
                    }
                    className="w-full min-w-0"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 30. Ink Shadow / Comic Hatch */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between text-xs font-bold text-white">
              <span>Sombra Cómic (Hatch)</span>
              <input
                type="checkbox"
                checked={Boolean(fx.inkShadow?.enabled)}
                onChange={(e) => updateFxSection('inkShadow', { enabled: e.target.checked })}
              />
            </label>
            {fx.inkShadow?.enabled && (
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[10px]">
                <label className="flex min-w-0 flex-col">
                  <span>Desplaz. X: {fx.inkShadow.offsetX}px</span>
                  <input
                    type="range"
                    min={-30}
                    max={30}
                    value={fx.inkShadow.offsetX}
                    onChange={(e) => updateFxSection('inkShadow', { offsetX: parseInt(e.target.value, 10) })}
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Desplaz. Y: {fx.inkShadow.offsetY}px</span>
                  <input
                    type="range"
                    min={-30}
                    max={30}
                    value={fx.inkShadow.offsetY}
                    onChange={(e) => updateFxSection('inkShadow', { offsetY: parseInt(e.target.value, 10) })}
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex min-w-0 flex-col">
                  <span>Rayado: {fx.inkShadow.spacing}px</span>
                  <input
                    type="range"
                    min={3}
                    max={10}
                    value={fx.inkShadow.spacing}
                    onChange={(e) => updateFxSection('inkShadow', { spacing: parseInt(e.target.value, 10) })}
                    className="w-full min-w-0"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span>Tinta</span>
                  <input
                    type="color"
                    value={fx.inkShadow.color}
                    onChange={(e) => updateFxSection('inkShadow', { color: e.target.value })}
                    className="h-5 w-10 rounded"
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 3: DESTRUCTIVE FILTERS & ADJUSTMENTS */}
      {subTab === 'filters' && (
        <div className="studio-scroll flex-1 overflow-y-auto pr-1 flex flex-col gap-2.5">
          {/* Quick Geometry / Tone */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onApplyQuickTransform('flipH')}
              className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1.5 text-[11px] font-semibold hover:bg-[var(--studio-hover)]"
            >
              Voltear H
            </button>
            <button
              type="button"
              onClick={() => onApplyQuickTransform('flipV')}
              className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1.5 text-[11px] font-semibold hover:bg-[var(--studio-hover)]"
            >
              Voltear V
            </button>
            <button
              type="button"
              onClick={() => onApplyQuickTransform('rot90')}
              className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1.5 text-[11px] font-semibold hover:bg-[var(--studio-hover)]"
            >
              Rotar 90°
            </button>
            <button
              type="button"
              onClick={() => onApplyQuickTransform('gray')}
              className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1.5 text-[11px] font-semibold hover:bg-[var(--studio-hover)]"
            >
              Grises
            </button>
            <button
              type="button"
              onClick={() => onApplyQuickTransform('invert')}
              className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1.5 text-[11px] font-semibold hover:bg-[var(--studio-hover)]"
            >
              Invertir
            </button>
            <button
              type="button"
              onClick={() => onApplyQuickTransform('sharpen')}
              className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-[var(--studio-hover)]"
            >
              Nitidez
            </button>
          </div>

          {/* Live Color Sliders */}
          <div className="flex flex-col gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5 text-[11px]">
            <div className="flex justify-between">
              <span>Brillo</span>
              <span className="font-mono text-[var(--studio-accent)]">{bright}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={200}
              value={bright}
              onChange={(e) => handleFilterSlider({ bright: parseInt(e.target.value, 10) })}
            />

            <div className="flex justify-between">
              <span>Contraste</span>
              <span className="font-mono text-[var(--studio-accent)]">{contrast}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={200}
              value={contrast}
              onChange={(e) => handleFilterSlider({ contrast: parseInt(e.target.value, 10) })}
            />

            <div className="flex justify-between">
              <span>Matiz (Hue)</span>
              <span className="font-mono text-[var(--studio-accent)]">{hue}°</span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              value={hue}
              onChange={(e) => handleFilterSlider({ hue: parseInt(e.target.value, 10) })}
            />

            <div className="flex justify-between">
              <span>Saturación</span>
              <span className="font-mono text-[var(--studio-accent)]">{sat}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={250}
              value={sat}
              onChange={(e) => handleFilterSlider({ sat: parseInt(e.target.value, 10) })}
            />

            <div className="flex justify-between">
              <span>Desenfoque</span>
              <span className="font-mono text-[var(--studio-accent)]">{blur}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={0.5}
              value={blur}
              onChange={(e) => handleFilterSlider({ blur: parseFloat(e.target.value) })}
            />

            <div className="mt-1 flex gap-2">
              <button
                type="button"
                onClick={resetFilterSliders}
                className="flex-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1.5 text-[11px] font-semibold"
              >
                Restablecer
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyLiveFilter();
                  setBright(100);
                  setContrast(100);
                  setHue(0);
                  setSat(100);
                  setBlur(0);
                }}
                className="flex-1 rounded-md bg-[var(--studio-accent)] py-1.5 text-[11px] font-bold text-[var(--studio-accent-fg)]"
              >
                Aplicar Ajustes
              </button>
            </div>
          </div>

          {/* Pro Filters */}
          <div className="flex flex-col gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span>Aberración Cromática ({chromaShift}px)</span>
              <button
                type="button"
                onClick={() => onApplySpecialFilter('chromatic', chromaShift)}
                className="rounded bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-bold text-[var(--studio-accent)] border border-[var(--studio-border)]"
              >
                Aplicar
              </button>
            </div>
            <input
              type="range"
              min={1}
              max={12}
              value={chromaShift}
              onChange={(e) => setChromaShift(parseInt(e.target.value, 10))}
            />

            <div className="flex items-center justify-between gap-2">
              <span>Pixelar ({pixelateSize}px)</span>
              <button
                type="button"
                onClick={() => onApplySpecialFilter('pixelate', pixelateSize)}
                className="rounded bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-bold text-[var(--studio-accent)] border border-[var(--studio-border)]"
              >
                Aplicar
              </button>
            </div>
            <input
              type="range"
              min={2}
              max={24}
              value={pixelateSize}
              onChange={(e) => setPixelateSize(parseInt(e.target.value, 10))}
            />

            <div className="flex items-center justify-between gap-2">
              <span>Posterizar ({posterLevels} niveles)</span>
              <button
                type="button"
                onClick={() => onApplySpecialFilter('posterize', posterLevels)}
                className="rounded bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-bold text-[var(--studio-accent)] border border-[var(--studio-border)]"
              >
                Aplicar
              </button>
            </div>
            <input
              type="range"
              min={2}
              max={16}
              value={posterLevels}
              onChange={(e) => setPosterLevels(parseInt(e.target.value, 10))}
            />

            <div className="flex items-center justify-between gap-2">
              <span>Ruido / Grain ({grainAmount})</span>
              <button
                type="button"
                onClick={() => onApplySpecialFilter('grain', grainAmount)}
                className="rounded bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-bold text-[var(--studio-accent)] border border-[var(--studio-border)]"
              >
                Aplicar
              </button>
            </div>
            <input
              type="range"
              min={4}
              max={60}
              value={grainAmount}
              onChange={(e) => setGrainAmount(parseInt(e.target.value, 10))}
            />

            <div className="my-1 h-px bg-[var(--studio-border)]" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
              Normal / HD
            </span>

            <div className="flex items-center justify-between gap-2">
              <span>Viñeta ({vignetteStrength}%)</span>
              <button
                type="button"
                data-testid="btn-filter-vignette"
                onClick={() => onApplySpecialFilter('vignette', vignetteStrength)}
                className="rounded bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-bold text-[var(--studio-accent)] border border-[var(--studio-border)]"
              >
                Aplicar
              </button>
            </div>
            <input
              type="range"
              min={10}
              max={95}
              value={vignetteStrength}
              onChange={(e) => setVignetteStrength(parseInt(e.target.value, 10))}
            />

            <div className="flex items-center justify-between gap-2">
              <span>Duotono ({duotoneAmount}%)</span>
              <button
                type="button"
                data-testid="btn-filter-duotone"
                onClick={() => onApplySpecialFilter('duotone', duotoneAmount)}
                className="rounded bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-bold text-[var(--studio-accent)] border border-[var(--studio-border)]"
              >
                Aplicar
              </button>
            </div>
            <input
              type="range"
              min={15}
              max={100}
              value={duotoneAmount}
              onChange={(e) => setDuotoneAmount(parseInt(e.target.value, 10))}
            />

            <div className="my-1 h-px bg-[var(--studio-border)]" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              Pixel Art
            </span>

            <div className="flex items-center justify-between gap-2">
              <span>Limpiar Huérfanos (1px)</span>
              <button
                type="button"
                data-testid="btn-filter-despeckle"
                onClick={() => onApplySpecialFilter('despeckle', 16)}
                className="rounded bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-bold text-emerald-300 border border-[var(--studio-border)]"
              >
                Limpiar
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span>Cuantizar Paleta ({quantizeColors})</span>
              <button
                type="button"
                data-testid="btn-filter-quantize"
                onClick={() => onApplySpecialFilter('quantize', quantizeColors)}
                className="rounded bg-[var(--studio-surface)] px-2 py-1 text-[10px] font-bold text-emerald-300 border border-[var(--studio-border)]"
              >
                Aplicar
              </button>
            </div>
            <input
              type="range"
              min={2}
              max={24}
              value={quantizeColors}
              onChange={(e) => setQuantizeColors(parseInt(e.target.value, 10))}
            />
          </div>
        </div>
      )}
    </div>
  );
};
