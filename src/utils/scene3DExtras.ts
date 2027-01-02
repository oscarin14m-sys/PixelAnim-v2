// 3D Suite Pro helpers (#25–#32):
// - #25 Import external .OBJ / .GLB
// - #26 Export real .GLB / .OBJ / .STL
// - #27 Lighting presets & editable lights
// - #28 PBR material modes (standard, metallic, rough, glass, emissive)
// - #29 Editable 3D primitives (sphere, box, cylinder, cone)
// - #30 3D Camera keyframes evaluation
// - #31 Magnetic snap to grid, axes, and movable walls
// - #32 Optional post-processing bloom settings

import * as THREE from 'three';
import type { Scene3DWall, Vec3 } from './scene3DData';

export type PBRMaterialMode = 'standard' | 'metallic' | 'rough' | 'glass' | 'emissive';

export type LightingPreset3DId = 'studio' | 'day' | 'neon' | 'night' | 'sunset';

export interface LightingPreset3D {
  id: LightingPreset3DId;
  label: string;
  ambientColor: string;
  ambientIntensity: number;
  keyColor: string;
  keyIntensity: number;
  keyPos: Vec3;
  fillColor: string;
  fillIntensity: number;
  pointColor: string;
  pointIntensity: number;
  pointPos: Vec3;
}

export const LIGHTING_PRESETS_3D: LightingPreset3D[] = [
  {
    id: 'studio',
    label: 'Estudio',
    ambientColor: '#e2e8f0',
    ambientIntensity: 0.75,
    keyColor: '#ffffff',
    keyIntensity: 1.15,
    keyPos: [8, 12, 10],
    fillColor: '#60a5fa',
    fillIntensity: 0.45,
    pointColor: '#a78bfa',
    pointIntensity: 0.6,
    pointPos: [-6, 5, -4],
  },
  {
    id: 'day',
    label: 'Día Solar',
    ambientColor: '#f8fafc',
    ambientIntensity: 0.95,
    keyColor: '#fff7ed',
    keyIntensity: 1.55,
    keyPos: [14, 18, 9],
    fillColor: '#bae6fd',
    fillIntensity: 0.55,
    pointColor: '#fde68a',
    pointIntensity: 0.4,
    pointPos: [0, 8, 6],
  },
  {
    id: 'neon',
    label: 'Neón',
    ambientColor: '#1e1b4b',
    ambientIntensity: 0.45,
    keyColor: '#22d3ee',
    keyIntensity: 1.4,
    keyPos: [-10, 9, 8],
    fillColor: '#f472b6',
    fillIntensity: 1.1,
    pointColor: '#a855f7',
    pointIntensity: 1.8,
    pointPos: [6, 4, 2],
  },
  {
    id: 'night',
    label: 'Noche',
    ambientColor: '#1e293b',
    ambientIntensity: 0.35,
    keyColor: '#93c5fd',
    keyIntensity: 0.9,
    keyPos: [-8, 14, -6],
    fillColor: '#312e81',
    fillIntensity: 0.4,
    pointColor: '#fbbf24',
    pointIntensity: 1.4,
    pointPos: [2, 2.5, 4],
  },
  {
    id: 'sunset',
    label: 'Atardecer',
    ambientColor: '#fed7aa',
    ambientIntensity: 0.55,
    keyColor: '#fb923c',
    keyIntensity: 1.55,
    keyPos: [-14, 5, 7],
    fillColor: '#c084fc',
    fillIntensity: 0.55,
    pointColor: '#f43f5e',
    pointIntensity: 1.1,
    pointPos: [8, 3, -5],
  },
];

export function getLightingPreset3D(id: LightingPreset3DId): LightingPreset3D {
  return LIGHTING_PRESETS_3D.find((p) => p.id === id) || LIGHTING_PRESETS_3D[0];
}

// #29 3D Primitives
export type Primitive3DKind = 'sphere' | 'box' | 'cylinder' | 'cone';

export interface Scene3DPrimitive {
  id: string;
  kind: Primitive3DKind;
  name: string;
  visible: boolean;
  pos: Vec3;
  scale: Vec3;
  rotY: number;
  color: string;
  opacity: number;
  materialMode: PBRMaterialMode;
}

