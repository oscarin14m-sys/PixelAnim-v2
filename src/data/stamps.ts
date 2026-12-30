export type StampCategory = 'Efectos' | 'Vegetación' | 'Iconos' | 'Mis Sellos';

export interface StampItem {
  id: string;
  name: string;
  category: StampCategory;
  dataUrl: string;
  width: number;
  height: number;
  builtIn?: boolean;
}

const STORAGE_USER_STAMPS = 'pixelanim_user_stamps_v061';

function buildPixelStamp(
  rows: string[],
  palette: Record<string, string>,
  scale = 1
): string {
  const h = rows.length;
  const w = rows[0]?.length || 1;
  if (typeof document === 'undefined') {
    const rects: string[] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const col = palette[rows[y][x]];
        if (!col) continue;
        rects.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${col}"/>`);
      }
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${rects.join('')}</svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }
  const cv = document.createElement('canvas');
  cv.width = w * scale;
  cv.height = h * scale;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      const col = palette[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return cv.toDataURL('image/png');
}

export function getBuiltInStamps(): StampItem[] {
  const raw: { id: string; name: string; category: StampCategory; rows: string[]; palette: Record<string, string> }[] = [
    {
      id: 'stamp_flame',
      name: 'Llama',
      category: 'Efectos',
      palette: { r: '#ef4444', o: '#f97316', y: '#fde047', w: '#fef9c3' },
      rows: [
        '....y...',
        '...yy...',
        '...oyy..',
        '..ooyo..',
        '..owyo..',
        '.roowor.',
        '.rwoyor.',
        '..rror..',
      ],
    },
    {
      id: 'stamp_spark',
      name: 'Destello',
      category: 'Efectos',
      palette: { w: '#ffffff', y: '#fde047', c: '#38bdf8' },
      rows: [
        '...w....',
        '...y....',
        '..cwc...',
        'wywwwyw.',
        '..cwc...',
        '...y....',
        '...w....',
        '........',
      ],
    },
    {
      id: 'stamp_boom',
      name: 'Explosión',
      category: 'Efectos',
      palette: { r: '#dc2626', o: '#fb923c', y: '#fde047', w: '#ffffff' },
      rows: [
        'r..o..r.',
        '.rooyr..',
        '.oywyo..',
        'oywwwyo.',
        '.oywyo..',
        '.rooyr..',
        'r..o..r.',
        '........',
      ],
    },
    {
      id: 'stamp_bolt',
      name: 'Rayo',
      category: 'Efectos',
      palette: { y: '#facc15', w: '#fef9c3', o: '#ca8a04' },
      rows: [
        '....yy..',
        '...yw...',
        '..ywo...',
        '.yyyyo..',
        '...yw...',
        '..ywo...',
        '.yo.....',
        'y.......',
      ],
    },
    {
      id: 'stamp_tree',
      name: 'Árbol',
      category: 'Vegetación',
      palette: { g: '#16a34a', l: '#4ade80', d: '#14532d', b: '#78350f', t: '#92400e' },
      rows: [
        '..lgg...',
        '.llggd..',
        'llggddd.',
        '.lggdd..',
        '..dgd...',
        '...bt...',
        '...bt...',
        '..bbb...',
      ],
    },
    {
      id: 'stamp_bush',
      name: 'Arbusto',
      category: 'Vegetación',
      palette: { g: '#22c55e', l: '#86efac', d: '#166534' },
      rows: [
        '........',
        '........',
        '..lgg...',
        '.llggd..',
        'llgggdd.',
        'lggggdd.',
        '.dddddd.',
        '........',
      ],
    },
    {
      id: 'stamp_flower',
      name: 'Flor',
      category: 'Vegetación',
      palette: { p: '#f472b6', y: '#fde047', g: '#22c55e', d: '#15803d' },
      rows: [
        '..pp....',
        '.pyyp...',
        '..pp....',
        '...g....',
        '.g.g.g..',
        '..dgd...',
        '...d....',
        '........',
      ],
    },
    {
      id: 'stamp_heart',
      name: 'Corazón',
      category: 'Iconos',
      palette: { r: '#e11d48', l: '#fda4af', d: '#881337' },
      rows: [
        '........',
        '.rr..rr.',
        'rlrrrrrr',
        'rrrrrrdr',
        '.rrrrrd.',
        '..rrrd..',
        '...rd...',
        '........',
      ],
    },
    {
      id: 'stamp_star',
      name: 'Estrella',
      category: 'Iconos',
      palette: { y: '#facc15', w: '#fef9c3', o: '#b45309' },
      rows: [
        '...y....',
        '...y....',
        '..ywy...',
        'yywwwyy.',
        '.ywwyy..',
        '.yy.yo..',
        'yo...yo.',
        '........',
      ],
    },
    {
      id: 'stamp_sword',
      name: 'Espada',
      category: 'Iconos',
      palette: { s: '#e2e8f0', g: '#94a3b8', h: '#eab308', b: '#78350f' },
      rows: [
        '......s.',
        '.....ss.',
        '....sg..',
        '...sg...',
        '.h.g....',
        '..hh....',
        '.b..h...',
        'b.......',
      ],
    },
    {
      id: 'stamp_coin',
      name: 'Moneda',
      category: 'Iconos',
      palette: { y: '#facc15', w: '#fef9c3', o: '#ca8a04' },
      rows: [
        '..yyyy..',
        '.ywyyyo.',
        'ywyoyyyo',
        'ywyoyyyo',
        'yyyoyyyo',
        '.yyyyoo.',
        '..oooo..',
        '........',
      ],
    },
    {
      id: 'stamp_potion',
      name: 'Poción',
      category: 'Iconos',
      palette: { g: '#cbd5e1', p: '#a855f7', l: '#e9d5ff', b: '#78350f' },
      rows: [
        '..bbb...',
        '...g....',
        '...g....',
        '..ggg...',
        '.glppg..',
        '.gpppg..',
        '.gpppg..',
        '..ggg...',
      ],
    },
  ];

  return raw.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    width: item.rows[0].length,
    height: item.rows.length,
    dataUrl: buildPixelStamp(item.rows, item.palette, 2),
    builtIn: true,
  }));
}

export function loadUserStamps(): StampItem[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_USER_STAMPS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((s) => s && typeof s.id === 'string' && typeof s.dataUrl === 'string');
  } catch {
    return [];
  }
}

export function saveUserStamps(stamps: StampItem[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_USER_STAMPS, JSON.stringify(stamps.slice(0, 60)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
