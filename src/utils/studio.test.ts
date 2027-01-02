import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildZipBytes, computeCrc32, stringToUtf8Bytes } from './indexedDbStorage';
import {
  detectRuntimePlatform,
  nativeOpenExternalUrl,
  nativeReadTile,
  nativeSaveExportFile,
  nativeWriteTile,
} from './nativePlatform';
import {
  APP_VERSION,
  compareVersions,
  normalizeVersionTag,
  parseUpdateCheckResponse,
} from './appVersion';
import { SparseTiledLayer, getCoveredTileCoords } from './tileEngine';
import { applyPixelFilterSync, runPixelFilterOffThread } from './workerCompute';
import {
  analyzePaletteHistogram,
  applyAdjustmentBrushStepRGBA,
  applyDirectionalRampShadeRGBA,
  applyLiquifyStepRGBA,
  buildSpriteSheetMetadata,
  computeGapClosingFloodFill,
  computeLayerAlignOffsets,
  rasterToSvgString,
  replaceColorRGBA,
  shiftLayerWrapRGBA,
  smartAutoOutlineRGBA,
} from './pixelAndImageTools';
import {
  SHORTCUT_PROFILES,
  applyAdjustmentRGBA,
  computeAudioWaveformPeaks,
  createDefaultAdjustmentConfig,
  createDefaultCanvasRuler,
  createDefaultCharacterRig,
  evaluateCubicBezierEasing,
  sampleCubicBezier,
  snapPointToRuler,
  solveBoneChainFK,
} from './studioExtras';
import {
  createScene3DPrimitive,
  evaluateCamera3DAtTime,
  exportObject3DToOBJString,
  parseSimpleOBJToGroup,
  snapVec3ToStage,
} from './scene3DExtras';
import {
  SCENE_3D_BRUSHES,
  SCENE_3D_BRUSH_CATEGORIES,
  SCENE_3D_RADIAL_OPTIONS,
  generateHelixPhasePoints,
  generateWaveStrokePoints,
  generateZigzagStrokePoints,
  samplePolylineEvenly,
} from './scene3DData';
import {
  buildGroundShadowDisc,
  buildStrokeMesh,
  buildWorldSymmetryAxes,
  disposeObject3D,
} from './scene3DBuilder';
import {
  computeHarmonyColors,
  generateHueShiftedRamp,
  hexToRgb,
  hsvToRgb,
  rgbToHex,
  rgbToHsv,
} from './color';
import {
  bresenhamLine,
  classifyMultiFingerTap,
  computeContentBBox,
  computeFloodFillPixels,
  filterPixelPerfectPoints,
  getSymmetryPoints,
} from './geometry';
import { encodeAnimatedGif } from './gifEncoder';
import {
  bufferToLogicalCoord,
  clampCanvasDim,
  computeSafeWorkingDimensions,
  formatDimCompact,
  formatDimensionsPair,
  logicalToBufferSize,
} from './canvasScale';
import {
  mapKeyframeCanvasToLocal,
  mapLocalToKeyframeCanvas,
} from './keyframeEngine';
import {
  LIGHT_PRESETS,
  computeLightDirection,
  createDefaultLightConfig,
  doesLayerReceiveLight,
} from './lightEngine';
import { TOOLS } from '../data/brushesAndTools';
import { clampBrushSpacing, computeSpacedStep } from './brushEngine';

test('hexToRgb and rgbToHex round-trip accurately', () => {
  const rgb = hexToRgb('#4a90d9');
  assert.deepEqual(rgb, { r: 74, g: 144, b: 217 });
  assert.equal(rgbToHex(rgb.r, rgb.g, rgb.b), '#4a90d9');

  const shortHex = hexToRgb('#f0a');
  assert.deepEqual(shortHex, { r: 255, g: 0, b: 170 });
});

test('HSV <-> RGB conversions preserve hue and values', () => {
  const hsv = rgbToHsv(74, 144, 217);
  const back = hsvToRgb(hsv.h, hsv.s, hsv.v);
  assert.ok(Math.abs(back.r - 74) <= 1);
  assert.ok(Math.abs(back.g - 144) <= 1);
  assert.ok(Math.abs(back.b - 217) <= 1);
});

test('harmonies and 5-tone shading ramp produce valid 6-digit hex colors', () => {
  const harmonies = computeHarmonyColors({ h: 210, s: 0.7, v: 0.85 });
  assert.equal(harmonies.length, 5);
  harmonies.forEach((c) => assert.match(c, /^#[0-9a-f]{6}$/));

  const ramp = generateHueShiftedRamp({ h: 210, s: 0.7, v: 0.85 });
  assert.equal(ramp.length, 5);
  ramp.forEach((c) => assert.match(c, /^#[0-9a-f]{6}$/));
});

test('filterPixelPerfectPoints eliminates L-shaped stair-stepping corners', () => {
  const input = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 2, y: 1 },
    { x: 2, y: 2 },
  ];
  const filtered = filterPixelPerfectPoints(input);
  assert.deepEqual(filtered, [
    { x: 0, y: 0 },
    { x: 1, y: 1 },
    { x: 2, y: 2 },
  ]);
});

test('getSymmetryPoints generates expected mirror and radial points', () => {
  const xyPts = getSymmetryPoints(2, 3, 10, 10, 'XY');
  assert.deepEqual(xyPts, [
    { x: 2, y: 3 },
    { x: 7, y: 3 },
    { x: 2, y: 6 },
    { x: 7, y: 6 },
  ]);

  const radPts = getSymmetryPoints(10, 5, 10, 10, 'RAD4');
  assert.equal(radPts.length, 4);
});

test('bresenhamLine connects endpoints cleanly', () => {
  const line = bresenhamLine(0, 0, 3, 2);
  assert.deepEqual(line[0], { x: 0, y: 0 });
  assert.deepEqual(line[line.length - 1], { x: 3, y: 2 });
  assert.equal(line.length, 4);
});

test('computeContentBBox and computeFloodFillPixels operate accurately on RGBA buffers', () => {
  const w = 4;
  const h = 4;
  const buf = new Uint8ClampedArray(w * h * 4);
  // Put opaque pixel at (1,1) and (2,2)
  buf[(1 * w + 1) * 4 + 3] = 255;
  buf[(2 * w + 2) * 4 + 3] = 255;
  const bbox = computeContentBBox(buf, w, h, 1);
  assert.deepEqual(bbox, { x: 1, y: 1, w: 2, h: 2 });

  // Flood fill transparent region from (0,0)
  const changed = computeFloodFillPixels(buf, w, h, 0, 0, 255, 0, 0, 255, 0);
  assert.equal(changed, true);
  assert.equal(buf[0], 255);
  assert.equal(buf[3], 255);
});

test('encodeAnimatedGif produces valid GIF89a header, frames, and trailer', () => {
  const frame1 = new Uint8ClampedArray(2 * 2 * 4);
  frame1.fill(255);
  const frame2 = new Uint8ClampedArray(2 * 2 * 4);
  frame2[3] = 255;
  frame2[0] = 74;
  frame2[1] = 144;
  frame2[2] = 217;

  const bytes = encodeAnimatedGif(2, 2, [
    { rgba: frame1, delayCs: 10 },
    { rgba: frame2, delayCs: 10 },
  ]);
  const header = String.fromCharCode(...bytes.slice(0, 6));
  assert.equal(header, 'GIF89a');
  assert.equal(bytes[bytes.length - 1], 0x3b);
  assert.ok(bytes.length > 800);
});

test('canvasScale clamps 1..100K Pixel Art and Normal HD and preserves aspect ratio safely', () => {
  assert.equal(clampCanvasDim(0, 'pixel'), 1);
  assert.equal(clampCanvasDim(100000, 'pixel'), 100000);
  assert.equal(clampCanvasDim(250000, 'pixel'), 100000);
  assert.equal(clampCanvasDim(50000, 'hd'), 50000);
  assert.equal(clampCanvasDim(100000, 'hd'), 100000);
  assert.equal(clampCanvasDim(250000, 'hd'), 100000);

  const megaHd = computeSafeWorkingDimensions(100000, 100000, 'hd');
  assert.equal(megaHd.width, 2048);
  assert.equal(megaHd.height, 2048);
  assert.ok(megaHd.scaleFactor > 48);

  const tiny = computeSafeWorkingDimensions(1, 1, 'pixel');
  assert.deepEqual(tiny, { width: 1, height: 1, scaleFactor: 1 });

  const megaSquare = computeSafeWorkingDimensions(100000, 100000, 'pixel');
  assert.equal(megaSquare.width, 2048);
  assert.equal(megaSquare.height, 2048);
  assert.ok(megaSquare.scaleFactor > 48);

  const megaRect = computeSafeWorkingDimensions(100000, 50000, 'pixel');
  assert.equal(megaRect.width, 2048);
  assert.equal(megaRect.height, 1024);

  const topLeft = bufferToLogicalCoord(0, 0, 2048, 2048, 100000, 100000);
  assert.deepEqual(topLeft, { x: 0, y: 0 });
  const bottomRight = bufferToLogicalCoord(2047.9999, 2047.9999, 2048, 2048, 100000, 100000);
  assert.deepEqual(bottomRight, { x: 99999, y: 99999 });
  const clampedMax = bufferToLogicalCoord(2050, 2050, 2048, 2048, 100000, 100000);
  assert.deepEqual(clampedMax, { x: 99999, y: 99999 });

  assert.equal(formatDimCompact(1), '1');
  assert.equal(formatDimCompact(1000), '1K');
  assert.equal(formatDimCompact(100000), '100K');
  assert.equal(formatDimensionsPair(100000, 100000), '100K×100K');
});

test('classifyMultiFingerTap recognizes 2-finger undo and 3-finger redo taps safely', () => {
  assert.equal(classifyMultiFingerTap(1, 120, 2), null);
  assert.equal(classifyMultiFingerTap(2, 160, 5), 'undo');
  assert.equal(classifyMultiFingerTap(3, 180, 8), 'redo');
  assert.equal(classifyMultiFingerTap(4, 150, 4), 'redo');
  // Long hold or drag/pinch must not trigger tap undo/redo
  assert.equal(classifyMultiFingerTap(2, 450, 3), null);
  assert.equal(classifyMultiFingerTap(2, 150, 25), null);
  assert.equal(classifyMultiFingerTap(3, 140, 19), null);
});

import {
  applyEasing,
  applyMotionPresetToTrack,
  evaluateLayerTrackAtTime,
  formatTimecode,
  removeKeyframeById,
  sampleMotionPathPoints,
  stepKeyframeTime,
  upsertKeyframeAtTime,
} from './keyframeEngine';
import { createDefaultKeyframeTransform } from '../types/studio';

test('keyframeEngine interpolates transforms accurately across linear, hold, and easeInOut curves', () => {
  assert.equal(applyEasing(0.5, 'linear'), 0.5);
  assert.equal(applyEasing(0.75, 'hold'), 0);
  assert.equal(applyEasing(1, 'hold'), 1);
  assert.ok(applyEasing(0.25, 'easeIn') < 0.25);
  assert.ok(applyEasing(0.25, 'easeOut') > 0.25);

  let track = upsertKeyframeAtTime(
    undefined,
    0,
    { ...createDefaultKeyframeTransform(), x: 0, rotation: 0, opacity: 0 },
    'linear'
  );
  track = upsertKeyframeAtTime(
    track,
    2,
    { ...createDefaultKeyframeTransform(), x: 200, rotation: 180, opacity: 1 },
    'hold'
  );
  track = upsertKeyframeAtTime(
    track,
    4,
    { ...createDefaultKeyframeTransform(), x: 400, rotation: 360, opacity: 0.5 },
    'linear'
  );

  // Midpoint of linear segment [0..2]
  const at1 = evaluateLayerTrackAtTime(track, 1);
  assert.equal(Math.round(at1.x), 100);
  assert.equal(Math.round(at1.rotation), 90);
  assert.ok(Math.abs(at1.opacity - 0.5) < 0.001);

  // Midpoint of hold segment [2..4] keeps keyframe at t=2 until t=4
  const at3 = evaluateLayerTrackAtTime(track, 3);
  assert.equal(at3.x, 200);
  assert.equal(at3.rotation, 180);

  // Clamping past bounds
  assert.equal(evaluateLayerTrackAtTime(track, -1).x, 0);
  assert.equal(evaluateLayerTrackAtTime(track, 99).x, 400);
});

test('keyframeEngine handles upsert snapping, removal, stepping, path sampling, and presets', () => {
  let track = upsertKeyframeAtTime(
    undefined,
    1.0,
    { ...createDefaultKeyframeTransform(), x: 50 },
    'easeInOut'
  );
  // Snap update within epsilon
  track = upsertKeyframeAtTime(track, 1.01, { ...createDefaultKeyframeTransform(), x: 75 });
  assert.equal(track.keyframes.length, 1);
  assert.equal(track.keyframes[0].value.x, 75);

  track = upsertKeyframeAtTime(track, 2.5, { ...createDefaultKeyframeTransform(), x: 180 });
  assert.equal(track.keyframes.length, 2);

  const tracks = { layer1: track };
  assert.equal(stepKeyframeTime(tracks, 0, 1), 1.0);
  assert.equal(stepKeyframeTime(tracks, 1.0, 1), 2.5);
  assert.equal(stepKeyframeTime(tracks, 2.5, -1), 1.0);

  const pts = sampleMotionPathPoints(track, 4, 10);
  assert.ok(pts.length >= 10);
  assert.ok(pts.some((p) => p.isKeyframe && p.x === 180));

  const removed = removeKeyframeById(track, track.keyframes[0].id);
  assert.equal(removed.keyframes.length, 1);

  const spin = applyMotionPresetToTrack('spin360', 4, 640);
  assert.equal(spin.keyframes.length, 2);
  assert.equal(evaluateLayerTrackAtTime(spin, 2).rotation, 180);

  assert.equal(formatTimecode(1.5, 30), '00:01.50');
  assert.equal(formatTimecode(0.62, 30), '00:00.62');
});

import {
  findSurroundingKeyframeTimes,
} from './keyframeEngine';
import { computeSmartCutoutFromRgba } from './smartLassoCutout';

test('smartLassoCutout auto-fits sloppy oversized loops on transparent art and strips stray overshoot specks', () => {
  const w = 40;
  const h = 40;
  const rgba = new Uint8ClampedArray(w * h * 4);

  // Draw a crisp solid circle centered at (20, 20) radius 5 -> x,y in [15..25]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if ((x - 20) * (x - 20) + (y - 20) * (y - 20) <= 25) {
        const idx = (y * w + x) * 4;
        rgba[idx] = 250;
        rgba[idx + 1] = 200;
        rgba[idx + 2] = 40;
        rgba[idx + 3] = 255;
      }
    }
  }
  // Add a tiny 1px stray overshoot dot far away inside the sloppy loop at (6, 6)
  const dotIdx = (6 * w + 6) * 4;
  rgba[dotIdx] = 255;
  rgba[dotIdx + 3] = 255;

  // User draws a huge sloppy box [2..38, 2..38] overshooting the circle
  const sloppyPoly = [
    { x: 2, y: 2 },
    { x: 38, y: 2 },
    { x: 38, y: 38 },
    { x: 2, y: 38 },
  ];

  const res = computeSmartCutoutFromRgba(rgba, w, h, sloppyPoly, { smartAutoFit: true });
  assert.ok(res);
  assert.equal(res.autoModeUsed, 'alpha-fit');
  assert.equal(res.trimmedByAutoFit, true);
  // Tight bounds should snap cleanly to [15..25] (11x11) and drop the stray speck at (6,6)
  assert.deepEqual(res.bbox, { x: 15, y: 15, w: 11, h: 11 });
  assert.ok(res.contourPts.length >= 8);
});