export function createScene3DPrimitive(
  kind: Primitive3DKind,
  existingCount: number,
  color = '#38bdf8',
  materialMode: PBRMaterialMode = 'standard'
): Scene3DPrimitive {
  const labels: Record<Primitive3DKind, string> = {
    sphere: 'Esfera',
    box: 'Cubo',
    cylinder: 'Cilindro',
    cone: 'Cono',
  };
  const offset = (existingCount % 5) * 1.4 - 2.8;
  return {
    id: 'prim_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    kind,
    name: `${labels[kind]} ${existingCount + 1}`,
    visible: true,
    pos: [offset, 0, -1],
    scale: [1.1, 1.1, 1.1],
    rotY: 0,
    color,
    opacity: 1,
    materialMode,
  };
}

export function buildPBRMaterial(
  color: string,
  opacity: number,
  mode: PBRMaterialMode,
  vertexColors = false
): THREE.MeshStandardMaterial {
  const transparent = opacity < 0.99 || mode === 'glass';
  const mat = new THREE.MeshStandardMaterial({
    color: vertexColors ? 0xffffff : color,
    vertexColors,
    opacity: mode === 'glass' ? Math.min(opacity, 0.42) : opacity,
    transparent,
    side: THREE.DoubleSide,
    roughness:
      mode === 'metallic' ? 0.18 : mode === 'glass' ? 0.06 : mode === 'rough' ? 0.92 : 0.46,
    metalness:
      mode === 'metallic' ? 0.92 : mode === 'glass' ? 0.15 : mode === 'emissive' ? 0.1 : 0.12,
    emissive: mode === 'emissive' ? new THREE.Color(vertexColors ? '#7dd3fc' : color) : new THREE.Color(0x000000),
    emissiveIntensity: mode === 'emissive' ? 0.95 : 0,
    depthWrite: mode !== 'glass',
  });
  return mat;
}

export function buildPrimitiveMesh(prim: Scene3DPrimitive): THREE.Mesh {
  let geo: THREE.BufferGeometry;
  if (prim.kind === 'box') geo = new THREE.BoxGeometry(1.5, 1.5, 1.5);
  else if (prim.kind === 'cylinder') geo = new THREE.CylinderGeometry(0.75, 0.75, 1.8, 24);
  else if (prim.kind === 'cone') geo = new THREE.ConeGeometry(0.9, 1.9, 24);
  else geo = new THREE.SphereGeometry(0.9, 24, 18);

  const mat = buildPBRMaterial(prim.color, prim.opacity, prim.materialMode, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = prim.name;
  mesh.position.set(prim.pos[0], prim.pos[1], prim.pos[2]);
  mesh.scale.set(prim.scale[0], prim.scale[1], prim.scale[2]);
  mesh.rotation.y = (prim.rotY * Math.PI) / 180;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { primitiveId: prim.id };
  return mesh;
}

// #30 3D Camera Keyframes
export interface CameraKeyframe3D {
  id: string;
  timeSec: number;
  position: Vec3;
  target: Vec3;
}

export function evaluateCamera3DAtTime(
  keyframes: CameraKeyframe3D[],
  timeSec: number
): { position: Vec3; target: Vec3 } | null {
  if (keyframes.length === 0) return null;
  const sorted = [...keyframes].sort((a, b) => a.timeSec - b.timeSec);
  if (timeSec <= sorted[0].timeSec) {
    return { position: [...sorted[0].position], target: [...sorted[0].target] };
  }
  const last = sorted[sorted.length - 1];
  if (timeSec >= last.timeSec) {
    return { position: [...last.position], target: [...last.target] };
  }
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (timeSec >= a.timeSec && timeSec <= b.timeSec) {
      const span = Math.max(0.0001, b.timeSec - a.timeSec);
      const rawT = (timeSec - a.timeSec) / span;
      // Smoothstep easing for cinematic camera glide
      const t = rawT * rawT * (3 - 2 * rawT);
      return {
        position: [
          a.position[0] + (b.position[0] - a.position[0]) * t,
          a.position[1] + (b.position[1] - a.position[1]) * t,
          a.position[2] + (b.position[2] - a.position[2]) * t,
        ],
        target: [
          a.target[0] + (b.target[0] - a.target[0]) * t,
          a.target[1] + (b.target[1] - a.target[1]) * t,
          a.target[2] + (b.target[2] - a.target[2]) * t,
        ],
      };
    }
  }
  return { position: [...last.position], target: [...last.target] };
}

