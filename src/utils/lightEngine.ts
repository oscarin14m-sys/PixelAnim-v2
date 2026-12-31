export type LightPresetId =
  | 'sun'
  | 'sunset'
  | 'golden'
  | 'studio'
  | 'spot'
  | 'moon'
  | 'neon'
  | 'aurora'
  | 'candle'
  | 'dramatic';

export interface LightPresetDef {
  id: LightPresetId;
  label: string;
  color: string;
  shadowTint: string;
  intensity: number; // 0.1..1.5
  radius: number; // 0.15..1.5 (relative to max canvas dimension)
  rays: boolean;
  shadowStrength: number; // 0..1
  castShadow: boolean;
  dustMotes: boolean;
  lensFlare: boolean;
  ambientDarkness?: number; // 0..0.85
  blendMode: GlobalCompositeOperation;
}

export interface LightConfig {
  preset: LightPresetId;
  x: number; // canvas coordinate
  y: number; // canvas coordinate
  color: string;
  shadowColor?: string; // custom shadow tint overriding preset.shadowTint
  intensity: number; // 0.1..1.5
  radius: number; // 0.15..1.5
  rays: boolean;
  shadowStrength: number; // 0..1
  castShadow?: boolean; // projects a soft directional cast shadow behind illuminated objects
  dustMotes?: boolean; // subtle atmospheric bokeh/dust motes inside light cone
  lensFlare?: boolean; // photographic aperture ghosts, starburst & subtle anamorphic streak
  rimStrength?: number; // 0..1.5 directional rim highlight intensity
  ambientDarkness?: number; // 0..0.85 cinematic darkness falloff around the light source
  affectAllLayers?: boolean; // default true: illuminates all layers whose receiveLight !== false
}

export const LIGHT_PRESETS: LightPresetDef[] = [
  {
    id: 'sun',
    label: 'Sol',
    color: '#fff1b8',
    shadowTint: '#17233f',
    intensity: 0.96,
    radius: 1.0,
    rays: true,
    shadowStrength: 0.42,
    castShadow: true,
    dustMotes: true,
    lensFlare: true,
    blendMode: 'screen',
  },
  {
    id: 'sunset',
    label: 'Atardecer',
    color: '#ff7b3b',
    shadowTint: '#251538',
    intensity: 1.0,
    radius: 1.08,
    rays: true,
    shadowStrength: 0.52,
    castShadow: true,
    dustMotes: true,
    lensFlare: true,
    blendMode: 'screen',
  },
  {
    id: 'golden',
    label: 'Dorada',
    color: '#ffc86b',
    shadowTint: '#221c3a',
    intensity: 0.94,
    radius: 1.12,
    rays: true,
    shadowStrength: 0.4,
    castShadow: true,
    dustMotes: true,
    lensFlare: true,
    blendMode: 'screen',
  },
  {
    id: 'studio',
    label: 'Estudio',
    color: '#f8fafc',
    shadowTint: '#0f172a',
    intensity: 0.85,
    radius: 0.92,
    rays: false,
    shadowStrength: 0.36,
    castShadow: true,
    dustMotes: false,
    lensFlare: false,
    blendMode: 'screen',
  },
  {
    id: 'spot',
    label: 'Foco',
    color: '#ffffff',
    shadowTint: '#0b1020',
    intensity: 1.12,
    radius: 0.7,
    rays: true,
    shadowStrength: 0.62,
    castShadow: true,
    dustMotes: true,
    lensFlare: true,
    blendMode: 'screen',
  },
  {
    id: 'moon',
    label: 'Luna',
    color: '#93c5fd',
    shadowTint: '#090f24',
    intensity: 0.78,
    radius: 0.94,
    rays: false,
    shadowStrength: 0.54,
    castShadow: true,
    dustMotes: true,
    lensFlare: false,
    blendMode: 'screen',
  },
  {
    id: 'neon',
    label: 'Neón',
    color: '#f472b6',
    shadowTint: '#1a0b2e',
    intensity: 1.05,
    radius: 0.8,
    rays: false,
    shadowStrength: 0.38,
    castShadow: false,
    dustMotes: true,
    lensFlare: true,
    ambientDarkness: 0.18,
    blendMode: 'screen',
  },
  {
    id: 'aurora',
    label: 'Aurora',
    color: '#2dd4bf',
    shadowTint: '#0b1f33',
    intensity: 0.92,
    radius: 1.18,
    rays: true,
    shadowStrength: 0.44,
    castShadow: false,
    dustMotes: true,
    lensFlare: false,
    ambientDarkness: 0.24,
    blendMode: 'screen',
  },
  {
    id: 'candle',
    label: 'Vela',
    color: '#ffaa44',
    shadowTint: '#2a1410',
    intensity: 1.08,
    radius: 0.62,
    rays: false,
    shadowStrength: 0.65,
    castShadow: true,
    dustMotes: true,
    lensFlare: true,
    ambientDarkness: 0.42,
    blendMode: 'screen',
  },
  {
    id: 'dramatic',
    label: 'Dramática',
    color: '#e0f2fe',
    shadowTint: '#020617',
    intensity: 1.24,
    radius: 0.78,
    rays: true,
    shadowStrength: 0.78,
    castShadow: true,
    dustMotes: true,
    lensFlare: true,
    ambientDarkness: 0.48,
    blendMode: 'screen',
  },
];