test('smartLassoCutout bg-edge-snap trims opaque background overshoot right back to drawn circle edge', () => {
  const w = 40;
  const h = 40;
  const rgba = new Uint8ClampedArray(w * h * 4);

  // Fill entire canvas with opaque white background, then draw red circle at (20,20) r=6 -> [14..26]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const inCircle = (x - 20) * (x - 20) + (y - 20) * (y - 20) <= 36;
      if (inCircle) {
        rgba[idx] = 230;
        rgba[idx + 1] = 30;
        rgba[idx + 2] = 40;
        rgba[idx + 3] = 255;
      } else {
        rgba[idx] = 255;
        rgba[idx + 1] = 255;
        rgba[idx + 2] = 255;
        rgba[idx + 3] = 255;
      }
    }
  }

  // Overshot freehand polygon enclosing lots of white border around the red circle
  const sloppyCircleLoop = [
    { x: 4, y: 4 },
    { x: 36, y: 4 },
    { x: 36, y: 36 },
    { x: 4, y: 36 },
  ];

  const snapped = computeSmartCutoutFromRgba(rgba, w, h, sloppyCircleLoop, { smartAutoFit: true });
  assert.ok(snapped);
  assert.equal(snapped.autoModeUsed, 'bg-edge-snap');
  assert.equal(snapped.trimmedByAutoFit, true);
  assert.deepEqual(snapped.bbox, { x: 14, y: 14, w: 13, h: 13 });
});

test('keyframeEngine supports skewX, flipX/flipY, brightness, new presets, and onion surrounding times', () => {
  let track = upsertKeyframeAtTime(
    undefined,
    0,
    { ...createDefaultKeyframeTransform(), skewX: 0, flipX: false, brightness: 1.0 },
    'linear'
  );
  track = upsertKeyframeAtTime(
    track,
    2,
    { ...createDefaultKeyframeTransform(), skewX: 20, flipX: true, brightness: 1.6 },
    'linear'
  );

  const mid = evaluateLayerTrackAtTime(track, 1);
  assert.equal(Math.round(mid.skewX ?? 0), 10);
  assert.ok(Math.abs((mid.brightness ?? 1) - 1.3) < 0.01);

  const elastic = applyMotionPresetToTrack('elasticPop', 4, 1280);
  assert.ok(elastic.keyframes.length >= 3);
  const shake = applyMotionPresetToTrack('shakeAlert', 4, 1280);
  assert.ok(shake.keyframes.length >= 4);

  const sur = findSurroundingKeyframeTimes(track, 1.0);
  assert.equal(sur.prev?.time, 0);
  assert.equal(sur.next?.time, 2);
});

import { BRUSHES } from '../data/brushesAndTools';
import { STUDIO_THEMES, resolveThemeVars, themePresetToConfig } from '../data/themes';
import { createDefaultLayerEffects } from '../types/studio';
import { mixSmudgeColors } from './brushEngine';
import { TRANSLATIONS } from './i18n';
import {
  clearLayerTrack,
  reverseLayerTrack,
  snapTimeToGrid,
  stretchLayerTrack,
} from './keyframeEngine';
import { hasActiveLayerEffects } from './layerRenderer';

test('v0.50 keyframeEngine supports spring/back curves, color optics, reverse, stretch, clear, and snap', () => {
  assert.ok(applyEasing(0.3, 'easeInBack') < 0);
  assert.ok(applyEasing(0.7, 'easeOutBack') > 1);
  assert.ok(Math.abs(applyEasing(1, 'spring') - 1) < 0.001);

  let track = upsertKeyframeAtTime(
    undefined,
    0,
    { ...createDefaultKeyframeTransform(), hueRotate: 0, saturate: 1, contrast: 1 },
    'linear'
  );
  track = upsertKeyframeAtTime(
    track,
    2,
    { ...createDefaultKeyframeTransform(), hueRotate: 120, saturate: 2, contrast: 1.5 },
    'linear'
  );
  const mid = evaluateLayerTrackAtTime(track, 1);
  assert.equal(Math.round(mid.hueRotate ?? 0), 60);
  assert.ok(Math.abs((mid.saturate ?? 1) - 1.5) < 0.01);
  assert.ok(Math.abs((mid.contrast ?? 1) - 1.25) < 0.01);

  const rev = reverseLayerTrack(track, 4);
  assert.deepEqual(
    rev.keyframes.map((k) => k.time),
    [2, 4]
  );

  const fast = stretchLayerTrack(track, 0.5, 4);
  assert.deepEqual(
    fast.keyframes.map((k) => k.time),
    [0, 1]
  );

  const cleared = clearLayerTrack(track);
  assert.equal(cleared.keyframes.length, 0);

  assert.equal(snapTimeToGrid(0.63, 0.25), 0.75);
  assert.equal(snapTimeToGrid(0.11, 0.25), 0);

  for (const preset of ['pendulum', 'glitchFlicker', 'orbitFloat', 'cinematicZoom'] as const) {
    const tr = applyMotionPresetToTrack(preset, 4, 640);
    assert.ok(tr.keyframes.length >= 3);
  }
});

test('v0.50+ ships 18+ unique dark/light/glass themes, 56+ unique brushes, 5-language i18n parity, smudge mix, and new VFX defaults', () => {
  assert.ok(STUDIO_THEMES.length >= 18);
  const themeIds = new Set(STUDIO_THEMES.map((t) => t.id));
  assert.equal(themeIds.size, STUDIO_THEMES.length);
  const glassThemes = STUDIO_THEMES.filter((t) => t.category === 'glass');
  assert.ok(glassThemes.length >= 6);
  for (const id of ['liquidGlass', 'glassClear', 'glassAqua', 'glassRose', 'glassAmber', 'glassObsidian']) {
    assert.ok(themeIds.has(id), `Expected glass theme ${id}`);
  }
  assert.ok(STUDIO_THEMES.some((t) => t.mode === 'light'));
  assert.ok(STUDIO_THEMES.some((t) => t.category === 'neon'));
  assert.ok(STUDIO_THEMES.some((t) => t.category === 'cozy'));

  const lightVars = resolveThemeVars(themePresetToConfig(STUDIO_THEMES.find((t) => t.id === 'parchment')!));
  assert.equal(lightVars.mode, 'light');
  assert.ok(lightVars.vars['--studio-text'].startsWith('#'));

  const glassPreset = STUDIO_THEMES.find((t) => t.id === 'liquidGlass')!;
  const glassVars = resolveThemeVars(themePresetToConfig(glassPreset));
  assert.equal(glassVars.mode, 'dark');
  assert.ok(glassVars.vars['--studio-panel'].includes('rgba('));

  const clearGlass = STUDIO_THEMES.find((t) => t.id === 'glassClear')!;
  const clearVars = resolveThemeVars(themePresetToConfig(clearGlass));
  assert.equal(clearVars.mode, 'light');
  assert.equal(clearGlass.name, 'Vidrio');
  assert.ok(clearVars.vars['--studio-panel'].includes('rgba('));

  const brushIds = new Set(BRUSHES.map((b) => b.id));
  assert.equal(brushIds.size, BRUSHES.length);
  assert.ok(BRUSHES.length >= 56);
  for (const id of ['gouache', 'impasto', 'fur', 'nebula', 'foliage', 'glitch', 'bayer8x8', 'beadchain']) {
    assert.ok(brushIds.has(id), `Expected brush ${id}`);
  }

  for (const lang of ['es', 'en', 'pt', 'fr', 'ja'] as const) {
    assert.ok(TRANSLATIONS[lang]['nav.theme']);
    assert.ok(TRANSLATIONS[lang]['nav.language']);
    assert.ok(TRANSLATIONS[lang]['theme.title']);
    assert.ok(TRANSLATIONS[lang]['gallery.heroKeyframe']);
  }

  const blended = mixSmudgeColors(
    { r: 255, g: 0, b: 0, a: 255 },
    { r: 0, g: 0, b: 255, a: 255 },
    0.5
  );
  assert.deepEqual(blended, { r: 128, g: 0, b: 128, a: 255 });

  const fx = createDefaultLayerEffects();
  assert.equal(hasActiveLayerEffects(fx), false);
  fx.chromaticAberration!.enabled = true;
  assert.equal(hasActiveLayerEffects(fx), true);
  fx.chromaticAberration!.enabled = false;
  fx.scanlines!.enabled = true;
  assert.equal(hasActiveLayerEffects(fx), true);
});

import { LANGUAGES, isRtlLanguage, translate } from './i18n';
import { normalizeDeviceMode, resolveDefaultDeviceMode } from './deviceMode';

test('i18n supports 20 unique world languages including RTL Arabic and device mode keys', () => {
  assert.equal(LANGUAGES.length, 20);
  const codes = new Set(LANGUAGES.map((l) => l.code));
  assert.equal(codes.size, 20);

  assert.equal(isRtlLanguage('ar'), true);
  assert.equal(isRtlLanguage('es'), false);
  assert.equal(isRtlLanguage('ja'), false);

  const requiredKeys = [
    'nav.language',
    'interface.label',
    'interface.title',
    'interface.mobile',
    'interface.pc',
    'sort.recent',
    'sort.name',
    'sort.size',
    'toast.interfaceMobile',
    'toast.interfacePc',
  ];
  for (const langOpt of LANGUAGES) {
    for (const key of requiredKeys) {
      const val = translate(langOpt.code, key);
      assert.ok(val && val !== key, `Missing translation ${key} for ${langOpt.code}`);
    }
  }

  assert.equal(translate('de', 'interface.mobile'), 'Mobil');
  assert.equal(translate('ko', 'interface.mobile'), '모바일');
  assert.equal(translate('ar', 'interface.mobile'), 'جوال');
  assert.equal(translate('zh', 'interface.pc'), '电脑');
  assert.equal(translate('ru', 'interface.label'), 'Интерфейс');
});

test('deviceMode helpers normalize persisted values and auto-detect phone vs desktop widths', () => {
  assert.equal(normalizeDeviceMode('mobile'), 'mobile');
  assert.equal(normalizeDeviceMode('desktop'), 'desktop');
  assert.equal(normalizeDeviceMode('tablet'), null);
  assert.equal(normalizeDeviceMode(null), null);

  assert.equal(resolveDefaultDeviceMode(390), 'mobile');
  assert.equal(resolveDefaultDeviceMode(767), 'mobile');
  assert.equal(resolveDefaultDeviceMode(768), 'desktop');
  assert.equal(resolveDefaultDeviceMode(1440), 'desktop');
});

