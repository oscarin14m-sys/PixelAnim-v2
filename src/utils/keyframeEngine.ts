import {
  KeyframeEasing,
  KeyframeTransform,
  LayerKeyframe,
  LayerKeyframeTrack,
  createDefaultKeyframeTransform,
  createDefaultLayerKeyframeTrack,
} from '../types/studio';

export const KEYFRAME_TIME_EPSILON = 0.03;

export const EASING_OPTIONS: { id: KeyframeEasing; label: string }[] = [
  { id: 'easeInOut', label: 'Suave In-Out' },
  { id: 'linear', label: 'Lineal' },
  { id: 'easeOut', label: 'Salida suave' },
  { id: 'easeIn', label: 'Entrada suave' },
  { id: 'spring', label: 'Resorte (Spring)' },
  { id: 'easeOutBack', label: 'Impulso Final' },
  { id: 'easeInBack', label: 'Anticipación' },
  { id: 'bounce', label: 'Rebote' },
  { id: 'hold', label: 'Salto (Hold)' },
];

export type MotionPresetId =
  | 'bounceIn'
  | 'floatLoop'
  | 'spin360'
  | 'pulseZoom'
  | 'slideFade'
  | 'elasticPop'
  | 'shakeAlert'
  | 'pendulum'
  | 'glitchFlicker'
  | 'orbitFloat'
  | 'cinematicZoom'
  | 'breathe'
  | 'driftLeft'
  | 'neonPulse';

export const MOTION_PRESETS: { id: MotionPresetId; label: string }[] = [
  { id: 'bounceIn', label: 'Rebote entrada' },
  { id: 'floatLoop', label: 'Flotación suave' },
  { id: 'spin360', label: 'Giro 360°' },
  { id: 'pulseZoom', label: 'Pulso zoom' },
  { id: 'slideFade', label: 'Deslizar + Fade' },
  { id: 'elasticPop', label: 'Pop Elástico' },
  { id: 'shakeAlert', label: 'Sacudida / Vibrar' },
  { id: 'pendulum', label: 'Péndulo suave' },
  { id: 'glitchFlicker', label: 'Glitch / Parpadeo' },
  { id: 'orbitFloat', label: 'Órbita 360°' },
  { id: 'cinematicZoom', label: 'Zoom Cine + Color' },
  { id: 'breathe', label: 'Respirar suave' },
  { id: 'driftLeft', label: 'Derrape lateral' },
  { id: 'neonPulse', label: 'Pulso Neón' },
];

export function clampNum(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function normalizeTransform(raw?: Partial<KeyframeTransform>): KeyframeTransform {
  return {
    ...createDefaultKeyframeTransform(),
    ...(raw || {}),
    skewX: raw?.skewX ?? 0,
    flipX: raw?.flipX ?? false,
    flipY: raw?.flipY ?? false,
    brightness: raw?.brightness ?? 1,
    hueRotate: raw?.hueRotate ?? 0,
    saturate: raw?.saturate ?? 1,
    contrast: raw?.contrast ?? 1,
  };
}

export function applyEasing(tRaw: number, easing: KeyframeEasing): number {
  const t = clampNum(tRaw, 0, 1);
  if (t <= 0) return 0;
  if (t >= 1) return 1;

  switch (easing) {
    case 'hold':
      return 0;
    case 'linear':
      return t;
    case 'easeIn':
      return t * t * t;
    case 'easeOut':
      return 1 - Math.pow(1 - t, 3);
    case 'easeInOut':
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    case 'easeInBack': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return c3 * t * t * t - c1 * t * t;
    }
    case 'easeOutBack': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }
    case 'spring': {
      return 1 - Math.cos(t * Math.PI * 3.5) * Math.exp(-t * 5.2);
    }
    case 'bounce': {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (t < 1 / d1) {
        return n1 * t * t;
      }
      if (t < 2 / d1) {
        const u = t - 1.5 / d1;
        return n1 * u * u + 0.75;
      }
      if (t < 2.5 / d1) {
        const u = t - 2.25 / d1;
        return n1 * u * u + 0.9375;
      }
      const u = t - 2.625 / d1;
      return n1 * u * u + 0.984375;
    }
    default:
      return t;
  }
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpKeyframeTransform(
  aRaw: KeyframeTransform,
  bRaw: KeyframeTransform,
  t: number
): KeyframeTransform {
  const a = normalizeTransform(aRaw);
  const b = normalizeTransform(bRaw);
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    scaleX: lerp(a.scaleX, b.scaleX, t),
    scaleY: lerp(a.scaleY, b.scaleY, t),
    rotation: lerp(a.rotation, b.rotation, t),
    opacity: clampNum(lerp(a.opacity, b.opacity, t), 0, 1),
    blur: Math.max(0, lerp(a.blur, b.blur, t)),
    skewX: lerp(a.skewX ?? 0, b.skewX ?? 0, t),
    flipX: t < 0.5 ? Boolean(a.flipX) : Boolean(b.flipX),
    flipY: t < 0.5 ? Boolean(a.flipY) : Boolean(b.flipY),
    brightness: clampNum(lerp(a.brightness ?? 1, b.brightness ?? 1, t), 0.1, 2.5),
    hueRotate: lerp(a.hueRotate ?? 0, b.hueRotate ?? 0, t),
    saturate: clampNum(lerp(a.saturate ?? 1, b.saturate ?? 1, t), 0, 3),
    contrast: clampNum(lerp(a.contrast ?? 1, b.contrast ?? 1, t), 0.2, 2.5),
  };
}