// #31 Magnetic snap helper to floor grid, world axes, and walls
export function snapVec3ToStage(
  pt: Vec3,
  walls: Scene3DWall[],
  gridStep = 0.5,
  enabled = true
): Vec3 {
  if (!enabled) return pt;
  const step = Math.max(0.1, gridStep);
  let x = Math.round(pt[0] / step) * step;
  let y = Math.round(pt[1] / step) * step;
  let z = Math.round(pt[2] / step) * step;

  // Snap closer to any visible wall plane if within threshold
  for (const w of walls) {
    if (!w.visible) continue;
    const dx = pt[0] - w.pos[0];
    const dy = pt[1] - w.pos[1];
    const dz = pt[2] - w.pos[2];
    const euler = new THREE.Euler(
      (w.rotX * Math.PI) / 180,
      (w.rotY * Math.PI) / 180,
      0,
      'YXZ'
    );
    const n = new THREE.Vector3(0, 0, 1).applyEuler(euler).normalize();
    const dist = dx * n.x + dy * n.y + dz * n.z;
    if (Math.abs(dist) < 0.45) {
      x = pt[0] - n.x * dist;
      y = pt[1] - n.y * dist;
      z = pt[2] - n.z * dist;
      break;
    }
  }
  return [
    Math.round(x * 1000) / 1000,
    Math.round(y * 1000) / 1000,
    Math.round(z * 1000) / 1000,
  ];
}

// #26 Pure OBJ string exporter (zero async dependencies, works in unit tests & offline)
export function exportObject3DToOBJString(root: THREE.Object3D): string {
  const lines: string[] = ['# Exported by PixelAnim Studio v0.83'];
  let vertexOffset = 1;
  root.updateMatrixWorld(true);
  const tmp = new THREE.Vector3();

  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const pos = mesh.geometry.getAttribute('position');
    if (!pos) return;
    lines.push(`o ${mesh.name || 'mesh_' + vertexOffset}`);
    for (let i = 0; i < pos.count; i++) {
      tmp.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(mesh.matrixWorld);
      lines.push(`v ${tmp.x.toFixed(4)} ${tmp.y.toFixed(4)} ${tmp.z.toFixed(4)}`);
    }
    const idx = mesh.geometry.getIndex();
    if (idx) {
      for (let i = 0; i < idx.count; i += 3) {
        lines.push(
          `f ${idx.getX(i) + vertexOffset} ${idx.getX(i + 1) + vertexOffset} ${idx.getX(i + 2) + vertexOffset}`
        );
      }
    } else {
      for (let i = 0; i < pos.count; i += 3) {
        if (i + 2 < pos.count) {
          lines.push(`f ${i + vertexOffset} ${i + 1 + vertexOffset} ${i + 2 + vertexOffset}`);
        }
      }
    }
    vertexOffset += pos.count;
  });

  return lines.join('\n');
}

// #25 Lightweight OBJ parser returning a normalized THREE.Group
export function parseSimpleOBJToGroup(objText: string, defaultColor = '#cbd5e1'): THREE.Group {
  const verts: number[] = [];
  const positions: number[] = [];
  const lines = objText.split(/\r?\n/);

  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('v ')) {
      const parts = line.split(/\s+/);
      if (parts.length >= 4) {
        verts.push(parseFloat(parts[1]) || 0, parseFloat(parts[2]) || 0, parseFloat(parts[3]) || 0);
      }
    } else if (line.startsWith('f ')) {
      const parts = line.split(/\s+/).slice(1);
      const idxs = parts.map((p) => {
        const i = parseInt(p.split('/')[0], 10);
        return i < 0 ? verts.length / 3 + i : i - 1;
      });
      for (let k = 1; k + 1 < idxs.length; k++) {
        const tri = [idxs[0], idxs[k], idxs[k + 1]];
        for (const vi of tri) {
          if (vi >= 0 && vi * 3 + 2 < verts.length) {
            positions.push(verts[vi * 3], verts[vi * 3 + 1], verts[vi * 3 + 2]);
          }
        }
      }
    }
  }

  const group = new THREE.Group();
  if (positions.length === 0) return group;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  geo.computeBoundingBox();

  // Normalize imported mesh size to ~4 units tall centered at origin
  const box = geo.boundingBox;
  if (box) {
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    geo.translate(-center.x, -center.y, -center.z);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const s = 4.0 / maxDim;
    geo.scale(s, s, s);
  }

  const mat = buildPBRMaterial(defaultColor, 1, 'standard', false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}
