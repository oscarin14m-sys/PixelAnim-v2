import { ThemeConfig } from '../types/studio';

export interface StudioThemePreset {
  id: string;
  name: string;
  nameKey: string;
  category: 'dark' | 'neon' | 'cozy' | 'light' | 'glass';
  mode: 'dark' | 'light';
  bg: string;
  panel: string;
  surface: string;
  hover: string;
  border: string;
  accent: string;
  accentFg: string;
  text: string;
  muted: string;
  glow: string;
  glassBackdrop?: string;
}

export const STUDIO_THEMES: StudioThemePreset[] = [
  {
    id: 'graphite',
    name: 'Grafito Pro',
    nameKey: 'theme.graphite',
    category: 'dark',
    mode: 'dark',
    bg: '#111216',
    panel: '#181a20',
    surface: '#20232b',
    hover: '#2a2e38',
    border: '#2e333f',
    accent: '#4a90d9',
    accentFg: '#07111c',
    text: '#f3f4f6',
    muted: '#9ca3af',
    glow: 'rgba(74, 144, 217, 0.28)',
  },
  {
    id: 'obsidian',
    name: 'Obsidiana',
    nameKey: 'theme.obsidian',
    category: 'dark',
    mode: 'dark',
    bg: '#090a0d',
    panel: '#101218',
    surface: '#171a22',
    hover: '#212632',
    border: '#272d3b',
    accent: '#60a5fa',
    accentFg: '#061120',
    text: '#f8fafc',
    muted: '#94a3b8',
    glow: 'rgba(96, 165, 250, 0.25)',
  },
  {
    id: 'slate',
    name: 'Pizarra Azul',
    nameKey: 'theme.slate',
    category: 'dark',
    mode: 'dark',
    bg: '#0d1320',
    panel: '#141d2f',
    surface: '#1c2840',
    hover: '#243452',
    border: '#2c3f61',
    accent: '#38bdf8',
    accentFg: '#04141d',
    text: '#f1f5f9',
    muted: '#94a3b8',
    glow: 'rgba(56, 189, 248, 0.30)',
  },
  {
    id: 'cyberpunk',
    name: 'Cyber Neón',
    nameKey: 'theme.cyberpunk',
    category: 'neon',
    mode: 'dark',
    bg: '#0b0817',
    panel: '#130e26',
    surface: '#1d1538',
    hover: '#2a1f4e',
    border: '#382a64',
    accent: '#f472b6',
    accentFg: '#1f0414',
    text: '#fdf2f8',
    muted: '#c4b5fd',
    glow: 'rgba(244, 114, 182, 0.34)',
  },
  {
    id: 'aurora',
    name: 'Aurora Menta',
    nameKey: 'theme.aurora',
    category: 'neon',
    mode: 'dark',
    bg: '#081414',
    panel: '#0e2020',
    surface: '#142d2d',
    hover: '#1c3c3c',
    border: '#254d4d',
    accent: '#2dd4bf',
    accentFg: '#041916',
    text: '#f0fdfa',
    muted: '#99c4be',
    glow: 'rgba(45, 212, 191, 0.30)',
  },
  {
    id: 'sunset',
    name: 'Atardecer Retro',
    nameKey: 'theme.sunset',
    category: 'neon',
    mode: 'dark',
    bg: '#160d14',
    panel: '#21131e',
    surface: '#2d1a29',
    hover: '#3b2235',
    border: '#4a2b43',
    accent: '#fb923c',
    accentFg: '#220e02',
    text: '#fff7ed',
    muted: '#d6a4be',
    glow: 'rgba(251, 146, 60, 0.30)',
  },
  {
    id: 'sakuraNight',
    name: 'Sakura Nocturno',
    nameKey: 'theme.sakuraNight',
    category: 'cozy',
    mode: 'dark',
    bg: '#191118',
    panel: '#241822',
    surface: '#30202e',
    hover: '#3f2a3c',
    border: '#4e354a',
    accent: '#f9a8d4',
    accentFg: '#260a19',
    text: '#fdf2f8',
    muted: '#cfa9c3',
    glow: 'rgba(249, 168, 212, 0.32)',
  },
  {
    id: 'matcha',
    name: 'Bosque Matcha',
    nameKey: 'theme.matcha',
    category: 'cozy',
    mode: 'dark',
    bg: '#121712',
    panel: '#192119',
    surface: '#222d22',
    hover: '#2c3a2c',
    border: '#374837',
    accent: '#86efac',
    accentFg: '#072210',
    text: '#f0fdf4',
    muted: '#9eb8a0',
    glow: 'rgba(134, 239, 172, 0.25)',
  },
  {
    id: 'espresso',
    name: 'Café Espresso',
    nameKey: 'theme.espresso',
    category: 'cozy',
    mode: 'dark',
    bg: '#17120e',
    panel: '#221a14',
    surface: '#2e241c',
    hover: '#3b2f24',
    border: '#4b3b2d',
    accent: '#f5b870',
    accentFg: '#241404',
    text: '#fef3e2',
    muted: '#c5a98b',
    glow: 'rgba(245, 184, 112, 0.28)',
  },
  {
    id: 'parchment',
    name: 'Pergamino Claro',
    nameKey: 'theme.parchment',
    category: 'light',
    mode: 'light',
    bg: '#f5f0e6',
    panel: '#fcf9f2',
    surface: '#efe8da',
    hover: '#e5dbc8',
    border: '#d6c9b2',
    accent: '#b45309',
    accentFg: '#ffffff',
    text: '#29221a',
    muted: '#6f6150',
    glow: 'rgba(180, 83, 9, 0.18)',
  },
  {
    id: 'pastelSky',
    name: 'Cielo Pastel',
    nameKey: 'theme.pastelSky',
    category: 'light',
    mode: 'light',
    bg: '#eef5fc',
    panel: '#f8fbff',
    surface: '#e3eef9',
    hover: '#d5e5f5',
    border: '#c2d8ee',
    accent: '#2563eb',
    accentFg: '#ffffff',
    text: '#132238',
    muted: '#536e8c',
    glow: 'rgba(37, 99, 235, 0.16)',
  },
  {
    id: 'sakuraDay',
    name: 'Sakura Día',
    nameKey: 'theme.sakuraDay',
    category: 'light',
    mode: 'light',
    bg: '#fdf2f6',
    panel: '#fff9fb',
    surface: '#f8e5ed',
    hover: '#f1d4e1',
    border: '#e5bccf',
    accent: '#db2777',
    accentFg: '#ffffff',
    text: '#341524',
    muted: '#7d4d64',
    glow: 'rgba(219, 39, 119, 0.16)',
  },
  {
    id: 'liquidGlass',
    name: 'Liquid Glass',
    nameKey: 'theme.liquidGlass',
    category: 'glass',
    mode: 'dark',
    bg: '#0a1224',
    panel: 'rgba(22, 34, 60, 0.48)',
    surface: 'rgba(255, 255, 255, 0.08)',
    hover: 'rgba(255, 255, 255, 0.16)',
    border: 'rgba(224, 242, 254, 0.24)',
    accent: '#67e8f9',
    accentFg: '#06202b',
    text: '#f0f9ff',
    muted: '#bae6fd',
    glow: 'rgba(103, 232, 249, 0.36)',
    glassBackdrop:
      'radial-gradient(60% 55% at 12% 10%, rgba(56, 189, 248, 0.32), transparent 65%), radial-gradient(50% 50% at 88% 14%, rgba(167, 139, 250, 0.28), transparent 65%), radial-gradient(55% 55% at 72% 88%, rgba(45, 212, 191, 0.24), transparent 62%), linear-gradient(155deg, #0b1428 0%, #0d1b36 45%, #091120 100%)',
  },
  {
    id: 'glassClear',
    name: 'Vidrio',
    nameKey: 'theme.glassClear',
    category: 'glass',
    mode: 'light',
    bg: '#e8eff7',
    panel: 'rgba(255, 255, 255, 0.56)',
    surface: 'rgba(255, 255, 255, 0.42)',
    hover: 'rgba(255, 255, 255, 0.68)',
    border: 'rgba(255, 255, 255, 0.72)',
    accent: '#0284c7',
    accentFg: '#ffffff',
    text: '#0f172a',
    muted: '#475569',
    glow: 'rgba(14, 165, 233, 0.26)',
    glassBackdrop:
      'radial-gradient(55% 50% at 16% 12%, rgba(186, 230, 253, 0.72), transparent 62%), radial-gradient(50% 50% at 86% 18%, rgba(233, 213, 255, 0.62), transparent 62%), radial-gradient(60% 55% at 70% 90%, rgba(204, 251, 241, 0.58), transparent 60%), linear-gradient(145deg, #f4f8fc 0%, #e4ecf6 50%, #edf2f8 100%)',
  },
  {
    id: 'glassAqua',
    name: 'Vidrio Agua',
    nameKey: 'theme.glassAqua',
    category: 'glass',
    mode: 'dark',
    bg: '#061c22',
    panel: 'rgba(12, 46, 56, 0.48)',
    surface: 'rgba(165, 243, 252, 0.08)',
    hover: 'rgba(165, 243, 252, 0.16)',
    border: 'rgba(165, 243, 252, 0.24)',
    accent: '#2dd4bf',
    accentFg: '#04201c',
    text: '#ecfeff',
    muted: '#99f6e4',
    glow: 'rgba(45, 212, 191, 0.36)',
    glassBackdrop:
      'radial-gradient(60% 55% at 18% 12%, rgba(45, 212, 191, 0.34), transparent 62%), radial-gradient(55% 50% at 85% 24%, rgba(56, 189, 248, 0.26), transparent 65%), radial-gradient(50% 55% at 62% 88%, rgba(16, 185, 129, 0.24), transparent 60%), linear-gradient(155deg, #051920 0%, #092c36 52%, #05151a 100%)',
  },
  {
    id: 'glassRose',
    name: 'Vidrio Rosa',
    nameKey: 'theme.glassRose',
    category: 'glass',
    mode: 'dark',
    bg: '#1c0f1a',
    panel: 'rgba(54, 24, 48, 0.48)',
    surface: 'rgba(251, 207, 232, 0.09)',
    hover: 'rgba(251, 207, 232, 0.17)',
    border: 'rgba(251, 207, 232, 0.26)',
    accent: '#f472b6',
    accentFg: '#290719',
    text: '#fdf2f8',
    muted: '#fbcfe8',
    glow: 'rgba(244, 114, 182, 0.36)',
    glassBackdrop:
      'radial-gradient(58% 54% at 15% 10%, rgba(244, 114, 182, 0.34), transparent 62%), radial-gradient(52% 48% at 88% 18%, rgba(192, 132, 252, 0.30), transparent 64%), radial-gradient(55% 50% at 68% 88%, rgba(251, 146, 60, 0.22), transparent 62%), linear-gradient(155deg, #1b0d1a 0%, #2d142a 50%, #160b16 100%)',
  },
  {
    id: 'glassAmber',
    name: 'Vidrio Ámbar',
    nameKey: 'theme.glassAmber',
    category: 'glass',
    mode: 'dark',
    bg: '#19130b',
    panel: 'rgba(52, 36, 18, 0.48)',
    surface: 'rgba(254, 243, 199, 0.08)',
    hover: 'rgba(254, 243, 199, 0.16)',
    border: 'rgba(253, 230, 138, 0.25)',
    accent: '#fbbf24',
    accentFg: '#241403',
    text: '#fffbeb',
    muted: '#fde68a',
    glow: 'rgba(251, 191, 36, 0.34)',
    glassBackdrop:
      'radial-gradient(60% 55% at 14% 12%, rgba(251, 191, 36, 0.30), transparent 64%), radial-gradient(50% 50% at 84% 20%, rgba(251, 146, 60, 0.28), transparent 64%), radial-gradient(55% 55% at 68% 90%, rgba(244, 63, 94, 0.18), transparent 60%), linear-gradient(155deg, #19120a 0%, #2c1e10 52%, #130e08 100%)',
  },
  {
    id: 'glassObsidian',
    name: 'Vidrio Ahumado',
    nameKey: 'theme.glassObsidian',
    category: 'glass',
    mode: 'dark',
    bg: '#0c0f14',
    panel: 'rgba(24, 28, 36, 0.56)',
    surface: 'rgba(255, 255, 255, 0.07)',
    hover: 'rgba(255, 255, 255, 0.14)',
    border: 'rgba(226, 232, 240, 0.20)',
    accent: '#e2e8f0',
    accentFg: '#0f172a',
    text: '#f8fafc',
    muted: '#cbd5e1',
    glow: 'rgba(226, 232, 240, 0.24)',
    glassBackdrop:
      'radial-gradient(55% 50% at 18% 12%, rgba(148, 163, 184, 0.24), transparent 62%), radial-gradient(50% 50% at 84% 22%, rgba(71, 85, 105, 0.26), transparent 62%), radial-gradient(55% 55% at 65% 88%, rgba(100, 116, 139, 0.18), transparent 62%), linear-gradient(155deg, #0b0e14 0%, #141922 50%, #090b0f 100%)',
  },
  {
    id: 'glassTransparent',
    name: 'Vidrio Transparente',
    nameKey: 'theme.glassTransparent',
    category: 'glass',
    mode: 'dark',
    bg: '#0b1220',
    panel: 'rgba(255, 255, 255, 0.06)',
    surface: 'rgba(255, 255, 255, 0.05)',
    hover: 'rgba(255, 255, 255, 0.14)',
    border: 'rgba(255, 255, 255, 0.28)',
    accent: '#7dd3fc',
    accentFg: '#082f49',
    text: '#f8fafc',
    muted: '#dbeafe',
    glow: 'rgba(255, 255, 255, 0.22)',
    glassBackdrop:
      'radial-gradient(58% 52% at 14% 10%, rgba(125, 211, 252, 0.34), transparent 62%), radial-gradient(52% 48% at 88% 16%, rgba(196, 181, 253, 0.30), transparent 62%), radial-gradient(56% 52% at 72% 88%, rgba(110, 231, 183, 0.24), transparent 60%), radial-gradient(42% 42% at 22% 82%, rgba(251, 207, 232, 0.20), transparent 58%), linear-gradient(155deg, #09111f 0%, #111c33 50%, #08101c 100%)',
  },
  {
    id: 'glassTransparentLight',
    name: 'Cristal Puro (Claro)',
    nameKey: 'theme.glassTransparentLight',
    category: 'glass',
    mode: 'light',
    bg: '#dce9f8',
    panel: 'rgba(255, 255, 255, 0.18)',
    surface: 'rgba(255, 255, 255, 0.16)',
    hover: 'rgba(255, 255, 255, 0.36)',
    border: 'rgba(255, 255, 255, 0.76)',
    accent: '#0369a1',
    accentFg: '#ffffff',
    text: '#0f172a',
    muted: '#334155',
    glow: 'rgba(56, 189, 248, 0.24)',
    glassBackdrop:
      'radial-gradient(58% 52% at 14% 10%, rgba(125, 211, 252, 0.65), transparent 60%), radial-gradient(52% 48% at 88% 16%, rgba(216, 180, 254, 0.56), transparent 60%), radial-gradient(56% 52% at 70% 88%, rgba(153, 246, 228, 0.54), transparent 60%), linear-gradient(145deg, #eff6ff 0%, #dbeafe 48%, #f0f9ff 100%)',
  },
  {
    id: 'glassEmerald',
    name: 'Vidrio Esmeralda',
    nameKey: 'theme.glassEmerald',
    category: 'glass',
    mode: 'dark',
    bg: '#051a14',
    panel: 'rgba(10, 48, 36, 0.44)',
    surface: 'rgba(167, 243, 208, 0.08)',
    hover: 'rgba(167, 243, 208, 0.16)',
    border: 'rgba(110, 231, 183, 0.26)',
    accent: '#34d399',
    accentFg: '#022c22',
    text: '#ecfdf5',
    muted: '#a7f3d0',
    glow: 'rgba(52, 211, 153, 0.34)',
    glassBackdrop:
      'radial-gradient(60% 55% at 16% 12%, rgba(52, 211, 153, 0.34), transparent 62%), radial-gradient(55% 50% at 86% 20%, rgba(16, 185, 129, 0.28), transparent 62%), radial-gradient(52% 52% at 62% 88%, rgba(45, 212, 191, 0.22), transparent 60%), linear-gradient(155deg, #041610 0%, #082b20 50%, #04120e 100%)',
  },
  {
    id: 'glassAmethyst',
    name: 'Vidrio Amatista',
    nameKey: 'theme.glassAmethyst',
    category: 'glass',
    mode: 'dark',
    bg: '#130c24',
    panel: 'rgba(38, 22, 68, 0.44)',
    surface: 'rgba(221, 214, 254, 0.08)',
    hover: 'rgba(221, 214, 254, 0.16)',
    border: 'rgba(196, 181, 253, 0.26)',
    accent: '#c084fc',
    accentFg: '#2e1065',
    text: '#f5f3ff',
    muted: '#ddd6fe',
    glow: 'rgba(192, 132, 252, 0.36)',
    glassBackdrop:
      'radial-gradient(60% 55% at 16% 10%, rgba(192, 132, 252, 0.36), transparent 62%), radial-gradient(54% 50% at 86% 18%, rgba(129, 140, 248, 0.30), transparent 64%), radial-gradient(52% 50% at 66% 88%, rgba(244, 114, 182, 0.22), transparent 60%), linear-gradient(155deg, #110a20 0%, #22133d 50%, #0e081a 100%)',
  },
  {
    id: 'glassSapphire',
    name: 'Vidrio Zafiro',
    nameKey: 'theme.glassSapphire',
    category: 'glass',
    mode: 'dark',
    bg: '#08132c',
    panel: 'rgba(16, 36, 82, 0.44)',
    surface: 'rgba(191, 219, 254, 0.08)',
    hover: 'rgba(191, 219, 254, 0.16)',
    border: 'rgba(147, 197, 253, 0.28)',
    accent: '#60a5fa',
    accentFg: '#0c1f4a',
    text: '#eff6ff',
    muted: '#bfdbfe',
    glow: 'rgba(96, 165, 250, 0.36)',
    glassBackdrop:
      'radial-gradient(60% 55% at 16% 12%, rgba(96, 165, 250, 0.36), transparent 62%), radial-gradient(55% 50% at 84% 18%, rgba(59, 130, 246, 0.30), transparent 64%), radial-gradient(55% 52% at 68% 88%, rgba(56, 189, 248, 0.24), transparent 60%), linear-gradient(155deg, #061026 0%, #0f2454 52%, #050d20 100%)',
  },
  {
    id: 'glassAurora',
    name: 'Vidrio Aurora',
    nameKey: 'theme.glassAurora',
    category: 'glass',
    mode: 'dark',
    bg: '#071622',
    panel: 'rgba(14, 34, 52, 0.36)',
    surface: 'rgba(255, 255, 255, 0.07)',
    hover: 'rgba(255, 255, 255, 0.15)',
    border: 'rgba(165, 243, 252, 0.26)',
    accent: '#22d3ee',
    accentFg: '#083344',
    text: '#f0fdfa',
    muted: '#bae6fd',
    glow: 'rgba(34, 211, 238, 0.34)',
    glassBackdrop:
      'radial-gradient(62% 48% at 12% 14%, rgba(52, 211, 153, 0.34), transparent 60%), radial-gradient(54% 48% at 52% 8%, rgba(34, 211, 238, 0.30), transparent 60%), radial-gradient(56% 50% at 88% 22%, rgba(192, 132, 252, 0.32), transparent 60%), radial-gradient(50% 46% at 72% 88%, rgba(244, 114, 182, 0.20), transparent 62%), linear-gradient(160deg, #06121c 0%, #0c2238 50%, #0b1024 100%)',
  },
  {
    id: 'glassCoral',
    name: 'Vidrio Coral',
    nameKey: 'theme.glassCoral',
    category: 'glass',
    mode: 'dark',
    bg: '#201016',
    panel: 'rgba(58, 26, 36, 0.42)',
    surface: 'rgba(254, 205, 211, 0.08)',
    hover: 'rgba(254, 205, 211, 0.16)',
    border: 'rgba(253, 164, 175, 0.26)',
    accent: '#fb7185',
    accentFg: '#3f0717',
    text: '#fff1f2',
    muted: '#fecdd3',
    glow: 'rgba(251, 113, 133, 0.34)',
    glassBackdrop:
      'radial-gradient(60% 52% at 14% 12%, rgba(251, 113, 133, 0.34), transparent 62%), radial-gradient(52% 48% at 86% 18%, rgba(251, 146, 60, 0.30), transparent 62%), radial-gradient(52% 52% at 62% 90%, rgba(244, 114, 182, 0.24), transparent 60%), linear-gradient(155deg, #1c0c12 0%, #311520 50%, #170a10 100%)',
  },
  {
    id: 'glassPearl',
    name: 'Vidrio Perla',
    nameKey: 'theme.glassPearl',
    category: 'glass',
    mode: 'light',
    bg: '#f2edf7',
    panel: 'rgba(255, 255, 255, 0.42)',
    surface: 'rgba(255, 255, 255, 0.34)',
    hover: 'rgba(255, 255, 255, 0.62)',
    border: 'rgba(255, 255, 255, 0.85)',
    accent: '#7c3aed',
    accentFg: '#ffffff',
    text: '#1e1b4b',
    muted: '#5b5478',
    glow: 'rgba(167, 139, 250, 0.26)',
    glassBackdrop:
      'radial-gradient(58% 52% at 18% 12%, rgba(254, 215, 226, 0.68), transparent 60%), radial-gradient(54% 48% at 84% 16%, rgba(221, 214, 254, 0.66), transparent 60%), radial-gradient(58% 52% at 64% 90%, rgba(199, 210, 254, 0.60), transparent 60%), radial-gradient(46% 42% at 22% 84%, rgba(204, 251, 241, 0.48), transparent 60%), linear-gradient(145deg, #fdf2f8 0%, #f5f3ff 52%, #eff6ff 100%)',
  },
];

