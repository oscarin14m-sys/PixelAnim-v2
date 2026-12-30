export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSV {
  h: number; // 0..360
  s: number; // 0..1
  v: number; // 0..1
}

export function hexToRgb(hex: string): RGB {
  let clean = (hex || '#4a90d9').replace('#', '').trim();
  if (clean.length === 3) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return { r: 74, g: 144, b: 217 };
  }
  const n = parseInt(clean, 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    ((1 << 24) + (clamp(r) << 16) + (clamp(g) << 8) + clamp(b))
      .toString(16)
      .slice(1)
  );
}

export function hsvToRgb(h: number, s: number, v: number): RGB {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const val = Math.max(0, Math.min(1, v));
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) {
    r = c;
    g = x;
  } else if (hue < 120) {
    r = x;
    g = c;
  } else if (hue < 180) {
    g = c;
    b = x;
  } else if (hue < 240) {
    g = x;
    b = c;
  } else if (hue < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

export function rgbToHsv(r: number, g: number, b: number): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const mx = Math.max(rn, gn, bn);
  const mn = Math.min(rn, gn, bn);
  const d = mx - mn;
  let h = 0;
  if (d !== 0) {
    if (mx === rn) h = 60 * (((gn - bn) / d) % 6);
    else if (mx === gn) h = 60 * ((bn - rn) / d + 2);
    else h = 60 * ((rn - gn) / d + 4);
  }
  if (h < 0) h += 360;
  return { h, s: mx === 0 ? 0 : d / mx, v: mx };
}

export function computeHarmonyColors(hsv: HSV): string[] {
  const offsets = [180, 30, 330, 120, 240];
  return offsets.map((angle) => {
    const rgb = hsvToRgb(
      (hsv.h + angle) % 360,
      Math.max(0.35, hsv.s),
      Math.max(0.4, hsv.v)
    );
    return rgbToHex(rgb.r, rgb.g, rgb.b);
  });
}

export function generateHueShiftedRamp(hsv: HSV): string[] {
  const stops = [
    hsvToRgb((hsv.h + 20) % 360, Math.min(1, hsv.s * 1.12), Math.max(0.14, hsv.v * 0.42)),
    hsvToRgb((hsv.h + 10) % 360, Math.min(1, hsv.s * 1.06), Math.max(0.24, hsv.v * 0.68)),
    hsvToRgb(hsv.h, hsv.s, hsv.v),
    hsvToRgb((hsv.h + 352) % 360, Math.max(0.12, hsv.s * 0.78), Math.min(1, hsv.v * 1.18)),
    hsvToRgb((hsv.h + 342) % 360, Math.max(0.06, hsv.s * 0.48), Math.min(1, hsv.v * 1.32)),
  ];
  return stops.map((c) => rgbToHex(c.r, c.g, c.b));
}

/**
 * Extracts up to `maxColors` visually distinct dominant colors from an RGBA image buffer.
 */
export function extractDominantPalette(
  data: Uint8ClampedArray,
  maxColors = 12,
  minDistance = 28
): string[] {
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();
  const step = Math.max(1, Math.floor(data.length / 4 / 12000));
  for (let i = 0; i < data.length; i += 4 * step) {
    if (data[i + 3] < 120) continue;
    const qr = Math.round(data[i] / 16) * 16;
    const qg = Math.round(data[i + 1] / 16) * 16;
    const qb = Math.round(data[i + 2] / 16) * 16;
    const key = `${qr},${qg},${qb}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.r += data[i];
      existing.g += data[i + 1];
      existing.b += data[i + 2];
    } else {
      buckets.set(key, { count: 1, r: data[i], g: data[i + 1], b: data[i + 2] });
    }
  }

  const sorted = Array.from(buckets.values())
    .sort((a, b) => b.count - a.count)
    .map((b) => ({
      r: Math.round(b.r / b.count),
      g: Math.round(b.g / b.count),
      b: Math.round(b.b / b.count),
    }));

  const selected: RGB[] = [];
  for (const c of sorted) {
    if (selected.length >= maxColors) break;
    const tooClose = selected.some(
      (s) => Math.hypot(s.r - c.r, s.g - c.g, s.b - c.b) < minDistance
    );
    if (!tooClose) selected.push(c);
  }
  return selected.map((c) => rgbToHex(c.r, c.g, c.b));
}