test('v0.52 keyframe canvas coordinate mapping round-trips across transform/rotation/skew/flip', () => {
  const tf = {
    x: 45,
    y: -32,
    scaleX: 1.4,
    scaleY: 0.8,
    rotation: 33,
    skewX: 14,
    flipX: true,
    flipY: false,
    opacity: 1,
    blur: 0,
    brightness: 100,
    contrast: 100,
    saturate: 100,
    hueRotate: 0,
  };
  const ax = 128;
  const ay = 96;
  const lx = 182.5;
  const ly = 54.25;

  const canvasPt = mapLocalToKeyframeCanvas(lx, ly, ax, ay, tf);
  const backPt = mapKeyframeCanvasToLocal(canvasPt.x, canvasPt.y, ax, ay, tf);
  assert.ok(Math.abs(backPt.x - lx) < 1e-6, `Expected x=${lx}, got ${backPt.x}`);
  assert.ok(Math.abs(backPt.y - ly) < 1e-6, `Expected y=${ly}, got ${backPt.y}`);

  // Anchor point itself always maps to anchor + translation
  const anchorCanvas = mapLocalToKeyframeCanvas(ax, ay, ax, ay, tf);
  assert.ok(Math.abs(anchorCanvas.x - (ax + tf.x)) < 1e-6);
  assert.ok(Math.abs(anchorCanvas.y - (ay + tf.y)) < 1e-6);
});

test('v0.52 adds 6 new non-destructive VFX with clean disabled defaults and active detection', () => {
  const newKeys = [
    'bloom',
    'halftone',
    'posterize',
    'glitchSlices',
    'filmGrain',
    'embossRelief',
  ] as const;

  const base = createDefaultLayerEffects();
  assert.equal(hasActiveLayerEffects(base), false);

  for (const key of newKeys) {
    assert.ok(base[key], `Missing default VFX config for ${key}`);
    assert.equal(base[key]!.enabled, false, `Expected ${key} disabled by default`);
    const fx = createDefaultLayerEffects();
    fx[key]!.enabled = true;
    assert.equal(hasActiveLayerEffects(fx), true, `Expected ${key} to trigger hasActiveLayerEffects`);
  }
});

test('lightEngine provides 10 presets, default config with shadowColor & ambientDarkness, and exact opposite shadow direction', () => {
  assert.equal(LIGHT_PRESETS.length, 10);
  const presetIds = LIGHT_PRESETS.map((p) => p.id);
  assert.deepEqual(presetIds, ['sun', 'sunset', 'golden', 'studio', 'spot', 'moon', 'neon', 'aurora', 'candle', 'dramatic']);

  const cfg = createDefaultLightConfig(800, 600, 'sunset');
  assert.equal(cfg.preset, 'sunset');
  assert.ok(cfg.x > 0 && cfg.x < 800);
  assert.ok(cfg.y > 0 && cfg.y < 600);

  const candle = createDefaultLightConfig(800, 600, 'candle');
  assert.equal(candle.preset, 'candle');
  assert.ok(typeof candle.shadowColor === 'string' && candle.shadowColor.startsWith('#'));
  assert.ok(typeof candle.ambientDarkness === 'number' && candle.ambientDarkness > 0);

  // Light straight above center -> shadow points straight down
  const dir = computeLightDirection(100, 0, 100, 100);
  assert.ok(Math.abs(dir.dx) < 1e-6);
  assert.ok(Math.abs(dir.dy - -1) < 1e-6);
  assert.ok(Math.abs(dir.oppX) < 1e-6);
  assert.ok(Math.abs(dir.oppY - 1) < 1e-6);
  assert.equal(dir.dist, 100);
});

test('v0.54 ships 62+ unique brushes, Luz tool, and 6 new VFX with disabled defaults', () => {
  assert.ok(BRUSHES.length >= 62, `Expected >= 62 brushes, got ${BRUSHES.length}`);
  const ids = BRUSHES.map((b) => b.id);
  assert.equal(new Set(ids).size, ids.length, 'Brush IDs must be unique');
  for (const newBrush of ['nibquill', 'watercolorbloom', 'ribbon', 'sunbeam', 'sparks', 'pixeliso']) {
    assert.ok(ids.includes(newBrush), `Missing new brush ${newBrush}`);
  }

  assert.ok(TOOLS.some((t) => t.id === 'light' && t.name === 'Luz' && t.shortcut === 'O'));

  const v054Vfx = [
    'sunRays',
    'sepiaTone',
    'rgbSplitRadial',
    'vignetteGlow',
    'colorNoise',
    'edgeSketch',
  ] as const;
  const base = createDefaultLayerEffects();
  assert.equal(hasActiveLayerEffects(base), false);
  for (const key of v054Vfx) {
    assert.ok(base[key], `Missing default VFX ${key}`);
    assert.equal(base[key]!.enabled, false, `Expected ${key} disabled by default`);
    const fx = createDefaultLayerEffects();
    fx[key]!.enabled = true;
    assert.equal(hasActiveLayerEffects(fx), true, `Expected ${key} to trigger hasActiveLayerEffects`);
  }
});

test('v0.56 doesLayerReceiveLight, enhanced LightConfig, and 70 unique brushes', () => {
  assert.ok(BRUSHES.length >= 70, `Expected >= 70 brushes, got ${BRUSHES.length}`);
  const ids = BRUSHES.map((b) => b.id);
  assert.equal(new Set(ids).size, ids.length, 'Brush IDs must be unique');
  for (const newBrush of [
    'splitpen',
    'brushstroke',
    'velvet',
    'prism',
    'smokewisp',
    'snowflakes',
    'bubbles',
    'pixeltile',
  ]) {
    assert.ok(ids.includes(newBrush), `Missing v0.56 brush ${newBrush}`);
  }

  const cfg = createDefaultLightConfig(640, 480, 'golden');
  assert.equal(typeof cfg.castShadow, 'boolean');
  assert.equal(typeof cfg.dustMotes, 'boolean');
  assert.equal(typeof cfg.lensFlare, 'boolean');
  assert.equal(typeof cfg.rimStrength, 'number');
  assert.equal(typeof cfg.affectAllLayers, 'boolean');
  assert.equal(cfg.preset, 'golden');

  const baseLayer = { visible: true, isGroup: false, receiveLight: undefined, lightConfig: undefined };
  assert.equal(doesLayerReceiveLight(baseLayer), true);
  assert.equal(doesLayerReceiveLight({ ...baseLayer, receiveLight: true }), true);
  assert.equal(doesLayerReceiveLight({ ...baseLayer, receiveLight: false }), false);
  assert.equal(doesLayerReceiveLight({ ...baseLayer, visible: false }), false);
  assert.equal(doesLayerReceiveLight({ ...baseLayer, isGroup: true }), false);
  assert.equal(doesLayerReceiveLight({ ...baseLayer, lightConfig: cfg }), false);
});

test('clampBrushSpacing and computeSpacedStep keep 100 normal and scale lower values proportionally', () => {
  assert.equal(clampBrushSpacing(0), 1);
  assert.equal(clampBrushSpacing(-50), 1);
  assert.equal(clampBrushSpacing(1), 1);
  assert.equal(clampBrushSpacing(25.4), 25);
  assert.equal(clampBrushSpacing(100), 100);
  assert.equal(clampBrushSpacing(150), 100);
  assert.equal(clampBrushSpacing(Number.NaN), 100);

  const baseStep = 1.5;
  assert.equal(computeSpacedStep(baseStep, 100), baseStep);
  assert.equal(computeSpacedStep(baseStep, 150), baseStep);
  assert.equal(computeSpacedStep(baseStep, 50), baseStep * 2);
  assert.equal(computeSpacedStep(baseStep, 10), baseStep * 10);
  assert.equal(computeSpacedStep(baseStep, 1), baseStep * 100);
});

import { renderLightEffectOnCanvas, type LightRenderPass } from './lightEngine';

test('v0.58 adds 6 new non-destructive VFX with disabled defaults and exports LightRenderPass', () => {
  const v058Vfx = [
    'neonAura',
    'motionBlur',
    'starGlint',
    'prismHolo',
    'thermalVision',
    'inkShadow',
  ] as const;

  const base = createDefaultLayerEffects();
  assert.equal(hasActiveLayerEffects(base), false);

  for (const key of v058Vfx) {
    assert.ok(base[key], `Missing v0.58 default VFX ${key}`);
    assert.equal(base[key]!.enabled, false, `Expected ${key} disabled by default`);
    const fx = createDefaultLayerEffects();
    fx[key]!.enabled = true;
    assert.equal(hasActiveLayerEffects(fx), true, `Expected ${key} to trigger hasActiveLayerEffects`);
  }

  const passes: LightRenderPass[] = ['full', 'shadow', 'lit', 'object', 'atmosphere'];
  assert.equal(passes.length, 5);
  assert.equal(typeof renderLightEffectOnCanvas, 'function');
});

import fs from 'node:fs';
import path from 'node:path';

test('v0.59 emits full semantic theme vars, removes all !important rules, and ensures offline PWA index.html', () => {
  const requiredVars = [
    '--studio-bg',
    '--studio-panel',
    '--studio-surface',
    '--studio-card-bg',
    '--studio-selected-bg',
    '--studio-chip-bg',
    '--studio-hover',
    '--studio-border',
    '--studio-accent',
    '--studio-backdrop',
    '--studio-checker-a',
    '--studio-checker-b',
    '--studio-scroll-thumb',
    '--studio-scroll-hover',
  ];
  for (const preset of STUDIO_THEMES) {
    const resolved = resolveThemeVars(themePresetToConfig(preset));
    for (const v of requiredVars) {
      assert.ok(resolved.vars[v], `Theme ${preset.id} missing variable ${v}`);
    }
  }

  const css = fs.readFileSync(path.join(process.cwd(), 'src', 'index.css'), 'utf8');
  assert.equal(css.includes('!important'), false, 'src/index.css must not contain !important');
  assert.ok(css.includes('--studio-font-sans'), 'src/index.css must define system-first --studio-font-sans');
  assert.ok(css.includes('--studio-font-mono'), 'src/index.css must define system-first --studio-font-mono');

  const html = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
  assert.equal(html.includes('fonts.googleapis.com'), false, 'index.html must not link Google Fonts');
  assert.equal(html.includes('fonts.gstatic.com'), false, 'index.html must not preconnect Google Fonts');
  assert.equal(html.includes('user-scalable=no'), false, 'viewport must not disable user scaling');
  assert.ok(html.includes('name="theme-color"'), 'index.html must define theme-color');
  assert.ok(html.includes('name="apple-mobile-web-app-capable"'), 'index.html must define apple-mobile-web-app-capable');
  assert.ok(html.includes('href="/icon.png"'), 'index.html must reference local /icon.png icon');
  assert.ok(html.includes('href="/apple-touch-icon.png"'), 'index.html must reference /apple-touch-icon.png');
});

import { extractDominantPalette } from './color';
import {
  applyPixelOutline,
  midpointEllipseOutline,
  rasterizePixelRect,
  renderDitheredGradientBuffer,
} from './geometry';

test('v0.60 crisp pixel shapes produce symmetric unique integer coordinates', () => {
  const ellipsePts = midpointEllipseOutline(10, 10, 5, 3);
  assert.ok(ellipsePts.length > 0);
  const keySet = new Set(ellipsePts.map((p) => `${p.x},${p.y}`));
  assert.equal(keySet.size, ellipsePts.length, 'midpointEllipseOutline must not duplicate points');
  for (const p of ellipsePts) {
    assert.ok(Number.isInteger(p.x) && Number.isInteger(p.y));
    assert.ok(keySet.has(`${20 - p.x},${p.y}`), 'ellipse must be horizontally symmetric');
    assert.ok(keySet.has(`${p.x},${20 - p.y}`), 'ellipse must be vertically symmetric');
  }

  const filledRect = rasterizePixelRect(2, 3, 5, 5, true);
  assert.equal(filledRect.length, 4 * 3);
  const outlineRect = rasterizePixelRect(2, 3, 5, 5, false);
  // Perimeter of 4x3 = 2*(4+3)-4 = 10 unique pixels
  assert.equal(outlineRect.length, 10);
});