export function sortKeyframes(keyframes: LayerKeyframe[]): LayerKeyframe[] {
  return [...keyframes].sort((a, b) => a.time - b.time);
}

/**
 * Evaluates a layer's interpolated transform at any continuous timestamp in seconds.
 */
export function evaluateLayerTrackAtTime(
  track: LayerKeyframeTrack | undefined,
  timeSec: number
): KeyframeTransform {
  if (!track || !Array.isArray(track.keyframes) || track.keyframes.length === 0) {
    return createDefaultKeyframeTransform();
  }
  const list = sortKeyframes(track.keyframes);
  if (list.length === 1 || timeSec <= list[0].time) {
    return normalizeTransform(list[0].value);
  }
  const last = list[list.length - 1];
  if (timeSec >= last.time) {
    return normalizeTransform(last.value);
  }

  for (let i = 0; i < list.length - 1; i++) {
    const k0 = list[i];
    const k1 = list[i + 1];
    if (timeSec >= k0.time && timeSec <= k1.time) {
      const span = k1.time - k0.time;
      if (span <= 0.00001) return normalizeTransform(k1.value);
      const u = (timeSec - k0.time) / span;
      const eased = applyEasing(u, k0.easing || 'easeInOut');
      return lerpKeyframeTransform(k0.value, k1.value, eased);
    }
  }

  return normalizeTransform(last.value);
}

export function findNearestKeyframeAtTime(
  track: LayerKeyframeTrack | undefined,
  timeSec: number,
  epsilon = KEYFRAME_TIME_EPSILON
): LayerKeyframe | null {
  if (!track || track.keyframes.length === 0) return null;
  let best: LayerKeyframe | null = null;
  let bestDist = epsilon;
  for (const kf of track.keyframes) {
    const d = Math.abs(kf.time - timeSec);
    if (d <= bestDist) {
      bestDist = d;
      best = kf;
    }
  }
  return best;
}

