import { getThemePresetById, themePresetToConfig } from '../data/themes';
import { getPaperSheetMeta } from './paperStyles';
import {
  createDefaultScene3DConfig,
  createParallaxDemoScene3DConfig,
} from './scene3DData';
import {
  BackgroundConfig,
  BgOptions,
  Layer,
  Project,
  ThemeConfig,
  createDefaultLayerEffects,
} from '../types/studio';

const STORAGE_PROJECTS = 'pixelanim_projects_v050';
const STORAGE_PROJECTS_LEGACY = [
  'pixelanim_projects_v040',
  'pixelanim_projects_v035',
  'pixelanim_projects_v033',
  'pixelanim_projects_v032',
];
const STORAGE_THEME = 'pixelanim_theme_v050';
const STORAGE_RECENT = 'pixelanim_recent_v050';
const STORAGE_CUSTOM_PALETTE = 'pixelanim_custom_palette_v050';
const STORAGE_FAV_BRUSHES = 'pixelanim_fav_brushes_v050';

export function defaultBackground(): BackgroundConfig {
  return {
    type: 'transparent',
    color: '#ffffff',
    color2: '#4a90d9',
    angle: 135,
    presetId: 'transparent',
  };
}

export function defaultBgOptions(): BgOptions {
  return {
    showInCanvas: true,
    includeInExport: true,
  };
}

export function ensureProjectIntegrity(p: Project): Project {
  const background = p.background || defaultBackground();
  const bgOptions = p.bgOptions || defaultBgOptions();
  const layers: Layer[] =
    Array.isArray(p.layers) && p.layers.length > 0
      ? p.layers.map((l) => ({
          ...l,
          locked: l.locked ?? false,
          allowDraw: l.allowDraw ?? true,
          alphaLock: l.alphaLock ?? false,
          clipped: l.clipped ?? false,
          blend: l.blend || 'source-over',
          isGroup: l.isGroup ?? false,
          collapsed: l.collapsed ?? false,
          groupId: l.groupId ?? null,
          parentLayerId: l.parentLayerId ?? null,
          pivotX: typeof l.pivotX === 'number' ? l.pivotX : 0.5,
          pivotY: typeof l.pivotY === 'number' ? l.pivotY : 0.5,
          linkMasterId: l.linkMasterId ?? null,
          linkOffsetX: typeof l.linkOffsetX === 'number' ? l.linkOffsetX : 0,
          linkOffsetY: typeof l.linkOffsetY === 'number' ? l.linkOffsetY : 0,
          particleEmitter: l.particleEmitter ?? null,
          effects: {
            ...createDefaultLayerEffects(),
            ...(l.effects || {}),
          },
        }))
      : [
          {
            id: 'l_' + Date.now(),
            name: 'Capa 1',
            visible: true,
            opacity: 1,
            blend: 'source-over',
            locked: false,
            allowDraw: true,
            alphaLock: false,
            clipped: false,
            effects: createDefaultLayerEffects(),
          },
        ];

  const frames =
    Array.isArray(p.frames) && p.frames.length > 0
      ? p.frames.map((f) => ({
          ...f,
          duration: f.duration && f.duration >= 1 ? f.duration : 1,
          layerData: f.layerData || {},
        }))
      : [{ id: 'f_' + Date.now(), duration: 1, layerData: {} }];

  return {
    ...p,
    background,
    bgOptions,
    layers,
    frames,
    keyframeDurationSec:
      typeof p.keyframeDurationSec === 'number' && p.keyframeDurationSec >= 0.5
        ? p.keyframeDurationSec
        : 4,
    keyframeFps: typeof p.keyframeFps === 'number' && p.keyframeFps >= 1 ? p.keyframeFps : 30,
    keyframeTracks: p.keyframeTracks || {},
    scene3d: p.type === 'model3d' ? createDefaultScene3DConfig(p.scene3d) : p.scene3d,
  };
}