export function isGlassTheme(id?: string): boolean {
  return STUDIO_THEMES.some((t) => t.id === id && t.category === 'glass');
}

export function getThemePresetById(id?: string): StudioThemePreset {
  return STUDIO_THEMES.find((t) => t.id === id) || STUDIO_THEMES[0];
}

export function themePresetToConfig(preset: StudioThemePreset, scale = 1): ThemeConfig {
  return {
    preset: preset.id,
    mode: preset.mode,
    bg: preset.bg,
    panel: preset.panel,
    surface: preset.surface,
    hover: preset.hover,
    border: preset.border,
    accent: preset.accent,
    accentFg: preset.accentFg,
    text: preset.text,
    muted: preset.muted,
    glow: preset.glow,
    scale,
  };
}

function parseHex(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if ([r, g, b].some(Number.isNaN)) return null;
    return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if ([r, g, b].some(Number.isNaN)) return null;
    return [r, g, b];
  }
  return null;
}

function mixHex(hexA: string, hexB: string, ratio: number): string {
  const a = parseHex(hexA);
  const b = parseHex(hexB);
  if (!a || !b) return hexA;
  const t = Math.max(0, Math.min(1, ratio));
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

export function resolveThemeVars(theme: ThemeConfig): {
  mode: 'dark' | 'light';
  vars: Record<string, string>;
} {
  const base = getThemePresetById(theme.preset);
  const mode = theme.mode || base.mode;
  const bg = theme.bg || base.bg;
  const panel = theme.panel || base.panel;
  const surface = theme.surface || base.surface;
  const hover = theme.hover || base.hover;
  const border = theme.border || base.border;
  const accent = theme.accent || base.accent;
  const accentFg = theme.accentFg || base.accentFg;
  const text = theme.text || base.text;
  const muted = theme.muted || base.muted;
  const glow = theme.glow || base.glow;

  const isLight = mode === 'light';
  const isGlass = base.category === 'glass';
  const cardBg = isGlass
    ? isLight
      ? 'rgba(255, 255, 255, 0.44)'
      : 'rgba(18, 29, 52, 0.42)'
    : isLight
      ? mixHex(panel, surface, 0.52)
      : mixHex(bg, panel, 0.48);
  const selectedBg = isGlass
    ? isLight
      ? 'rgba(2, 132, 199, 0.16)'
      : 'rgba(255, 255, 255, 0.16)'
    : isLight
      ? mixHex(surface, accent, 0.16)
      : mixHex(surface, accent, 0.22);
  const chipBg = isGlass
    ? isLight
      ? 'rgba(255, 255, 255, 0.54)'
      : 'rgba(255, 255, 255, 0.11)'
    : isLight
      ? mixHex(surface, hover, 0.58)
      : mixHex(surface, hover, 0.52);
  const backdrop = isGlass
    ? isLight
      ? 'rgba(226, 232, 240, 0.42)'
      : 'rgba(6, 12, 26, 0.46)'
    : isLight
      ? 'rgba(25, 22, 20, 0.36)'
      : 'rgba(6, 7, 10, 0.72)';
  const checkerA = isGlass
    ? isLight
      ? '#dce5f0'
      : '#162033'
    : isLight
      ? mixHex(bg, surface, 0.42)
      : mixHex(panel, surface, 0.65);
  const checkerB = isGlass
    ? isLight
      ? '#edf2f7'
      : '#22314d'
    : isLight
      ? mixHex(surface, border, 0.55)
      : mixHex(surface, hover, 0.65);
  const scrollThumb = isGlass
    ? isLight
      ? 'rgba(15, 23, 42, 0.22)'
      : 'rgba(226, 232, 240, 0.34)'
    : isLight
      ? border
      : mixHex(border, hover, 0.45);
  const scrollHover = isGlass
    ? isLight
      ? 'rgba(15, 23, 42, 0.38)'
      : 'rgba(226, 232, 240, 0.58)'
    : isLight
      ? muted
      : mixHex(border, muted, 0.45);

  return {
    mode,
    vars: {
      '--studio-bg': bg,
      '--studio-panel': panel,
      '--studio-surface': surface,
      '--studio-card-bg': cardBg,
      '--studio-selected-bg': selectedBg,
      '--studio-chip-bg': chipBg,
      '--studio-hover': hover,
      '--studio-border': border,
      '--studio-accent': accent,
      '--studio-accent-fg': accentFg,
      '--studio-text': text,
      '--studio-muted': muted,
      '--studio-glow': glow,
      '--studio-backdrop': backdrop,
      '--studio-checker-a': checkerA,
      '--studio-checker-b': checkerB,
      '--studio-scroll-thumb': scrollThumb,
      '--studio-scroll-hover': scrollHover,
    },
  };
}
