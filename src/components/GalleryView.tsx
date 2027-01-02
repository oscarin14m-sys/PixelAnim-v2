import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Check,
  ChevronDown,
  Clapperboard,
  Copy,
  Download,
  FileJson,
  Filter,
  Globe,
  Grid3X3,
  ImagePlus,
  LayoutGrid,
  Menu,
  Palette,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import appLogo from '../assets/app-logo.png';
import { Project } from '../types/studio';
import { formatDimensionsPair } from '../utils/canvasScale';
import { useDeviceMode } from '../utils/deviceContext';
import { AppLanguage, LANGUAGES, translate, useI18n } from '../utils/i18n';
import { InterfaceModeButton } from './InterfaceModeButton';
import { PWAInstallMenuItem } from './PWAInstallControls';
import { CheckUpdateMenuItem } from './UpdateNotice';
import { AvailableUpdateInfo, UpdateCheckResult } from '../utils/appVersion';
import { getPaperSheetMeta } from '../utils/paperStyles';

export type NewProjectSection = 'pixel' | 'hd' | 'keyframe' | 'model3d';

interface GalleryViewProps {
  projects: Project[];
  onOpenProject: (index: number) => void;
  onDuplicateProject: (index: number) => void;
  onDeleteProject: (index: number) => void;
  onOpenNewCanvas: (section?: NewProjectSection) => void;
  onOpenThemeModal: () => void;
  onImportImage: (file: File) => void;
  onImportJson: (file: File) => void;
  onExportFullBackupZip?: () => void;
  onShowToast?: (msg: string) => void;
  updateInfo?: AvailableUpdateInfo | null;
  checkingUpdate?: boolean;
  onCheckUpdates?: () => Promise<UpdateCheckResult>;
}

type GallerySectionFilter = 'all' | 'pixel' | 'hd' | 'keyframe' | 'model3d' | 'animation';
type GallerySortOrder = 'recent' | 'name' | 'size';
type OpenMenu = 'create' | 'filter' | 'options' | null;