export function upsertKeyframeAtTime(
  track: LayerKeyframeTrack | undefined,
  timeSec: number,
  value: KeyframeTransform,
  easing?: KeyframeEasing,
  epsilon = KEYFRAME_TIME_EPSILON
): LayerKeyframeTrack {
  const base = track ? { ...track, keyframes: [...track.keyframes] } : createDefaultLayerKeyframeTrack();
  const cleanTime = Math.max(0, Math.round(timeSec * 1000) / 1000);
  const existing = findNearestKeyframeAtTime(base, cleanTime, epsilon);

  if (existing) {
    base.keyframes = sortKeyframes(
      base.keyframes.map((k) =>
        k.id === existing.id
          ? {
              ...k,
              easing: easing ?? k.easing,
              value: { ...value },
            }
          : k
      )
    );
    return base;
  }

  base.keyframes = sortKeyframes([
    ...base.keyframes,
    {
      id: `kf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      time: cleanTime,
      easing: easing ?? 'easeInOut',
      value: { ...value },
    },
  ]);
  return base;
}

export function removeKeyframeById(
  track: LayerKeyframeTrack | undefined,
  keyframeId: string
): LayerKeyframeTrack {
  const base = track ? { ...track } : createDefaultLayerKeyframeTrack();
  base.keyframes = (base.keyframes || []).filter((k) => k.id !== keyframeId);
  return base;
}

export function updateKeyframeTimeById(
  track: LayerKeyframeTrack | undefined,
  keyframeId: string,
  nextTimeSec: number,
  durationSec: number
): LayerKeyframeTrack {
  const base = track ? { ...track } : createDefaultLayerKeyframeTrack();
  const clamped = Math.round(clampNum(nextTimeSec, 0, Math.max(0.1, durationSec)) * 1000) / 1000;
  base.keyframes = sortKeyframes(
    (base.keyframes || []).map((k) => (k.id === keyframeId ? { ...k, time: clamped } : k))
  );
  return base;
}

export function collectAllKeyframeTimes(
  tracks: Record<string, LayerKeyframeTrack> | undefined
): number[] {
  if (!tracks) return [];
  const raw: number[] = [];
  for (const t of Object.values(tracks)) {
    for (const k of t.keyframes || []) {
      raw.push(k.time);
    }
  }
  raw.sort((a, b) => a - b);
  const unique: number[] = [];
  for (const t of raw) {
    if (unique.length === 0 || Math.abs(t - unique[unique.length - 1]) > 0.015) {
      unique.push(t);
    }
  }
  return unique;
}

export function stepKeyframeTime(
  tracks: Record<string, LayerKeyframeTrack> | undefined,
  currentTime: number,
  direction: -1 | 1
): number | null {
  const times = collectAllKeyframeTimes(tracks);
  if (times.length === 0) return null;
  if (direction < 0) {
    for (let i = times.length - 1; i >= 0; i--) {
      if (times[i] < currentTime - 0.02) return times[i];
    }
    return times[times.length - 1];
  }
  for (let i = 0; i < times.length; i++) {
    if (times[i] > currentTime + 0.02) return times[i];
  }
  return times[0];
}

export function sampleMotionPathPoints(
  track: LayerKeyframeTrack | undefined,
  durationSec: number,
  samples = 36
): { x: number; y: number; time: number; isKeyframe: boolean }[] {
  if (!track || track.keyframes.length < 2) return [];
  const sorted = sortKeyframes(track.keyframes);
  const startT = sorted[0].time;
  const endT = Math.min(durationSec, sorted[sorted.length - 1].time);
  const pts: { x: number; y: number; time: number; isKeyframe: boolean }[] = [];
  const n = Math.max(8, samples);

  for (let i = 0; i <= n; i++) {
    const t = lerp(startT, endT, i / n);
    const val = evaluateLayerTrackAtTime(track, t);
    pts.push({ x: val.x, y: val.y, time: t, isKeyframe: false });
  }
  for (const kf of sorted) {
    pts.push({ x: kf.value.x, y: kf.value.y, time: kf.time, isKeyframe: true });
  }
  return pts;
}

export function formatTimecode(timeSec: number, _fps = 30): string {
  const clean = Math.max(0, timeSec);
  const totalCs = Math.round(clean * 100);
  const cs = totalCs % 100;
  const totalSecs = Math.floor(totalCs / 100);
  const secs = totalSecs % 60;
  const mins = Math.floor(totalSecs / 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function applyMotionPresetToTrack(
  preset: MotionPresetId,
  durationSec: number,
  canvasWidth: number,
  track?: LayerKeyframeTrack
): LayerKeyframeTrack {
  const d = Math.max(1, durationSec);
  const base = track ? { ...track } : createDefaultLayerKeyframeTrack();
  const mk = (idSuffix: string, timeRatio: number, easing: KeyframeEasing, value: Partial<KeyframeTransform>): LayerKeyframe => ({
    id: `kf_${preset}_${idSuffix}_${Date.now()}`,
    time: Math.round(d * timeRatio * 100) / 100,
    easing,
    value: { ...createDefaultKeyframeTransform(), ...value },
  });

  if (preset === 'bounceIn') {
    base.keyframes = [
      mk('a', 0, 'bounce', { y: -Math.round(canvasWidth * 0.25), scaleX: 0.35, scaleY: 0.35, opacity: 0 }),
      mk('b', 0.45, 'easeInOut', { y: 0, scaleX: 1.08, scaleY: 0.94, opacity: 1 }),
      mk('c', 0.7, 'easeOut', { y: 0, scaleX: 1, scaleY: 1, opacity: 1 }),
    ];
  } else if (preset === 'floatLoop') {
    base.keyframes = [
      mk('a', 0, 'easeInOut', { y: 0, rotation: -3 }),
      mk('b', 0.5, 'easeInOut', { y: -Math.max(10, Math.round(canvasWidth * 0.05)), rotation: 3 }),
      mk('c', 1, 'easeInOut', { y: 0, rotation: -3 }),
    ];
  } else if (preset === 'spin360') {
    base.keyframes = [
      mk('a', 0, 'linear', { rotation: 0 }),
      mk('b', 1, 'linear', { rotation: 360 }),
    ];
  } else if (preset === 'pulseZoom') {
    base.keyframes = [
      mk('a', 0, 'easeInOut', { scaleX: 1, scaleY: 1 }),
      mk('b', 0.35, 'easeInOut', { scaleX: 1.24, scaleY: 1.24 }),
      mk('c', 0.7, 'easeInOut', { scaleX: 0.94, scaleY: 0.94 }),
      mk('d', 1, 'easeOut', { scaleX: 1, scaleY: 1 }),
    ];
  } else if (preset === 'elasticPop') {
    base.keyframes = [
      mk('a', 0, 'easeOut', { scaleX: 0.15, scaleY: 0.15, opacity: 0, skewX: -12 }),
      mk('b', 0.32, 'easeInOut', { scaleX: 1.18, scaleY: 0.86, opacity: 1, skewX: 8 }),
      mk('c', 0.56, 'easeInOut', { scaleX: 0.94, scaleY: 1.07, opacity: 1, skewX: -4 }),
      mk('d', 0.78, 'easeOut', { scaleX: 1, scaleY: 1, opacity: 1, skewX: 0 }),
    ];
  } else if (preset === 'shakeAlert') {
    const sx = Math.max(8, Math.round(canvasWidth * 0.025));
    base.keyframes = [
      mk('a', 0, 'linear', { x: 0, rotation: 0 }),
      mk('b', 0.12, 'linear', { x: -sx, rotation: -6, skewX: -6 }),
      mk('c', 0.25, 'linear', { x: sx, rotation: 6, skewX: 6 }),
      mk('d', 0.38, 'linear', { x: -sx * 0.7, rotation: -4, skewX: -4 }),
      mk('e', 0.52, 'linear', { x: sx * 0.5, rotation: 3, skewX: 3 }),
      mk('f', 0.68, 'easeOut', { x: 0, rotation: 0, skewX: 0 }),
    ];
  } else if (preset === 'pendulum') {
    base.keyframes = [
      mk('a', 0, 'easeInOut', { rotation: -22 }),
      mk('b', 0.5, 'easeInOut', { rotation: 22 }),
      mk('c', 1, 'easeInOut', { rotation: -22 }),
    ];
  } else if (preset === 'glitchFlicker') {
    const gx = Math.max(6, Math.round(canvasWidth * 0.02));
    base.keyframes = [
      mk('a', 0, 'hold', { x: 0, hueRotate: 0, contrast: 1, opacity: 1 }),
      mk('b', 0.18, 'hold', { x: -gx, hueRotate: 80, contrast: 1.5, skewX: 10, opacity: 0.78 }),
      mk('c', 0.25, 'hold', { x: gx, hueRotate: -60, contrast: 1.8, skewX: -8, opacity: 1 }),
      mk('d', 0.34, 'hold', { x: 0, hueRotate: 0, contrast: 1, skewX: 0, opacity: 1 }),
      mk('e', 0.62, 'hold', { x: gx * 0.7, hueRotate: 140, contrast: 1.6, opacity: 0.55 }),
      mk('f', 0.69, 'hold', { x: 0, hueRotate: 0, contrast: 1, opacity: 1 }),
      mk('g', 1, 'hold', { x: 0, hueRotate: 0, contrast: 1, opacity: 1 }),
    ];
  } else if (preset === 'orbitFloat') {
    const r = Math.max(24, Math.round(canvasWidth * 0.12));
    base.keyframes = [
      mk('a', 0, 'easeInOut', { x: r, y: 0, scaleX: 1, scaleY: 1 }),
      mk('b', 0.25, 'easeInOut', { x: 0, y: -Math.round(r * 0.55), scaleX: 0.88, scaleY: 0.88 }),
      mk('c', 0.5, 'easeInOut', { x: -r, y: 0, scaleX: 1, scaleY: 1 }),
      mk('d', 0.75, 'easeInOut', { x: 0, y: Math.round(r * 0.55), scaleX: 1.12, scaleY: 1.12 }),
      mk('e', 1, 'easeInOut', { x: r, y: 0, scaleX: 1, scaleY: 1 }),
    ];
  } else if (preset === 'cinematicZoom') {
    base.keyframes = [
      mk('a', 0, 'easeOut', { scaleX: 1.38, scaleY: 1.38, blur: 5, brightness: 0.65, saturate: 0.4, opacity: 0.2 }),
      mk('b', 0.35, 'easeInOut', { scaleX: 1.0, scaleY: 1.0, blur: 0, brightness: 1.06, saturate: 1.25, opacity: 1 }),
      mk('c', 0.82, 'easeIn', { scaleX: 1.08, scaleY: 1.08, blur: 0, brightness: 1.0, saturate: 1.05, opacity: 1 }),
      mk('d', 1, 'easeIn', { scaleX: 1.2, scaleY: 1.2, blur: 3, brightness: 0.85, saturate: 0.8, opacity: 0.8 }),
    ];
  } else if (preset === 'breathe') {
    base.keyframes = [
      mk('a', 0, 'easeInOut', { scaleX: 1, scaleY: 1, opacity: 0.94 }),
      mk('b', 0.5, 'easeInOut', { scaleX: 1.09, scaleY: 1.05, y: -Math.round(canvasWidth * 0.02), opacity: 1 }),
      mk('c', 1, 'easeInOut', { scaleX: 1, scaleY: 1, opacity: 0.94 }),
    ];
  } else if (preset === 'driftLeft') {
    const dx = Math.round(canvasWidth * 0.28);
    base.keyframes = [
      mk('a', 0, 'easeOut', { x: dx, skewX: -12, opacity: 0.2 }),
      mk('b', 0.45, 'easeOutBack', { x: 0, skewX: 6, opacity: 1 }),
      mk('c', 0.72, 'easeInOut', { x: 0, skewX: 0, opacity: 1 }),
      mk('d', 1, 'easeIn', { x: -dx, skewX: -10, opacity: 0.2 }),
    ];
  } else if (preset === 'neonPulse') {
    base.keyframes = [
      mk('a', 0, 'easeInOut', { brightness: 1, saturate: 1, hueRotate: 0, scaleX: 1, scaleY: 1 }),
      mk('b', 0.33, 'easeInOut', { brightness: 1.38, saturate: 1.85, hueRotate: 45, scaleX: 1.06, scaleY: 1.06 }),
      mk('c', 0.66, 'easeInOut', { brightness: 1.25, saturate: 1.65, hueRotate: -35, scaleX: 0.97, scaleY: 0.97 }),
      mk('d', 1, 'easeInOut', { brightness: 1, saturate: 1, hueRotate: 0, scaleX: 1, scaleY: 1 }),
    ];
  } else {
    // slideFade
    const dx = Math.round(canvasWidth * 0.32);
    base.keyframes = [
      mk('a', 0, 'easeOut', { x: -dx, opacity: 0, blur: 6 }),
      mk('b', 0.35, 'easeInOut', { x: 0, opacity: 1, blur: 0 }),
      mk('c', 0.8, 'easeIn', { x: 0, opacity: 1, blur: 0 }),
      mk('d', 1, 'easeIn', { x: dx, opacity: 0, blur: 6 }),
    ];
  }

  return base;
}

export function reverseLayerTrack(
  track: LayerKeyframeTrack | undefined,
  durationSec: number
): LayerKeyframeTrack {
  if (!track || track.keyframes.length === 0) return createDefaultLayerKeyframeTrack();
  const d = Math.max(0.5, durationSec);
  const reversed = track.keyframes.map((k) => ({
    ...k,
    time: Math.round(clampNum(d - k.time, 0, d) * 1000) / 1000,
  }));
  return { ...track, keyframes: sortKeyframes(reversed) };
}

export function stretchLayerTrack(
  track: LayerKeyframeTrack | undefined,
  factor: number,
  durationSec: number
): LayerKeyframeTrack {
  if (!track || track.keyframes.length === 0) return createDefaultLayerKeyframeTrack();
  const d = Math.max(0.5, durationSec);
  const stretched = track.keyframes.map((k) => ({
    ...k,
    time: Math.round(clampNum(k.time * factor, 0, d) * 1000) / 1000,
  }));
  return { ...track, keyframes: sortKeyframes(stretched) };
}

/**
 * Keyframes #1: Automatically closes a track into a seamless loop by mirroring
 * the opening keyframe's transform at durationSec.
 */
export function closeTrackLoop(
  track: LayerKeyframeTrack | undefined,
  durationSec: number
): LayerKeyframeTrack {
  if (!track || track.keyframes.length === 0) return createDefaultLayerKeyframeTrack();
  const d = Math.max(0.5, Math.round(durationSec * 1000) / 1000);
  const sorted = sortKeyframes(track.keyframes);
  const first = sorted[0];
  return upsertKeyframeAtTime(
    { ...track, keyframes: sorted },
    d,
    normalizeTransform(first.value),
    first.easing || 'easeInOut'
  );
}

/**
 * Keyframes #2: Mirrors an entire animation track horizontally across X
 * (inverts x, rotation, skewX and toggles flipX).
 */
export function mirrorTrackX(track: LayerKeyframeTrack | undefined): LayerKeyframeTrack {
  if (!track || track.keyframes.length === 0) return createDefaultLayerKeyframeTrack();
  const mirrored = track.keyframes.map((k) => {
    const v = normalizeTransform(k.value);
    return {
      ...k,
      value: {
        ...v,
        x: -v.x,
        rotation: -v.rotation,
        skewX: -(v.skewX ?? 0),
        flipX: !v.flipX,
      },
    };
  });
  return { ...track, keyframes: sortKeyframes(mirrored) };
}

export function clearLayerTrack(track?: LayerKeyframeTrack): LayerKeyframeTrack {
  return {
    anchorX: track?.anchorX ?? 0.5,
    anchorY: track?.anchorY ?? 0.5,
    keyframes: [],
  };
}

export function snapTimeToGrid(timeSec: number, stepSec = 0.25): number {
  if (!stepSec || stepSec <= 0) return timeSec;
  return Math.round(timeSec / stepSec) * stepSec;
}

export function findSurroundingKeyframeTimes(
  track: LayerKeyframeTrack | undefined,
  timeSec: number
): { prev: LayerKeyframe | null; next: LayerKeyframe | null } {
  if (!track || track.keyframes.length === 0) return { prev: null, next: null };
  const sorted = sortKeyframes(track.keyframes);
  let prev: LayerKeyframe | null = null;
  let next: LayerKeyframe | null = null;
  for (const kf of sorted) {
    if (kf.time < timeSec - KEYFRAME_TIME_EPSILON) {
      prev = kf;
    } else if (kf.time > timeSec + KEYFRAME_TIME_EPSILON && !next) {
      next = kf;
    }
  }
  return { prev, next };
}

export function mapLocalToKeyframeCanvas(
  lx: number,
  ly: number,
  ax: number,
  ay: number,
  tf: KeyframeTransform
): { x: number; y: number } {
  const sx = (lx - ax) * tf.scaleX * (tf.flipX ? -1 : 1);
  const sy = (ly - ay) * tf.scaleY * (tf.flipY ? -1 : 1);
  const skewTan = Math.tan(((tf.skewX ?? 0) * Math.PI) / 180);
  const dx = sx + skewTan * sy;
  const dy = sy;
  const rad = (tf.rotation * Math.PI) / 180;
  const co = Math.cos(rad);
  const si = Math.sin(rad);
  return {
    x: ax + tf.x + (dx * co - dy * si),
    y: ay + tf.y + (dx * si + dy * co),
  };
}

/**
 * Inverse-maps a point on the Keyframe composition canvas back into the
 * active layer's local bitmap coordinates so brush strokes land directly
 * beneath the cursor/finger regardless of translation, rotation, scale, skew, or flip.
 */
export function mapKeyframeCanvasToLocal(
  cx: number,
  cy: number,
  ax: number,
  ay: number,
  tf: KeyframeTransform
): { x: number; y: number } {
  const tx = cx - (ax + tf.x);
  const ty = cy - (ay + tf.y);
  const rad = (tf.rotation * Math.PI) / 180;
  const co = Math.cos(rad);
  const si = Math.sin(rad);
  // Inverse rotation
  const dx = tx * co + ty * si;
  const dy = -tx * si + ty * co;
  // Inverse skewX
  const skewTan = Math.tan(((tf.skewX ?? 0) * Math.PI) / 180);
  const sx = dx - skewTan * dy;
  const sy = dy;
  // Inverse scale & flip
  const fx = tf.scaleX * (tf.flipX ? -1 : 1);
  const fy = tf.scaleY * (tf.flipY ? -1 : 1);
  const safeFx = Math.abs(fx) < 0.0001 ? (fx < 0 ? -0.0001 : 0.0001) : fx;
  const safeFy = Math.abs(fy) < 0.0001 ? (fy < 0 ? -0.0001 : 0.0001) : fy;
  return {
    x: sx / safeFx + ax,
    y: sy / safeFy + ay,
  };
}