export function createSampleIllustration(): Project {
  const w = 128;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const sun = ctx.createRadialGradient(86, 40, 4, 86, 40, 50);
  sun.addColorStop(0, '#fef08a');
  sun.addColorStop(0.35, '#4a90d9');
  sun.addColorStop(1, 'rgba(74,144,217,0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(86, 40, 50, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0b0f17';
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(0, 86);
  ctx.lineTo(42, 60);
  ctx.lineTo(76, 92);
  ctx.lineTo(110, 66);
  ctx.lineTo(128, 84);
  ctx.lineTo(128, 128);
  ctx.fill();

  const dataUrl = c.toDataURL('image/png');
  const lId = 'l_sample_hd';
  return {
    id: 'sample_hd_1',
    name: 'Estudio de Luz HD',
    type: 'illustration',
    renderMode: 'hd',
    origW: 1080,
    origH: 1080,
    width: w,
    height: h,
    background: {
      type: 'gradient',
      color: '#0f172a',
      color2: '#1e293b',
      angle: 135,
      presetId: 'night',
    },
    bgOptions: defaultBgOptions(),
    layers: [
      {
        id: lId,
        name: 'Iluminación',
        visible: true,
        opacity: 1,
        blend: 'source-over',
        locked: false,
        alphaLock: false,
        clipped: false,
        effects: createDefaultLayerEffects(),
      },
    ],
    frames: [{ id: 'f1', duration: 1, layerData: { [lId]: dataUrl } }],
    thumbnail: dataUrl,
    updatedAt: Date.now(),
  };
}

export function createSampleAnimation(): Project {
  const w = 32;
  const h = 32;
  const lId = 'l_sample_slime';
  const offsets = [0, -3, -5, -2];
  const frames = offsets.map((dy, idx) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.ellipse(16, 22 + dy, 9 - dy * 0.35, 7 + dy * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(12, 20 + dy, 2, 2);
    ctx.fillRect(18, 20 + dy, 2, 2);
    ctx.fillStyle = '#a7f3d0';
    ctx.fillRect(11, 17 + dy, 3, 2);
    return {
      id: 'sf_' + idx,
      duration: 1,
      layerData: { [lId]: c.toDataURL('image/png') },
    };
  });

  const fx = createDefaultLayerEffects();
  fx.stroke = { enabled: true, color: '#064e3b', width: 1, opacity: 1 };

  return {
    id: 'sample_anim_1',
    name: 'Slime Saltarín 4 Frames',
    type: 'animation',
    renderMode: 'pixel',
    origW: 32,
    origH: 32,
    width: w,
    height: h,
    background: defaultBackground(),
    bgOptions: defaultBgOptions(),
    layers: [
      {
        id: lId,
        name: 'Slime (con Contorno FX)',
        visible: true,
        opacity: 1,
        blend: 'source-over',
        locked: false,
        alphaLock: false,
        clipped: false,
        effects: fx,
      },
    ],
    frames,
    thumbnail: frames[0].layerData[lId],
    updatedAt: Date.now(),
  };
}

export function createSampleKeyframeProject(): Project {
  const w = 640;
  const h = 360;

  // Layer 1: Planet ring/orb
  const planetCv = document.createElement('canvas');
  planetCv.width = w;
  planetCv.height = h;
  const px = planetCv.getContext('2d')!;
  const pg = px.createRadialGradient(300, 165, 10, 320, 180, 62);
  pg.addColorStop(0, '#fde68a');
  pg.addColorStop(0.55, '#f59e0b');
  pg.addColorStop(1, '#b45309');
  px.fillStyle = pg;
  px.beginPath();
  px.arc(320, 180, 56, 0, Math.PI * 2);
  px.fill();

  px.strokeStyle = 'rgba(147,197,253,0.8)';
  px.lineWidth = 6;
  px.beginPath();
  px.ellipse(320, 180, 96, 22, -0.22, 0, Math.PI * 2);
  px.stroke();

  // Layer 2: Comet / Capsule
  const cometCv = document.createElement('canvas');
  cometCv.width = w;
  cometCv.height = h;
  const cx = cometCv.getContext('2d')!;
  const tg = cx.createLinearGradient(250, 180, 328, 180);
  tg.addColorStop(0, 'rgba(56,189,248,0)');
  tg.addColorStop(1, '#38bdf8');
  cx.fillStyle = tg;
  cx.beginPath();
  cx.moveTo(255, 174);
  cx.lineTo(324, 170);
  cx.lineTo(324, 190);
  cx.lineTo(255, 186);
  cx.closePath();
  cx.fill();
  cx.fillStyle = '#e0f2fe';
  cx.beginPath();
  cx.arc(326, 180, 12, 0, Math.PI * 2);
  cx.fill();

  const lPlanet = 'l_kf_planet';
  const lComet = 'l_kf_comet';
  const planetUrl = planetCv.toDataURL('image/png');
  const cometUrl = cometCv.toDataURL('image/png');

  const planetFx = createDefaultLayerEffects();
  planetFx.outerGlow = { enabled: true, color: '#f59e0b', opacity: 0.65, blur: 14 };

  const cometFx = createDefaultLayerEffects();
  cometFx.outerGlow = { enabled: true, color: '#38bdf8', opacity: 0.85, blur: 10 };

  return {
    id: 'sample_kf_1',
    name: 'Órbita Keyframe Motion',
    type: 'keyframe',
    renderMode: 'hd',
    origW: 1280,
    origH: 720,
    width: w,
    height: h,
    background: {
      type: 'gradient',
      color: '#090d16',
      color2: '#172033',
      angle: 145,
      presetId: 'space',
    },
    bgOptions: defaultBgOptions(),
    layers: [
      {
        id: lPlanet,
        name: 'Planeta Central',
        visible: true,
        opacity: 1,
        blend: 'source-over',
        locked: false,
        alphaLock: false,
        clipped: false,
        effects: planetFx,
      },
      {
        id: lComet,
        name: 'Cometa Animado',
        visible: true,
        opacity: 1,
        blend: 'source-over',
        locked: false,
        alphaLock: false,
        clipped: false,
        effects: cometFx,
      },
    ],
    frames: [
      {
        id: 'kf_base_frame',
        duration: 1,
        layerData: {
          [lPlanet]: planetUrl,
          [lComet]: cometUrl,
        },
      },
    ],
    keyframeDurationSec: 4,
    keyframeFps: 30,
    keyframeTracks: {
      [lPlanet]: {
        anchorX: 0.5,
        anchorY: 0.5,
        keyframes: [
          {
            id: 'kp1',
            time: 0,
            easing: 'easeInOut',
            value: { x: 0, y: 8, scaleX: 0.92, scaleY: 0.92, rotation: -6, opacity: 1, blur: 0 },
          },
          {
            id: 'kp2',
            time: 2,
            easing: 'easeInOut',
            value: { x: 0, y: -12, scaleX: 1.06, scaleY: 1.06, rotation: 8, opacity: 1, blur: 0 },
          },
          {
            id: 'kp3',
            time: 4,
            easing: 'easeInOut',
            value: { x: 0, y: 8, scaleX: 0.92, scaleY: 0.92, rotation: -6, opacity: 1, blur: 0 },
          },
        ],
      },
      [lComet]: {
        anchorX: 0.5,
        anchorY: 0.5,
        keyframes: [
          {
            id: 'kc1',
            time: 0,
            easing: 'easeOut',
            value: { x: -210, y: 80, scaleX: 0.65, scaleY: 0.65, rotation: -18, opacity: 0.25, blur: 2 },
          },
          {
            id: 'kc2',
            time: 1.5,
            easing: 'easeInOut',
            value: { x: -10, y: -90, scaleX: 1.15, scaleY: 1.15, rotation: 10, opacity: 1, blur: 0 },
          },
          {
            id: 'kc3',
            time: 3,
            easing: 'bounce',
            value: { x: 205, y: 55, scaleX: 0.85, scaleY: 0.85, rotation: 24, opacity: 1, blur: 0 },
          },
          {
            id: 'kc4',
            time: 4,
            easing: 'easeIn',
            value: { x: 250, y: 95, scaleX: 0.5, scaleY: 0.5, rotation: 32, opacity: 0, blur: 3 },
          },
        ],
      },
    },
    thumbnail: planetUrl,
    updatedAt: Date.now(),
  };
}

export function createSampleScene3DProject(): Project {
  const size = 256;
  let thumb: string | null = null;
  if (typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const ctx = cv.getContext('2d');
    if (ctx) {
      const bg = ctx.createRadialGradient(size * 0.5, size * 0.42, 12, size * 0.5, size * 0.5, size * 0.8);
      bg.addColorStop(0, '#182238');
      bg.addColorStop(1, '#090c14');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      // Subtle horizon grid lines (open stage, zero boxes)
      ctx.strokeStyle = 'rgba(56,189,248,0.16)';
      ctx.lineWidth = 1;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(128 + i * 18, 178);
        ctx.lineTo(128 + i * 52, 232);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(24, 198);
      ctx.lineTo(232, 198);
      ctx.stroke();

      // Golden floating sun ring
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(84, 78, 22, 0, Math.PI * 2);
      ctx.stroke();

      // Tilted glowing teal portal ring
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(128, 128, 56, 36, -0.3, 0, Math.PI * 2);
      ctx.stroke();

      // Free-floating blue & pink spiral ribbons in open air
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(86, 172);
      ctx.bezierCurveTo(192, 156, 62, 120, 174, 96);
      ctx.bezierCurveTo(198, 90, 118, 66, 148, 52);
      ctx.stroke();

      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(176, 168);
      ctx.bezierCurveTo(72, 150, 184, 118, 92, 90);
      ctx.stroke();

      // Floating 3D star sparkles
      ctx.fillStyle = '#fde047';
      for (const [sx, sy, sr] of [
        [64, 128, 3.5],
        [192, 74, 4],
        [182, 134, 3],
        [114, 58, 2.8],
        [146, 178, 3.2],
        [204, 168, 2.6],
        [52, 68, 2.5],
      ]) {
        ctx.beginPath();
        ctx.moveTo(sx, sy - sr * 1.4);
        ctx.lineTo(sx + sr, sy);
        ctx.lineTo(sx, sy + sr * 1.4);
        ctx.lineTo(sx - sr, sy);
        ctx.closePath();
        ctx.fill();
      }

      thumb = cv.toDataURL('image/png');
    }
  }

  return {
    id: 'sample_3d_stage_1',
    name: 'Escenario 3D Libre',
    type: 'model3d',
    renderMode: 'hd',
    origW: 1280,
    origH: 720,
    width: 1280,
    height: 720,
    background: {
      type: 'solid',
      color: '#0c1018',
      color2: '#1a1f2c',
      angle: 145,
      presetId: 'space',
    },
    bgOptions: defaultBgOptions(),
    layers: [
      {
        id: 'l_3d_stage',
        name: 'Escenario 3D',
        visible: true,
        opacity: 1,
        blend: 'source-over',
        locked: false,
        alphaLock: false,
        clipped: false,
        effects: createDefaultLayerEffects(),
      },
    ],
    frames: [{ id: 'f_3d_1', duration: 1, layerData: {} }],
    scene3d: createParallaxDemoScene3DConfig(),
    thumbnail: thumb,
    updatedAt: Date.now(),
  };
}

export function loadProjects(): Project[] {
  try {
    let raw = localStorage.getItem(STORAGE_PROJECTS);
    if (!raw) {
      for (const oldKey of STORAGE_PROJECTS_LEGACY) {
        raw = localStorage.getItem(oldKey);
        if (raw) break;
      }
    }
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const list = parsed
          .filter((p) => p && p.id !== 'sample_3d_head_1' && p.id !== 'sample_3d_plane_1')
          .map(ensureProjectIntegrity);
        const seededKf = localStorage.getItem('pixelanim_kf_seeded_v044');
        if (!seededKf && !list.some((p) => p.type === 'keyframe')) {
          list.unshift(ensureProjectIntegrity(createSampleKeyframeProject()));
          localStorage.setItem('pixelanim_kf_seeded_v044', '1');
        }
        const seeded3d = localStorage.getItem('pixelanim_3d_stage_seeded_v065');
        if (!seeded3d && !list.some((p) => p.id === 'sample_3d_stage_1')) {
          list.unshift(ensureProjectIntegrity(createSampleScene3DProject()));
          localStorage.setItem('pixelanim_3d_stage_seeded_v065', '1');
        }
        saveProjects(list);
        return list;
      }
    }
  } catch {
    // Fallback to samples
  }
  const samples = [
    createSampleScene3DProject(),
    createSampleKeyframeProject(),
    createSampleIllustration(),
    createSampleAnimation(),
  ].map(ensureProjectIntegrity);
  try {
    localStorage.setItem('pixelanim_kf_seeded_v044', '1');
    localStorage.setItem('pixelanim_3d_stage_seeded_v065', '1');
  } catch {
    // Ignore
  }
  saveProjects(samples);
  return samples;
}