test('v0.60 applyPixelOutline adds exact 4-neighbor 1px outline around opaque pixels', () => {
  const w = 5;
  const h = 5;
  const rgba = new Uint8ClampedArray(w * h * 4);
  // Single opaque pixel at center (2, 2)
  const centerIdx = (2 * w + 2) * 4;
  rgba[centerIdx] = 255;
  rgba[centerIdx + 1] = 255;
  rgba[centerIdx + 2] = 0;
  rgba[centerIdx + 3] = 255;

  const added = applyPixelOutline(rgba, w, h, 20, 30, 40, 255, 20);
  assert.equal(added, 4);

  const checkPixel = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    return [rgba[i], rgba[i + 1], rgba[i + 2], rgba[i + 3]];
  };

  assert.deepEqual(checkPixel(2, 2), [255, 255, 0, 255]);
  assert.deepEqual(checkPixel(2, 1), [20, 30, 40, 255]);
  assert.deepEqual(checkPixel(2, 3), [20, 30, 40, 255]);
  assert.deepEqual(checkPixel(1, 2), [20, 30, 40, 255]);
  assert.deepEqual(checkPixel(3, 2), [20, 30, 40, 255]);
  // Diagonal neighbor remains transparent
  assert.deepEqual(checkPixel(1, 1), [0, 0, 0, 0]);
});

test('v0.60 renderDitheredGradientBuffer outputs strictly palette-pure pixels for Bayer/checker dithering', () => {
  const w = 16;
  const h = 4;
  const c1 = { r: 10, g: 20, b: 30 };
  const c2 = { r: 240, g: 210, b: 180 };

  for (const mode of ['bayer4', 'bayer2', 'checker'] as const) {
    const buf = new Uint8ClampedArray(w * h * 4);
    renderDitheredGradientBuffer(buf, w, h, 0, 0, w - 1, 0, c1, c2, mode);
    let countC1 = 0;
    let countC2 = 0;
    for (let i = 0; i < buf.length; i += 4) {
      assert.equal(buf[i + 3], 255);
      const isC1 = buf[i] === c1.r && buf[i + 1] === c1.g && buf[i + 2] === c1.b;
      const isC2 = buf[i] === c2.r && buf[i + 1] === c2.g && buf[i + 2] === c2.b;
      assert.ok(isC1 || isC2, `Mode ${mode} produced blended color ${buf[i]},${buf[i + 1]},${buf[i + 2]}`);
      if (isC1) countC1++;
      if (isC2) countC2++;
    }
    assert.ok(countC1 > 0 && countC2 > 0, `Mode ${mode} must mix both colors across the ramp`);
  }
});

test('v0.60 extractDominantPalette ignores transparent pixels and extracts distinct hex colors', () => {
  const data = new Uint8ClampedArray(10 * 4);
  const paint = (idx: number, r: number, g: number, b: number, a: number) => {
    const i = idx * 4;
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = a;
  };
  paint(0, 255, 0, 0, 255);
  paint(1, 255, 0, 0, 255);
  paint(2, 255, 0, 0, 255);
  paint(3, 0, 128, 255, 255);
  paint(4, 0, 128, 255, 255);
  paint(5, 0, 255, 0, 0); // transparent — must ignore
  paint(6, 0, 0, 0, 0);   // transparent — must ignore

  const palette = extractDominantPalette(data, 6, 20);
  assert.ok(palette.length >= 2);
  assert.ok(palette.length <= 6);
  for (const hex of palette) {
    assert.match(hex, /^#[0-9a-f]{6}$/);
  }
  assert.ok(palette.some((h) => h.startsWith('#f') && h.endsWith('00')));
});

import { getBuiltInStamps } from '../data/stamps';
import {
  createDefaultParticleEmitter,
  detHash01,
  generatePerspectiveGridLines,
  reflectPointAcrossAxis,
  resolveLayerParentChain,
  rotSpriteRGBA,
  scale2xRGBA,
  snapLineToVanishingPoint,
  warpQuadRGBA,
  wouldCreateParentCycle,
} from './studioV061';

test('v0.61 rotSpriteRGBA and scale2xRGBA keep crisp palette colors without alpha blur', () => {
  const w = 4;
  const h = 4;
  const src = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (x === 1 || y === 1) {
        src[i] = 255;
        src[i + 1] = 64;
        src[i + 2] = 32;
        src[i + 3] = 255;
      }
    }
  }

  const up = scale2xRGBA(src, w, h);
  assert.equal(up.w, w * 2);
  assert.equal(up.h, h * 2);
  assert.equal(up.data.length, (w * 2) * (h * 2) * 4);

  const rot = rotSpriteRGBA(src, w, h, 30);
  assert.equal(rot.length, w * h * 4);
  let opaqueCount = 0;
  for (let i = 0; i < rot.length; i += 4) {
    const a = rot[i + 3];
    assert.ok(a === 0 || a === 255, `Expected crisp binary alpha from RotSprite, got ${a}`);
    if (a === 255) {
      opaqueCount++;
      assert.equal(rot[i], 255);
      assert.equal(rot[i + 1], 64);
      assert.equal(rot[i + 2], 32);
    }
  }
  assert.ok(opaqueCount > 0, 'Rotated sprite must contain opaque pixels');
});

test('v0.61 warpQuadRGBA maps opaque pixels into the destination quad', () => {
  const sw = 4;
  const sh = 4;
  const src = new Uint8ClampedArray(sw * sh * 4);
  for (let i = 0; i < src.length; i += 4) {
    src[i] = 10;
    src[i + 1] = 200;
    src[i + 2] = 250;
    src[i + 3] = 255;
  }

  const warped = warpQuadRGBA(
    src,
    sw,
    sh,
    12,
    12,
    {
      tl: { x: 2, y: 2 },
      tr: { x: 10, y: 2 },
      br: { x: 11, y: 10 },
      bl: { x: 1, y: 10 },
    },
    true
  );
  // Center (6, 6) must be filled
  const centerIdx = (6 * 12 + 6) * 4;
  assert.equal(warped[centerIdx + 3], 255);
  assert.equal(warped[centerIdx + 1], 200);
  // Outside top-left (0, 0) stays transparent
  assert.equal(warped[3], 0);
});

test('v0.61 reflectPointAcrossAxis is an exact involution across arbitrary angles', () => {
  const p = reflectPointAcrossAxis(10, 20, 50, 50, 35);
  const back = reflectPointAcrossAxis(p.x, p.y, 50, 50, 35);
  assert.ok(Math.abs(back.x - 10) < 1e-6);
  assert.ok(Math.abs(back.y - 20) < 1e-6);

  // Axis at 0 deg (horizontal through y=50) flips Y only
  const horiz = reflectPointAcrossAxis(30, 20, 50, 50, 0);
  assert.ok(Math.abs(horiz.x - 30) < 1e-6);
  assert.ok(Math.abs(horiz.y - 80) < 1e-6);

  // Axis at 90 deg (vertical through x=50) flips X only
  const vert = reflectPointAcrossAxis(30, 20, 50, 50, 90);
  assert.ok(Math.abs(vert.x - 70) < 1e-6);
  assert.ok(Math.abs(vert.y - 20) < 1e-6);
});

test('v0.61 perspective grid generator (1P/2P/3P) and vanishing point snapping', () => {
  const vps = [
    { x: 0, y: 50 },
    { x: 200, y: 50 },
    { x: 100, y: -100 },
  ];
  const lines = generatePerspectiveGridLines(200, 100, vps, 12);
  assert.equal(lines.length, 3 * 12);
  assert.equal(lines[0].x0, 0);
  assert.equal(lines[0].y0, 50);

  // Line starting at (100, 50) going toward (22, 54) is near VP (0, 50) -> snaps onto y=50
  const snapped = snapLineToVanishingPoint(100, 50, 20, 55, [{ x: 0, y: 50 }], 16);
  assert.ok(Math.abs(snapped.y - 50) < 2, `Expected snap near y=50, got ${snapped.y}`);

  // Line far off angle should stay untouched
  const free = snapLineToVanishingPoint(100, 50, 100, 95, [{ x: 0, y: 50 }], 10);
  assert.equal(free.x, 100);
  assert.equal(free.y, 95);
});

test('v0.61 parent-child hierarchy chain resolution and cycle prevention', () => {
  const layers = [
    { id: 'torso', parentLayerId: null },
    { id: 'arm', parentLayerId: 'torso' },
    { id: 'sword', parentLayerId: 'arm' },
  ];
  assert.deepEqual(
    resolveLayerParentChain(layers, 'sword').map((l) => l.id),
    ['torso', 'arm', 'sword']
  );
  assert.equal(wouldCreateParentCycle(layers, 'torso', 'sword'), true);
  assert.equal(wouldCreateParentCycle(layers, 'arm', 'arm'), true);
  assert.equal(wouldCreateParentCycle(layers, 'sword', 'torso'), false);

  // Broken cycle must still terminate cleanly
  const cyclic = [
    { id: 'a', parentLayerId: 'b' },
    { id: 'b', parentLayerId: 'a' },
  ];
  assert.ok(resolveLayerParentChain(cyclic, 'a').length <= 2);
});

test('v0.61 particle emitters and deterministic hash + built-in offline stamps', () => {
  for (let i = 0; i < 50; i++) {
    const h = detHash01(i * 1.37 + 0.5);
    assert.ok(h >= 0 && h < 1);
  }
  assert.equal(detHash01(42.1), detHash01(42.1));

  const fire = createDefaultParticleEmitter('fire');
  assert.equal(fire.kind, 'fire');
  assert.equal(fire.enabled, true);
  assert.equal(fire.blendMode, 'lighter');

  const stamps = getBuiltInStamps();
  assert.equal(stamps.length, 12);
  const cats = new Set(stamps.map((s) => s.category));
  assert.ok(cats.has('Efectos') && cats.has('Vegetación') && cats.has('Iconos'));
  for (const s of stamps) {
    assert.ok(s.dataUrl.startsWith('data:image/'), `Stamp ${s.id} must be offline data URI`);
  }
});

import {
  opacityToStripProgress,
  pointerYToVerticalProgress,
  sizeToStripProgress,
  stepBrushSize,
  stripProgressToOpacity,
  stripProgressToSize,
} from './quickStrip';

test('quickStrip maps vertical progress smoothly to brush size (1..10000) and opacity (1%..100%)', () => {
  // Endpoints
  assert.equal(stripProgressToSize(0), 1);
  assert.equal(stripProgressToSize(1), 10000);
  assert.equal(sizeToStripProgress(1), 0);
  assert.equal(sizeToStripProgress(10000), 1);

  // Logarithmic curve gives fine precision at small sizes (midpoint is 100px, quarter is 10px)
  const qtrSize = stripProgressToSize(0.25);
  const midSize = stripProgressToSize(0.5);
  assert.ok(qtrSize >= 9 && qtrSize <= 11, `Expected log quarter near 10, got ${qtrSize}`);
  assert.ok(midSize >= 95 && midSize <= 105, `Expected log midpoint near 100, got ${midSize}`);

  // Round-trip stability across 1..10000
  for (const s of [1, 2, 6, 16, 32, 64, 100, 500, 1000, 5000, 10000]) {
    const t = sizeToStripProgress(s);
    const back = stripProgressToSize(t);
    assert.ok(Math.abs(back - s) <= Math.max(1, s * 0.01), `Size round-trip drift for ${s}: got ${back}`);
  }

  // Legacy quadratic mode still works for small custom maxSize <= 256
  assert.equal(stripProgressToSize(1, 128), 128);
  assert.ok(stripProgressToSize(0.5, 128) >= 28 && stripProgressToSize(0.5, 128) <= 38);

  // Adaptive stepBrushSize reaches 10,000 smoothly
  assert.equal(stepBrushSize(1, 1), 2);
  assert.equal(stepBrushSize(10, 1), 12);
  assert.equal(stepBrushSize(100, 1), 150);
  assert.equal(stepBrushSize(9800, 1), 10000);
  assert.equal(stepBrushSize(10000, 1), 10000);
  assert.equal(stepBrushSize(10000, -1), 9500);
  assert.equal(stepBrushSize(1, -1), 1);

  // Opacity clamps cleanly to 1%..100%
  assert.equal(stripProgressToOpacity(0), 0.01);
  assert.equal(stripProgressToOpacity(-0.5), 0.01);
  assert.equal(stripProgressToOpacity(0.5), 0.5);
  assert.equal(stripProgressToOpacity(1), 1);
  assert.equal(stripProgressToOpacity(1.5), 1);
  assert.equal(opacityToStripProgress(0), 0.01);
  assert.equal(opacityToStripProgress(0.75), 0.75);

  // Vertical pointer mapping (top = 1, bottom = 0)
  assert.equal(pointerYToVerticalProgress(100, 100, 200), 1);
  assert.equal(pointerYToVerticalProgress(200, 100, 200), 0.5);
  assert.equal(pointerYToVerticalProgress(300, 100, 200), 0);
  assert.equal(pointerYToVerticalProgress(50, 100, 200), 1);
  assert.equal(pointerYToVerticalProgress(450, 100, 200), 0);
});

import { clearStampCache } from './brushEngine';
import { invalidateLayerFXCache } from './layerRenderer';

test('v0.62 brush catalog contains 76 unique brushes including 6 new brushes and safe cache helpers', () => {
  const ids = new Set(BRUSHES.map((b) => b.id));
  assert.equal(ids.size, BRUSHES.length, 'All brush IDs must be unique');
  assert.ok(BRUSHES.length >= 76, `Expected >= 76 brushes, got ${BRUSHES.length}`);

  for (const id of ['speedline', 'silkink', 'aurora', 'goldleaf', 'lightning', 'pixelglow']) {
    assert.ok(ids.has(id), `Missing new brush id: ${id}`);
  }

  // Ensure cache invalidation helpers are safe to invoke even without DOM/canvas
  assert.doesNotThrow(() => clearStampCache());
  assert.doesNotThrow(() => invalidateLayerFXCache(null));
  assert.doesNotThrow(() => invalidateLayerFXCache(undefined));
});

