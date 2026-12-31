import * as THREE from 'three';
import {
  SCENE_3D_FLOOR_Y,
  SCENE_3D_MAX_Z,
  SCENE_3D_MIN_Z,
  Scene3DLayer,
  Scene3DStroke,
  Scene3DWall,
  Vec3,
  generateHelixPhasePoints,
  generateSpiralStrokePoints,
  generateWaveStrokePoints,
  generateZigzagStrokePoints,
  samplePolylineEvenly,
} from './scene3DData';
import { type PBRMaterialMode, buildPBRMaterial } from './scene3DExtras';

function applyRainbowVertexColors(geo: THREE.BufferGeometry): void {
  const posAttr = geo.getAttribute('position');
  if (!posAttr) return;
  const count = posAttr.count;
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0;
    c.setHSL((t * 0.92) % 1, 0.92, 0.62);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

export function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh | THREE.Line;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      for (const m of mat) m.dispose();
    } else if (mat) {
      mat.dispose();
    }
  });
}

function dedupeClosePoints(points: Vec3[], minDist = 0.004): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < points.length; i++) {
    const v = new THREE.Vector3(points[i][0], points[i][1], points[i][2]);
    if (out.length === 0 || out[out.length - 1].distanceTo(v) >= minDist) {
      out.push(v);
    }
  }
  return out;
}

/**
 * Estimates a clean ribbon side/normal vector for a stroke sitting on a layer plane.
 */
function getLayerNormal(layer?: Scene3DLayer): THREE.Vector3 {
  if (!layer) return new THREE.Vector3(0, 0, 1);
  const euler = new THREE.Euler(
    (layer.rotX * Math.PI) / 180,
    (layer.rotY * Math.PI) / 180,
    0,
    'YXZ'
  );
  return new THREE.Vector3(0, 0, 1).applyEuler(euler).normalize();
}

/**
 * Builds a smooth double-sided ribbon mesh for flat/calligraphy 3D strokes.
 */