export function saveProjects(projects: Project[]): void {
  try {
    localStorage.setItem(STORAGE_PROJECTS, JSON.stringify(projects));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function loadRecentColors(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_RECENT);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveRecentColors(colors: string[]): void {
  try {
    localStorage.setItem(STORAGE_RECENT, JSON.stringify(colors.slice(0, 18)));
  } catch {
    // Ignore
  }
}

export function loadCustomPalette(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_PALETTE);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCustomPalette(colors: string[]): void {
  try {
    localStorage.setItem(STORAGE_CUSTOM_PALETTE, JSON.stringify(colors));
  } catch {
    // Ignore
  }
}

export function loadFavoriteBrushes(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_FAV_BRUSHES);
    return raw ? JSON.parse(raw) : ['gpen', 'pixelperfect', 'airbrush', 'softeraser'];
  } catch {
    return ['gpen', 'pixelperfect', 'airbrush', 'softeraser'];
  }
}

export function saveFavoriteBrushes(ids: string[]): void {
  try {
    localStorage.setItem(STORAGE_FAV_BRUSHES, JSON.stringify(ids));
  } catch {
    // Ignore
  }
}

export function loadTheme(): ThemeConfig {
  try {
    const raw = localStorage.getItem(STORAGE_THEME);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ThemeConfig>;
      const preset = getThemePresetById(parsed.preset);
      return {
        ...themePresetToConfig(preset, parsed.scale ?? 1),
        ...parsed,
      };
    }
  } catch {
    // Ignore
  }
  return themePresetToConfig(getThemePresetById('graphite'), 1);
}