import { isGlassTheme } from '../data/themes';
import type { BubbleStyle, EditableShapeState } from './studioV061';

test('v0.63 Liquid Glass family (6 tones incl. Vidrio) and 5 new objects (star, polygon, caption, petals, bubbles)', () => {
  assert.equal(isGlassTheme('liquidGlass'), true);
  assert.equal(isGlassTheme('glassClear'), true);
  assert.equal(isGlassTheme('glassAqua'), true);
  assert.equal(isGlassTheme('glassRose'), true);
  assert.equal(isGlassTheme('glassAmber'), true);
  assert.equal(isGlassTheme('glassObsidian'), true);
  assert.equal(isGlassTheme('graphite'), false);
  assert.equal(isGlassTheme('parchment'), false);

  const petals = createDefaultParticleEmitter('petals');
  assert.equal(petals.kind, 'petals');
  assert.equal(petals.enabled, true);
  assert.ok(petals.count >= 4);

  const bubbles = createDefaultParticleEmitter('bubbles');
  assert.equal(bubbles.kind, 'bubbles');
  assert.equal(bubbles.enabled, true);
  assert.equal(bubbles.blendMode, 'screen');

  const styles: BubbleStyle[] = ['normal', 'thought', 'shout', 'caption'];
  assert.ok(styles.includes('caption'));

  const shapes: EditableShapeState['kind'][] = ['rect', 'circle', 'arrow', 'star', 'polygon'];
  assert.ok(shapes.includes('star'));
  assert.ok(shapes.includes('polygon'));
});

import {
  SCENE_3D_BG_PRESETS,
  SCENE_3D_CAMERA_PRESETS,
  SCENE_3D_DEFAULT_CAM_DIST,
  buildCircleLocalPoints,
  buildRectLocalPoints,
  computeFreeDrawDistance,
  computeZoomCoupledDepthZ,
  createDefaultScene3DConfig,
  createParallaxDemoScene3DConfig,
  createScene3DLayer,
  generateMirroredStrokes,
  generateWorldMirroredStrokes,
  localToWorldPoint,
  smoothStrokePoints,
  worldToLocalPoint,
} from './scene3DData';

test('v0.65 3D open stage math supports free reach coupling, world symmetry, and local<->world round-trip', () => {
  // Inverted Zoom↔Reach ("Acercar = Lejos / Alejar = Cerca")
  const zoomInReach = computeFreeDrawDistance(6.5, SCENE_3D_DEFAULT_CAM_DIST, true, 1);
  const zoomOutReach = computeFreeDrawDistance(18.5, SCENE_3D_DEFAULT_CAM_DIST, true, 1);
  assert.ok(zoomInReach > 11.5, `Expected farther reach when zoomed in, got ${zoomInReach}`);
  assert.ok(zoomOutReach < 11.5, `Expected closer reach when zoomed out, got ${zoomOutReach}`);

  // World-space symmetry mirroring works freely across X=0 / Y=0 without rigid planes
  const freePts: [number, number, number][] = [
    [1.5, 0.9, -2.0],
    [2.3, 1.4, -1.2],
  ];
  const worldQuad = generateWorldMirroredStrokes(freePts, true, true, [0, 0, 1]);
  assert.equal(worldQuad.length, 4);
  assert.deepEqual(worldQuad[1].points[0], [-1.5, 0.9, -2.0]);
  assert.deepEqual(worldQuad[2].points[0], [1.5, -0.9, -2.0]);
  assert.deepEqual(worldQuad[3].points[0], [-1.5, -0.9, -2.0]);

  const planes = [
    createScene3DLayer({ depthZ: -3.5, orientation: 'front' }),
    createScene3DLayer({ depthZ: 0, orientation: 'floor' }),
    createScene3DLayer({ depthZ: 2.4, orientation: 'side' }),
    createScene3DLayer({ depthZ: 1.8, orientation: 'custom', rotX: -25, rotY: 35 }),
  ];

  for (const plane of planes) {
    const world = localToWorldPoint(2.5, -1.2, plane);
    const back = worldToLocalPoint(world, plane);
    assert.ok(Math.abs(back.lx - 2.5) < 1e-6);
    assert.ok(Math.abs(back.ly + 1.2) < 1e-6);
    assert.ok(Math.abs(back.lz) < 1e-6);
  }
});

test('v0.65 3D zoom-coupled depth, smoothing, shapes, and plane-free open stage defaults', () => {
  const nearCamZ = computeZoomCoupledDepthZ(6.5, SCENE_3D_DEFAULT_CAM_DIST, true, 1);
  const farCamZ = computeZoomCoupledDepthZ(18.5, SCENE_3D_DEFAULT_CAM_DIST, true, 1);
  assert.ok(nearCamZ < 0);
  assert.ok(farCamZ > 0);

  const tilted = createScene3DLayer({ depthZ: 1.5, rotX: 15, rotY: -20 });
  const basePts = [localToWorldPoint(1.2, 0.8, tilted), localToWorldPoint(2.0, 1.4, tilted)];
  assert.equal(generateMirroredStrokes(basePts, tilted, true, true).length, 4);

  const jagged: [number, number, number][] = [
    [0, 0, 0],
    [1, 3, 0],
    [2, 0, 0],
  ];
  const smoothed = smoothStrokePoints(jagged, 0.5);
  assert.deepEqual(smoothed[0], jagged[0]);
  assert.deepEqual(smoothed[2], jagged[2]);
  assert.ok(smoothed[1][1] < jagged[1][1]);

  assert.equal(buildRectLocalPoints(-1, -1, 1, 1).length, 5);
  assert.equal(buildCircleLocalPoints(0, 0, 2, 2, 24).length, 25);

  const emptyCfg = createDefaultScene3DConfig();
  assert.equal(emptyCfg.showActivePlane, false);
  assert.equal(emptyCfg.showAllPlanes, false);
  assert.equal(emptyCfg.showDepthRuler, false);
  assert.equal(emptyCfg.drawMode, 'free');
  assert.equal(SCENE_3D_BG_PRESETS.length, 6);
  assert.equal(SCENE_3D_CAMERA_PRESETS.length, 8);

  const demo = createParallaxDemoScene3DConfig();
  assert.equal(demo.showActivePlane, false);
  assert.equal(demo.showAllPlanes, false);
  assert.ok(demo.strokes.some((s) => s.style === 'sparkles'));
  assert.ok(demo.strokes.some((s) => s.style === 'tube'));
});

import {
  SCENE_3D_MAX_DRAW_DIST,
  SCENE_3D_WORLD_SIZE,
  clampWallPos,
  createScene3DWall,
  generateSpiralStrokePoints,
} from './scene3DData';
import {
  applyDuotoneRGBA,
  applyVignetteRGBA,
  despeckleOrphansRGBA,
  quantizePaletteRGBA,
} from './studioV061';
import {
  MOTION_PRESETS,
  closeTrackLoop,
  mirrorTrackX,
} from './keyframeEngine';

test('v0.65 expanded 3D stage, movable Pared walls, and Espiral 3D brush geometry', () => {
  assert.ok(SCENE_3D_WORLD_SIZE >= 44);
  assert.ok(SCENE_3D_MAX_DRAW_DIST >= 40);

  const wall = createScene3DWall({ name: 'Pared 1', pos: [2, 1, -3], width: 12, height: 7 });
  assert.equal(wall.name, 'Pared 1');
  assert.deepEqual(wall.pos, [2, 1, -3]);
  assert.equal(wall.width, 12);

  const clamped = clampWallPos([99, -50, -99], 21);
  assert.deepEqual(clamped, [21, -2, -21]);

  const helix = generateSpiralStrokePoints(
    [
      [0, 0, 0],
      [4, 0, 0],
    ],
    0.3,
    1.0
  );
  assert.ok(helix.length >= 20, `Expected dense helix points, got ${helix.length}`);
  const maxRadial = Math.max(...helix.map((p) => Math.hypot(p[1], p[2])));
  assert.ok(maxRadial > 0.15, `Expected non-flat 3D spiral radius, got ${maxRadial}`);

  const cfg = createDefaultScene3DConfig({ walls: [wall], drawMode: 'wall', rainbowMode: true });
  assert.equal(cfg.drawMode, 'wall');
  assert.equal(cfg.rainbowMode, true);
  assert.equal(cfg.walls.length, 1);
  assert.equal(cfg.activeWallId, wall.id);
});

test('v0.65 Normal HD (vignette/duotone), Pixel Art (despeckle/quantize), and Keyframes (loop/mirrorX/presets)', () => {
  // Normal #1: Vignette darkens corners more than center
  const vw = 10;
  const vh = 10;
  const vig = new Uint8ClampedArray(vw * vh * 4).fill(255);
  applyVignetteRGBA(vig, vw, vh, 0.8);
  const centerR = vig[(5 * vw + 5) * 4];
  const cornerR = vig[0];
  assert.ok(cornerR < centerR, `Corner (${cornerR}) should be darker than center (${centerR})`);

  // Normal #2: Duotone remaps luminance between dark and light colors while preserving alpha=0
  const duo = new Uint8ClampedArray([
    0, 0, 0, 255, // pure black -> darkRgb
    255, 255, 255, 255, // pure white -> lightRgb
    120, 40, 200, 0, // transparent untouched
  ]);
  applyDuotoneRGBA(duo, 3, 1, [10, 20, 30], [200, 210, 220], 1);
  assert.deepEqual(Array.from(duo.slice(0, 4)), [10, 20, 30, 255]);
  assert.deepEqual(Array.from(duo.slice(4, 8)), [200, 210, 220, 255]);
  assert.equal(duo[11], 0);

  // Pixel Art #1: Despeckle removes isolated 1px orphan while preserving 2px pair
  const px = new Uint8ClampedArray(5 * 5 * 4);
  const setPx = (x: number, y: number, r: number, g: number, b: number) => {
    const i = (y * 5 + x) * 4;
    px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
  };
  setPx(0, 0, 255, 0, 0); // orphan
  setPx(3, 3, 0, 255, 0); // connected pair
  setPx(4, 3, 0, 255, 0);
  const removed = despeckleOrphansRGBA(px, 5, 5, 16);
  assert.equal(removed, 1);
  assert.equal(px[3], 0);
  assert.equal(px[(3 * 5 + 3) * 4 + 3], 255);

  // Pixel Art #2: Quantize reduces colors down to maxColors
  const qData = new Uint8ClampedArray(6 * 1 * 4);
  const cols = [
    [255, 0, 0], [250, 5, 5], [0, 255, 0], [5, 248, 8], [0, 0, 255], [255, 255, 0],
  ];
  cols.forEach(([r, g, b], idx) => {
    qData[idx * 4] = r; qData[idx * 4 + 1] = g; qData[idx * 4 + 2] = b; qData[idx * 4 + 3] = 255;
  });
  const count = quantizePaletteRGBA(qData, 6, 1, 2);
  assert.equal(count, 2);

  // Keyframes #1 & #2: Loop closure & Mirror X + new presets
  const baseTrack = applyMotionPresetToTrack('driftLeft', 4, 400);
  assert.ok(baseTrack.keyframes.length >= 3);
  const looped = closeTrackLoop(
    {
      anchorX: 0.5,
      anchorY: 0.5,
      keyframes: [
        { id: 'k1', time: 0, easing: 'easeInOut', value: { ...createDefaultKeyframeTransform(), x: -50, rotation: 15 } },
        { id: 'k2', time: 2, easing: 'easeInOut', value: { ...createDefaultKeyframeTransform(), x: 80, rotation: -10 } },
      ],
    },
    4
  );
  const lastKf = looped.keyframes[looped.keyframes.length - 1];
  assert.equal(lastKf.time, 4);
  assert.equal(lastKf.value.x, -50);
  assert.equal(lastKf.value.rotation, 15);

  const mirrored = mirrorTrackX(looped);
  assert.equal(mirrored.keyframes[0].value.x, 50);
  assert.equal(mirrored.keyframes[0].value.rotation, -15);
  assert.equal(mirrored.keyframes[0].value.flipX, true);

  assert.ok(MOTION_PRESETS.some((p) => p.id === 'breathe'));
  assert.ok(MOTION_PRESETS.some((p) => p.id === 'driftLeft'));
  assert.ok(MOTION_PRESETS.some((p) => p.id === 'neonPulse'));
});

test('Suite Pro ZIP builder and CRC32 generate valid archive headers', () => {
  const payload = stringToUtf8Bytes('{"hello":"pixelanim"}');
  const crc = computeCrc32(payload);
  assert.ok(crc > 0);
  const zip = buildZipBytes([{ name: 'test.json', data: payload }]);
  // PK\x03\x04 local file header signature
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  assert.equal(zip[2], 0x03);
  assert.equal(zip[3], 0x04);
  assert.ok(zip.length > payload.length + 50);
});