function buildRibbonGeometry(
  pts: THREE.Vector3[],
  width: number,
  tapered: boolean,
  planeNormal: THREE.Vector3
): THREE.BufferGeometry {
  // Single dot fallback
  if (pts.length === 1) {
    const g = new THREE.SphereGeometry(width * 0.55, 10, 8);
    g.translate(pts[0].x, pts[0].y, pts[0].z);
    return g;
  }

  // Subdivide gently via CatmullRom for organic curves when enough points
  const curvePts =
    pts.length >= 3
      ? new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5).getPoints(
          Math.min(180, Math.max(pts.length * 2, 16))
        )
      : pts;

  const count = curvePts.length;
  const positions = new Float32Array(count * 2 * 3);
  const indices: number[] = [];
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const fallbackNormal = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < count; i++) {
    const curr = curvePts[i];
    if (i === 0) tangent.subVectors(curvePts[1], curr);
    else if (i === count - 1) tangent.subVectors(curr, curvePts[count - 2]);
    else tangent.subVectors(curvePts[i + 1], curvePts[i - 1]);
    if (tangent.lengthSq() < 1e-8) tangent.set(1, 0, 0);
    tangent.normalize();

    side.crossVectors(tangent, planeNormal);
    if (side.lengthSq() < 1e-6) {
      side.crossVectors(tangent, fallbackNormal);
    }
    side.normalize();

    let halfW = width * 0.5;
    if (tapered && count >= 4) {
      const t = i / (count - 1);
      const endFade = Math.min(1, Math.min(t, 1 - t) * 5.2);
      halfW *= 0.24 + 0.76 * endFade;
    }

    const base = i * 6;
    positions[base] = curr.x + side.x * halfW;
    positions[base + 1] = curr.y + side.y * halfW;
    positions[base + 2] = curr.z + side.z * halfW;
    positions[base + 3] = curr.x - side.x * halfW;
    positions[base + 4] = curr.y - side.y * halfW;
    positions[base + 5] = curr.z - side.z * halfW;
  }

  for (let i = 0; i < count - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c);
    indices.push(b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: builds a clean volumetric tube mesh from a 3D point list.
 */
function buildTubeGeometryFromPoints(
  rawPts: Vec3[],
  tubeRadius: number,
  radialSegments = 8,
  flatFaceted = false
): THREE.BufferGeometry {
  const usePts = dedupeClosePoints(rawPts, 0.002);
  let geo: THREE.BufferGeometry;
  if (usePts.length <= 1) {
    geo = new THREE.SphereGeometry(tubeRadius, radialSegments, Math.max(6, radialSegments));
    if (usePts.length === 1) geo.translate(usePts[0].x, usePts[0].y, usePts[0].z);
  } else {
    const curve = new THREE.CatmullRomCurve3(usePts, false, 'centripetal', 0.5);
    const tubularSegs = Math.min(200, Math.max(12, usePts.length * 2));
    geo = new THREE.TubeGeometry(curve, tubularSegs, tubeRadius, radialSegments, false);
  }
  if (flatFaceted) {
    const nonIdx = geo.index ? geo.toNonIndexed() : geo;
    nonIdx.computeVertexNormals();
    if (nonIdx !== geo) geo.dispose();
    return nonIdx;
  }
  return geo;
}

/**
 * Helper: attaches rainbow instance colors safely to an InstancedMesh.
 */
function applyRainbowInstanceColors(
  inst: THREE.InstancedMesh,
  mat: THREE.MeshStandardMaterial,
  count: number
): void {
  const tmpCol = new THREE.Color();
  for (let i = 0; i < count; i++) {
    tmpCol.setHSL(((i / Math.max(1, count)) * 0.95) % 1, 0.92, 0.62);
    inst.setColorAt(i, tmpCol);
  }
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  mat.color.set(0xffffff);
  if (mat.emissiveIntensity > 0) mat.emissive.set(0x222222);
}

/**
 * Builds a volumetric 3D stroke mesh across all 36 3D brushes plus the straight line tool.
 */
export function buildStrokeMesh(
  stroke: Scene3DStroke,
  layer: Scene3DLayer | undefined,
  layerOpacity = 1
): THREE.Object3D | null {
  const pts = dedupeClosePoints(stroke.points);
  if (pts.length === 0) return null;

  const finalOpacity = Math.max(0.02, Math.min(1, stroke.opacity * layerOpacity));
  const transparent = finalOpacity < 0.995;
  const safeSize = Math.max(0.01, Math.min(100, Number.isFinite(stroke.size) ? stroke.size : 0.16));
  const radius = Math.max(0.005, safeSize * 0.5);
  const tag = { strokeId: stroke.id, layerId: stroke.layerId };
  const matMode = stroke.materialMode || 'standard';

  const makeMat = (overrideMode = matMode, useVertexColors = Boolean(stroke.rainbow)) =>
    buildPBRMaterial(stroke.color, finalOpacity, overrideMode, useVertexColors);

  const finalize = (obj: THREE.Object3D): THREE.Object3D => {
    obj.name = `stroke_${stroke.id}`;
    obj.userData = tag;
    const allowShadow = !transparent && matMode !== 'glass' && stroke.style !== 'sparkles' && stroke.style !== 'spray' && stroke.style !== 'petals' && stroke.style !== 'splatter_3d' && stroke.style !== 'mist_3d' && stroke.style !== 'embers_3d';
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
      obj.castShadow = allowShadow;
      obj.receiveShadow = allowShadow;
    } else if (obj instanceof THREE.Group) {
      obj.traverse((c) => {
        if (c !== obj) {
          c.userData = tag;
          if (c instanceof THREE.Mesh || c instanceof THREE.InstancedMesh) {
            c.castShadow = allowShadow;
            c.receiveShadow = allowShadow;
          }
        }
      });
    }
    return obj;
  };

  // --- 1. Sparkling floating 3D octahedron gems ---
  if (stroke.style === 'sparkles') {
    const starGeo = new THREE.OctahedronGeometry(Math.max(0.035, safeSize * 0.55), 0);
    const starMat = makeMat(stroke.materialMode || 'emissive', false);
    starMat.emissiveIntensity = matMode === 'emissive' ? 1.1 : 0.55;
    const inst = new THREE.InstancedMesh(starGeo, starMat, pts.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const seed = i * 1.6180339 + p.x * 0.7 + p.y * 0.5 + p.z * 0.3;
      const scale = 0.55 + (Math.sin(seed * 5.2) * 0.5 + 0.5) * 0.95;
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(seed * 1.7, seed * 2.3, seed * 0.9);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (stroke.rainbow) applyRainbowInstanceColors(inst, starMat, pts.length);
    return finalize(inst);
  }

  // --- 2. Aerosol / volumetric mist cloud of soft spheres ---
  if (stroke.style === 'spray') {
    const totalCount = Math.min(280, Math.max(pts.length, pts.length * 4));
    const puffGeo = new THREE.SphereGeometry(Math.max(0.018, safeSize * 0.24), 8, 6);
    const puffMat = makeMat(matMode, false);
    puffMat.opacity = Math.max(0.08, finalOpacity * 0.65);
    puffMat.transparent = true;
    const inst = new THREE.InstancedMesh(puffGeo, puffMat, totalCount);
    const dummy = new THREE.Object3D();
    const spread = Math.min(18, Math.max(0.14, safeSize * 2.1));
    for (let i = 0; i < totalCount; i++) {
      const src = pts[i % pts.length];
      const h1 = Math.sin(i * 12.9898 + src.x * 78.233) * 43758.5453;
      const h2 = Math.sin(i * 93.9898 + src.y * 67.345) * 28461.1234;
      const h3 = Math.sin(i * 45.164 + src.z * 32.198) * 19532.8765;
      const r1 = (h1 - Math.floor(h1)) * 2 - 1;
      const r2 = (h2 - Math.floor(h2)) * 2 - 1;
      const r3 = (h3 - Math.floor(h3)) * 2 - 1;
      const s = 0.45 + Math.abs(r1) * 1.1;
      dummy.position.set(src.x + r1 * spread, src.y + r2 * spread, src.z + r3 * spread);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (stroke.rainbow) applyRainbowInstanceColors(inst, puffMat, totalCount);
    return finalize(inst);
  }

  // --- 2b. Floating scattered curved 3D flower petals ---
  if (stroke.style === 'petals') {
    const totalCount = Math.min(200, Math.max(pts.length, pts.length * 3));
    const petalGeo = new THREE.SphereGeometry(Math.max(0.032, safeSize * 0.45), 10, 7);
    petalGeo.scale(0.68, 1.32, 0.14);
    const petalMat = makeMat(stroke.materialMode || 'standard', false);
    petalMat.side = THREE.DoubleSide;
    const inst = new THREE.InstancedMesh(petalGeo, petalMat, totalCount);
    const dummy = new THREE.Object3D();
    const spread = Math.min(18, Math.max(0.18, safeSize * 1.9));
    for (let i = 0; i < totalCount; i++) {
      const src = pts[i % pts.length];
      const h1 = Math.sin(i * 19.131 + src.x * 41.21) * 43758.5453;
      const h2 = Math.sin(i * 73.719 + src.y * 53.89) * 28461.1234;
      const h3 = Math.sin(i * 31.421 + src.z * 29.77) * 19532.8765;
      const r1 = (h1 - Math.floor(h1)) * 2 - 1;
      const r2 = (h2 - Math.floor(h2)) * 2 - 1;
      const r3 = (h3 - Math.floor(h3)) * 2 - 1;
      dummy.position.set(src.x + r1 * spread, src.y + r2 * spread * 0.75, src.z + r3 * spread);
      dummy.rotation.set(r1 * Math.PI, r2 * Math.PI, r3 * Math.PI);
      dummy.scale.setScalar(0.55 + Math.abs(r1) * 0.75);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (stroke.rainbow) applyRainbowInstanceColors(inst, petalMat, totalCount);
    return finalize(inst);
  }

  // --- 2c. Scattered organic 3D ink splatter droplets ---
  if (stroke.style === 'splatter_3d') {
    const totalCount = Math.min(220, Math.max(pts.length * 2, pts.length * 4));
    const dropGeo = new THREE.SphereGeometry(Math.max(0.025, safeSize * 0.36), 8, 7);
    const dropMat = makeMat(stroke.materialMode || 'standard', false);
    const inst = new THREE.InstancedMesh(dropGeo, dropMat, totalCount);
    const dummy = new THREE.Object3D();
    const spread = Math.min(18, Math.max(0.22, safeSize * 2.15));
    for (let i = 0; i < totalCount; i++) {
      const src = pts[i % pts.length];
      const h1 = Math.sin(i * 41.91 + src.x * 37.3) * 43758.5453;
      const h2 = Math.sin(i * 17.53 + src.y * 61.7) * 28461.1234;
      const h3 = Math.sin(i * 63.17 + src.z * 23.9) * 19532.8765;
      const r1 = (h1 - Math.floor(h1)) * 2 - 1;
      const r2 = (h2 - Math.floor(h2)) * 2 - 1;
      const r3 = (h3 - Math.floor(h3)) * 2 - 1;
      const radialBoost = i % 5 === 0 ? 0.25 : 1;
      dummy.position.set(
        src.x + r1 * spread * radialBoost,
        src.y + r2 * spread * radialBoost,
        src.z + r3 * spread * radialBoost
      );
      dummy.rotation.set(r1 * Math.PI, r2 * Math.PI, r3 * Math.PI);
      const sx = 0.35 + Math.abs(r1) * 1.15;
      const sy = i % 3 === 0 ? sx * 1.65 : sx;
      dummy.scale.set(sx, sy, sx * 0.85);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (stroke.rainbow) applyRainbowInstanceColors(inst, dropMat, totalCount);
    return finalize(inst);
  }

  // --- 2d. Wide translucent atmospheric mist puffs ---
  if (stroke.style === 'mist_3d') {
    const totalCount = Math.min(160, Math.max(pts.length, pts.length * 3));
    const puffGeo = new THREE.SphereGeometry(Math.max(0.09, safeSize * 0.62), 10, 8);
    const puffMat = makeMat(matMode, false);
    puffMat.opacity = Math.max(0.06, finalOpacity * 0.28);
    puffMat.transparent = true;
    puffMat.depthWrite = false;
    const inst = new THREE.InstancedMesh(puffGeo, puffMat, totalCount);
    const dummy = new THREE.Object3D();
    const spread = Math.min(20, Math.max(0.28, safeSize * 2.4));
    for (let i = 0; i < totalCount; i++) {
      const src = pts[i % pts.length];
      const h1 = Math.sin(i * 23.14 + src.x * 51.7) * 43758.5453;
      const h2 = Math.sin(i * 61.37 + src.y * 47.9) * 28461.1234;
      const h3 = Math.sin(i * 39.82 + src.z * 29.3) * 19532.8765;
      const r1 = (h1 - Math.floor(h1)) * 2 - 1;
      const r2 = (h2 - Math.floor(h2)) * 2 - 1;
      const r3 = (h3 - Math.floor(h3)) * 2 - 1;
      dummy.position.set(src.x + r1 * spread, src.y + r2 * spread * 0.65, src.z + r3 * spread);
      const s = 0.75 + Math.abs(r2) * 1.15;
      dummy.scale.set(s * 1.35, s * 0.78, s * 1.25);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (stroke.rainbow) applyRainbowInstanceColors(inst, puffMat, totalCount);
    return finalize(inst);
  }

  // --- 2e. Glowing floating pyramid embers ---
  if (stroke.style === 'embers_3d') {
    const totalCount = Math.min(200, Math.max(pts.length * 4, 8));
    const emberGeo = new THREE.ConeGeometry(Math.max(0.022, safeSize * 0.2), Math.max(0.045, safeSize * 0.42), 4);
    const emberMat = makeMat(stroke.materialMode || 'emissive', false);
    emberMat.depthWrite = true;
    if (emberMat instanceof THREE.MeshStandardMaterial) {
      emberMat.emissiveIntensity = 1.0;
    }
    const inst = new THREE.InstancedMesh(emberGeo, emberMat, totalCount);
    const dummy = new THREE.Object3D();
    const spread = Math.min(18, Math.max(0.18, safeSize * 1.45));
    for (let i = 0; i < totalCount; i++) {
      const src = pts[i % pts.length];
      const h1 = Math.sin(i * 41.7 + src.x * 63.1) * 43758.5453;
      const h2 = Math.sin(i * 29.3 + src.y * 57.9) * 28461.1234;
      const h3 = Math.sin(i * 73.1 + src.z * 31.7) * 19532.8765;
      const r1 = (h1 - Math.floor(h1)) * 2 - 1;
      const r2 = h2 - Math.floor(h2);
      const r3 = (h3 - Math.floor(h3)) * 2 - 1;
      // Embers drift slightly upward (+Y) to convey rising heat
      dummy.position.set(
        src.x + r1 * spread,
        src.y + (r2 * 1.35 - 0.15) * spread,
        src.z + r3 * spread
      );
      dummy.rotation.set(r1 * Math.PI, r2 * Math.PI * 2, r3 * Math.PI);
      const s = 0.55 + r2 * 0.95;
      dummy.scale.set(s * 0.9, s * 1.25, s * 0.9);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (stroke.rainbow) applyRainbowInstanceColors(inst, emberMat, totalCount);
    return finalize(inst);
  }

  // --- 3. Instanced evenly-spaced modular 3D brushes (beads, cubes, links, rings, spikes, gems, arrows_3d, canvas_swatches, lantern_beads, dashed, leaves) ---
  if (
    stroke.style === 'beads' ||
    stroke.style === 'cubes' ||
    stroke.style === 'links' ||
    stroke.style === 'rings' ||
    stroke.style === 'spikes' ||
    stroke.style === 'gems' ||
    stroke.style === 'arrows_3d' ||
    stroke.style === 'canvas_swatches' ||
    stroke.style === 'lantern_beads' ||
    stroke.style === 'dashed' ||
    stroke.style === 'leaves'
  ) {
    const spacingMult =
      stroke.style === 'beads'
        ? 1.55
        : stroke.style === 'cubes'
          ? 1.75
          : stroke.style === 'links'
            ? 1.7
            : stroke.style === 'rings'
              ? 1.9
              : stroke.style === 'spikes'
                ? 1.85
                : stroke.style === 'gems'
                  ? 1.95
                  : stroke.style === 'arrows_3d'
                    ? 2.45
                    : stroke.style === 'canvas_swatches'
                      ? 1.35
                      : stroke.style === 'lantern_beads'
                        ? 2.15
                        : stroke.style === 'dashed'
                          ? 3.1
                          : 2.1;
    const samples = samplePolylineEvenly(stroke.points, Math.max(0.08, safeSize * spacingMult), 130);
    const count = Math.max(1, samples.length);

    let geo: THREE.BufferGeometry;
    const defaultMode: PBRMaterialMode =
      stroke.style === 'beads' || stroke.style === 'links' || stroke.style === 'rings'
        ? 'metallic'
        : stroke.style === 'spikes' || stroke.style === 'gems'
          ? 'glass'
          : stroke.style === 'lantern_beads'
            ? 'emissive'
            : 'standard';
    const mat = makeMat(stroke.materialMode || defaultMode, false);
    if (stroke.style === 'lantern_beads' && mat instanceof THREE.MeshStandardMaterial) {
      mat.emissiveIntensity = 0.7;
    }

    if (stroke.style === 'beads') {
      geo = new THREE.SphereGeometry(Math.max(0.032, radius * 0.95), 14, 12);
    } else if (stroke.style === 'cubes') {
      const s = Math.max(0.06, safeSize * 0.92);
      geo = new THREE.BoxGeometry(s, s, s);
    } else if (stroke.style === 'links') {
      geo = new THREE.TorusGeometry(Math.max(0.045, safeSize * 0.62), Math.max(0.015, safeSize * 0.17), 8, 16);
    } else if (stroke.style === 'rings') {
      geo = new THREE.TorusGeometry(Math.max(0.06, safeSize * 0.9), Math.max(0.014, safeSize * 0.16), 8, 20);
    } else if (stroke.style === 'spikes') {
      geo = new THREE.ConeGeometry(Math.max(0.035, safeSize * 0.36), Math.max(0.12, safeSize * 1.95), 6);
      geo.translate(0, Math.max(0.06, safeSize * 0.95), 0);
    } else if (stroke.style === 'gems') {
      geo = new THREE.IcosahedronGeometry(Math.max(0.045, safeSize * 0.62), 0);
    } else if (stroke.style === 'arrows_3d') {
      geo = new THREE.ConeGeometry(Math.max(0.045, safeSize * 0.56), Math.max(0.14, safeSize * 1.55), 4);
      geo.rotateY(Math.PI * 0.25);
    } else if (stroke.style === 'canvas_swatches') {
      geo = new THREE.BoxGeometry(
        Math.max(0.08, safeSize * 1.55),
        Math.max(0.018, safeSize * 0.22),
        Math.max(0.05, safeSize * 0.68)
      );
    } else if (stroke.style === 'lantern_beads') {
      const lr = Math.max(0.03, radius * 0.72);
      geo = new THREE.CylinderGeometry(lr, lr, Math.max(0.06, safeSize * 1.15), 6);
    } else if (stroke.style === 'dashed') {
      geo = new THREE.CapsuleGeometry(Math.max(0.02, radius * 0.72), Math.max(0.06, safeSize * 1.15), 6, 10);
    } else {
      // leaves: elongated flattened petal/leaf blade
      geo = new THREE.SphereGeometry(Math.max(0.04, safeSize * 0.62), 10, 8);
      geo.scale(0.55, 1.45, 0.22);
      geo.translate(0, Math.max(0.04, safeSize * 0.65), 0);
    }

    const inst = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const tVec = new THREE.Vector3();
    const sideVec = new THREE.Vector3();
    const q = new THREE.Quaternion();

    for (let i = 0; i < count; i++) {
      const s = samples[i];
      dummy.position.set(s.pos[0], s.pos[1], s.pos[2]);
      tVec.set(s.tangent[0], s.tangent[1], s.tangent[2]).normalize();
      sideVec.set(s.side[0], s.side[1], s.side[2]).normalize();

      if (stroke.style === 'beads') {
        const pulse = 0.85 + Math.sin(i * 0.9) * 0.22;
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(pulse);
      } else if (stroke.style === 'cubes') {
        q.setFromUnitVectors(up, tVec);
        dummy.quaternion.copy(q);
        dummy.rotateY(i * 0.35);
        dummy.scale.setScalar(0.92 + (i % 2) * 0.14);
      } else if (stroke.style === 'links') {
        q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tVec);
        dummy.quaternion.copy(q);
        if (i % 2 === 1) dummy.rotateX(Math.PI * 0.5);
        dummy.scale.setScalar(1);
      } else if (stroke.style === 'rings') {
        q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tVec);
        dummy.quaternion.copy(q);
        dummy.scale.setScalar(0.85 + Math.sin(i * 0.6) * 0.15);
      } else if (stroke.style === 'spikes') {
        const outDir = new THREE.Vector3(s.binorm[0], s.binorm[1], s.binorm[2]);
        outDir.applyAxisAngle(tVec, i * 2.09);
        q.setFromUnitVectors(up, outDir.normalize());
        dummy.quaternion.copy(q);
        dummy.scale.setScalar(0.75 + (i % 3) * 0.22);
      } else if (stroke.style === 'gems') {
        q.setFromUnitVectors(up, tVec);
        dummy.quaternion.copy(q);
        dummy.rotateY(i * 0.85);
        dummy.rotateX((i % 2 === 0 ? 1 : -1) * 0.28);
        dummy.scale.set(0.88 + (i % 3) * 0.18, 1.15 + (i % 2) * 0.22, 0.88 + (i % 3) * 0.14);
      } else if (stroke.style === 'arrows_3d') {
        q.setFromUnitVectors(up, tVec);
        dummy.quaternion.copy(q);
        dummy.scale.set(0.95, 1.12, 0.95);
      } else if (stroke.style === 'canvas_swatches') {
        q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tVec);
        dummy.quaternion.copy(q);
        dummy.rotateZ(Math.sin(i * 1.7) * 0.28);
        dummy.rotateX(0.32 + Math.cos(i * 1.3) * 0.14);
        dummy.scale.set(0.86 + (i % 3) * 0.16, 1, 0.9 + (i % 2) * 0.22);
      } else if (stroke.style === 'lantern_beads') {
        q.setFromUnitVectors(up, tVec);
        dummy.quaternion.copy(q);
        dummy.rotateY(i * 0.52);
        const pulse = 0.88 + Math.sin(i * 1.1) * 0.16;
        dummy.scale.set(pulse, 1.0 + (i % 2) * 0.14, pulse);
      } else if (stroke.style === 'dashed') {
        q.setFromUnitVectors(up, tVec);
        dummy.quaternion.copy(q);
        dummy.scale.setScalar(1);
      } else {
        // leaves fan alternately left and right
        const lr = i % 2 === 0 ? 1 : -1;
        const leafDir = sideVec.clone().multiplyScalar(lr).addScaledVector(tVec, 0.55).normalize();
        q.setFromUnitVectors(up, leafDir);
        dummy.quaternion.copy(q);
        dummy.rotateY(lr * 0.35);
        dummy.scale.setScalar(0.82 + (i % 3) * 0.18);
      }
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (stroke.rainbow) applyRainbowInstanceColors(inst, mat, count);
    return finalize(inst);
  }

  // --- 4. Twin intertwined DNA double helix with connecting rungs ---
  if (stroke.style === 'dna') {
    const group = new THREE.Group();
    const helR = Math.min(24, Math.max(0.14, safeSize * 1.45));
    const strandR = Math.max(0.015, radius * 0.44);
    const ptsA = generateHelixPhasePoints(stroke.points, helR, 0.9, 0);
    const ptsB = generateHelixPhasePoints(stroke.points, helR, 0.9, Math.PI);

    const geoA = buildTubeGeometryFromPoints(ptsA, strandR, 8, false);
    const geoB = buildTubeGeometryFromPoints(ptsB, strandR, 8, false);
    if (stroke.rainbow) {
      applyRainbowVertexColors(geoA);
      applyRainbowVertexColors(geoB);
    }
    const matA = makeMat(stroke.materialMode || 'metallic');
    const matB = makeMat(stroke.materialMode || 'metallic');
    group.add(new THREE.Mesh(geoA, matA));
    group.add(new THREE.Mesh(geoB, matB));

    // Connecting rungs every few samples
    const step = Math.max(4, Math.floor(ptsA.length / 18));
    const rungIndices: number[] = [];
    for (let i = 2; i < Math.min(ptsA.length, ptsB.length) - 2; i += step) {
      rungIndices.push(i);
    }
    if (rungIndices.length > 0) {
      const rungGeo = new THREE.CylinderGeometry(strandR * 0.52, strandR * 0.52, 1, 6);
      const rungMat = makeMat('emissive', false);
      rungMat.emissiveIntensity = 0.55;
      const rungs = new THREE.InstancedMesh(rungGeo, rungMat, rungIndices.length);
      const dummy = new THREE.Object3D();
      const va = new THREE.Vector3();
      const vb = new THREE.Vector3();
      const dir = new THREE.Vector3();
      const mid = new THREE.Vector3();
      const up = new THREE.Vector3(0, 1, 0);
      rungIndices.forEach((idx, rIdx) => {
        va.set(ptsA[idx][0], ptsA[idx][1], ptsA[idx][2]);
        vb.set(ptsB[idx][0], ptsB[idx][1], ptsB[idx][2]);
        mid.addVectors(va, vb).multiplyScalar(0.5);
        dir.subVectors(vb, va);
        const len = Math.max(0.05, dir.length());
        dir.normalize();
        dummy.position.copy(mid);
        dummy.quaternion.setFromUnitVectors(up, dir);
        dummy.scale.set(1, len, 1);
        dummy.updateMatrix();
        rungs.setMatrixAt(rIdx, dummy.matrix);
      });
      rungs.instanceMatrix.needsUpdate = true;
      if (stroke.rainbow) applyRainbowInstanceColors(rungs, rungMat, rungIndices.length);
      group.add(rungs);
    }
    return finalize(group);
  }

  // --- 5. Three-strand woven 3D braid ---
  if (stroke.style === 'braid') {
    const group = new THREE.Group();
    const helR = Math.min(20, Math.max(0.09, safeSize * 0.82));
    const strandR = Math.max(0.014, radius * 0.42);
    const phases = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
    for (let k = 0; k < 3; k++) {
      const strandPts = generateHelixPhasePoints(stroke.points, helR, 1.35, phases[k]);
      const geo = buildTubeGeometryFromPoints(strandPts, strandR, 7, false);
      if (stroke.rainbow) applyRainbowVertexColors(geo);
      const mat = makeMat(matMode);
      group.add(new THREE.Mesh(geo, mat));
    }
    return finalize(group);
  }

  // --- 6. Parallel double ribbon ---
  if (stroke.style === 'double_ribbon') {
    const group = new THREE.Group();
    const normal = stroke.normal
      ? new THREE.Vector3(stroke.normal[0], stroke.normal[1], stroke.normal[2]).normalize()
      : getLayerNormal(layer);
    const gap = Math.min(20, Math.max(0.08, safeSize * 0.72));
    const ribbonW = Math.max(0.02, safeSize * 0.42);
    const samples = samplePolylineEvenly(stroke.points, 0.09, 140);
    for (const sign of [-1, 1]) {
      const offsetPts = samples.map(
        (s) =>
          new THREE.Vector3(
            s.pos[0] + s.binorm[0] * gap * sign,
            s.pos[1] + s.binorm[1] * gap * sign,
            s.pos[2] + s.binorm[2] * gap * sign
          )
      );
      const geo = buildRibbonGeometry(offsetPts, ribbonW, stroke.tapered, normal);
      if (stroke.rainbow) applyRainbowVertexColors(geo);
      const mat = makeMat(matMode, Boolean(stroke.rainbow));
      group.add(new THREE.Mesh(geo, mat));
    }
    return finalize(group);
  }

  // --- 6b. Twisted helical flat ribbon (rotates 360° along spine) ---
  if (stroke.style === 'twisted_ribbon') {
    const samples =
      pts.length === 1
        ? null
        : new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5).getPoints(
            Math.min(180, Math.max(pts.length * 3, 24))
          );
    if (!samples || samples.length < 2) {
      const g = new THREE.SphereGeometry(Math.max(0.04, safeSize * 0.55), 10, 8);
      if (pts[0]) g.translate(pts[0].x, pts[0].y, pts[0].z);
      if (stroke.rainbow) applyRainbowVertexColors(g);
      return finalize(new THREE.Mesh(g, makeMat(stroke.materialMode || 'metallic', Boolean(stroke.rainbow))));
    }
    const count = samples.length;
    const positions = new Float32Array(count * 2 * 3);
    const indices: number[] = [];
    const baseNormal = stroke.normal
      ? new THREE.Vector3(stroke.normal[0], stroke.normal[1], stroke.normal[2]).normalize()
      : getLayerNormal(layer);
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();
    const fallbackN = new THREE.Vector3(0, 1, 0);
    const halfBase = Math.max(0.025, safeSize * 0.62);
    for (let i = 0; i < count; i++) {
      const curr = samples[i];
      if (i === 0) tangent.subVectors(samples[1], curr);
      else if (i === count - 1) tangent.subVectors(curr, samples[count - 2]);
      else tangent.subVectors(samples[i + 1], samples[i - 1]);
      if (tangent.lengthSq() < 1e-8) tangent.set(1, 0, 0);
      tangent.normalize();
      side.crossVectors(tangent, baseNormal);
      if (side.lengthSq() < 1e-6) side.crossVectors(tangent, fallbackN);
      side.normalize();
      const t = i / (count - 1);
      side.applyAxisAngle(tangent, t * Math.PI * 2);
      const endFade = stroke.tapered && count >= 4 ? 0.25 + 0.75 * Math.min(1, Math.min(t, 1 - t) * 5) : 1;
      const hw = halfBase * endFade;
      const base = i * 6;
      positions[base] = curr.x + side.x * hw;
      positions[base + 1] = curr.y + side.y * hw;
      positions[base + 2] = curr.z + side.z * hw;
      positions[base + 3] = curr.x - side.x * hw;
      positions[base + 4] = curr.y - side.y * hw;
      positions[base + 5] = curr.z - side.z * hw;
    }
    for (let i = 0; i < count - 1; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const twistGeo = new THREE.BufferGeometry();
    twistGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    twistGeo.setIndex(indices);
    twistGeo.computeVertexNormals();
    if (stroke.rainbow) applyRainbowVertexColors(twistGeo);
    const twistMat = makeMat(stroke.materialMode || 'metallic', Boolean(stroke.rainbow));
    return finalize(new THREE.Mesh(twistGeo, twistMat));
  }

  // --- 6c. Extruded 5-point faceted star profile tube ---
  if (stroke.style === 'star_tube') {
    const outerR = Math.max(0.03, radius * 1.15);
    const innerR = outerR * 0.46;
    if (pts.length <= 1) {
      const g = new THREE.OctahedronGeometry(outerR, 0);
      if (pts[0]) g.translate(pts[0].x, pts[0].y, pts[0].z);
      if (stroke.rainbow) applyRainbowVertexColors(g);
      return finalize(new THREE.Mesh(g, makeMat(stroke.materialMode || 'emissive', Boolean(stroke.rainbow))));
    }
    const profile = new THREE.Shape();
    const spikes = 5;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / (spikes * 2)) * Math.PI * 2;
      const sx = Math.cos(a) * r;
      const sy = Math.sin(a) * r;
      if (i === 0) profile.moveTo(sx, sy);
      else profile.lineTo(sx, sy);
    }
    profile.closePath();
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    const starTubeGeo = new THREE.ExtrudeGeometry(profile, {
      steps: Math.min(120, Math.max(12, pts.length * 4)),
      bevelEnabled: false,
      extrudePath: curve,
    });
    const nonIdx = starTubeGeo.index ? starTubeGeo.toNonIndexed() : starTubeGeo;
    nonIdx.computeVertexNormals();
    if (nonIdx !== starTubeGeo) starTubeGeo.dispose();
    if (stroke.rainbow) applyRainbowVertexColors(nonIdx);
    const starMat = makeMat(stroke.materialMode || 'emissive', Boolean(stroke.rainbow));
    return finalize(new THREE.Mesh(nonIdx, starMat));
  }

  // --- 6d. Scalloped flat ribbon whose width ripples rhythmically ---
  if (stroke.style === 'scallop_ribbon') {
    const samples =
      pts.length === 1
        ? null
        : new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5).getPoints(
            Math.min(200, Math.max(pts.length * 3, 28))
          );
    if (!samples || samples.length < 2) {
      const g = new THREE.SphereGeometry(Math.max(0.04, safeSize * 0.55), 10, 8);
      if (pts[0]) g.translate(pts[0].x, pts[0].y, pts[0].z);
      if (stroke.rainbow) applyRainbowVertexColors(g);
      return finalize(new THREE.Mesh(g, makeMat(matMode, Boolean(stroke.rainbow))));
    }
    const count = samples.length;
    const positions = new Float32Array(count * 2 * 3);
    const indices: number[] = [];
    const baseNormal = stroke.normal
      ? new THREE.Vector3(stroke.normal[0], stroke.normal[1], stroke.normal[2]).normalize()
      : getLayerNormal(layer);
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();
    const fallbackN = new THREE.Vector3(0, 1, 0);
    const halfBase = Math.max(0.03, safeSize * 0.62);
    for (let i = 0; i < count; i++) {
      const curr = samples[i];
      if (i === 0) tangent.subVectors(samples[1], curr);
      else if (i === count - 1) tangent.subVectors(curr, samples[count - 2]);
      else tangent.subVectors(samples[i + 1], samples[i - 1]);
      if (tangent.lengthSq() < 1e-8) tangent.set(1, 0, 0);
      tangent.normalize();
      side.crossVectors(tangent, baseNormal);
      if (side.lengthSq() < 1e-6) side.crossVectors(tangent, fallbackN);
      side.normalize();
      const t = i / (count - 1);
      const scallop = 0.55 + Math.abs(Math.sin(t * Math.PI * 10)) * 0.78;
      const endFade = stroke.tapered && count >= 4 ? 0.25 + 0.75 * Math.min(1, Math.min(t, 1 - t) * 5) : 1;
      const hw = halfBase * scallop * endFade;
      const base = i * 6;
      positions[base] = curr.x + side.x * hw;
      positions[base + 1] = curr.y + side.y * hw;
      positions[base + 2] = curr.z + side.z * hw;
      positions[base + 3] = curr.x - side.x * hw;
      positions[base + 4] = curr.y - side.y * hw;
      positions[base + 5] = curr.z - side.z * hw;
    }
    for (let i = 0; i < count - 1; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const scalGeo = new THREE.BufferGeometry();
    scalGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    scalGeo.setIndex(indices);
    scalGeo.computeVertexNormals();
    if (stroke.rainbow) applyRainbowVertexColors(scalGeo);
    return finalize(new THREE.Mesh(scalGeo, makeMat(matMode, Boolean(stroke.rainbow))));
  }

  // --- 6e. Sculpted thick oil impasto ribbon with raised bristle ridges ---
  if (stroke.style === 'brush_ribbon') {
    const outerW = Math.max(0.04, safeSize * 1.28);
    const thick = Math.max(0.015, safeSize * 0.28);
    if (pts.length <= 1) {
      const g = new THREE.BoxGeometry(outerW, thick, outerW * 0.65);
      if (pts[0]) g.translate(pts[0].x, pts[0].y, pts[0].z);
      if (stroke.rainbow) applyRainbowVertexColors(g);
      return finalize(new THREE.Mesh(g, makeMat(matMode, Boolean(stroke.rainbow))));
    }
    const profile = new THREE.Shape();
    const hw = outerW * 0.5;
    const ridges = 5;
    profile.moveTo(-hw, -thick * 0.5);
    profile.lineTo(hw, -thick * 0.5);
    for (let i = ridges * 2; i >= 0; i--) {
      const frac = i / (ridges * 2);
      const px = -hw + frac * outerW;
      const py = thick * (i % 2 === 0 ? 0.3 : 0.72);
      profile.lineTo(px, py);
    }
    profile.closePath();
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    const oilGeo = new THREE.ExtrudeGeometry(profile, {
      steps: Math.min(120, Math.max(12, pts.length * 4)),
      bevelEnabled: false,
      extrudePath: curve,
    });
    if (stroke.rainbow) applyRainbowVertexColors(oilGeo);
    return finalize(new THREE.Mesh(oilGeo, makeMat(matMode, Boolean(stroke.rainbow))));
  }

  // --- 6f. Fluted classical column extruded tube ---
  if (stroke.style === 'fluted_tube') {
    const baseR = Math.max(0.03, radius * 1.05);
    if (pts.length <= 1) {
      const g = new THREE.CylinderGeometry(baseR, baseR, baseR * 2, 12);
      if (pts[0]) g.translate(pts[0].x, pts[0].y, pts[0].z);
      if (stroke.rainbow) applyRainbowVertexColors(g);
      return finalize(new THREE.Mesh(g, makeMat(matMode, Boolean(stroke.rainbow))));
    }
    const flutes = 8;
    const stepsP = flutes * 2;
    const profile = new THREE.Shape();
    for (let i = 0; i < stepsP; i++) {
      const a = (i / stepsP) * Math.PI * 2;
      const r = i % 2 === 0 ? baseR : baseR * 0.74;
      const sx = Math.cos(a) * r;
      const sy = Math.sin(a) * r;
      if (i === 0) profile.moveTo(sx, sy);
      else profile.lineTo(sx, sy);
    }
    profile.closePath();
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    const fluteGeo = new THREE.ExtrudeGeometry(profile, {
      steps: Math.min(120, Math.max(12, pts.length * 4)),
      bevelEnabled: false,
      extrudePath: curve,
    });
    fluteGeo.computeVertexNormals();
    if (stroke.rainbow) applyRainbowVertexColors(fluteGeo);
    return finalize(new THREE.Mesh(fluteGeo, makeMat(matMode, Boolean(stroke.rainbow))));
  }

  // --- 6g. Accordion-folded pleated ribbon ---
  if (stroke.style === 'pleated_ribbon') {
    const baseNormal = stroke.normal
      ? new THREE.Vector3(stroke.normal[0], stroke.normal[1], stroke.normal[2]).normalize()
      : getLayerNormal(layer);
    const halfBase = Math.max(0.025, safeSize * 0.62);
    if (pts.length <= 1) {
      const p0 = pts[0] || new THREE.Vector3();
      const g = new THREE.BoxGeometry(halfBase * 2, halfBase * 0.45, halfBase * 1.2);
      g.translate(p0.x, p0.y, p0.z);
      if (stroke.rainbow) applyRainbowVertexColors(g);
      const m = makeMat(matMode, Boolean(stroke.rainbow));
      m.side = THREE.DoubleSide;
      return finalize(new THREE.Mesh(g, m));
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    const samples = curve.getPoints(Math.min(180, Math.max(24, pts.length * 8)));
    const count = samples.length;
    const positions = new Float32Array(count * 2 * 3);
    const indices: number[] = [];
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();
    const foldNormal = new THREE.Vector3();
    const fallbackN = new THREE.Vector3(0, 1, 0);
    const pleatDepth = Math.max(0.02, safeSize * 0.32);

    for (let i = 0; i < count; i++) {
      const curr = samples[i];
      if (i === 0) tangent.subVectors(samples[1], curr);
      else if (i === count - 1) tangent.subVectors(curr, samples[count - 2]);
      else tangent.subVectors(samples[i + 1], samples[i - 1]);
      if (tangent.lengthSq() < 1e-8) tangent.set(1, 0, 0);
      tangent.normalize();
      side.crossVectors(tangent, baseNormal);
      if (side.lengthSq() < 1e-6) side.crossVectors(tangent, fallbackN);
      side.normalize();
      foldNormal.crossVectors(side, tangent).normalize();

      const t = i / (count - 1);
      // Crisp accordion triangle wave alternating +1 / -1 along foldNormal
      const phase = ((t * 8) % 1 + 1) % 1;
      const tri = phase < 0.5 ? phase * 4 - 1 : 3 - phase * 4;
      const endFade = stroke.tapered && count >= 4 ? 0.3 + 0.7 * Math.min(1, Math.min(t, 1 - t) * 5) : 1;
      const hw = halfBase * endFade;
      const ridge = tri * pleatDepth * endFade;

      const base = i * 6;
      positions[base] = curr.x + side.x * hw + foldNormal.x * ridge;
      positions[base + 1] = curr.y + side.y * hw + foldNormal.y * ridge;
      positions[base + 2] = curr.z + side.z * hw + foldNormal.z * ridge;
      positions[base + 3] = curr.x - side.x * hw - foldNormal.x * ridge;
      positions[base + 4] = curr.y - side.y * hw - foldNormal.y * ridge;
      positions[base + 5] = curr.z - side.z * hw - foldNormal.z * ridge;
    }
    for (let i = 0; i < count - 1; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const pleatGeo = new THREE.BufferGeometry();
    pleatGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pleatGeo.setIndex(indices);
    pleatGeo.computeVertexNormals();
    if (stroke.rainbow) applyRainbowVertexColors(pleatGeo);
    const pleatMat = makeMat(matMode, Boolean(stroke.rainbow));
    pleatMat.side = THREE.DoubleSide;
    return finalize(new THREE.Mesh(pleatGeo, pleatMat));
  }

  // --- 6h. Two-strand tightly twisted cord ---
  if (stroke.style === 'twist_cord') {
    const group = new THREE.Group();
    const helR = Math.min(20, Math.max(0.06, radius * 0.56));
    const strandR = Math.max(0.016, radius * 0.52);
    const phases = [0, Math.PI];
    for (let k = 0; k < 2; k++) {
      const strandPts = generateHelixPhasePoints(stroke.points, helR, 2.2, phases[k]);
      const g = buildTubeGeometryFromPoints(strandPts, strandR, 8, false);
      if (stroke.rainbow) applyRainbowVertexColors(g);
      group.add(new THREE.Mesh(g, makeMat(matMode)));
    }
    return finalize(group);
  }

  // --- 7. Volumetric tubes & faceted prisms ---
  let geo: THREE.BufferGeometry;
  let mat: THREE.Material;

  if (
    stroke.style === 'tube' ||
    stroke.style === 'spiral' ||
    stroke.style === 'square_tube' ||
    stroke.style === 'triangle_tube' ||
    stroke.style === 'hex_tube'
  ) {
    const useRaw =
      stroke.style === 'spiral'
        ? generateSpiralStrokePoints(stroke.points, Math.min(24, Math.max(0.14, safeSize * 1.85)), 1.15)
        : stroke.points;
    const tubeRadius = stroke.style === 'spiral' ? Math.max(0.014, radius * 0.52) : radius;
    const radialSegs =
      stroke.style === 'square_tube'
        ? 4
        : stroke.style === 'triangle_tube'
          ? 3
          : stroke.style === 'hex_tube'
            ? 6
            : 8;
    const faceted =
      stroke.style === 'square_tube' ||
      stroke.style === 'triangle_tube' ||
      stroke.style === 'hex_tube';
    geo = buildTubeGeometryFromPoints(useRaw, tubeRadius, radialSegs, faceted);
    if (stroke.rainbow) applyRainbowVertexColors(geo);
    mat = makeMat(stroke.style === 'hex_tube' ? stroke.materialMode || 'metallic' : matMode);
  } else if (stroke.style === 'line' && pts.length === 2) {
    const start = pts[0];
    const end = pts[1];
    const len = Math.max(0.005, start.distanceTo(end));
    geo = new THREE.CylinderGeometry(radius * 0.85, radius * 0.85, len, 8, 1, false);
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const dir = new THREE.Vector3().subVectors(end, start).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    geo.applyQuaternion(quat);
    geo.translate(mid.x, mid.y, mid.z);
    if (stroke.rainbow) applyRainbowVertexColors(geo);
    mat = makeMat(matMode, Boolean(stroke.rainbow));
  } else {
    // Ribbon variants: ribbon, calligraphy (tilted nib), wave (sinusoidal), zigzag (angular)
    const normal = stroke.normal
      ? new THREE.Vector3(stroke.normal[0], stroke.normal[1], stroke.normal[2]).normalize()
      : getLayerNormal(layer);
    let drawPts = pts;
    let width = Math.max(0.014, safeSize);
    let effNormal = normal;
    let tapered = stroke.tapered;

    if (stroke.style === 'calligraphy') {
      width = Math.max(0.03, safeSize * 1.48);
      effNormal = normal.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.66).normalize();
      tapered = true;
    } else if (stroke.style === 'wave') {
      drawPts = dedupeClosePoints(
        generateWaveStrokePoints(stroke.points, Math.min(24, Math.max(0.12, safeSize * 1.55)), 1.1),
        0.002
      );
      width = Math.max(0.018, safeSize * 0.72);
    } else if (stroke.style === 'zigzag') {
      drawPts = dedupeClosePoints(
        generateZigzagStrokePoints(
          stroke.points,
          Math.min(24, Math.max(0.12, safeSize * 1.55)),
          Math.min(24, Math.max(0.14, safeSize * 1.8))
        ),
        0.002
      );
      width = Math.max(0.018, safeSize * 0.66);
      tapered = false;
    }

    geo = buildRibbonGeometry(drawPts, width, tapered, effNormal);
    if (stroke.rainbow) applyRainbowVertexColors(geo);
    mat = makeMat(matMode, Boolean(stroke.rainbow));
  }

  return finalize(new THREE.Mesh(geo, mat));
}

/**
 * Builds subtle thin world X/Y/Z symmetry axis lines and optional 360° radial guide ring.
 */
export function buildWorldSymmetryAxes(
  showX: boolean,
  showY: boolean,
  showZ = false,
  radialCount = 1
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'world_sym_axes';
  if (showX) {
    const xGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -3.5, 0),
      new THREE.Vector3(0, 8.5, 0),
    ]);
    g.add(
      new THREE.Line(
        xGeo,
        new THREE.LineBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.7 })
      )
    );
  }
  if (showY) {
    const yGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-12, 0, 0),
      new THREE.Vector3(12, 0, 0),
    ]);
    g.add(
      new THREE.Line(
        yGeo,
        new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.7 })
      )
    );
  }
  if (showZ) {
    const zGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, -12),
      new THREE.Vector3(0, 0, 12),
    ]);
    g.add(
      new THREE.Line(
        zGeo,
        new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.72 })
      )
    );
  }
  if (radialCount > 1) {
    const ringPts: THREE.Vector3[] = [];
    const r = 4.2;
    const segs = 48;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.cos(a) * r, SCENE_3D_FLOOR_Y + 0.04, Math.sin(a) * r));
    }
    g.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(ringPts),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
      )
    );
    const spokeCoords: number[] = [];
    for (let k = 0; k < radialCount; k++) {
      const a = (k / radialCount) * Math.PI * 2;
      spokeCoords.push(
        0, SCENE_3D_FLOOR_Y + 0.04, 0,
        Math.cos(a) * r, SCENE_3D_FLOOR_Y + 0.04, Math.sin(a) * r
      );
    }
    const spokeGeo = new THREE.BufferGeometry();
    spokeGeo.setAttribute('position', new THREE.Float32BufferAttribute(spokeCoords, 3));
    g.add(
      new THREE.LineSegments(
        spokeGeo,
        new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.42 })
      )
    );
  }
  return g;
}