export const GalleryView: React.FC<GalleryViewProps> = ({
  projects,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onOpenNewCanvas,
  onOpenThemeModal,
  onImportImage,
  onImportJson,
  onExportFullBackupZip,
  onShowToast,
  updateInfo,
  checkingUpdate,
  onCheckUpdates,
}) => {
  const { lang, setLang, t } = useI18n();
  const { isMobileUI } = useDeviceMode();
  const [filter, setFilter] = useState<GallerySectionFilter>('all');
  const [sortBy, setSortBy] = useState<GallerySortOrder>('recent');
  const [search, setSearch] = useState('');
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openMenu]);

  const counts = useMemo(() => {
    let pixel = 0;
    let hd = 0;
    let keyframe = 0;
    let model3d = 0;
    let animation = 0;
    for (const p of projects) {
      if (p.type === 'model3d') {
        model3d++;
      } else if (p.type === 'keyframe') {
        keyframe++;
      } else if (p.renderMode === 'pixel') {
        pixel++;
      } else {
        hd++;
      }
      if (p.type === 'animation' || p.type === 'keyframe' || p.frames.length > 1) animation++;
    }
    return { pixel, hd, keyframe, model3d, animation };
  }, [projects]);

  const filtered = useMemo(() => {
    let q = search.trim();
    let bgFilter: string | null = null;
    const match = q.match(/fondo\s*:\s*(blanco|negro|transparente|gris)/i);
    if (match) {
      bgFilter = match[1].toLowerCase();
      q = q.replace(match[0], '').trim();
    }
    const query = q.toLowerCase();

    const list = projects
      .map((p, idx) => ({ p, idx }))
      .filter(({ p }) => {
        const isAnim = p.type === 'animation' || p.type === 'keyframe' || p.frames.length > 1;
        if (filter === 'pixel' && (p.renderMode !== 'pixel' || p.type === 'keyframe' || p.type === 'model3d')) return false;
        if (filter === 'hd' && (p.renderMode === 'pixel' || p.type === 'keyframe' || p.type === 'model3d')) return false;
        if (filter === 'keyframe' && p.type !== 'keyframe') return false;
        if (filter === 'model3d' && p.type !== 'model3d') return false;
        if (filter === 'animation' && !isAnim) return false;
        if (query && !p.name.toLowerCase().includes(query)) return false;
        if (bgFilter) {
          const tBg = p.background.type;
          const c = (p.background.color || '').toLowerCase();
          if (bgFilter === 'transparente' && tBg !== 'transparent') return false;
          if (bgFilter === 'blanco' && !(tBg === 'solid' && c === '#ffffff')) return false;
          if (bgFilter === 'negro' && !(tBg === 'solid' && c === '#000000')) return false;
          if (bgFilter === 'gris' && !(tBg === 'solid' && c === '#808080')) return false;
        }
        return true;
      });

    if (sortBy === 'name') {
      list.sort((a, b) => a.p.name.localeCompare(b.p.name, 'es'));
    } else if (sortBy === 'size') {
      list.sort((a, b) => b.p.origW * b.p.origH - a.p.origW * a.p.origH);
    } else {
      list.sort((a, b) => (b.p.updatedAt || 0) - (a.p.updatedAt || 0));
    }
    return list;
  }, [projects, filter, search, sortBy]);

  const filterItems: {
    id: GallerySectionFilter;
    label: string;
    count: number;
    icon: React.ReactNode;
    accent: string;
  }[] = [
    {
      id: 'all',
      label: t('gallery.filterAll'),
      count: projects.length,
      icon: <LayoutGrid className="h-4 w-4" />,
      accent: 'text-[var(--studio-text)]',
    },
    {
      id: 'pixel',
      label: t('gallery.filterPixel'),
      count: counts.pixel,
      icon: <Grid3X3 className="h-4 w-4 text-emerald-400" />,
      accent: 'text-emerald-300',
    },
    {
      id: 'hd',
      label: t('gallery.filterNormal'),
      count: counts.hd,
      icon: <Sparkles className="h-4 w-4 text-[var(--studio-accent)]" />,
      accent: 'text-sky-300',
    },
    {
      id: 'keyframe',
      label: t('gallery.filterKeyframe'),
      count: counts.keyframe,
      icon: <Clapperboard className="h-4 w-4 text-amber-400" />,
      accent: 'text-amber-300',
    },
    {
      id: 'model3d',
      label: t('gallery.filter3d'),
      count: counts.model3d,
      icon: <Box className="h-4 w-4 text-violet-400" />,
      accent: 'text-violet-300',
    },
    {
      id: 'animation',
      label: t('gallery.filterAnim'),
      count: counts.animation,
      icon: <Sparkles className="h-4 w-4 text-purple-400" />,
      accent: 'text-purple-300',
    },
  ];

  const activeFilterItem = filterItems.find((f) => f.id === filter) || filterItems[0];

  const createMenuItems = (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        data-testid="menu-create-pixel"
        onClick={() => {
          setOpenMenu(null);
          onOpenNewCanvas('pixel');
        }}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-[var(--studio-hover)]"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
          <Grid3X3 className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-bold text-[var(--studio-text)]">{t('gallery.heroPixel')}</div>
          <div className="truncate text-[10px] text-[var(--studio-muted)]">{t('gallery.heroPixelSub')}</div>
        </div>
      </button>

      <button
        type="button"
        data-testid="menu-create-hd"
        onClick={() => {
          setOpenMenu(null);
          onOpenNewCanvas('hd');
        }}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-[var(--studio-hover)]"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--studio-accent)]/15 text-[var(--studio-accent)]">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-bold text-[var(--studio-text)]">{t('gallery.heroNormal')}</div>
          <div className="truncate text-[10px] text-[var(--studio-muted)]">{t('gallery.heroNormalSub')}</div>
        </div>
      </button>

      <button
        type="button"
        data-testid="menu-create-keyframe"
        onClick={() => {
          setOpenMenu(null);
          onOpenNewCanvas('keyframe');
        }}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-[var(--studio-hover)]"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
          <Clapperboard className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-bold text-[var(--studio-text)]">{t('gallery.heroKeyframe')}</div>
          <div className="truncate text-[10px] text-[var(--studio-muted)]">{t('gallery.heroKeyframeSub')}</div>
        </div>
      </button>

      <button
        type="button"
        data-testid="menu-create-3d"
        onClick={() => {
          setOpenMenu(null);
          onOpenNewCanvas('model3d');
        }}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-[var(--studio-hover)]"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-400">
          <Box className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-bold text-[var(--studio-text)]">{t('gallery.hero3d')}</div>
          <div className="truncate text-[10px] text-[var(--studio-muted)]">{t('gallery.hero3dSub')}</div>
        </div>
      </button>
    </div>
  );

  const hasActiveFilters = filter !== 'all' || search.trim().length > 0;

  return (
    <div className="relative flex h-full w-full flex-col bg-[var(--studio-bg)]">
      {/* Hidden shared file inputs so menus close smoothly while triggering file pickers */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onImportImage(file);
        }}
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onImportJson(file);
        }}
      />

      {/* Click-outside backdrop for open dropdown menus */}
      {openMenu && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => setOpenMenu(null)}
          aria-hidden="true"
        />
      )}

      {/* Simplified Single-Row Top Header */}
      <header
        className={`relative z-40 flex shrink-0 items-center justify-between gap-2.5 border-b border-[var(--studio-border)] bg-[var(--studio-panel)]/95 backdrop-blur-xl ${
          isMobileUI ? 'px-3 py-2.5' : 'px-4 py-3 sm:px-6'
        }`}
      >
        {/* Zone 1: Brand */}
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0 min-w-0">
          <img
            src={appLogo}
            alt="PixelAnim Studio"
            className="h-8 w-8 shrink-0 rounded-xl object-cover ring-1 ring-white/15"
          />
          <div className="flex items-baseline gap-2 min-w-0">
            <span className={`truncate font-bold tracking-tight text-[var(--studio-text)] ${isMobileUI ? 'text-sm' : 'text-sm sm:text-base'}`}>
              {isMobileUI ? (
                'PixelAnim'
              ) : (
                <>
                  <span className="sm:hidden">PixelAnim</span>
                  <span className="hidden sm:inline">PixelAnim Studio</span>
                </>
              )}
            </span>
            <span className="font-mono text-[11px] font-medium text-[var(--studio-muted)] tabular-nums">
              v0.83
            </span>
          </div>
        </div>

        {/* Zone 2 & 3: Grouped Action Menus */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Combined Filter Dropdown (Desktop) */}
          {!isMobileUI && (
            <div className="relative">
              <button
                type="button"
                data-testid="btn-gallery-filter-menu"
                aria-expanded={openMenu === 'filter'}
                onClick={() => setOpenMenu(openMenu === 'filter' ? null : 'filter')}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition whitespace-nowrap ${
                  filter !== 'all'
                    ? 'border-[var(--studio-accent)]/70 bg-[var(--studio-surface)] text-[var(--studio-text)]'
                    : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-text)] hover:border-[var(--studio-accent)]/50'
                }`}
              >
                <Filter className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
                <span>{activeFilterItem.label}</span>
                <span className="font-mono text-[10px] text-[var(--studio-muted)]">({activeFilterItem.count})</span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--studio-muted)]" />
              </button>

              {openMenu === 'filter' && (
                <div
                  role="menu"
                  className="absolute right-0 top-11 z-50 w-56 rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-1.5 shadow-2xl backdrop-blur-xl"
                >
                  {filterItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      data-testid={`menu-filter-${item.id}`}
                      onClick={() => {
                        setFilter(item.id);
                        setOpenMenu(null);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        filter === item.id
                          ? 'bg-[var(--studio-selected-bg)] text-[var(--studio-text)]'
                          : 'text-[var(--studio-muted)] hover:bg-[var(--studio-hover)] hover:text-[var(--studio-text)]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {item.icon}
                        <span>{item.label}</span>
                      </span>
                      <span className="flex items-center gap-1.5 font-mono text-[10px]">
                        <span>{item.count}</span>
                        {filter === item.id && <Check className="h-3.5 w-3.5 text-[var(--studio-accent)]" />}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Theme Quick Access Button */}
          <button
            type="button"
            onClick={onOpenThemeModal}
            aria-label={t('nav.theme')}
            className="flex items-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-2 text-xs font-semibold text-[var(--studio-text)] transition hover:border-[var(--studio-accent)]/60 whitespace-nowrap shrink-0"
          >
            <Palette className="h-3.5 w-3.5 text-[var(--studio-accent)]" />
            {!isMobileUI && <span className="hidden sm:inline">{t('nav.theme')}</span>}
          </button>

          {/* Combined Options / Import / Language / Interface Menu */}
          <div className="relative">
            <button
              type="button"
              data-testid="btn-gallery-options-menu"
              aria-label="Menú de opciones"
              aria-expanded={openMenu === 'options'}
              onClick={() => setOpenMenu(openMenu === 'options' ? null : 'options')}
              className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
                openMenu === 'options'
                  ? 'border-[var(--studio-accent)] bg-[var(--studio-selected-bg)] text-[var(--studio-text)]'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-text)] hover:border-[var(--studio-accent)]/60'
              }`}
            >
              <Menu className="h-3.5 w-3.5" />
              {!isMobileUI && <span className="hidden sm:inline">Menú</span>}
              {updateInfo && (
                <span
                  aria-label="Actualización pendiente"
                  className="h-2 w-2 rounded-full bg-[var(--studio-accent)]"
                />
              )}
            </button>

            {openMenu === 'options' && (
              <div
                role="menu"
                className="absolute right-0 top-11 z-50 flex w-64 flex-col gap-1.5 rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-2 shadow-2xl backdrop-blur-xl"
              >
                <div className="px-2 pt-1 text-[10px] font-bold uppercase tracking-wider text-[var(--studio-muted)]">
                  Importar
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenu(null);
                    imageInputRef.current?.click();
                  }}
                  className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-[var(--studio-text)] transition hover:bg-[var(--studio-hover)]"
                >
                  <ImagePlus className="h-4 w-4 text-[var(--studio-accent)]" />
                  <span>{t('nav.importImage')}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenu(null);
                    jsonInputRef.current?.click();
                  }}
                  className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-[var(--studio-text)] transition hover:bg-[var(--studio-hover)]"
                >
                  <FileJson className="h-4 w-4 text-amber-400" />
                  <span>{t('nav.importJson')}</span>
                </button>
                {onExportFullBackupZip && (
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="btn-gallery-backup-zip"
                    onClick={() => {
                      setOpenMenu(null);
                      onExportFullBackupZip();
                    }}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-[var(--studio-hover)]"
                  >
                    <Download className="h-4 w-4" />
                    <span>Respaldo completo .ZIP</span>
                  </button>
                )}
                <PWAInstallMenuItem
                  onAfterAction={() => setOpenMenu(null)}
                  onShowToast={onShowToast}
                />
                {onCheckUpdates && (
                  <CheckUpdateMenuItem
                    checking={Boolean(checkingUpdate)}
                    hasUpdate={Boolean(updateInfo)}
                    latestVersion={updateInfo?.version}
                    onCheckNow={onCheckUpdates}
                    onAfterAction={() => setOpenMenu(null)}
                    onShowToast={onShowToast}
                  />
                )}

                <div className="my-1 border-t border-[var(--studio-border)]" />

                <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-[var(--studio-muted)]">
                  {t('nav.language')}
                </div>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-2 text-xs font-bold text-[var(--studio-text)]">
                  <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--studio-accent)]" />
                  <select
                    value={lang}
                    onChange={(e) => {
                      const next = e.target.value as AppLanguage;
                      setLang(next);
                      if (onShowToast) onShowToast(translate(next, 'toast.langChanged'));
                    }}
                    aria-label={t('nav.language')}
                    data-testid="language-selector"
                    className="w-full min-w-0 cursor-pointer bg-transparent text-[11px] font-bold text-[var(--studio-text)] outline-none"
                  >
                    {LANGUAGES.map((l) => (
                      <option
                        key={l.code}
                        value={l.code}
                        className="bg-[var(--studio-panel)] text-[var(--studio-text)]"
                      >
                        {l.short} · {l.nativeName}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex items-center justify-between gap-2 pt-1 px-1">
                  <span className="text-[11px] font-semibold text-[var(--studio-muted)]">{t('interface.label')}</span>
                  <InterfaceModeButton onShowToast={onShowToast} compact={false} />
                </div>
              </div>
            )}
          </div>

          {/* Combined Create Menu (Pixel Art, Normal HD, Keyframes in ONE button) */}
          {!isMobileUI && (
            <div className="relative">
              <button
                type="button"
                data-testid="btn-gallery-create-menu"
                aria-expanded={openMenu === 'create'}
                onClick={() => setOpenMenu(openMenu === 'create' ? null : 'create')}
                className="flex items-center gap-1.5 rounded-xl bg-[var(--studio-accent)] px-3.5 py-2 text-xs font-bold text-[var(--studio-accent-fg)] shadow-sm transition hover:brightness-110 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Crear</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-80" />
              </button>

              {openMenu === 'create' && (
                <div
                  role="menu"
                  className="absolute right-0 top-11 z-50 w-64 rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-1.5 shadow-2xl backdrop-blur-xl"
                >
                  {createMenuItems}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Airy Single-Row Search & Sort Bar */}
      <div
        className={`mx-auto flex w-full max-w-[1440px] shrink-0 items-center gap-2 ${
          isMobileUI ? 'px-3 py-2.5' : 'px-4 py-3 sm:px-6'
        }`}
      >
        <div className="relative flex-1 min-w-0 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--studio-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('gallery.search')}
            aria-label={t('gallery.search')}
            className="w-full rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)] py-2 pl-9 pr-8 text-xs text-[var(--studio-text)] placeholder-[var(--studio-muted)] outline-none transition focus:border-[var(--studio-accent)]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-[var(--studio-muted)] hover:text-[var(--studio-text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as GallerySortOrder)}
          aria-label={t('sort.label')}
          className="shrink-0 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)] px-2.5 py-2 text-xs font-medium text-[var(--studio-text)] outline-none focus:border-[var(--studio-accent)]"
        >
          <option value="recent">{t('sort.recent')}</option>
          <option value="name">{t('sort.name')}</option>
          <option value="size">{t('sort.size')}</option>
        </select>

        {!isMobileUI && (
          <span className="ml-auto hidden sm:inline-flex items-center gap-2 font-mono text-[11px] text-[var(--studio-muted)]">
            {filtered.length} / {projects.length}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setSearch('');
                }}
                className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-0.5 font-sans text-[10px] font-semibold text-[var(--studio-text)] hover:border-[var(--studio-accent)]"
              >
                Limpiar
              </button>
            )}
          </span>
        )}
      </div>

      {/* Gallery Artwork Grid */}
      <main className={`studio-scroll flex-1 overflow-y-auto px-3 sm:px-4 md:px-6 ${isMobileUI ? 'pb-4' : 'pb-8'}`}>
        <div className="mx-auto max-w-[1440px]">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-8 sm:p-12 text-center">
              <p className="text-sm font-semibold text-[var(--studio-text)]">{t('gallery.emptyTitle')}</p>
              <p className="mt-1 text-xs text-[var(--studio-muted)]">{t('gallery.emptySub')}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilter('all');
                      setSearch('');
                    }}
                    className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-4 py-2 text-xs font-bold text-[var(--studio-text)] hover:border-[var(--studio-accent)]"
                  >
                    Limpiar filtros
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenNewCanvas('pixel')}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950"
                >
                  <Grid3X3 className="h-4 w-4" />
                  {t('gallery.createPixel')}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenNewCanvas('hd')}
                  className="flex items-center gap-1.5 rounded-xl bg-[var(--studio-accent)] px-4 py-2 text-xs font-bold text-[var(--studio-accent-fg)]"
                >
                  <Plus className="h-4 w-4" />
                  {t('gallery.createNormal')}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenNewCanvas('keyframe')}
                  className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950"
                >
                  <Clapperboard className="h-4 w-4" />
                  {t('gallery.createKf')}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenNewCanvas('model3d')}
                  className="flex items-center gap-1.5 rounded-xl bg-violet-500 px-4 py-2 text-xs font-bold text-white"
                >
                  <Box className="h-4 w-4" />
                  {t('gallery.create3d')}
                </button>
              </div>
            </div>
          ) : (
            <div
              className={`grid ${
                isMobileUI ? 'grid-cols-2 gap-3' : 'grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4 xl:gap-5'
              }`}
            >
              {filtered.map(({ p, idx }) => {
                const is3d = p.type === 'model3d';
                const isKf = p.type === 'keyframe';
                const isAnim = p.type === 'animation' || p.frames.length > 1;
                const bgStyle: React.CSSProperties =
                  p.background.type === 'transparent'
                    ? {}
                    : p.background.type === 'gradient'
                      ? {
                          background: `linear-gradient(${p.background.angle || 135}deg, ${p.background.color}, ${p.background.color2})`,
                        }
                      : p.background.type === 'paper'
                        ? {
                            background: getPaperSheetMeta(p.background.paperStyle).previewBg,
                            backgroundColor: p.background.color,
                          }
                        : { backgroundColor: p.background.color };

                return (
                  <article
                    key={p.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)] transition hover:border-[var(--studio-accent)]/70"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProject(idx)}
                      aria-label={`Abrir obra ${p.name}`}
                      className={`relative aspect-square w-full overflow-hidden flex items-center justify-center ${
                        p.background.type === 'transparent' ? 'checker-bg' : ''
                      }`}
                      style={bgStyle}
                    >
                      <span
                        className={`pointer-events-none absolute left-2 top-2 z-10 rounded-md px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide backdrop-blur-md shadow ${
                          is3d
                            ? 'bg-violet-500/90 text-white'
                            : isKf
                              ? 'bg-amber-500/85 text-slate-950'
                              : p.renderMode === 'pixel'
                                ? 'bg-emerald-500/85 text-slate-950'
                                : 'bg-sky-500/85 text-slate-950'
                        }`}
                      >
                        {is3d
                          ? '3D · Libre'
                          : isKf
                            ? `KF · ${p.keyframeDurationSec || 4}s`
                            : p.renderMode === 'pixel'
                              ? 'Pixel'
                              : 'HD'}
                      </span>
                      {p.thumbnail ? (
                        <img
                          src={p.thumbnail}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain transition duration-200 group-hover:scale-[1.03]"
                          style={{
                            imageRendering: !is3d && p.renderMode === 'pixel' ? 'pixelated' : 'auto',
                          }}
                        />
                      ) : (
                        <span className="text-xs text-[var(--studio-muted)]">
                          {t('gallery.emptyCanvas')}
                        </span>
                      )}
                    </button>

                    <div
                      className={`flex items-center justify-between gap-2 border-t border-[var(--studio-border)] ${
                        isMobileUI ? 'px-3 py-2.5' : 'px-3.5 py-3'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onOpenProject(idx)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <h3
                          className={`truncate font-semibold text-[var(--studio-text)] group-hover:text-[var(--studio-accent)] transition ${
                            isMobileUI ? 'text-xs' : 'text-sm'
                          }`}
                        >
                          {p.name}
                        </h3>
                        <p className="mt-1 truncate font-mono text-[10px] sm:text-[11px] text-[var(--studio-muted)] tabular-nums">
                          {is3d ? (
                            <span className="text-violet-300/95">
                              Escenario 3D · {p.scene3d?.layers?.length || 3} capas · {p.scene3d?.strokes?.length || 0} trazos
                            </span>
                          ) : (
                            <>
                              {formatDimensionsPair(p.origW, p.origH)} ·{' '}
                              {isKf ? (
                                <span className="text-amber-300/90">
                                  {p.keyframeDurationSec || 4}s @ {p.keyframeFps || 30}fps
                                </span>
                              ) : (
                                <span className={p.renderMode === 'pixel' ? 'text-emerald-400/90' : 'text-sky-300/90'}>
                                  {p.renderMode === 'pixel' ? 'Pixel' : 'HD'}
                                </span>
                              )}
                              {!isKf && isAnim ? ` · ${p.frames.length}f` : ''}
                              {!isMobileUI && (
                                <span className="hidden sm:inline">
                                  {' '}
                                  · {p.layers.length} {t('gallery.layers')}
                                </span>
                              )}
                            </>
                          )}
                        </p>
                      </button>

                      <div className="flex items-center gap-1 shrink-0 sm:opacity-65 sm:group-hover:opacity-100 transition">
                        <button
                          type="button"
                          onClick={() => onDuplicateProject(idx)}
                          aria-label={`${t('gallery.duplicate')} ${p.name}`}
                          title={t('gallery.duplicate')}
                          className="rounded-lg p-1.5 text-[var(--studio-muted)] transition hover:bg-[var(--studio-hover)] hover:text-[var(--studio-text)]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProject(idx)}
                          aria-label={`${t('gallery.delete')} ${p.name}`}
                          title={t('gallery.delete')}
                          className="rounded-lg p-1.5 text-red-400/80 transition hover:bg-red-500/15 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Simplified Mobile Bottom Bar with Grouped Create & Filter Menus */}
      {isMobileUI && (
        <div className="relative z-40 shrink-0">
          {openMenu === 'create' && (
            <div
              role="menu"
              className="absolute bottom-full left-3 right-3 mb-2 rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-2 shadow-2xl backdrop-blur-xl"
            >
              {createMenuItems}
            </div>
          )}
          {openMenu === 'filter' && (
            <div
              role="menu"
              className="absolute bottom-full left-3 right-3 mb-2 rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-1.5 shadow-2xl backdrop-blur-xl"
            >
              {filterItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setFilter(item.id);
                    setOpenMenu(null);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    filter === item.id
                      ? 'bg-[var(--studio-selected-bg)] text-[var(--studio-text)]'
                      : 'text-[var(--studio-muted)] hover:bg-[var(--studio-hover)]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  <span className="font-mono text-[10px]">{item.count}</span>
                </button>
              ))}
            </div>
          )}

          <nav
            aria-label="Navegación móvil de galería"
            className="grid grid-cols-3 items-center gap-2 border-t border-[var(--studio-border)] bg-[var(--studio-panel)]/95 px-3 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur-xl"
          >
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'filter' ? null : 'filter')}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold transition ${
                filter !== 'all' || openMenu === 'filter'
                  ? 'border-[var(--studio-accent)] bg-[var(--studio-selected-bg)] text-[var(--studio-text)]'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
              }`}
            >
              <Filter className="h-4 w-4" />
              <span className="truncate">{activeFilterItem.label}</span>
            </button>

            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'create' ? null : 'create')}
              aria-label="Crear nueva obra"
              className="flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--studio-accent)] py-2.5 text-xs font-extrabold text-[var(--studio-accent-fg)] shadow-lg transition active:scale-95"
            >
              <Plus className="h-4 w-4" />
              <span>Crear</span>
            </button>

            <button
              type="button"
              onClick={onOpenThemeModal}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] py-2.5 text-xs font-bold text-[var(--studio-text)]"
            >
              <Palette className="h-4 w-4 text-[var(--studio-accent)]" />
              <span>{t('nav.theme')}</span>
            </button>
          </nav>
        </div>
      )}
    </div>
  );
};