test('Suite Pro RGBA tools: Liquify, AdjBrush, AutoOutline, Replace, RampShade, Audit, Wrap, GapClose, Align, SpriteMeta, SVG', () => {
  const w = 8;
  const h = 8;
  const buf = new Uint8ClampedArray(w * h * 4);
  // Put a 2x2 red square at center (3,3..4,4)
  for (let y = 3; y <= 4; y++) {
    for (let x = 3; x <= 4; x++) {
      const i = (y * w + x) * 4;
      buf[i] = 255;
      buf[i + 1] = 0;
      buf[i + 2] = 0;
      buf[i + 3] = 255;
    }
  }

  const liquified = applyLiquifyStepRGBA(buf, w, h, 3.5, 3.5, 1, 0, 3, 0.8, 'push');
  assert.equal(liquified.length, buf.length);

  const adj = applyAdjustmentBrushStepRGBA(buf, w, h, 3.5, 3.5, 3, 0.9, 'desaturate');
  assert.ok(adj[(3 * w + 3) * 4 + 1] > 0);

  const outlined = smartAutoOutlineRGBA(buf, w, h, '#000000', 'solid', 1);
  // Neighbor (2,3) should now be opaque black outline
  assert.equal(outlined[(3 * w + 2) * 4 + 3], 255);
  assert.equal(outlined[(3 * w + 2) * 4], 0);

  const autoShadeOut = smartAutoOutlineRGBA(buf, w, h, '#000000', 'autoShade', 1);
  assert.ok(autoShadeOut[(3 * w + 2) * 4] > 0);

  const rep = replaceColorRGBA(buf, w, h, '#ff0000', '#00ff00', 5);
  assert.equal(rep.replacedCount, 4);
  assert.equal(rep.data[(3 * w + 3) * 4 + 1], 255);

  const shaded = applyDirectionalRampShadeRGBA(buf, w, h, -45, 0.5, true);
  assert.equal(shaded[(3 * w + 3) * 4 + 3], 255);

  const audit = analyzePaletteHistogram(buf, w, h);
  assert.equal(audit.uniqueColors, 1);
  assert.equal(audit.fitsGameBoy, true);
  assert.equal(audit.fitsPico8, true);

  const wrapped = shiftLayerWrapRGBA(buf, w, h, 6, 0);
  // x=3 wrapped +6 mod 8 -> x=1
  assert.equal(wrapped[(3 * w + 1) * 4 + 3], 255);

  const gapFilled = computeGapClosingFloodFill(buf, w, h, 0, 0, 10, 1);
  assert.ok(gapFilled.length > 0 && gapFilled.length < w * h);

  const offsets = computeLayerAlignOffsets(
    [
      { id: 'a', x: 10, y: 10, w: 20, h: 20 },
      { id: 'b', x: 50, y: 10, w: 20, h: 20 },
      { id: 'c', x: 70, y: 10, w: 20, h: 20 },
    ],
    100,
    100,
    'distributeH'
  );
  assert.equal(offsets.b.dx, -10);

  const meta = buildSpriteSheetMetadata('hero.png', 32, 32, [100, 100, 100], 2, 2, 1);
  assert.equal(meta.columns, 2);
  assert.equal(meta.rows, 2);
  assert.equal(meta.frames[1].frame.x, 35);

  const svg = rasterToSvgString(buf, w, h, 2);
  assert.ok(svg.startsWith('<svg') && svg.includes('<rect') && svg.endsWith('</svg>'));
});

test('Suite Pro extras & 3D Pro engines: Bezier, Ruler, Easing, Audio, BoneRig, Adjustment, OBJ/STL/CameraKF/Snap', () => {
  const curvePts = sampleCubicBezier({ x: 0, y: 0 }, { x: 10, y: 50 }, { x: 90, y: 50 }, { x: 100, y: 100 }, 16);
  assert.equal(curvePts.length, 17);
  assert.equal(curvePts[0].x, 0);
  assert.equal(curvePts[16].x, 100);

  const ruler = { ...createDefaultCanvasRuler(), kind: 'circle' as const, cx: 0.5, cy: 0.5, rx: 0.2, snap: true };
  const snapped = snapPointToRuler({ x: 90, y: 50 }, ruler, 100, 100);
  assert.ok(Math.abs(snapped.x - 70) < 0.01);

  assert.equal(evaluateCubicBezierEasing(0, { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 }), 0);
  assert.equal(evaluateCubicBezierEasing(1, { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 }), 1);

  const peaks = computeAudioWaveformPeaks(new Float32Array([0, 0.5, -1, 0.2, 0.8, 0, 0.1, 0.4]), 8);
  assert.equal(peaks.length, 8);
  assert.ok(Math.max(...peaks) === 1);

  const rig = solveBoneChainFK(createDefaultCharacterRig(), 100, 100);
  assert.equal(rig.length, 7);

  const adjRes = applyAdjustmentRGBA(new Uint8ClampedArray([100, 100, 100, 255]), {
    ...createDefaultAdjustmentConfig(),
    brightness: 20,
  });
  assert.ok(adjRes[0] > 120);
  assert.ok(SHORTCUT_PROFILES.aseprite.keys.lasso === 'q');

  // 3D Pro
  const prim = createScene3DPrimitive('box', 0, '#22d3ee', 'metallic');
  assert.equal(prim.kind, 'box');
  assert.equal(prim.materialMode, 'metallic');

  const kfPose = evaluateCamera3DAtTime(
    [
      { id: '1', timeSec: 0, position: [0, 0, 10], target: [0, 0, 0] },
      { id: '2', timeSec: 2, position: [10, 4, 10], target: [0, 2, 0] },
    ],
    1
  );
  assert.ok(kfPose && Math.abs(kfPose.position[0] - 5) < 0.01);

  const snapped3D = snapVec3ToStage([1.23, 2.71, -0.49], [], 0.5, true);
  assert.deepEqual(snapped3D, [1, 2.5, -0.5]);

  const g = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
  mesh.name = 'test_cube';
  g.add(mesh);
  const objText = exportObject3DToOBJString(g);
  assert.ok(objText.includes('o test_cube') && objText.includes('v ') && objText.includes('f '));

  const parsed = parseSimpleOBJToGroup(objText, '#ffffff');
  assert.equal(parsed.children.length, 1);
});

test('ships 36 unique 3D brushes and 120 unique 2D brushes with valid Three.js meshes across standard, rainbow, and single-point paths', async () => {
  const fs = await import('node:fs');
  const { computeVelocityWidthScale, getCanvasToothAlpha } = await import('./brushEngine');
  assert.equal(BRUSHES.length, 120);
  assert.equal(new Set(BRUSHES.map((b) => b.id)).size, 120);
  for (const id of [
    'techpen', 'bristleink', 'halftonepen', 'charcoalstick', 'reedpen',
    'glassglow', 'neonfire', 'oilcollage', 'canvasoil', 'fanbrush', 'drycanvas', 'filbert', 'acrylicwet', 'paletteblade',
    'confetti', 'constellation', 'inksplatter', 'linenweave', 'granulation',
    'pixeldiamond', 'pixelchain', 'pixelarrow', 'pixeldithergrad', 'pixelstipple',
    'sumitip', 'micronpen', 'knifeimpasto', 'velvetwash', 'woodgrain', 'bokehsoft', 'pixelspark', 'pixelchecker',
    'wcwash', 'wcwetedge', 'wcbloom', 'wcbleed', 'wcflat', 'wcdry', 'wcsplatter', 'wcsalt',
    'markerchisel', 'pastelcrayon', 'wetblender', 'pixelbevel',
  ]) {
    assert.ok(BRUSHES.some((b) => b.id === id), `Missing new 2D brush ${id}`);
  }
  assert.ok(computeVelocityWidthScale(0) > computeVelocityWidthScale(48));
  // Verify procedural woven canvas tooth stays in [0.08, 1] and varies across warp/weft
  const toothVals = new Set<number>();
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const tv = getCanvasToothAlpha(x, y);
      assert.ok(tv >= 0.08 && tv <= 1, `Canvas tooth out of range: ${tv}`);
      toothVals.add(Math.round(tv * 100));
    }
  }
  assert.ok(toothVals.size > 6, 'Canvas tooth should vary across warp and weft threads');

  assert.equal(SCENE_3D_BRUSHES.length, 36);
  const uniqueIds = new Set(SCENE_3D_BRUSHES.map((b) => b.id));
  assert.equal(uniqueIds.size, 36);
  for (const id of [
    'scallop_ribbon', 'brush_ribbon', 'hex_tube', 'fluted_tube', 'arrows_3d', 'canvas_swatches', 'splatter_3d', 'mist_3d',
    'pleated_ribbon', 'twist_cord', 'lantern_beads', 'embers_3d',
  ]) {
    assert.ok(SCENE_3D_BRUSHES.some((b) => b.id === id), `Missing new 3D brush ${id}`);
  }
  assert.equal(SCENE_3D_BRUSH_CATEGORIES.length, 5); // all + 4 categories
  for (const cat of ['cintas', 'volumen', 'modulos', 'fx'] as const) {
    assert.equal(SCENE_3D_BRUSHES.filter((b) => b.category === cat).length, 9);
  }

  // Verify default config stores valid activeBrushStyle
  const defCfg = createDefaultScene3DConfig();
  assert.equal(defCfg.activeBrushStyle, 'ribbon');
  const customCfg = createDefaultScene3DConfig({ activeBrushStyle: 'dna' });
  assert.equal(customCfg.activeBrushStyle, 'dna');

  // Verify pure math path generators
  const spine: [number, number, number][] = [
    [-2, 0, 0],
    [-0.5, 0.4, 0.2],
    [1, -0.2, -0.3],
    [2.5, 0.3, 0.1],
  ];
  const samples = samplePolylineEvenly(spine, 0.25);
  assert.ok(samples.length >= 10);
  const wavePts = generateWaveStrokePoints(spine, 0.2, 1.0);
  assert.ok(wavePts.length >= 10);
  const zigPts = generateZigzagStrokePoints(spine, 0.2, 0.3);
  assert.ok(zigPts.length >= 6);
  const helixPts = generateHelixPhasePoints(spine, 0.18, 1.0, Math.PI);
  assert.ok(helixPts.length >= 10);

  // Build real Three.js meshes for ALL 20 brushes
  for (const brush of SCENE_3D_BRUSHES) {
    const objStd = buildStrokeMesh(
      {
        id: `t_${brush.id}`,
        layerId: 'l1',
        style: brush.id,
        points: spine,
        color: '#38bdf8',
        size: 0.16,
        opacity: 0.95,
        tapered: brush.taperedDefault,
        materialMode: brush.defaultMaterial,
      },
      undefined,
      1
    );
    assert.ok(objStd, `Standard mesh failed for brush ${brush.id}`);
    assert.equal(objStd.userData.strokeId, `t_${brush.id}`);
    disposeObject3D(objStd);

    const objRb = buildStrokeMesh(
      {
        id: `rb_${brush.id}`,
        layerId: 'l1',
        style: brush.id,
        points: spine,
        color: '#ffffff',
        size: 0.16,
        opacity: 0.85,
        tapered: brush.taperedDefault,
        rainbow: true,
        materialMode: brush.defaultMaterial,
      },
      undefined,
      1
    );
    assert.ok(objRb, `Rainbow mesh failed for brush ${brush.id}`);
    disposeObject3D(objRb);

    // Single-point fallback should never throw or return null
    const objDot = buildStrokeMesh(
      {
        id: `dot_${brush.id}`,
        layerId: 'l1',
        style: brush.id,
        points: [[0, 0, 0]],
        color: '#f472b6',
        size: 0.18,
        opacity: 1,
        tapered: false,
      },
      undefined,
      1
    );
    assert.ok(objDot, `Single-point fallback failed for brush ${brush.id}`);
    disposeObject3D(objDot);
  }

  // Verify standalone build script targets v0.83
  const buildScript = fs.readFileSync('scripts/build-standalone.mjs', 'utf8');
  assert.ok(buildScript.includes("PixelAnim_0.83.html"));
});

import {
  brush3DWorldToSliderProgress,
  brushUiToWorld,
  sliderProgressToBrush3DWorld,
  worldToBrushUi,
} from './scene3DData';