/**
 * Builds a subtle shadow-receiving circular ground disc so 3D strokes,
 * primitives, and imported models sit grounded on the stage floor.
 */
export function buildGroundShadowDisc(radius: number, isLightBg: boolean): THREE.Mesh {
  const safeR = Math.max(10, Math.min(240, radius));
  const geo = new THREE.CircleGeometry(safeR, 64);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShadowMaterial({
    opacity: isLightBg ? 0.16 : 0.34,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ground_shadow_disc';
  mesh.position.y = SCENE_3D_FLOOR_Y - 0.015;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Returns the world normal vector of a movable wall ("Pared").
 */
export function getWallNormal(wall: Pick<Scene3DWall, 'rotX' | 'rotY'>): THREE.Vector3 {
  const euler = new THREE.Euler(
    (wall.rotX * Math.PI) / 180,
    (wall.rotY * Math.PI) / 180,
    0,
    'YXZ'
  );
  return new THREE.Vector3(0, 0, 1).applyEuler(euler).normalize();
}

/**
 * Creates an exact mathematical THREE.Plane matching a movable Scene3DWall.
 */
export function buildWallMathPlane(wall: Scene3DWall): THREE.Plane {
  const normal = getWallNormal(wall);
  const pointOnPlane = new THREE.Vector3(wall.pos[0], wall.pos[1], wall.pos[2]);
  return new THREE.Plane().setFromNormalAndCoplanarPoint(normal, pointOnPlane);
}

/**
 * Builds the visual movable translucent wall ("Pared") with subtle glass tint,
 * crisp perimeter frame, grid lines, and grab handle bar.
 */
export function buildWallVisualGroup(
  wall: Scene3DWall,
  isActive: boolean,
  isLightBg: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.name = `wall_vis_${wall.id}`;
  group.userData = { wallId: wall.id };
  group.position.set(wall.pos[0], wall.pos[1], wall.pos[2]);
  group.rotation.order = 'YXZ';
  group.rotation.set(
    (wall.rotX * Math.PI) / 180,
    (wall.rotY * Math.PI) / 180,
    0
  );

  const w = wall.width;
  const h = wall.height;
  const hw = w * 0.5;
  const hh = h * 0.5;
  const accent = new THREE.Color(wall.color || '#38bdf8');

  // Translucent sheet (tagged with wallId for direct click-drag selection)
  const sheetGeo = new THREE.PlaneGeometry(w, h);
  const sheetMat = new THREE.MeshBasicMaterial({
    color: accent,
    transparent: true,
    opacity: isActive ? wall.opacity : Math.max(0.04, wall.opacity * 0.45),
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sheet = new THREE.Mesh(sheetGeo, sheetMat);
  sheet.userData = { wallId: wall.id };
  group.add(sheet);

  // Outer border frame
  const borderPts = [
    new THREE.Vector3(-hw, -hh, 0.004),
    new THREE.Vector3(hw, -hh, 0.004),
    new THREE.Vector3(hw, hh, 0.004),
    new THREE.Vector3(-hw, hh, 0.004),
    new THREE.Vector3(-hw, -hh, 0.004),
  ];
  group.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(borderPts),
      new THREE.LineBasicMaterial({
        color: isActive ? accent : isLightBg ? 0x64748b : 0x475569,
        transparent: true,
        opacity: isActive ? 0.92 : 0.42,
      })
    )
  );

  // Internal fine guide grid when active
  if (isActive) {
    const coords: number[] = [];
    const cols = Math.max(4, Math.min(12, Math.round(w)));
    const rows = Math.max(3, Math.min(9, Math.round(h)));
    for (let i = 1; i < cols; i++) {
      const x = -hw + (i / cols) * w;
      coords.push(x, -hh, 0.003, x, hh, 0.003);
    }
    for (let j = 1; j < rows; j++) {
      const y = -hh + (j / rows) * h;
      coords.push(-hw, y, 0.003, hw, y, 0.003);
    }
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
    group.add(
      new THREE.LineSegments(
        gridGeo,
        new THREE.LineBasicMaterial({
          color: accent,
          transparent: true,
          opacity: isLightBg ? 0.24 : 0.2,
        })
      )
    );

    // Subtle glowing top handle pill indicating wall is movable
    const barGeo = new THREE.BoxGeometry(Math.min(2.2, w * 0.28), 0.14, 0.08);
    const barMat = new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.9,
    });
    const bar = new THREE.Mesh(barGeo, barMat);
    bar.position.set(0, hh + 0.14, 0);
    bar.userData = { wallId: wall.id };
    group.add(bar);
  }

  return group;
}

/**
 * Builds the visual translucent glass plane + border + subtle grid for a 3D drawing layer.
 */
export function buildPlaneVisualGroup(
  layer: Scene3DLayer,
  width: number,
  height: number,
  isActive: boolean,
  isLightBg: boolean,
  showSymX: boolean,
  showSymY: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.name = `plane_vis_${layer.id}`;
  group.position.set(0, 0, layer.depthZ);
  group.rotation.order = 'YXZ';
  group.rotation.set(
    (layer.rotX * Math.PI) / 180,
    (layer.rotY * Math.PI) / 180,
    0
  );

  // Subtle translucent sheet
  const sheetGeo = new THREE.PlaneGeometry(width, height);
  const sheetMat = new THREE.MeshBasicMaterial({
    color: isActive ? 0x38bdf8 : isLightBg ? 0x475569 : 0x94a3b8,
    transparent: true,
    opacity: isActive ? 0.075 : 0.025,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sheet = new THREE.Mesh(sheetGeo, sheetMat);
  group.add(sheet);

  // Border frame
  const hw = width * 0.5;
  const hh = height * 0.5;
  const borderPts = [
    new THREE.Vector3(-hw, -hh, 0.002),
    new THREE.Vector3(hw, -hh, 0.002),
    new THREE.Vector3(hw, hh, 0.002),
    new THREE.Vector3(-hw, hh, 0.002),
    new THREE.Vector3(-hw, -hh, 0.002),
  ];
  const borderGeo = new THREE.BufferGeometry().setFromPoints(borderPts);
  const borderMat = new THREE.LineBasicMaterial({
    color: isActive ? 0x38bdf8 : isLightBg ? 0x64748b : 0x475569,
    transparent: true,
    opacity: isActive ? 0.85 : 0.28,
  });
  group.add(new THREE.Line(borderGeo, borderMat));

  // Corner ticks & subtle grid for active plane
  if (isActive) {
    const lineCoords: number[] = [];
    const cols = 8;
    const rows = 5;
    for (let i = 1; i < cols; i++) {
      const x = -hw + (i / cols) * width;
      lineCoords.push(x, -hh, 0.002, x, hh, 0.002);
    }
    for (let j = 1; j < rows; j++) {
      const y = -hh + (j / rows) * height;
      lineCoords.push(-hw, y, 0.002, hw, y, 0.002);
    }
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineCoords, 3));
    const gridMat = new THREE.LineBasicMaterial({
      color: isLightBg ? 0x0284c7 : 0x38bdf8,
      transparent: true,
      opacity: isLightBg ? 0.16 : 0.14,
    });
    group.add(new THREE.LineSegments(gridGeo, gridMat));

    // Symmetry axis highlights on active plane
    if (showSymX) {
      const sxGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -hh, 0.004),
        new THREE.Vector3(0, hh, 0.004),
      ]);
      const sxMat = new THREE.LineBasicMaterial({
        color: 0xf472b6,
        transparent: true,
        opacity: 0.72,
      });
      group.add(new THREE.Line(sxGeo, sxMat));
    }
    if (showSymY) {
      const syGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-hw, 0, 0.004),
        new THREE.Vector3(hw, 0, 0.004),
      ]);
      const syMat = new THREE.LineBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.72,
      });
      group.add(new THREE.Line(syGeo, syMat));
    }
  }

  return group;
}