export function saveTheme(theme: ThemeConfig): void {
  try {
    localStorage.setItem(STORAGE_THEME, JSON.stringify(theme));
  } catch {
    // Ignore
  }
}

export function bgDisplayName(bg?: BackgroundConfig): string {
  if (!bg || bg.type === 'transparent') return 'Transparente';
  if (bg.type === 'gradient') return 'Gradiente';
  if (bg.type === 'paper') return getPaperSheetMeta(bg.paperStyle).label;
  const c = (bg.color || '#ffffff').toUpperCase();
  const map: Record<string, string> = {
    '#FFFFFF': 'Blanco',
    '#000000': 'Negro',
    '#808080': 'Gris',
    '#F5EFE0': 'Papel',
  };
  return map[c] || c;
}

export interface SavedPaletteCollection {
  id: string;
  name: string;
  colors: string[];
  createdAt: number;
}

const STORAGE_SAVED_PALETTES = 'pixelanim_saved_palettes_v060';
const STORAGE_LEFT_HANDED = 'pixelanim_lefthanded_v060';

export function loadSavedPalettes(): SavedPaletteCollection[] {
  try {
    const raw = localStorage.getItem(STORAGE_SAVED_PALETTES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is SavedPaletteCollection =>
        Boolean(p && typeof p.id === 'string' && typeof p.name === 'string' && Array.isArray(p.colors))
    );
  } catch {
    return [];
  }
}

export function saveSavedPalettes(list: SavedPaletteCollection[]): void {
  try {
    localStorage.setItem(STORAGE_SAVED_PALETTES, JSON.stringify(list));
  } catch {
    // Ignore
  }
}

export function loadLeftHandedMode(): boolean {
  try {
    return localStorage.getItem(STORAGE_LEFT_HANDED) === '1';
  } catch {
    return false;
  }
}

export function saveLeftHandedMode(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_LEFT_HANDED, enabled ? '1' : '0');
  } catch {
    // Ignore
  }
}