test('3D brush size scales cleanly up to 10,000 UI (100 world) and 100K stage worldSize is preserved', () => {
  assert.equal(brushUiToWorld(1), 0.01);
  assert.equal(brushUiToWorld(16), 0.16);
  assert.equal(brushUiToWorld(10000), 100);
  assert.equal(brushUiToWorld(99999), 100);
  assert.equal(worldToBrushUi(100), 10000);
  assert.equal(sliderProgressToBrush3DWorld(0), 0.01);
  assert.equal(sliderProgressToBrush3DWorld(1), 100);
  for (const ui of [1, 8, 16, 48, 250, 1000, 10000]) {
    const w = brushUiToWorld(ui);
    const t = brush3DWorldToSliderProgress(w);
    const back = worldToBrushUi(sliderProgressToBrush3DWorld(t));
    assert.ok(Math.abs(back - ui) <= Math.max(1, ui * 0.01), `3D brush round-trip drift for ${ui}: got ${back}`);
  }

  // Ensure 100K 3D stage worldSize is preserved without shrinking to 80
  const mega3d = createDefaultScene3DConfig({ worldSize: 100000 });
  assert.equal(mega3d.worldSize, 100000);

  // Build real Three.js meshes for ALL 20 brushes at max giant size (10,000 UI = 100 world)
  const spine: [number, number, number][] = [
    [-2, 0, 0],
    [0, 1, 0],
    [2, 0, 0],
  ];
  for (const brush of SCENE_3D_BRUSHES) {
    const obj = buildStrokeMesh(
      {
        id: `max_${brush.id}`,
        layerId: 'l1',
        style: brush.id,
        points: spine,
        color: '#a78bfa',
        size: 100,
        opacity: 0.9,
        tapered: brush.taperedDefault,
        materialMode: brush.defaultMaterial,
      },
      undefined,
      1
    );
    assert.ok(obj, `Giant mesh failed for brush ${brush.id}`);
    disposeObject3D(obj);
  }
});

test('logicalToBufferSize keeps 10K brush proportional on 100K canvases across Normal HD, Pixel Art, and Keyframes', () => {
  for (const mode of ['hd', 'pixel'] as const) {
    const mega = computeSafeWorkingDimensions(100000, 100000, mode);
    const buf10k = logicalToBufferSize(10000, 100000, mega.width, 100000, mega.height);
    assert.ok(Math.abs(buf10k / mega.width - 0.1) < 1e-6, `Expected 10% width on ${mode} 100K, got ${buf10k / mega.width}`);

    const buf1k = logicalToBufferSize(1000, 100000, mega.width, 100000, mega.height);
    assert.ok(Math.abs(buf1k / mega.width - 0.01) < 1e-6);

    const mega10k = computeSafeWorkingDimensions(10000, 10000, mode);
    const bufFull = logicalToBufferSize(10000, 10000, mega10k.width, 10000, mega10k.height);
    assert.ok(Math.abs(bufFull - mega10k.width) < 1e-6);
  }

  // Rectangular 100K × 50K keeps isotropic brush ratio
  const rect = computeSafeWorkingDimensions(100000, 50000, 'hd');
  assert.ok(Math.abs(logicalToBufferSize(10000, 100000, rect.width, 50000, rect.height) - rect.width * 0.1) < 1e-6);

  // Small 1:1 canvases keep exact 1:1 pixel brush size
  assert.equal(logicalToBufferSize(10, 32, 32, 32, 32), 10);
  assert.equal(logicalToBufferSize(24, 1080, 1080, 1350, 1350), 24);
});

test('3D all-sides painting: 8 camera views, Z mirror, 360 radial symmetry, surface/sphere modes, and ground shadow disc', () => {
  // 8 all-sides camera presets
  const ids = SCENE_3D_CAMERA_PRESETS.map((p) => p.id);
  for (const required of ['front', 'back', 'left', 'side', 'top', 'bottom', 'threeQuarter', 'iso']) {
    assert.ok(ids.includes(required as typeof ids[number]), `Missing camera preset: ${required}`);
  }
  assert.deepEqual([...SCENE_3D_RADIAL_OPTIONS], [1, 2, 4, 6, 8]);

  // Z symmetry mirrors both point.z and normal.z; X+Y+Z produces 8 mirrored copies
  const base: [number, number, number][] = [
    [1, 2, 3],
    [1.5, 2.5, 3.5],
  ];
  const symZOnly = generateWorldMirroredStrokes(base, false, false, [0.2, 0.4, 0.8], true, 1);
  assert.equal(symZOnly.length, 2);
  assert.deepEqual(symZOnly[1].points[0], [1, 2, -3]);
  assert.ok(symZOnly[1].normal && Math.abs(symZOnly[1].normal[2] + 0.8) < 1e-6);

  const symXYZ = generateWorldMirroredStrokes(base, true, true, [0, 0, 1], true, 1);
  assert.equal(symXYZ.length, 8);

  // 360° radial turntable symmetry around Y rotates both positions and normals evenly
  const radial4 = generateWorldMirroredStrokes([[2, 1, 0]], false, false, [1, 0, 0], false, 4);
  assert.equal(radial4.length, 4);
  assert.ok(Math.abs(radial4[1].points[0][0]) < 1e-6 && Math.abs(radial4[1].points[0][2] + 2) < 1e-6);
  assert.ok(Math.abs(radial4[2].points[0][0] + 2) < 1e-6 && Math.abs(radial4[2].points[0][2]) < 1e-6);
  assert.ok(Math.abs(radial4[3].points[0][0]) < 1e-6 && Math.abs(radial4[3].points[0][2] - 2) < 1e-6);
  assert.ok(radial4[1].normal && Math.abs(radial4[1].normal[2] + 1) < 1e-6);

  // Combined mirror X + 4x radial yields 8 strokes
  const symXRadial4 = generateWorldMirroredStrokes([[2, 1, 0]], true, false, [1, 0, 0], false, 4);
  assert.equal(symXRadial4.length, 8);

  // New draw modes and defaults
  const def = createDefaultScene3DConfig();
  assert.equal(def.symmetryZ, false);
  assert.equal(def.radialSymmetry, 1);
  const surf = createDefaultScene3DConfig({ drawMode: 'surface', symmetryZ: true, radialSymmetry: 6 });
  assert.equal(surf.drawMode, 'surface');
  assert.equal(surf.symmetryZ, true);
  assert.equal(surf.radialSymmetry, 6);
  const sph = createDefaultScene3DConfig({ drawMode: 'sphere' });
  assert.equal(sph.drawMode, 'sphere');

  // Three.js helpers construct cleanly and dispose cleanly
  const disc = buildGroundShadowDisc(24, false);
  assert.ok(disc.receiveShadow);
  assert.ok(disc.material instanceof THREE.ShadowMaterial);
  disposeObject3D(disc);

  const axes = buildWorldSymmetryAxes(true, true, true, 6);
  assert.ok(axes.children.length >= 4);
  disposeObject3D(axes);
});

test('desktop/APK migration: sparse 100K tile engine with LRU swap, off-thread filter, native fallback, PWA assets, and Tauri v2 Rust scaffold', async () => {
  // 1. SparseTiledLayer handles real 100,000 × 100,000 coordinates allocating only touched tiles
  const swap = new Map<string, Uint8ClampedArray>();
  const layer = new SparseTiledLayer(100_000, 100_000, {
    tileSize: 64,
    maxResidentTiles: 4,
    swapBackend: {
      write: async (key, _tx, _ty, data) => {
        swap.set(key, new Uint8ClampedArray(data));
      },
      read: async (key) => swap.get(key) ?? null,
    },
  });
  layer.setPixel(99_990, 99_990, 255, 128, 64, 255);
  layer.setPixel(10, 10, 10, 20, 30, 255);
  assert.deepEqual(layer.getPixel(99_990, 99_990), [255, 128, 64, 255]);
  assert.deepEqual(layer.getPixel(50_000, 50_000), [0, 0, 0, 0]);
  assert.equal(layer.getStats().allocatedTiles, 2);

  // Trigger LRU eviction across 5 distinct tiles (maxResidentTiles=4)
  for (let i = 1; i <= 4; i++) {
    layer.setPixel(i * 500, i * 500, i, i * 2, i * 3, 255);
  }
  assert.equal(layer.getStats().allocatedTiles, 4);
  assert.ok(layer.getStats().evictedTiles >= 2);
  assert.ok(layer.consumeDirtyTiles().length >= 4);

  // Evicted tile restores cleanly from swap backend
  const restored = await layer.restoreTileIfEvicted(Math.floor(99_990 / 64), Math.floor(99_990 / 64));
  assert.ok(restored);
  assert.deepEqual(layer.getPixel(99_990, 99_990), [255, 128, 64, 255]);
  assert.equal(getCoveredTileCoords(60, 60, 10, 10, 64).length, 4);

  // 2. Worker pixel filter preserves alpha and matches sync output
  const sample = new Uint8ClampedArray([200, 100, 50, 255, 10, 20, 30, 0]);
  const invSync = applyPixelFilterSync(sample, 'invert');
  assert.deepEqual([...invSync], [55, 155, 205, 255, 10, 20, 30, 0]);
  const invAsync = await runPixelFilterOffThread(sample, 'invert');
  assert.deepEqual([...invAsync], [...invSync]);
  const gray = applyPixelFilterSync(sample, 'grayscale');
  assert.equal(gray[0], gray[1]);
  assert.equal(gray[1], gray[2]);
  assert.equal(gray[7], 0);

  // 3. Native Tauri bridge falls back cleanly in browser/Node environments
  const platform = detectRuntimePlatform();
  assert.equal(platform.isTauri, false);
  assert.equal(await nativeWriteTile('p1', 'l1', 0, 0, new Uint8Array([1, 2])), false);
  assert.equal(await nativeReadTile('p1', 'l1', 0, 0), null);
  assert.equal(await nativeSaveExportFile('test.png', new Uint8Array([1])), null);
  assert.equal(await nativeOpenExternalUrl('https://github.com/oscarin14m-sys/PixelAnim-v2/releases'), false);

  // 4. PWA manifest, PNG icons, service worker, and Tauri v2 + Rust files exist & are valid
  const manifest = JSON.parse(fs.readFileSync('public/manifest.webmanifest', 'utf8'));
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.short_name.length <= 12);
  assert.ok(manifest.icons.some((i: { sizes: string; purpose: string }) => i.sizes === '192x192' && i.purpose === 'any'));
  assert.ok(manifest.icons.some((i: { sizes: string; purpose: string }) => i.sizes === '512x512' && i.purpose === 'maskable'));
  assert.ok(fs.existsSync('public/sw.js'));
  assert.ok(fs.existsSync('public/pwa-192x192.png'));
  assert.ok(fs.existsSync('public/pwa-512x512.png'));
  assert.ok(fs.existsSync('public/pwa-maskable-512x512.png'));
  assert.ok(fs.existsSync('public/apple-touch-icon.png'));

  assert.ok(fs.existsSync('public/icon.png'));
  assert.ok(fs.existsSync('src/assets/app-logo.png'));
  assert.ok(fs.existsSync('src-tauri/icons/icon.ico'));
  const icoBuf = fs.readFileSync('src-tauri/icons/icon.ico');
  const icoFrameCount = icoBuf.length >= 6 ? icoBuf.readUInt16LE(4) : 0;
  assert.ok(icoFrameCount >= 7, `Expected >= 7 ICO frames for crisp Windows icons, got ${icoFrameCount}`);

  const tauriConf = JSON.parse(fs.readFileSync('src-tauri/tauri.conf.json', 'utf8'));
  assert.equal(tauriConf.version, '0.83.0');
  assert.equal(tauriConf.build.frontendDist, '../dist');
  assert.ok(fs.readFileSync('src-tauri/src/lib.rs', 'utf8').includes('mobile_entry_point'));
  assert.ok(fs.readFileSync('src-tauri/src/tile_store.rs', 'utf8').includes('sanitize_segment'));
  assert.ok(fs.existsSync('src-tauri/Cargo.toml'));
  for (const wf of [
    '.github/workflows/build-windows.yml',
    '.github/workflows/build-android.yml',
    '.github/workflows/build-linux.yml',
    '.github/workflows/build-macos.yml',
  ]) {
    assert.ok(fs.existsSync(wf), `Missing workflow ${wf}`);
  }
});