export function getLightPreset(presetId: LightPresetId): LightPresetDef {
  return LIGHT_PRESETS.find((p) => p.id === presetId) || LIGHT_PRESETS[0];
}

export function createDefaultLightConfig(
  canvasWidth: number,
  canvasHeight: number,
  presetId: LightPresetId = 'sun'
): LightConfig {
  const preset = getLightPreset(presetId);
  return {
    preset: preset.id,
    x: Math.round(canvasWidth * 0.22),
    y: Math.round(canvasHeight * 0.18),
    color: preset.color,
    shadowColor: preset.shadowTint,
    intensity: preset.intensity,
    radius: preset.radius,
    rays: preset.rays,
    shadowStrength: preset.shadowStrength,
    castShadow: preset.castShadow,
    dustMotes: preset.dustMotes,
    lensFlare: preset.lensFlare,
    rimStrength: 1.0,
    ambientDarkness: preset.ambientDarkness ?? 0,
    affectAllLayers: true,
  };
}

/**
 * Determines whether a layer interacts with lighting layers and live light previews.
 * Light layers themselves and group headers never receive shadow/rim passes.
 */
export function doesLayerReceiveLight(layer: {
  visible: boolean;
  isGroup?: boolean;
  receiveLight?: boolean;
  lightConfig?: LightConfig;
}): boolean {
  if (!layer.visible || layer.isGroup || layer.lightConfig) return false;
  return layer.receiveLight !== false;
}

export interface LightDirection {
  dx: number;
  dy: number;
  dist: number;
  angleRad: number;
  angleDeg: number;
  oppX: number;
  oppY: number;
}

/**
 * Computes unit direction from center toward the light source and the opposite shadow vector.
 */
export function computeLightDirection(
  lightX: number,
  lightY: number,
  centerX: number,
  centerY: number
): LightDirection {
  const vx = lightX - centerX;
  const vy = lightY - centerY;
  const dist = Math.hypot(vx, vy);
  if (dist < 0.0001) {
    return {
      dx: -0.7071,
      dy: -0.7071,
      dist: 0,
      angleRad: -Math.PI * 0.75,
      angleDeg: -135,
      oppX: 0.7071,
      oppY: 0.7071,
    };
  }
  const dx = vx / dist;
  const dy = vy / dist;
  const angleRad = Math.atan2(dy, dx);
  return {
    dx,
    dy,
    dist,
    angleRad,
    angleDeg: (angleRad * 180) / Math.PI,
    oppX: -dx,
    oppY: -dy,
  };
}

function parseHexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const n = parseInt(full, 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

function drawHexPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotation = 0
): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rotation + (i * Math.PI) / 3;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// Fast deterministic integer bit-hash so dust motes never flicker while scrubbing keyframes
function detRand(seed: number): number {
  let h = Math.imul(Math.floor(seed * 1024) ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const lightScratchCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;

/**
 * Renders physically-inspired directional sunlight, volumetric god rays, dust motes,
 * photographic lens flare, projected cast shadows, cool-tinted shadow terminator,
 * key-wrap diffuse, and two-pass rim highlights onto targetCtx.
 *
 * Designed to stay silky smooth in real time for Pixel Art, HD, and animated Keyframes.
 */
export type LightRenderPass = 'full' | 'shadow' | 'lit' | 'object' | 'atmosphere';

export function renderLightEffectOnCanvas(
  targetCtx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement | null,
  cfg: LightConfig,
  options?: {
    includeShadowOnLayer?: boolean;
    drawIntoSeparateLightLayer?: boolean;
    timeSec?: number;
    renderPass?: LightRenderPass;
  }
): void {
  const w = targetCtx.canvas.width;
  const h = targetCtx.canvas.height;
  if (w <= 0 || h <= 0) return;

  const pass: LightRenderPass = options?.renderPass ?? 'full';
  const doShadow = pass === 'full' || pass === 'object' || pass === 'shadow';
  const doLit = pass === 'full' || pass === 'object' || pass === 'lit';
  const doAtmosphere = pass === 'full' || pass === 'atmosphere';

  const preset = getLightPreset(cfg.preset);
  const { r, g, b } = parseHexToRgb(cfg.color || preset.color);
  const sh = parseHexToRgb(cfg.shadowColor || preset.shadowTint);
  const intensity = Math.max(0.05, Math.min(1.5, cfg.intensity));
  const rimAmt = Math.max(0, Math.min(1.5, cfg.rimStrength ?? 1.0));
  const ambientDark = Math.max(0, Math.min(0.85, cfg.ambientDarkness ?? preset.ambientDarkness ?? 0));
  const maxDim = Math.max(w, h);
  const rad = Math.max(24, maxDim * Math.max(0.15, Math.min(1.5, cfg.radius)));
  const dir = computeLightDirection(cfg.x, cfg.y, w / 2, h / 2);
  const tPhase = options?.timeSec ?? 0;

  const useCastShadow = cfg.castShadow ?? preset.castShadow;
  const useDustMotes = cfg.dustMotes ?? preset.dustMotes;
  const useLensFlare = cfg.lensFlare ?? preset.lensFlare;

  // 1) Object interaction passes: cast shadow, shadow terminator, key-wrap diffuse & 2-pass rim highlight
  if ((doShadow || doLit) && sourceCanvas && sourceCanvas.width > 0 && sourceCanvas.height > 0 && typeof document !== 'undefined') {
    const scratch = lightScratchCanvas ?? document.createElement('canvas');
    if (scratch.width !== w) scratch.width = w;
    if (scratch.height !== h) scratch.height = h;
    const rx = scratch.getContext('2d');
    if (rx) {
      rx.clearRect(0, 0, w, h);
      // 1a) Projected directional cast shadow shifted away from the light source
      if (doShadow && useCastShadow && (options?.includeShadowOnLayer ?? true) && cfg.shadowStrength > 0.04) {
        const castDist = Math.max(4, Math.min(44, maxDim * 0.036 * (0.4 + cfg.shadowStrength * 0.9)));
        rx.clearRect(0, 0, w, h);
        rx.drawImage(sourceCanvas, 0, 0, w, h);
        rx.globalCompositeOperation = 'source-in';
        rx.fillStyle = `rgb(${sh.r},${sh.g},${sh.b})`;
        rx.fillRect(0, 0, w, h);
        rx.globalCompositeOperation = 'source-over';

        targetCtx.save();
        targetCtx.globalCompositeOperation = options?.drawIntoSeparateLightLayer
          ? 'source-over'
          : 'multiply';
        targetCtx.globalAlpha = Math.min(0.48, cfg.shadowStrength * 0.5);
        if ('filter' in targetCtx && maxDim >= 96) {
          targetCtx.filter = `blur(${Math.max(2, Math.round(maxDim * 0.012))}px)`;
        }
        targetCtx.drawImage(scratch, dir.oppX * castDist, dir.oppY * castDist, w, h);
        targetCtx.restore();
      }

      if (doLit) {
        // 1b) Cool-tinted opposite-side ambient shadow terminator (clipped strictly inside object alpha)
        if ((options?.includeShadowOnLayer ?? true) && cfg.shadowStrength > 0.01) {
          rx.clearRect(0, 0, w, h);
          rx.drawImage(sourceCanvas, 0, 0, w, h);
          rx.globalCompositeOperation = 'source-in';
          const sg = rx.createLinearGradient(
            cfg.x,
            cfg.y,
            w / 2 + dir.oppX * maxDim * 0.72,
            h / 2 + dir.oppY * maxDim * 0.72
          );
          sg.addColorStop(0, `rgba(${sh.r},${sh.g},${sh.b},0)`);
          sg.addColorStop(0.42, `rgba(${sh.r},${sh.g},${sh.b},${(cfg.shadowStrength * 0.18).toFixed(3)})`);
          sg.addColorStop(0.75, `rgba(${sh.r},${sh.g},${sh.b},${(cfg.shadowStrength * 0.6).toFixed(3)})`);
          sg.addColorStop(1, `rgba(${sh.r},${sh.g},${sh.b},${(cfg.shadowStrength * 0.88).toFixed(3)})`);
          rx.fillStyle = sg;
          rx.fillRect(0, 0, w, h);
          rx.globalCompositeOperation = 'source-over';

          targetCtx.save();
          targetCtx.globalCompositeOperation = options?.drawIntoSeparateLightLayer
            ? 'source-over'
            : 'multiply';
          targetCtx.globalAlpha = Math.min(0.88, cfg.shadowStrength * 0.88);
          targetCtx.drawImage(scratch, 0, 0);
          targetCtx.restore();
        }

        // 1c) Key-wrap warm/colored diffuse bounce on the sun-facing side of affected objects
        rx.clearRect(0, 0, w, h);
        rx.drawImage(sourceCanvas, 0, 0, w, h);
        rx.globalCompositeOperation = 'source-in';
        const dg = rx.createRadialGradient(cfg.x, cfg.y, 0, cfg.x, cfg.y, rad * 0.96);
        dg.addColorStop(0, `rgba(${Math.min(255, r + 45)},${Math.min(255, g + 45)},${Math.min(255, b + 45)},${Math.min(0.85, intensity * 0.65).toFixed(3)})`);
        dg.addColorStop(0.38, `rgba(${r},${g},${b},${Math.min(0.55, intensity * 0.4).toFixed(3)})`);
        dg.addColorStop(1, `rgba(${r},${g},${b},0)`);
        rx.fillStyle = dg;
        rx.fillRect(0, 0, w, h);
        rx.globalCompositeOperation = 'source-over';

        targetCtx.save();
        targetCtx.globalCompositeOperation = 'screen';
        targetCtx.globalAlpha = Math.min(0.88, intensity * 0.75);
        targetCtx.drawImage(scratch, 0, 0);
        targetCtx.restore();

        // 1d) Two-pass directional rim highlight (soft colored scatter + crisp bright specular core)
        if (rimAmt > 0.02) {
          const baseShift = Math.max(1.5, Math.min(8, maxDim * 0.0085));
          const rimPasses = [
            {
              shift: baseShift * 1.45,
              color: `rgb(${r},${g},${b})`,
              alpha: Math.min(0.72, intensity * 0.45 * rimAmt),
              blur: maxDim >= 96 ? Math.max(1, Math.round(maxDim * 0.004)) : 0,
            },
            {
              shift: baseShift * 0.68,
              color: `rgb(${Math.min(255, r + 80)},${Math.min(255, g + 80)},${Math.min(255, b + 80)})`,
              alpha: Math.min(0.95, intensity * 0.78 * rimAmt),
              blur: 0,
            },
          ];

          for (const rp of rimPasses) {
            rx.clearRect(0, 0, w, h);
            rx.drawImage(sourceCanvas, 0, 0, w, h);
            rx.globalCompositeOperation = 'destination-out';
            rx.drawImage(sourceCanvas, dir.oppX * rp.shift, dir.oppY * rp.shift, w, h);
            // Erase outer canvas-frame margin so full-bleed backgrounds do not get an artificial frame border
            const edgeClear = Math.ceil(rp.shift) + 1;
            rx.fillStyle = '#000';
            rx.fillRect(0, 0, w, edgeClear);
            rx.fillRect(0, h - edgeClear, w, edgeClear);
            rx.fillRect(0, 0, edgeClear, h);
            rx.fillRect(w - edgeClear, 0, edgeClear, h);
            rx.globalCompositeOperation = 'source-in';
            rx.fillStyle = rp.color;
            rx.fillRect(0, 0, w, h);
            rx.globalCompositeOperation = 'source-over';

            targetCtx.save();
            targetCtx.globalCompositeOperation = 'screen';
            targetCtx.globalAlpha = rp.alpha;
            if (rp.blur > 0 && 'filter' in targetCtx) {
              targetCtx.filter = `blur(${rp.blur}px)`;
            }
            targetCtx.drawImage(scratch, 0, 0);
            targetCtx.restore();
          }
        }
      }
    }
  }

  if (!doAtmosphere) return;

  // 1e) Optional cinematic ambient darkness vignette anchored around the light source
  if (ambientDark > 0.01 && !options?.drawIntoSeparateLightLayer) {
    targetCtx.save();
    targetCtx.globalCompositeOperation = 'multiply';
    const vig = targetCtx.createRadialGradient(cfg.x, cfg.y, rad * 0.16, cfg.x, cfg.y, Math.max(w, h) * 1.15);
    vig.addColorStop(0, 'rgba(255,255,255,1)');
    vig.addColorStop(0.55, `rgba(${Math.round(255 - (255 - sh.r) * ambientDark * 0.55)},${Math.round(255 - (255 - sh.g) * ambientDark * 0.55)},${Math.round(255 - (255 - sh.b) * ambientDark * 0.55)},1)`);
    vig.addColorStop(1, `rgba(${Math.round(255 - (255 - sh.r) * ambientDark)},${Math.round(255 - (255 - sh.g) * ambientDark)},${Math.round(255 - (255 - sh.b) * ambientDark)},1)`);
    targetCtx.fillStyle = vig;
    targetCtx.fillRect(0, 0, w, h);
    targetCtx.restore();
  }

  // 2) Dual-layer radial atmospheric scattering glow
  targetCtx.save();
  targetCtx.globalCompositeOperation = 'screen';
  const glow = targetCtx.createRadialGradient(cfg.x, cfg.y, 0, cfg.x, cfg.y, rad);
  glow.addColorStop(0, `rgba(255,255,255,${Math.min(1, intensity * 0.78).toFixed(3)})`);
  glow.addColorStop(0.11, `rgba(${Math.min(255, r + 35)},${Math.min(255, g + 35)},${Math.min(255, b + 35)},${Math.min(0.95, intensity * 0.62).toFixed(3)})`);
  glow.addColorStop(0.32, `rgba(${r},${g},${b},${Math.min(0.55, intensity * 0.28).toFixed(3)})`);
  glow.addColorStop(0.68, `rgba(${r},${g},${b},${Math.min(0.24, intensity * 0.09).toFixed(3)})`);
  glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
  targetCtx.fillStyle = glow;
  targetCtx.fillRect(0, 0, w, h);
  targetCtx.restore();

  // 3) Volumetric God Rays (wide soft scatter shafts + sharp inner sunbeams)
  if (cfg.rays) {
    const baseAngle = Math.atan2(h / 2 - cfg.y, w / 2 - cfg.x);
    const rayCount = cfg.preset === 'spot' ? 6 : 11;
    const spread = cfg.preset === 'spot' ? 0.44 : 1.68;
    targetCtx.save();
    targetCtx.globalCompositeOperation = 'screen';
    for (let i = 0; i < rayCount; i++) {
      const t = i / (rayCount - 1) - 0.5;
      const sway = Math.sin(tPhase * 0.6 + i * 1.9) * 0.014;
      const angle = baseAngle + t * spread + Math.sin(i * 2.13) * 0.055 + sway;
      const rayLen = rad * (1.08 + (i % 3) * 0.3);
      const wideHalf = rayLen * (cfg.preset === 'spot' ? 0.11 : 0.068 + (i % 2) * 0.036);
      const narrowHalf = wideHalf * 0.36;
      const tipX = cfg.x + Math.cos(angle) * rayLen;
      const tipY = cfg.y + Math.sin(angle) * rayLen;
      const perpX = -Math.sin(angle);
      const perpY = Math.cos(angle);
      const beamAlpha = Math.min(
        0.46,
        intensity * (cfg.preset === 'spot' ? 0.34 : 0.17 - (i % 3) * 0.03)
      );

      // Soft wide scatter shaft
      const bgWide = targetCtx.createLinearGradient(cfg.x, cfg.y, tipX, tipY);
      bgWide.addColorStop(0, `rgba(${r},${g},${b},${(beamAlpha * 0.8).toFixed(3)})`);
      bgWide.addColorStop(0.32, `rgba(${r},${g},${b},${(beamAlpha * 0.42).toFixed(3)})`);
      bgWide.addColorStop(1, `rgba(${r},${g},${b},0)`);
      targetCtx.fillStyle = bgWide;
      targetCtx.beginPath();
      targetCtx.moveTo(cfg.x + perpX * 4, cfg.y + perpY * 4);
      targetCtx.lineTo(tipX + perpX * wideHalf, tipY + perpY * wideHalf);
      targetCtx.lineTo(tipX - perpX * wideHalf, tipY - perpY * wideHalf);
      targetCtx.lineTo(cfg.x - perpX * 4, cfg.y - perpY * 4);
      targetCtx.closePath();
      targetCtx.fill();

      // Bright crisp core ray
      const bgCore = targetCtx.createLinearGradient(cfg.x, cfg.y, tipX * 0.92 + cfg.x * 0.08, tipY * 0.92 + cfg.y * 0.08);
      bgCore.addColorStop(0, `rgba(255,255,255,${Math.min(0.65, beamAlpha * 1.4).toFixed(3)})`);
      bgCore.addColorStop(0.24, `rgba(${r},${g},${b},${(beamAlpha * 0.9).toFixed(3)})`);
      bgCore.addColorStop(1, `rgba(${r},${g},${b},0)`);
      targetCtx.fillStyle = bgCore;
      targetCtx.beginPath();
      targetCtx.moveTo(cfg.x + perpX * 1.5, cfg.y + perpY * 1.5);
      targetCtx.lineTo(tipX + perpX * narrowHalf, tipY + perpY * narrowHalf);
      targetCtx.lineTo(tipX - perpX * narrowHalf, tipY - perpY * narrowHalf);
      targetCtx.lineTo(cfg.x - perpX * 1.5, cfg.y - perpY * 1.5);
      targetCtx.closePath();
      targetCtx.fill();
    }
    targetCtx.restore();
  }

  // 4) Floating sunlit dust / bokeh motes drifting along the light beam
  if (useDustMotes && maxDim >= 64) {
    const baseAngle = Math.atan2(h / 2 - cfg.y, w / 2 - cfg.x);
    const spread = cfg.preset === 'spot' ? 0.5 : 1.5;
    const moteCount = Math.min(34, Math.max(10, Math.round(maxDim / 32)));
    targetCtx.save();
    targetCtx.globalCompositeOperation = 'screen';
    for (let i = 0; i < moteCount; i++) {
      const a = baseAngle + (detRand(i * 3.1) - 0.5) * spread;
      const dist = (0.08 + detRand(i * 7.7) * 0.85) * rad;
      const driftX = Math.sin(tPhase * (0.4 + detRand(i * 2.3) * 0.6) + i) * (maxDim * 0.012);
      const driftY = Math.cos(tPhase * (0.35 + detRand(i * 5.9) * 0.5) + i * 1.7) * (maxDim * 0.012);
      const mx = cfg.x + Math.cos(a) * dist + driftX;
      const my = cfg.y + Math.sin(a) * dist + driftY;
      const mr = Math.max(1, maxDim * (0.002 + detRand(i * 11.3) * 0.006));
      const ma = Math.min(0.55, intensity * (0.14 + detRand(i * 13.7) * 0.28) * (1 - dist / (rad * 1.15)));
      if (ma <= 0.01) continue;
      const mg = targetCtx.createRadialGradient(mx, my, 0, mx, my, mr * 2);
      mg.addColorStop(0, `rgba(255,255,255,${ma.toFixed(3)})`);
      mg.addColorStop(0.5, `rgba(${r},${g},${b},${(ma * 0.7).toFixed(3)})`);
      mg.addColorStop(1, `rgba(${r},${g},${b},0)`);
      targetCtx.fillStyle = mg;
      targetCtx.beginPath();
      targetCtx.arc(mx, my, mr * 2, 0, Math.PI * 2);
      targetCtx.fill();
    }
    targetCtx.restore();
  }

  // 5) Realistic solar corona, subtle anamorphic streak & hexagonal aperture lens flare ghosts
  const coreR = Math.max(5, Math.min(34, maxDim * 0.036));
  targetCtx.save();
  targetCtx.globalCompositeOperation = 'screen';
  const core = targetCtx.createRadialGradient(cfg.x, cfg.y, 0, cfg.x, cfg.y, coreR * 2.8);
  core.addColorStop(0, `rgba(255,255,255,${Math.min(1, intensity).toFixed(3)})`);
  core.addColorStop(0.24, `rgba(${Math.min(255, r + 55)},${Math.min(255, g + 55)},${Math.min(255, b + 55)},${Math.min(0.92, intensity * 0.85).toFixed(3)})`);
  core.addColorStop(0.55, `rgba(${r},${g},${b},${Math.min(0.42, intensity * 0.32).toFixed(3)})`);
  core.addColorStop(1, `rgba(${r},${g},${b},0)`);
  targetCtx.fillStyle = core;
  targetCtx.beginPath();
  targetCtx.arc(cfg.x, cfg.y, coreR * 2.8, 0, Math.PI * 2);
  targetCtx.fill();

  if (useLensFlare && cfg.preset !== 'moon') {
    // Horizontal anamorphic flare streak
    const streakW = Math.min(w * 0.85, coreR * 12);
    const streakH = Math.max(2, coreR * 0.38);
    const st = targetCtx.createLinearGradient(cfg.x - streakW, cfg.y, cfg.x + streakW, cfg.y);
    st.addColorStop(0, `rgba(${r},${g},${b},0)`);
    st.addColorStop(0.46, `rgba(${r},${g},${b},${Math.min(0.32, intensity * 0.22).toFixed(3)})`);
    st.addColorStop(0.5, `rgba(255,255,255,${Math.min(0.55, intensity * 0.42).toFixed(3)})`);
    st.addColorStop(0.54, `rgba(${r},${g},${b},${Math.min(0.32, intensity * 0.22).toFixed(3)})`);
    st.addColorStop(1, `rgba(${r},${g},${b},0)`);
    targetCtx.fillStyle = st;
    targetCtx.fillRect(cfg.x - streakW, cfg.y - streakH * 0.5, streakW * 2, streakH);

    // Hexagonal camera aperture ghosts along the optical axis through center
    const cx = w / 2;
    const cy = h / 2;
    const ghosts = [
      { f: 0.48, size: 0.65, alpha: 0.14, col: `${r},${g},${b}` },
      { f: 0.82, size: 1.05, alpha: 0.09, col: `180,220,255` },
      { f: 1.18, size: 1.4, alpha: 0.12, col: `${r},${g},${b}` },
      { f: 1.56, size: 0.72, alpha: 0.15, col: `255,210,170` },
    ];
    for (const gh of ghosts) {
      const gx = cfg.x + (cx - cfg.x) * gh.f;
      const gy = cfg.y + (cy - cfg.y) * gh.f;
      const gr = coreR * gh.size;
      const ga = Math.min(0.28, intensity * gh.alpha);
      targetCtx.fillStyle = `rgba(${gh.col},${ga.toFixed(3)})`;
      targetCtx.strokeStyle = `rgba(255,255,255,${(ga * 0.9).toFixed(3)})`;
      targetCtx.lineWidth = Math.max(0.75, gr * 0.06);
      drawHexPolygon(targetCtx, gx, gy, gr, Math.PI / 6);
      targetCtx.fill();
      targetCtx.stroke();
    }

    // Crisp 6-point optical diffraction starburst right on the light core
    const starLen = coreR * 4.4;
    const starW = Math.max(0.9, coreR * 0.11);
    targetCtx.save();
    targetCtx.translate(cfg.x, cfg.y);
    for (let s = 0; s < 3; s++) {
      targetCtx.save();
      targetCtx.rotate((s * Math.PI) / 3);
      const sg = targetCtx.createLinearGradient(-starLen, 0, starLen, 0);
      sg.addColorStop(0, `rgba(${r},${g},${b},0)`);
      sg.addColorStop(0.45, `rgba(${Math.min(255, r + 60)},${Math.min(255, g + 60)},${Math.min(255, b + 60)},${Math.min(0.4, intensity * 0.28).toFixed(3)})`);
      sg.addColorStop(0.5, `rgba(255,255,255,${Math.min(0.75, intensity * 0.58).toFixed(3)})`);
      sg.addColorStop(0.55, `rgba(${Math.min(255, r + 60)},${Math.min(255, g + 60)},${Math.min(255, b + 60)},${Math.min(0.4, intensity * 0.28).toFixed(3)})`);
      sg.addColorStop(1, `rgba(${r},${g},${b},0)`);
      targetCtx.fillStyle = sg;
      targetCtx.fillRect(-starLen, -starW * 0.5, starLen * 2, starW);
      targetCtx.restore();
    }
    targetCtx.restore();
  }
  targetCtx.restore();
}