/**
 * Builds an intuitive Z-depth ruler along the side of the 3D canvas so the user sees
 * where all layers sit from far (-10) to near (+10) and which depth is active.
 */
export function buildDepthRulerGroup(
  layers: Scene3DLayer[],
  activeLayerId: string,
  planeWidth: number,
  isLightBg: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'depth_ruler';
  const railX = planeWidth * 0.5 + 1.05;
  const railY = -2.4;

  // Main Z axis line (exact 1:1 alignment with world Z planes)
  const axisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(railX, railY, SCENE_3D_MIN_Z),
    new THREE.Vector3(railX, railY, SCENE_3D_MAX_Z),
  ]);
  const axisMat = new THREE.LineBasicMaterial({
    color: isLightBg ? 0x64748b : 0x4b5c80,
    transparent: true,
    opacity: 0.65,
  });
  group.add(new THREE.Line(axisGeo, axisMat));

  // Tick marks every 2 units
  const tickCoords: number[] = [];
  for (let z = SCENE_3D_MIN_Z; z <= SCENE_3D_MAX_Z; z += 2) {
    tickCoords.push(railX - 0.14, railY, z, railX + 0.14, railY, z);
  }
  const tickGeo = new THREE.BufferGeometry();
  tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickCoords, 3));
  const tickMat = new THREE.LineBasicMaterial({
    color: isLightBg ? 0x64748b : 0x4b5c80,
    transparent: true,
    opacity: 0.45,
  });
  group.add(new THREE.LineSegments(tickGeo, tickMat));

  // Beads for each layer along the Z ruler
  const beadGeo = new THREE.SphereGeometry(0.11, 14, 10);
  const activeBeadGeo = new THREE.SphereGeometry(0.18, 16, 12);

  for (const layer of layers) {
    const isAct = layer.id === activeLayerId;
    const mat = new THREE.MeshBasicMaterial({
      color: isAct ? 0x38bdf8 : layer.visible ? 0x94a3b8 : 0x475569,
      transparent: true,
      opacity: isAct ? 1 : 0.6,
    });
    const bead = new THREE.Mesh(isAct ? activeBeadGeo : beadGeo, mat);
    bead.position.set(railX, railY, layer.depthZ);
    group.add(bead);
  }

  return group;
}

/**
 * Helper to create an exact mathematical THREE.Plane matching a Scene3DLayer for raycasting.
 */
export function buildLayerMathPlane(layer: Scene3DLayer): THREE.Plane {
  const normal = getLayerNormal(layer);
  const pointOnPlane = new THREE.Vector3(0, 0, layer.depthZ);
  return new THREE.Plane().setFromNormalAndCoplanarPoint(normal, pointOnPlane);
}

/**
 * Returns the camera distance rounded for crisp HUD display.
 */
export function getCameraDistance(camera: THREE.Camera, target: THREE.Vector3): number {
  return Math.round(camera.position.distanceTo(target) * 10) / 10;
}