test('in-app update checker compares versions accurately and parses GitHub Releases or custom JSON', () => {
  assert.equal(APP_VERSION, '0.83');
  assert.equal(normalizeVersionTag('v0.84'), '0.84');
  assert.equal(compareVersions('0.84', '0.83'), 1);
  assert.equal(compareVersions('0.83', '0.83'), 0);
  assert.equal(compareVersions('0.82', '0.83'), -1);
  assert.equal(compareVersions('1.0.0', '0.99'), 1);

  const ghNew = parseUpdateCheckResponse(
    {
      tag_name: 'v0.84',
      html_url: 'https://github.com/oscarin14m-sys/PixelAnim-v2/releases/tag/v0.84',
      body: 'Nuevos pinceles y mejoras 3D\nMás detalles',
    },
    '0.83'
  );
  assert.ok(ghNew);
  assert.equal(ghNew.version, '0.84');
  assert.equal(ghNew.notes, 'Nuevos pinceles y mejoras 3D');

  // Equal, older, or empty array releases return null
  assert.equal(parseUpdateCheckResponse([], '0.83'), null);
  assert.equal(parseUpdateCheckResponse({ tag_name: 'v0.83' }, '0.83'), null);
  assert.equal(parseUpdateCheckResponse({ tag_name: 'v0.82' }, '0.83'), null);

  // Filters out drafts and prereleases and picks the highest published version
  const ghArr = parseUpdateCheckResponse(
    [
      { tag_name: 'v0.99', draft: true, html_url: 'https://github.com/oscarin14m-sys/PixelAnim-v2/releases/tag/v0.99' },
      { tag_name: 'v0.95-beta', prerelease: true, html_url: 'https://github.com/oscarin14m-sys/PixelAnim-v2/releases/tag/v0.95-beta' },
      { tag_name: 'v0.84', html_url: 'https://github.com/oscarin14m-sys/PixelAnim-v2/releases/tag/v0.84' },
      { tag_name: 'v0.85', html_url: 'https://github.com/oscarin14m-sys/PixelAnim-v2/releases/tag/v0.85' },
    ],
    '0.83'
  );
  assert.ok(ghArr && ghArr.version === '0.85');

  // Custom itch.io / JSON payload works too
  const custom = parseUpdateCheckResponse(
    { version: '0.84', downloadUrl: 'https://example.itch.io/pixelanim', notes: 'Correcciones' },
    '0.83'
  );
  assert.ok(custom);
  assert.equal(custom.downloadUrl, 'https://example.itch.io/pixelanim');

  // Unsafe URLs fall back safely to GitHub Releases page
  const unsafe = parseUpdateCheckResponse(
    { version: '0.90', downloadUrl: 'javascript:alert(1)' },
    '0.83'
  );
  assert.ok(unsafe && unsafe.downloadUrl.startsWith('https://github.com/'));

  // Tauri version stays aligned with APP_VERSION and CSP allows GitHub update checks
  const tauriConf = JSON.parse(fs.readFileSync('src-tauri/tauri.conf.json', 'utf8'));
  assert.ok(tauriConf.version.startsWith(APP_VERSION));
  assert.ok(String(tauriConf.app?.security?.csp || '').includes('https://api.github.com'));
});

import {
  compactUndoEntry,
  computeStacksBytes,
  createFullUndoEntry,
  findDirtyRect,
  trimUndoStacks,
} from './undoHistory';

test('lossless undoHistory compacts dirty rects dramatically and enforces RAM byte budget', () => {
  const mkImg = (w: number, h: number): ImageData =>
    ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h, colorSpace: 'srgb' }) as ImageData;

  const w = 256;
  const h = 256;
  const before = mkImg(w, h);
  const after = mkImg(w, h);

  // Identical frames -> null dirty rect
  assert.equal(findDirtyRect(before, after), null);
  const unchangedEntry = createFullUndoEntry('l1', before, 'noop');
  assert.equal(compactUndoEntry(unchangedEntry, after), null);

  // Draw a small 8x8 stroke near (40, 60) with unique RGBA in before & after
  const beforePxIdx = (60 * w + 40) * 4;
  before.data[beforePxIdx] = 12;
  before.data[beforePxIdx + 1] = 34;
  before.data[beforePxIdx + 2] = 56;
  before.data[beforePxIdx + 3] = 255;

  for (let dy = 0; dy < 8; dy++) {
    for (let dx = 0; dx < 8; dx++) {
      const i = ((60 + dy) * w + (40 + dx)) * 4;
      after.data[i] = 255;
      after.data[i + 3] = 255;
    }
  }

  const entry = createFullUndoEntry('l1', before, 'stroke');
  const fullBytes = entry.bytes;
  const compacted = compactUndoEntry(entry, after);
  assert.ok(compacted);
  assert.equal(compacted.compacted, true);
  assert.deepEqual(
    { x: compacted.x, y: compacted.y, w: compacted.w, h: compacted.h },
    { x: 40, y: 60, w: 8, h: 8 }
  );
  // Over 99% RAM reduction for a localized brush stroke!
  assert.ok(compacted.bytes < fullBytes * 0.01);
  // Bit-for-bit exact pixel preserved
  assert.equal(compacted.img.data[0], 12);
  assert.equal(compacted.img.data[1], 34);
  assert.equal(compacted.img.data[2], 56);
  assert.equal(compacted.img.data[3], 255);

  // RAM budget trimming evicts redo first, then oldest undo, while keeping at least 1 undo entry
  const undo = [
    createFullUndoEntry('l1', mkImg(64, 64), 'u1'),
    createFullUndoEntry('l1', mkImg(64, 64), 'u2'),
    createFullUndoEntry('l1', mkImg(64, 64), 'u3'),
  ];
  const redo = [createFullUndoEntry('l1', mkImg(64, 64), 'r1')];
  const oneEntryBytes = undo[0].bytes;
  trimUndoStacks(undo, redo, 45, oneEntryBytes * 2);
  assert.equal(redo.length, 0);
  assert.equal(undo.length, 2);
  assert.equal(computeStacksBytes(undo, redo), oneEntryBytes * 2);

  // Even when budget is tiny, keeps at least 1 undo step
  trimUndoStacks(undo, redo, 45, 16);
  assert.equal(undo.length, 1);
  assert.equal(undo[0].label, 'u3');
});

test('v0.81 provides 6 authentic paper sheet styles (incl. Libreta with wrinkles) and hardened Android APK CI', async () => {
  const { PAPER_SHEET_STYLES, clearPaperSheetCache, getPaperSheetMeta } = await import('./paperStyles');
  const { bgDisplayName } = await import('./storage');

  assert.equal(PAPER_SHEET_STYLES.length, 6);
  const ids = PAPER_SHEET_STYLES.map((p) => p.id);
  assert.deepEqual(ids, [
    'notebook',
    'notebook_grid',
    'notebook_dotted',
    'watercolor_paper',
    'parchment',
    'crumpled_paper',
  ]);
  const nb = getPaperSheetMeta('notebook');
  assert.equal(nb.label, 'Libreta');
  assert.equal(nb.supportsBinding, true);
  assert.ok(nb.defaultWrinkles > 0);
  assert.equal(
    bgDisplayName({
      type: 'paper',
      color: nb.defaultColor,
      color2: nb.defaultColor,
      angle: 135,
      presetId: 'paper_notebook',
      paperStyle: 'notebook',
    }),
    'Libreta'
  );
  assert.doesNotThrow(() => clearPaperSheetCache());

  const androidWf = fs.readFileSync('.github/workflows/build-android.yml', 'utf8');
  assert.ok(androidWf.includes("java-version: '21'"));
  assert.ok(androidWf.includes('org.gradle.configuration-cache=false'));
  assert.ok(androidWf.includes('CC_aarch64_linux_android='));
  assert.ok(androidWf.includes('CC_armv7_linux_androideabi='));
  assert.ok(androidWf.includes('platforms;android-36'));
  assert.ok(androidWf.includes('local.properties'));
  assert.ok(androidWf.includes('android.permission.INTERNET'));
  assert.ok(androidWf.includes('--target aarch64 --target armv7 --verbose'));
  assert.ok(androidWf.includes('npx --yes @tauri-apps/cli@2'));
  assert.ok(androidWf.includes('useLegacyPackaging = true'));
  assert.ok(androidWf.includes('android:hardwareAccelerated'));
  assert.ok(androidWf.includes('classes.*\\.dex'));
});

test('in-app update downloader selects platform assets safely and Suite Pro is distributed natively', async () => {
  const { isAllowedUpdateAssetUrl, selectUpdateAsset } = await import('./appVersion');

  assert.equal(isAllowedUpdateAssetUrl('https://github.com/oscarin14m-sys/PixelAnim-v2/releases/download/v0.82/PixelAnim.exe'), true);
  assert.equal(isAllowedUpdateAssetUrl('https://objects.githubusercontent.com/bucket/app.apk'), true);
  assert.equal(isAllowedUpdateAssetUrl('http://github.com/foo/bar.exe'), false);
  assert.equal(isAllowedUpdateAssetUrl('https://github.com@evil.com/app.exe'), false);
  assert.equal(isAllowedUpdateAssetUrl('https://evil.example/app.exe'), false);

  const parsed = parseUpdateCheckResponse(
    {
      tag_name: 'v0.83',
      html_url: 'https://github.com/oscarin14m-sys/PixelAnim-v2/releases/tag/v0.83',
      body: 'Mejoras de pinceles y APK',
      assets: [
        { name: 'PixelAnim-Setup.exe', browser_download_url: 'https://github.com/oscarin14m-sys/PixelAnim-v2/releases/download/v0.83/PixelAnim-Setup.exe', size: 12000000 },
        { name: 'PixelAnim-universal-debug.apk', browser_download_url: 'https://github.com/oscarin14m-sys/PixelAnim-v2/releases/download/v0.83/PixelAnim-universal-debug.apk', size: 9000000 },
        { name: 'PixelAnim.dmg', browser_download_url: 'https://github.com/oscarin14m-sys/PixelAnim-v2/releases/download/v0.83/PixelAnim.dmg' },
        { name: 'PixelAnim.AppImage', browser_download_url: 'https://github.com/oscarin14m-sys/PixelAnim-v2/releases/download/v0.83/PixelAnim.AppImage' },
        { name: 'ignored.exe', browser_download_url: 'https://evil.example/ignored.exe' },
      ],
    },
    '0.82'
  );
  assert.ok(parsed);
  assert.equal(parsed.assets?.length, 4);
  assert.equal(selectUpdateAsset(parsed, 'windows')?.name, 'PixelAnim-Setup.exe');
  assert.equal(selectUpdateAsset(parsed, 'android')?.name, 'PixelAnim-universal-debug.apk');
  assert.equal(selectUpdateAsset(parsed, 'macos')?.name, 'PixelAnim.dmg');
  assert.equal(selectUpdateAsset(parsed, 'linux')?.name, 'PixelAnim.AppImage');

  // Verify Tauri config supports in-app HTTPS update downloads & live progress events
  const cargo = fs.readFileSync('src-tauri/Cargo.toml', 'utf8');
  assert.ok(cargo.includes('ureq ='));
  const cap = JSON.parse(fs.readFileSync('src-tauri/capabilities/default.json', 'utf8'));
  assert.ok(Array.isArray(cap.permissions) && cap.permissions.includes('core:event:default'));
  const tauriConf = JSON.parse(fs.readFileSync('src-tauri/tauri.conf.json', 'utf8'));
  assert.ok(String(tauriConf.app?.security?.csp || '').includes('objects.githubusercontent.com'));
  const libRs = fs.readFileSync('src-tauri/src/lib.rs', 'utf8');
  assert.ok(libRs.includes('fn download_update_file'));
  assert.ok(libRs.includes('fn open_downloaded_file'));
  assert.ok(libRs.includes('fn reveal_in_folder'));

  // Verify Suite Pro branding/button is dissolved while all 5 contextual launchers remain wired
  const studioView = fs.readFileSync('src/components/StudioView.tsx', 'utf8');
  const extrasDrawer = fs.readFileSync('src/components/StudioExtrasDrawer.tsx', 'utf8');
  assert.ok(!studioView.includes('btn-suite-pro'));
  assert.ok(!studioView.includes('suiteProOpen'));
  assert.ok(!extrasDrawer.includes('Suite Pro'));
  assert.ok(!extrasDrawer.includes('suite-pro-drawer'));
  for (const section of ['draw', 'pixel', 'anim', 'layers', 'extras']) {
    assert.ok(studioView.includes(`setActiveToolSection('${section}')`), `Missing contextual launcher for ${section}`);
  }
});

test('v0.83 expands Liquid Glass themes (incl. transparent crystal glass) and upgrades lag-free ColorInspector', async () => {
  const { STUDIO_THEMES, isGlassTheme } = await import('../data/themes');
  const glassThemes = STUDIO_THEMES.filter((t) => t.category === 'glass');
  assert.equal(glassThemes.length, 14, `Expected 14 Liquid Glass themes, got ${glassThemes.length}`);
  assert.equal(STUDIO_THEMES.length, 26);
  assert.equal(isGlassTheme('glassTransparent'), true);
  assert.equal(isGlassTheme('glassTransparentLight'), true);
  assert.equal(isGlassTheme('glassEmerald'), true);
  assert.equal(isGlassTheme('glassAmethyst'), true);
  assert.equal(isGlassTheme('glassSapphire'), true);
  assert.equal(isGlassTheme('glassAurora'), true);
  assert.equal(isGlassTheme('glassCoral'), true);
  assert.equal(isGlassTheme('glassPearl'), true);

  const css = fs.readFileSync('src/index.css', 'utf8');
  assert.ok(css.includes('[data-theme="glassTransparent"]'));
  assert.ok(css.includes('[data-theme="glassTransparentLight"]'));

  const colorSrc = fs.readFileSync('src/components/ColorInspector.tsx', 'utf8');
  assert.ok(colorSrc.includes('getCachedHueRingCanvas'), 'Color wheel must cache static hue ring');
  assert.ok(colorSrc.includes('requestAnimationFrame'), 'Color picker must throttle live updates with rAF');
  assert.ok(!colorSrc.includes('for (let a = 0; a < 360; a++)'), 'Must not redraw 360 arc wedges every frame');
  assert.ok(colorSrc.includes("color-mode-${id}"));
});



