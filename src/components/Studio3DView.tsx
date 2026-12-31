import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  Circle,
  Cloud,
  Copy,
  Cylinder,
  Dna,
  Download,
  Droplets,
  Eraser,
  Eye,
  EyeOff,
  Feather,
  FlipHorizontal2,
  FlipVertical2,
  Flower2,
  Gem,
  Grid3X3,
  Hexagon,
  Layers,
  Leaf,
  Link2,
  Lock,
  Minus,
  MoreHorizontal,
  Move,
  Navigation,
  Orbit,
  Paintbrush,
  PanelTop,
  Pause,
  Pipette,
  Play,
  Plus,
  Rainbow,
  Redo2,
  RefreshCw,
  Ribbon,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Star,
  Sun,
  Trash2,
  Triangle,
  Undo2,
  Unlock,
  Upload,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import { Project } from '../types/studio';
import { useDeviceMode } from '../utils/deviceContext';
import {
  SCENE_3D_BG_PRESETS,
  SCENE_3D_BRUSHES,
  SCENE_3D_BRUSH_CATEGORIES,
  SCENE_3D_CAMERA_PRESETS,
  SCENE_3D_DEFAULT_CAM_DIST,
  SCENE_3D_FLOOR_Y,
  SCENE_3D_MAX_DRAW_DIST,
  SCENE_3D_MAX_WORLD_SIZE,
  SCENE_3D_MIN_BRUSH_UI,
  SCENE_3D_MAX_BRUSH_UI,
  SCENE_3D_MIN_DRAW_DIST,
  SCENE_3D_QUICK_COLORS,
  SCENE_3D_RADIAL_OPTIONS,
  Scene3DBgPresetId,
  Scene3DBrushCategory,
  Scene3DBrushId,
  Scene3DCameraPresetId,
  Scene3DConfig,
  Scene3DDrawMode,
  Scene3DLayer,
  Scene3DStroke,
  Scene3DTool,
  Scene3DWall,
  Vec3,
  brush3DWorldToSliderProgress,
  brushUiToWorld,
  buildCircleLocalPoints,
  buildRectLocalPoints,
  clampDrawDistance,
  clampWallPos,
  computeFreeDrawDistance,
  createDefaultScene3DConfig,
  createParallaxDemoScene3DConfig,
  createScene3DLayer,
  createScene3DWall,
  generateWorldMirroredStrokes,
  getBgPresetById,
  getCameraPresetById,
  getScene3DBrushById,
  sliderProgressToBrush3DWorld,
  smoothStrokePoints,
  worldToBrushUi,
} from '../utils/scene3DData';
import {
  buildGroundShadowDisc,
  buildStrokeMesh,
  buildWallVisualGroup,
  buildWorldSymmetryAxes,
  disposeObject3D,
  getCameraDistance,
  getWallNormal,
} from '../utils/scene3DBuilder';
import {
  CameraKeyframe3D,
  LIGHTING_PRESETS_3D,
  LightingPreset3DId,
  PBRMaterialMode,
  Primitive3DKind,
  buildPrimitiveMesh,
  createScene3DPrimitive,
  evaluateCamera3DAtTime,
  exportObject3DToOBJString,
  getLightingPreset3D,
  parseSimpleOBJToGroup,
  snapVec3ToStage,
} from '../utils/scene3DExtras';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';

interface Studio3DViewProps {
  project: Project;
  onUpdateProject: (updated: Project) => void;
  onReturnToGallery: (thumbnail?: string | null) => void;
  onShowToast?: (msg: string) => void;
}

type InspectorTab = 'brush' | 'wall' | 'layers' | 'scene';

const MAX_UNDO = 40;
const FLOOR_Y = SCENE_3D_FLOOR_Y;

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    return /swiftshader|llvmpipe|software|mesa offscreen/i.test(renderer);
  } catch {
    return true;
  }
}

interface DrawFrameBasis {
  plane: THREE.Plane;
  origin: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  normal: THREE.Vector3;
}

function buildDrawBasis(
  camera: THREE.Camera,
  mode: Scene3DDrawMode,
  reachDist: number,
  activeWall?: Scene3DWall | null
): DrawFrameBasis {
  if (mode === 'wall' && activeWall && activeWall.visible) {
    const euler = new THREE.Euler(
      (activeWall.rotX * Math.PI) / 180,
      (activeWall.rotY * Math.PI) / 180,
      0,
      'YXZ'
    );
    const right = new THREE.Vector3(1, 0, 0).applyEuler(euler).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyEuler(euler).normalize();
    const normal = getWallNormal(activeWall);
    const origin = new THREE.Vector3(activeWall.pos[0], activeWall.pos[1], activeWall.pos[2]);
    // Flip normal toward the camera side so painting back faces of walls stays crisp
    const toCam = camera.position.clone().sub(origin);
    if (toCam.dot(normal) < 0) normal.negate();
    return {
      plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, origin),
      origin,
      right,
      up,
      normal,
    };
  }
  if (mode === 'floor') {
    const normal = new THREE.Vector3(0, camera.position.y < FLOOR_Y ? -1 : 1, 0);
    const origin = new THREE.Vector3(0, FLOOR_Y + (normal.y > 0 ? 0.04 : -0.04), 0);
    return {
      plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, origin),
      origin,
      right: new THREE.Vector3(1, 0, 0),
      up: new THREE.Vector3(0, 0, -1),
      normal,
    };
  }
  const forward = new THREE.Vector3();
  camera.getWorldDirection(forward).normalize();
  const origin = camera.position.clone().addScaledVector(forward, reachDist);
  const normal = forward.clone().negate();
  // Smooth orthonormal fallback when aiming straight up (+Y) or straight down (-Y)
  const worldUp =
    Math.abs(forward.y) > 0.94 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(forward, worldUp);
  if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
  right.normalize();
  const up = new THREE.Vector3().crossVectors(right, forward).normalize();
  return {
    plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, origin),
    origin,
    right,
    up,
    normal,
  };
}

function basisLocalToWorld(lx: number, ly: number, b: DrawFrameBasis): Vec3 {
  return [
    b.origin.x + b.right.x * lx + b.up.x * ly,
    b.origin.y + b.right.y * lx + b.up.y * ly,
    b.origin.z + b.right.z * lx + b.up.z * ly,
  ];
}

function worldToBasisLocal(pt: Vec3, b: DrawFrameBasis): [number, number] {
  const dx = pt[0] - b.origin.x;
  const dy = pt[1] - b.origin.y;
  const dz = pt[2] - b.origin.z;
  return [
    dx * b.right.x + dy * b.right.y + dz * b.right.z,
    dx * b.up.x + dy * b.up.y + dz * b.up.z,
  ];
}

export const Studio3DView: React.FC<Studio3DViewProps> = ({
  project,
  onUpdateProject,
  onReturnToGallery,
  onShowToast,
}) => {
  const { isMobileUI } = useDeviceMode();
  const initialCfg = useMemo(() => createDefaultScene3DConfig(project.scene3d), [project.id]);

  const [config, setConfig] = useState<Scene3DConfig>(initialCfg);
  const [title, setTitle] = useState(project.name || 'Escenario 3D');
  const [tool, setTool] = useState<Scene3DTool>('brush');
  const [activeBrush, setActiveBrush] = useState<Scene3DBrushId>(
    initialCfg.activeBrushStyle || 'ribbon'
  );
  const [brushCategory, setBrushCategory] = useState<'all' | Scene3DBrushCategory>('all');
  const [color, setColor] = useState('#38bdf8');
  const [brushSize, setBrushSize] = useState(0.16);
  const [opacity, setOpacity] = useState(0.96);
  const [inspectorOpen, setInspectorOpen] = useState(
    () => !isMobileUI && (typeof window === 'undefined' || window.innerWidth >= 768)
  );
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('brush');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [cameraDistHud, setCameraDistHud] = useState<number>(SCENE_3D_DEFAULT_CAM_DIST);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const fileImportRef = useRef<HTMLInputElement | null>(null);
  const configRef = useRef<Scene3DConfig>(initialCfg);
  const toolRef = useRef<Scene3DTool>(tool);
  const activeBrushRef = useRef<Scene3DBrushId>(activeBrush);
  const colorRef = useRef<string>(color);
  const brushSizeRef = useRef<number>(brushSize);
  const opacityRef = useRef<number>(opacity);
  const saveTimerRef = useRef<number | null>(null);
  const undoStackRef = useRef<Scene3DStroke[][]>([]);
  const redoStackRef = useRef<Scene3DStroke[][]>([]);
  const depthFollowThrottleRef = useRef<number>(0);

  // Three.js refs
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const strokesGroupRef = useRef<THREE.Group | null>(null);
  const previewGroupRef = useRef<THREE.Group | null>(null);
  const wallsGroupRef = useRef<THREE.Group | null>(null);
  const primitivesGroupRef = useRef<THREE.Group | null>(null);
  const importedGroupRef = useRef<THREE.Group | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const pointLightRef = useRef<THREE.PointLight | null>(null);
  const modelImportRef = useRef<HTMLInputElement | null>(null);
  const camKfTimerRef = useRef<number | null>(null);
  const [camKfPlaying, setCamKfPlaying] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const symAxesGroupRef = useRef<THREE.Group | null>(null);
  const worldGridRef = useRef<THREE.GridHelper | null>(null);
  const groundShadowRef = useRef<THREE.Mesh | null>(null);
  const stageBorderRef = useRef<THREE.Line | null>(null);
  const cursorMeshRef = useRef<THREE.Group | null>(null);
  const envTextureRef = useRef<THREE.Texture | null>(null);
  const camAnimRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    lastTs: number;
    rafId: number;
  } | null>(null);
  const rafRef = useRef<number>(0);
  const renderPendingRef = useRef<boolean>(false);
  const parallaxBaseAngleRef = useRef<number>(0);
  const parallaxPhaseRef = useRef<number>(0);
  const parallaxTimerRef = useRef<number | null>(null);
  const wallDragRef = useRef<{
    wallId: string;
    pointerId: number;
    plane: THREE.Plane;
    offset: THREE.Vector3;
  } | null>(null);

  const drawingRef = useRef<{
    active: boolean;
    pointerId: number;
    layer: Scene3DLayer;
    basis: DrawFrameBasis;
    startLocal: [number, number];
    points: Vec3[];
    erasedAny: boolean;
  } | null>(null);

  const spaceHeldRef = useRef<boolean>(false);
  const softGlRef = useRef<boolean>(false);
  const heldNavKeysRef = useRef<Set<string>>(new Set());
  const navTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setInspectorOpen(!isMobileUI);
  }, [isMobileUI]);

  useEffect(() => {
    configRef.current = config;
  }, [config]);
  useEffect(() => {
    toolRef.current = tool;
  }, [tool]);
  useEffect(() => {
    activeBrushRef.current = activeBrush;
  }, [activeBrush]);
  useEffect(() => {
    colorRef.current = color;
  }, [color]);
  useEffect(() => {
    brushSizeRef.current = brushSize;
  }, [brushSize]);
  useEffect(() => {
    opacityRef.current = opacity;
  }, [opacity]);

  const activeLayer = useMemo(() => {
    return (
      config.layers.find((l) => l.id === config.activeLayerId) ||
      config.layers[0] ||
      createScene3DLayer({ id: 'fallback', name: 'Principal', depthZ: 0 })
    );
  }, [config.layers, config.activeLayerId]);

  const requestRender = useCallback(() => {
    if (renderPendingRef.current) return;
    renderPendingRef.current = true;
    rafRef.current = requestAnimationFrame(() => {
      renderPendingRef.current = false;
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (renderer && scene && camera) {
        renderer.render(scene, camera);
      }
    });
  }, []);

  const persistProject = useCallback(
    (nextCfg: Scene3DConfig, nextTitle?: string, immediate = false) => {
      const doSave = () => {
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        let thumb: string | null = project.thumbnail;
        if (immediate && renderer && scene && camera) {
          try {
            renderer.render(scene, camera);
            thumb = renderer.domElement.toDataURL('image/png', 0.85);
          } catch {
            // Keep existing thumbnail
          }
        }
        onUpdateProject({
          ...project,
          name: (nextTitle ?? title).trim() || 'Escenario 3D',
          scene3d: nextCfg,
          thumbnail: thumb,
          updatedAt: Date.now(),
        });
      };

      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (immediate) doSave();
      else saveTimerRef.current = window.setTimeout(doSave, 450);
    },
    [onUpdateProject, project, title]
  );

  const updateConfig = useCallback(
    (updater: (prev: Scene3DConfig) => Scene3DConfig, immediateSave = false) => {
      const next = updater(configRef.current);
      configRef.current = next;
      setConfig(next);
      persistProject(next, undefined, immediateSave);
    },
    [persistProject]
  );

  const pushUndoSnapshot = useCallback((strokes: Scene3DStroke[]) => {
    const stack = undoStackRef.current;
    stack.push(strokes);
    if (stack.length > MAX_UNDO) stack.shift();
    redoStackRef.current = [];
    setUndoCount(stack.length);
    setRedoCount(0);
  }, []);

  const handleUndo = useCallback(() => {
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    const prevStrokes = stack.pop()!;
    redoStackRef.current.push(configRef.current.strokes);
    setUndoCount(stack.length);
    setRedoCount(redoStackRef.current.length);
    updateConfig((prev) => ({ ...prev, strokes: prevStrokes }));
  }, [updateConfig]);

  const handleRedo = useCallback(() => {
    const redo = redoStackRef.current;
    if (redo.length === 0) return;
    const nextStrokes = redo.pop()!;
    undoStackRef.current.push(configRef.current.strokes);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redo.length);
    updateConfig((prev) => ({ ...prev, strokes: nextStrokes }));
  }, [updateConfig]);

  // Rebuild all 3D strokes in open world space
  const rebuildStrokesScene = useCallback(
    (cfg: Scene3DConfig) => {
      const group = strokesGroupRef.current;
      if (!group) return;
      while (group.children.length > 0) {
        const child = group.children[0];
        group.remove(child);
        disposeObject3D(child);
      }
      const layerMap = new Map<string, Scene3DLayer>();
      for (const l of cfg.layers) layerMap.set(l.id, l);

      for (const s of cfg.strokes) {
        const layer = layerMap.get(s.layerId);
        if (layer && !layer.visible) continue;
        const obj = buildStrokeMesh(s, layer, layer?.opacity ?? 1);
        if (obj) group.add(obj);
      }
      requestRender();
    },
    [requestRender]
  );

  // Rebuild clean open-stage atmosphere, floor grid, and optional world symmetry lines
  const rebuildStageScene = useCallback(
    (cfg: Scene3DConfig) => {
      const scene = sceneRef.current;
      const symGroup = symAxesGroupRef.current;
      if (!scene || !symGroup) return;

      const bgPreset = getBgPresetById(cfg.bgPreset);
      const bgColor = cfg.bgColor || bgPreset.bgColor;
      scene.background = new THREE.Color(bgColor);

      if (cfg.fogEnabled && cfg.fogDensity > 0.001) {
        scene.fog = new THREE.FogExp2(bgPreset.fogColor || bgColor, cfg.fogDensity);
      } else {
        scene.fog = null;
      }

      if (worldGridRef.current) {
        scene.remove(worldGridRef.current);
        worldGridRef.current.geometry.dispose();
        (worldGridRef.current.material as THREE.Material).dispose();
        worldGridRef.current = null;
      }
      if (stageBorderRef.current) {
        scene.remove(stageBorderRef.current);
        stageBorderRef.current.geometry.dispose();
        (stageBorderRef.current.material as THREE.Material).dispose();
        stageBorderRef.current = null;
      }
      if (groundShadowRef.current) {
        scene.remove(groundShadowRef.current);
        groundShadowRef.current.geometry.dispose();
        (groundShadowRef.current.material as THREE.Material).dispose();
        groundShadowRef.current = null;
      }
      // Subtle shadow-receiving floor disc so objects & strokes stay grounded
      const shadowDisc = buildGroundShadowDisc(
        Math.min(80, Math.max(24, (cfg.worldSize || 44) * 0.55)),
        bgPreset.isLight
      );
      scene.add(shadowDisc);
      groundShadowRef.current = shadowDisc;

      if (cfg.showWorldGrid) {
        const size = Math.max(24, Math.min(SCENE_3D_MAX_WORLD_SIZE, cfg.worldSize || 44));
        // Cap GridHelper divisions so huge stages (e.g. 100K) never freeze/OOM WebGL
        const divisions = Math.max(24, Math.min(80, Math.round(size)));
        const grid = new THREE.GridHelper(
          size,
          divisions,
          new THREE.Color(bgPreset.gridColor),
          new THREE.Color(bgPreset.gridSubColor)
        );
        grid.position.y = FLOOR_Y;
        scene.add(grid);
        worldGridRef.current = grid;

        const cam = cameraRef.current;
        if (cam) {
          const neededFar = Math.max(220, size * 4);
          if (cam.far < neededFar) {
            cam.far = neededFar;
            cam.updateProjectionMatrix();
          }
        }
        const ctrls = controlsRef.current;
        if (ctrls) {
          ctrls.maxDistance = Math.max(64, Math.min(SCENE_3D_MAX_WORLD_SIZE * 1.5, size * 1.4));
        }

        // Subtle glowing perimeter boundary showing the roomy navigable stage
        const h = size * 0.5;
        const borderPts = [
          new THREE.Vector3(-h, FLOOR_Y + 0.02, -h),
          new THREE.Vector3(h, FLOOR_Y + 0.02, -h),
          new THREE.Vector3(h, FLOOR_Y + 0.02, h),
          new THREE.Vector3(-h, FLOOR_Y + 0.02, h),
          new THREE.Vector3(-h, FLOOR_Y + 0.02, -h),
        ];
        const border = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(borderPts),
          new THREE.LineBasicMaterial({
            color: bgPreset.isLight ? 0x0284c7 : 0x38bdf8,
            transparent: true,
            opacity: bgPreset.isLight ? 0.5 : 0.38,
          })
        );
        scene.add(border);
        stageBorderRef.current = border;
      }

      // Rebuild movable "Pared" walls
      const wallsGroup = wallsGroupRef.current;
      if (wallsGroup) {
        while (wallsGroup.children.length > 0) {
          const c = wallsGroup.children[0];
          wallsGroup.remove(c);
          disposeObject3D(c);
        }
        for (const w of cfg.walls || []) {
          if (!w.visible) continue;
          wallsGroup.add(buildWallVisualGroup(w, w.id === cfg.activeWallId, bgPreset.isLight));
        }
      }

      while (symGroup.children.length > 0) {
        const c = symGroup.children[0];
        symGroup.remove(c);
        disposeObject3D(c);
      }
      if (cfg.symmetryX || cfg.symmetryY || cfg.symmetryZ || (cfg.radialSymmetry ?? 1) > 1) {
        symGroup.add(
          buildWorldSymmetryAxes(
            cfg.symmetryX,
            cfg.symmetryY,
            Boolean(cfg.symmetryZ),
            cfg.radialSymmetry ?? 1
          )
        );
      }

      requestRender();
    },
    [requestRender]
  );

  const clearPreview = useCallback(() => {
    const group = previewGroupRef.current;
    if (!group) return;
    while (group.children.length > 0) {
      const c = group.children[0];
      group.remove(c);
      disposeObject3D(c);
    }
  }, []);

  const updateLivePreview = useCallback(
    (points: Vec3[], layer: Scene3DLayer, style: Scene3DStroke['style'], normal: Vec3) => {
      clearPreview();
      const group = previewGroupRef.current;
      if (!group || points.length === 0) return;
      const cfg = configRef.current;
      const variants = generateWorldMirroredStrokes(
        points,
        cfg.symmetryX,
        cfg.symmetryY,
        normal,
        Boolean(cfg.symmetryZ),
        cfg.radialSymmetry ?? 1
      );
      for (let i = 0; i < variants.length; i++) {
        const brushPreset = getScene3DBrushById(style);
        const fakeStroke: Scene3DStroke = {
          id: `prev_${i}`,
          layerId: layer.id,
          style,
          points: variants[i].points,
          color: colorRef.current,
          size: brushSizeRef.current,
          opacity: opacityRef.current,
          tapered: brushPreset.taperedDefault && cfg.tapered,
          normal: variants[i].normal,
          rainbow: cfg.rainbowMode,
          materialMode: cfg.activeMaterialMode || brushPreset.defaultMaterial,
        };
        const obj = buildStrokeMesh(fakeStroke, layer, layer.opacity);
        if (obj) group.add(obj);
      }
      requestRender();
    },
    [clearPreview, requestRender]
  );

  const applyCameraPreset = useCallback(
    (presetId: Scene3DCameraPresetId) => {
      const cam = cameraRef.current;
      const controls = controlsRef.current;
      if (!cam || !controls) return;
      const preset = getCameraPresetById(presetId);
      const goalPos = new THREE.Vector3(preset.position[0], preset.position[1], preset.position[2]);
      const goalTarget = new THREE.Vector3(preset.target[0], preset.target[1], preset.target[2]);

      if (camAnimRef.current?.rafId) {
        cancelAnimationFrame(camAnimRef.current.rafId);
        camAnimRef.current = null;
      }

      if (softGlRef.current) {
        cam.position.copy(goalPos);
        controls.target.copy(goalTarget);
        controls.update();
        setCameraDistHud(getCameraDistance(cam, controls.target));
        parallaxBaseAngleRef.current = Math.atan2(preset.position[0], preset.position[2]);
        updateConfig((prev) => ({ ...prev, cameraPreset: presetId }));
        requestRender();
        return;
      }

      camAnimRef.current = {
        pos: goalPos,
        target: goalTarget,
        lastTs: performance.now(),
        rafId: 0,
      };
      const step = () => {
        const anim = camAnimRef.current;
        const c = cameraRef.current;
        const ctr = controlsRef.current;
        if (!anim || !c || !ctr) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.004, (now - anim.lastTs) / 1000));
        anim.lastTs = now;
        const alpha = 1 - Math.exp(-9.5 * dt);
        c.position.lerp(anim.pos, alpha);
        ctr.target.lerp(anim.target, alpha);
        ctr.update();
        requestRender();
        if (c.position.distanceTo(anim.pos) < 0.05 && ctr.target.distanceTo(anim.target) < 0.05) {
          c.position.copy(anim.pos);
          ctr.target.copy(anim.target);
          ctr.update();
          camAnimRef.current = null;
          setCameraDistHud(getCameraDistance(c, ctr.target));
          requestRender();
          return;
        }
        anim.rafId = requestAnimationFrame(step);
      };
      camAnimRef.current.rafId = requestAnimationFrame(step);
      parallaxBaseAngleRef.current = Math.atan2(preset.position[0], preset.position[2]);
      updateConfig((prev) => ({ ...prev, cameraPreset: presetId }));
    },
    [requestRender, updateConfig]
  );

  // Initialize Three.js open 3D stage once
  useEffect(() => {
    const host = mountRef.current;
    if (!host) return;
    softGlRef.current = detectSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !softGlRef.current,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: softGlRef.current ? 'low-power' : 'high-performance',
      });
    } catch {
      setWebglError('WebGL no está disponible en este navegador o dispositivo.');
      return;
    }

    const w = Math.max(200, host.clientWidth || 800);
    const h = Math.max(200, host.clientHeight || 600);
    const navMem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    const isConstrainedMobile =
      (typeof navMem === 'number' && navMem <= 4) || window.innerWidth < 768;
    const maxDpr = softGlRef.current ? 1 : isConstrainedMobile ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    host.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Procedural studio environment reflections so Metallic & Glass brushes gleam from every angle
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      envTextureRef.current = envRT.texture;
      pmrem.dispose();
    } catch {
      // Optional fallback on restricted GL contexts
    }

    // Rich balanced 3-point studio lighting for volumetric 3D strokes & sparkling gems
    const hemi = new THREE.HemisphereLight(0xf1f5ff, 0x262f42, 0.95);
    scene.add(hemi);
    hemiLightRef.current = hemi;
    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.45);
    keyLight.position.set(8, 12, 10);
    keyLight.castShadow = true;
    const shadowSize = softGlRef.current ? 512 : 1024;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 45;
    const sb = 14;
    keyLight.shadow.camera.left = -sb;
    keyLight.shadow.camera.right = sb;
    keyLight.shadow.camera.top = sb;
    keyLight.shadow.camera.bottom = -sb;
    scene.add(keyLight);
    keyLightRef.current = keyLight;
    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.72);
    rimLight.position.set(-9, 5, -7);
    scene.add(rimLight);
    rimLightRef.current = rimLight;
    const pointLight = new THREE.PointLight(0xa78bfa, 0.65, 48);
    pointLight.position.set(-6, 5, -4);
    scene.add(pointLight);
    pointLightRef.current = pointLight;
    renderer.shadowMap.enabled = !softGlRef.current && (configRef.current.shadowsEnabled ?? true);
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 220);
    const preset = getCameraPresetById(configRef.current.cameraPreset);
    camera.position.set(preset.position[0], preset.position[1], preset.position[2]);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(preset.target[0], preset.target[1], preset.target[2]);
    controls.enableDamping = !softGlRef.current;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.2;
    controls.maxDistance = 64;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.zoomSpeed = 1.05;
    controls.mouseButtons = {
      LEFT:
        toolRef.current === 'orbit'
          ? THREE.MOUSE.ROTATE
          : (null as unknown as THREE.MOUSE),
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.update();
    controlsRef.current = controls;
    parallaxBaseAngleRef.current = Math.atan2(camera.position.x, camera.position.z);

    const strokesGroup = new THREE.Group();
    strokesGroup.name = 'strokes_group';
    scene.add(strokesGroup);
    strokesGroupRef.current = strokesGroup;

    const previewGroup = new THREE.Group();
    previewGroup.name = 'preview_group';
    scene.add(previewGroup);
    previewGroupRef.current = previewGroup;

    const wallsGroup = new THREE.Group();
    wallsGroup.name = 'walls_group';
    scene.add(wallsGroup);
    wallsGroupRef.current = wallsGroup;

    const primitivesGroup = new THREE.Group();
    primitivesGroup.name = 'primitives_group';
    scene.add(primitivesGroup);
    primitivesGroupRef.current = primitivesGroup;

    const importedGroup = new THREE.Group();
    importedGroup.name = 'imported_models_group';
    scene.add(importedGroup);
    importedGroupRef.current = importedGroup;

    const symAxesGroup = new THREE.Group();
    symAxesGroup.name = 'sym_axes_group';
    scene.add(symAxesGroup);
    symAxesGroupRef.current = symAxesGroup;

    // Crisp dual-element floating 3D brush cursor (outer ring + inner dot) aligned to surface/sphere/camera
    const cursorGroup = new THREE.Group();
    const cursorGeo = new THREE.RingGeometry(0.76, 1.0, 32);
    const cursorMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    });
    const cursorRing = new THREE.Mesh(cursorGeo, cursorMat);
    cursorRing.name = 'cursor_ring';
    cursorRing.renderOrder = 20;
    cursorGroup.add(cursorRing);

    const cursorDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.14, 16),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        depthTest: false,
      })
    );
    cursorDot.name = 'cursor_dot';
    cursorDot.renderOrder = 21;
    cursorGroup.add(cursorDot);

    cursorGroup.visible = false;
    scene.add(cursorGroup);
    cursorMeshRef.current = cursorGroup;

    rebuildStrokesScene(configRef.current);
    rebuildStageScene(configRef.current);

    // Zoom↔Reach coupling ("Acercar → Lejos / Alejar → Cerca")
    const handleControlsChange = () => {
      const dist = getCameraDistance(camera, controls.target);
      setCameraDistHud(dist);

      const cfg = configRef.current;
      if (cfg.planeDepthFollow && !drawingRef.current?.active) {
        const now = performance.now();
        if (now - depthFollowThrottleRef.current > 40) {
          depthFollowThrottleRef.current = now;
          const nextReach = computeFreeDrawDistance(
            dist,
            SCENE_3D_DEFAULT_CAM_DIST,
            cfg.planeDepthInverted,
            cfg.planeDepthScale
          );
          if (Math.abs(cfg.drawDistance - nextReach) >= 0.15) {
            setConfig((prev) => {
              const nextCfg = { ...prev, drawDistance: nextReach };
              configRef.current = nextCfg;
              return nextCfg;
            });
          }
        }
      }
      requestRender();
    };
    controls.addEventListener('change', handleControlsChange);
    // Cancel scripted camera transition immediately when user grabs the camera
    const handleControlsStart = () => {
      if (camAnimRef.current?.rafId) {
        cancelAnimationFrame(camAnimRef.current.rafId);
        camAnimRef.current = null;
      }
    };
    controls.addEventListener('start', handleControlsStart);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const cw = Math.max(100, entry.contentRect.width);
        const ch = Math.max(100, entry.contentRect.height);
        camera.aspect = cw / ch;
        camera.updateProjectionMatrix();
        renderer.setSize(cw, ch);
        requestRender();
      }
    });
    ro.observe(host);

    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    const hitVec = new THREE.Vector3();

    const getNDC = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNDC.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const hitNormalVec = new THREE.Vector3();
    const hitSphere = new THREE.Sphere();
    const normalMatrix = new THREE.Matrix3();
    const zAxis = new THREE.Vector3(0, 0, 1);

    const resolvePaintSample = (
      ev: PointerEvent,
      mode: Scene3DDrawMode,
      basis: DrawFrameBasis,
      reachDist: number
    ): { pt: Vec3; normal: Vec3 } | null => {
      getNDC(ev);
      raycaster.setFromCamera(pointerNDC, camera);

      if (mode === 'surface') {
        const targets: THREE.Object3D[] = [
          ...primitivesGroup.children,
          ...importedGroup.children,
          ...wallsGroup.children,
          ...strokesGroup.children,
        ];
        if (groundShadowRef.current) targets.push(groundShadowRef.current);
        const hits = raycaster.intersectObjects(targets, true);
        if (hits.length > 0) {
          const h = hits[0];
          if (h.face) {
            normalMatrix.getNormalMatrix(h.object.matrixWorld);
            hitNormalVec.copy(h.face.normal).applyMatrix3(normalMatrix).normalize();
          } else {
            camera.getWorldDirection(hitNormalVec).negate();
          }
          // Always orient normal toward the viewer so painting inside/back faces works cleanly
          if (hitNormalVec.dot(raycaster.ray.direction) > 0) hitNormalVec.negate();
          const off = 0.028;
          return {
            pt: [
              h.point.x + hitNormalVec.x * off,
              h.point.y + hitNormalVec.y * off,
              h.point.z + hitNormalVec.z * off,
            ],
            normal: [hitNormalVec.x, hitNormalVec.y, hitNormalVec.z],
          };
        }
      }

      if (mode === 'sphere') {
        hitSphere.set(controls.target, Math.max(1.5, reachDist));
        const res = raycaster.ray.intersectSphere(hitSphere, hitVec);
        if (res) {
          hitNormalVec.subVectors(res, controls.target).normalize();
          if (hitNormalVec.dot(raycaster.ray.direction) > 0) hitNormalVec.negate();
          return {
            pt: [res.x, res.y, res.z],
            normal: [hitNormalVec.x, hitNormalVec.y, hitNormalVec.z],
          };
        }
      }

      const hit = raycaster.ray.intersectPlane(basis.plane, hitVec);
      if (!hit) return null;
      return {
        pt: [hit.x, hit.y, hit.z],
        normal: [basis.normal.x, basis.normal.y, basis.normal.z],
      };
    };

    const hitDrawSurface = (ev: PointerEvent, basis: DrawFrameBasis): Vec3 | null => {
      getNDC(ev);
      raycaster.setFromCamera(pointerNDC, camera);
      const hit = raycaster.ray.intersectPlane(basis.plane, hitVec);
      if (!hit) return null;
      return [hit.x, hit.y, hit.z];
    };

    const eraseAtPointer = (ev: PointerEvent): boolean => {
      getNDC(ev);
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(strokesGroup.children, false);
      if (hits.length === 0) return false;
      const hitId = hits[0].object.userData?.strokeId as string | undefined;
      if (!hitId) return false;
      const cur = configRef.current;
      const target = cur.strokes.find((s) => s.id === hitId);
      if (!target) return false;
      const layer = cur.layers.find((l) => l.id === target.layerId);
      if (layer?.locked) return false;

      if (!drawingRef.current?.erasedAny) {
        pushUndoSnapshot(cur.strokes);
        if (drawingRef.current) drawingRef.current.erasedAny = true;
      }
      const nextStrokes = cur.strokes.filter((s) => s.id !== hitId);
      const nextCfg = { ...cur, strokes: nextStrokes };
      configRef.current = nextCfg;
      setConfig(nextCfg);
      persistProject(nextCfg);
      return true;
    };

    const handlePointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0 || spaceHeldRef.current) return;
      const t = toolRef.current;
      if (t === 'orbit') return;

      const cur = configRef.current;
      const layer = cur.layers.find((l) => l.id === cur.activeLayerId) || cur.layers[0];
      if (!layer) return;

      if (t === 'eyedropper') {
        getNDC(ev);
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(strokesGroup.children, false);
        if (hits.length > 0) {
          const hitId = hits[0].object.userData?.strokeId as string | undefined;
          const found = cur.strokes.find((s) => s.id === hitId);
          if (found) {
            setColor(found.color);
            setTool('brush');
            if (onShowToast) onShowToast(`Color tomado: ${found.color}`);
          }
        }
        return;
      }

      if (t === 'wall') {
        getNDC(ev);
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(wallsGroup.children, true);
        if (hits.length > 0) {
          const hitWallId = hits[0].object.userData?.wallId as string | undefined;
          const targetWall = cur.walls.find((w) => w.id === hitWallId);
          if (targetWall) {
            const camFwd = new THREE.Vector3();
            camera.getWorldDirection(camFwd);
            const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(
              camFwd.negate(),
              hits[0].point
            );
            const offset = new THREE.Vector3(
              targetWall.pos[0] - hits[0].point.x,
              targetWall.pos[1] - hits[0].point.y,
              targetWall.pos[2] - hits[0].point.z
            );
            wallDragRef.current = {
              wallId: targetWall.id,
              pointerId: ev.pointerId,
              plane: dragPlane,
              offset,
            };
            controls.enabled = false;
            renderer.domElement.setPointerCapture(ev.pointerId);
            if (cur.activeWallId !== targetWall.id) {
              const nextCfg = { ...cur, activeWallId: targetWall.id };
              configRef.current = nextCfg;
              setConfig(nextCfg);
            }
          }
        }
        return;
      }

      if (t === 'eraser') {
        controls.enabled = false;
        drawingRef.current = {
          active: true,
          pointerId: ev.pointerId,
          layer,
          basis: buildDrawBasis(camera, cur.drawMode, cur.drawDistance),
          startLocal: [0, 0],
          points: [],
          erasedAny: false,
        };
        eraseAtPointer(ev);
        renderer.domElement.setPointerCapture(ev.pointerId);
        return;
      }

      if (layer.locked || !layer.visible) {
        if (onShowToast) onShowToast('La capa activa está bloqueada u oculta');
        return;
      }

      const activeWallObj = cur.walls.find((w) => w.id === cur.activeWallId) || null;
      const effectiveMode: Scene3DDrawMode =
        cur.drawMode === 'wall' && activeWallObj && activeWallObj.visible
          ? 'wall'
          : cur.drawMode === 'floor' || cur.drawMode === 'surface' || cur.drawMode === 'sphere'
            ? cur.drawMode
            : 'free';
      const basis = buildDrawBasis(camera, effectiveMode, cur.drawDistance, activeWallObj);
      const isFreehandTool = t === 'brush' || t === 'tube' || t === 'spiral' || t === 'sparkles';
      const sample =
        isFreehandTool && (effectiveMode === 'surface' || effectiveMode === 'sphere')
          ? resolvePaintSample(ev, effectiveMode, basis, cur.drawDistance)
          : (() => {
              const p = hitDrawSurface(ev, basis);
              return p ? { pt: p, normal: [basis.normal.x, basis.normal.y, basis.normal.z] as Vec3 } : null;
            })();
      if (!sample) return;
      const hitPt = sample.pt;
      const nVec = sample.normal;

      controls.enabled = false;
      drawingRef.current = {
        active: true,
        pointerId: ev.pointerId,
        layer: { ...layer },
        basis: {
          ...basis,
          normal: new THREE.Vector3(nVec[0], nVec[1], nVec[2]),
        },
        startLocal: worldToBasisLocal(hitPt, basis),
        points: [hitPt],
        erasedAny: false,
      };
      renderer.domElement.setPointerCapture(ev.pointerId);

      const style: Scene3DStroke['style'] =
        t === 'line'
          ? 'line'
          : t === 'rect' || t === 'circle'
            ? 'ribbon'
            : activeBrushRef.current;
      updateLivePreview([hitPt], layer, style, nVec);
    };

    const handlePointerMove = (ev: PointerEvent) => {
      const cur = configRef.current;
      const t = toolRef.current;

      // Active movable "Pared" drag
      if (wallDragRef.current && wallDragRef.current.pointerId === ev.pointerId) {
        const wd = wallDragRef.current;
        getNDC(ev);
        raycaster.setFromCamera(pointerNDC, camera);
        const hit = raycaster.ray.intersectPlane(wd.plane, hitVec);
        if (hit) {
          const halfBound = Math.max(12, (cur.worldSize || 44) * 0.5 - 1);
          const nextPos = clampWallPos(
            [hit.x + wd.offset.x, hit.y + wd.offset.y, hit.z + wd.offset.z],
            halfBound
          );
          const nextWalls = cur.walls.map((w) =>
            w.id === wd.wallId ? { ...w, pos: nextPos } : w
          );
          const nextCfg = { ...cur, walls: nextWalls };
          configRef.current = nextCfg;
          setConfig(nextCfg);
        }
        return;
      }

      // Live floating 3D dual cursor anywhere in open space, 360° sphere, or flush on ANY surface/wall!
      if (t !== 'orbit' && t !== 'wall' && !spaceHeldRef.current && cursorMeshRef.current) {
        const activeWallObj = cur.walls.find((w) => w.id === cur.activeWallId) || null;
        const effectiveMode: Scene3DDrawMode =
          cur.drawMode === 'wall' && activeWallObj && activeWallObj.visible
            ? 'wall'
            : cur.drawMode === 'floor' || cur.drawMode === 'surface' || cur.drawMode === 'sphere'
              ? cur.drawMode
              : 'free';
        const basis = drawingRef.current?.active
          ? drawingRef.current.basis
          : buildDrawBasis(camera, effectiveMode, cur.drawDistance, activeWallObj);
        const sample = resolvePaintSample(ev, effectiveMode, basis, cur.drawDistance);
        if (sample) {
          cursorMeshRef.current.visible = true;
          cursorMeshRef.current.position.set(sample.pt[0], sample.pt[1], sample.pt[2]);
          const nVecTmp = new THREE.Vector3(sample.normal[0], sample.normal[1], sample.normal[2]).normalize();
          cursorMeshRef.current.quaternion.setFromUnitVectors(zAxis, nVecTmp);
          const sc = Math.min(18, Math.max(0.05, brushSizeRef.current * 0.72));
          cursorMeshRef.current.scale.setScalar(t === 'eraser' ? 0.3 : sc);
          const ringObj = cursorMeshRef.current.getObjectByName('cursor_ring') as THREE.Mesh | undefined;
          if (ringObj) {
            (ringObj.material as THREE.MeshBasicMaterial).color.set(
              t === 'eraser' ? '#fb7185' : colorRef.current
            );
          }
          requestRender();
        }
      } else if (cursorMeshRef.current && cursorMeshRef.current.visible) {
        cursorMeshRef.current.visible = false;
        requestRender();
      }

      const d = drawingRef.current;
      if (!d || !d.active || d.pointerId !== ev.pointerId) return;

      if (t === 'eraser') {
        eraseAtPointer(ev);
        return;
      }

      const isFreehandMove = t === 'brush' || t === 'tube' || t === 'spiral' || t === 'sparkles';
      const activeModeMove: Scene3DDrawMode = cur.drawMode;
      const sampleMove =
        isFreehandMove && (activeModeMove === 'surface' || activeModeMove === 'sphere')
          ? resolvePaintSample(ev, activeModeMove, d.basis, cur.drawDistance)
          : null;
      const hitPt = sampleMove ? sampleMove.pt : hitDrawSurface(ev, d.basis);
      if (!hitPt) return;
      const nVec: Vec3 = sampleMove
        ? sampleMove.normal
        : [d.basis.normal.x, d.basis.normal.y, d.basis.normal.z];
      if (sampleMove) {
        d.basis.normal.set(nVec[0], nVec[1], nVec[2]);
      }

      if (t === 'line') {
        d.points = [d.points[0], hitPt];
        updateLivePreview(d.points, d.layer, 'line', nVec);
      } else if (t === 'rect') {
        const endL = worldToBasisLocal(hitPt, d.basis);
        const worldPts = buildRectLocalPoints(
          d.startLocal[0],
          d.startLocal[1],
          endL[0],
          endL[1]
        ).map(([x, y]) => basisLocalToWorld(x, y, d.basis));
        d.points = worldPts;
        updateLivePreview(worldPts, d.layer, 'ribbon', nVec);
      } else if (t === 'circle') {
        const endL = worldToBasisLocal(hitPt, d.basis);
        const cx = (d.startLocal[0] + endL[0]) * 0.5;
        const cy = (d.startLocal[1] + endL[1]) * 0.5;
        const rx = Math.max(0.05, Math.abs(endL[0] - d.startLocal[0]) * 0.5);
        const ry = Math.max(0.05, Math.abs(endL[1] - d.startLocal[1]) * 0.5);
        const worldPts = buildCircleLocalPoints(cx, cy, rx, ry, 36).map(([x, y]) =>
          basisLocalToWorld(x, y, d.basis)
        );
        d.points = worldPts;
        updateLivePreview(worldPts, d.layer, 'ribbon', nVec);
      } else {
        const last = d.points[d.points.length - 1];
        const bPreset = getScene3DBrushById(activeBrushRef.current);
        const minStepSq = bPreset.minStepSq;
        const distSq =
          (hitPt[0] - last[0]) ** 2 + (hitPt[1] - last[1]) ** 2 + (hitPt[2] - last[2]) ** 2;
        if (distSq >= minStepSq) {
          if (bPreset.isScatter) {
            const jMul = bPreset.id === 'spray' ? 1.8 : 2.2;
            const spread = Math.min(8, brushSizeRef.current * jMul);
            const jx = (Math.random() - 0.5) * spread;
            const jy = (Math.random() - 0.5) * spread;
            const jz = (Math.random() - 0.5) * spread;
            d.points.push([hitPt[0] + jx, hitPt[1] + jy, hitPt[2] + jz]);
          } else {
            d.points.push(hitPt);
          }
          updateLivePreview(d.points, d.layer, bPreset.id, nVec);
        }
      }
    };

    const finishStroke = (ev: PointerEvent) => {
      if (wallDragRef.current && wallDragRef.current.pointerId === ev.pointerId) {
        wallDragRef.current = null;
        controls.enabled = true;
        try {
          renderer.domElement.releasePointerCapture(ev.pointerId);
        } catch {
          // ignore
        }
        persistProject(configRef.current);
        return;
      }

      const d = drawingRef.current;
      if (!d || !d.active) return;
      drawingRef.current = null;
      controls.enabled = true;
      try {
        renderer.domElement.releasePointerCapture(ev.pointerId);
      } catch {
        // Already released
      }
      clearPreview();

      const t = toolRef.current;
      if (t === 'eraser' || t === 'eyedropper' || t === 'wall' || d.points.length === 0) return;

      const cur = configRef.current;
      const bPreset = getScene3DBrushById(activeBrushRef.current);
      const isFreehand = t === 'brush' || t === 'tube' || t === 'spiral' || t === 'sparkles';
      let pts = d.points;
      if (isFreehand && !bPreset.isScatter && cur.smoothing > 0.05 && pts.length >= 3) {
        pts = smoothStrokePoints(smoothStrokePoints(pts, cur.smoothing), cur.smoothing * 0.6);
      }

      const style: Scene3DStroke['style'] =
        t === 'line'
          ? 'line'
          : t === 'rect' || t === 'circle'
            ? 'ribbon'
            : bPreset.id;
      const nVec: Vec3 = [d.basis.normal.x, d.basis.normal.y, d.basis.normal.z];
      const snappedPts = cur.magneticSnap
        ? pts.map((p) => snapVec3ToStage(p, cur.walls, 0.5, true))
        : pts;
      const variants = generateWorldMirroredStrokes(
        snappedPts,
        cur.symmetryX,
        cur.symmetryY,
        nVec,
        Boolean(cur.symmetryZ),
        cur.radialSymmetry ?? 1
      );
      const stamp = Date.now().toString(36);
      const newStrokes: Scene3DStroke[] = variants.map((v, idx) => ({
        id: `s_${stamp}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        layerId: d.layer.id,
        style,
        points: v.points,
        color: colorRef.current,
        size: brushSizeRef.current,
        opacity: opacityRef.current,
        tapered: isFreehand && bPreset.taperedDefault && cur.tapered,
        normal: v.normal,
        rainbow: cur.rainbowMode,
        materialMode: cur.activeMaterialMode || bPreset.defaultMaterial,
      }));

      pushUndoSnapshot(cur.strokes);
      const nextCfg: Scene3DConfig = {
        ...cur,
        strokes: [...cur.strokes, ...newStrokes],
      };
      configRef.current = nextCfg;
      setConfig(nextCfg);
      persistProject(nextCfg);
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', handlePointerDown);
    dom.addEventListener('pointermove', handlePointerMove);
    dom.addEventListener('pointerup', finishStroke);
    dom.addEventListener('pointercancel', finishStroke);
    dom.addEventListener('contextmenu', (e) => e.preventDefault());

    // Smooth WASD / Arrow / Q / E free-fly camera movement inside the expanded 3D stage
    const runNavStep = () => {
      const keys = heldNavKeysRef.current;
      if (keys.size === 0) {
        if (navTimerRef.current) {
          window.clearInterval(navTimerRef.current);
          navTimerRef.current = null;
        }
        return;
      }
      const fwd = new THREE.Vector3();
      camera.getWorldDirection(fwd);
      fwd.y = 0;
      if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
      fwd.normalize();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
      const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 0.55 : 0.25;
      const move = new THREE.Vector3();
      if (keys.has('KeyW') || keys.has('ArrowUp')) move.addScaledVector(fwd, speed);
      if (keys.has('KeyS') || keys.has('ArrowDown')) move.addScaledVector(fwd, -speed);
      if (keys.has('KeyD') || keys.has('ArrowRight')) move.addScaledVector(right, speed);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) move.addScaledVector(right, -speed);
      if (keys.has('KeyE')) move.y += speed * 0.85;
      if (keys.has('KeyQ')) move.y -= speed * 0.85;
      if (move.lengthSq() > 0) {
        const limit = (configRef.current.worldSize || 44) * 0.52;
        const nextTx = Math.max(-limit, Math.min(limit, controls.target.x + move.x));
        const nextTy = Math.max(-18, Math.min(36, controls.target.y + move.y));
        const nextTz = Math.max(-limit, Math.min(limit, controls.target.z + move.z));
        const dx = nextTx - controls.target.x;
        const dy = nextTy - controls.target.y;
        const dz = nextTz - controls.target.z;
        controls.target.set(nextTx, nextTy, nextTz);
        camera.position.x += dx;
        camera.position.y += dy;
        camera.position.z += dz;
        controls.update();
        requestRender();
      }
    };

    const navCodes = new Set([
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyQ',
      'KeyE',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'ShiftLeft',
      'ShiftRight',
    ]);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        spaceHeldRef.current = true;
        controls.enabled = true;
        controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (navCodes.has(e.code)) {
        heldNavKeysRef.current.add(e.code);
        if (!navTimerRef.current) {
          navTimerRef.current = window.setInterval(runNavStep, 24);
        }
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceHeldRef.current = false;
        controls.mouseButtons.LEFT =
          toolRef.current === 'orbit'
            ? THREE.MOUSE.ROTATE
            : (null as unknown as THREE.MOUSE);
      } else if (navCodes.has(e.code)) {
        heldNavKeysRef.current.delete(e.code);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      cancelAnimationFrame(rafRef.current);
      if (camAnimRef.current?.rafId) cancelAnimationFrame(camAnimRef.current.rafId);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (parallaxTimerRef.current) window.clearInterval(parallaxTimerRef.current);
      if (navTimerRef.current) window.clearInterval(navTimerRef.current);
      ro.disconnect();
      dom.removeEventListener('pointerdown', handlePointerDown);
      dom.removeEventListener('pointermove', handlePointerMove);
      dom.removeEventListener('pointerup', finishStroke);
      dom.removeEventListener('pointercancel', finishStroke);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      controls.removeEventListener('change', handleControlsChange);
      controls.removeEventListener('start', handleControlsStart);
      controls.dispose();
      disposeObject3D(scene);
      if (envTextureRef.current) {
        envTextureRef.current.dispose();
        envTextureRef.current = null;
      }
      renderer.dispose();
      if (dom.parentNode === host) host.removeChild(dom);
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    rebuildStrokesScene(config);
  }, [config.strokes, config.layers, rebuildStrokesScene]);

  useEffect(() => {
    rebuildStageScene(config);
  }, [
    config.symmetryX,
    config.symmetryY,
    config.symmetryZ,
    config.radialSymmetry,
    config.showWorldGrid,
    config.worldSize,
    config.walls,
    config.activeWallId,
    config.fogEnabled,
    config.fogDensity,
    config.bgPreset,
    config.bgColor,
    rebuildStageScene,
  ]);

  // Live gentle 360° camera sway
  useEffect(() => {
    if (parallaxTimerRef.current) {
      window.clearInterval(parallaxTimerRef.current);
      parallaxTimerRef.current = null;
    }
    if (!config.parallaxAuto) return;
    const cam = cameraRef.current;
    const controls = controlsRef.current;
    if (!cam || !controls) return;
    const baseDist = Math.max(5, cam.position.distanceTo(controls.target));
    const baseY = cam.position.y;
    parallaxTimerRef.current = window.setInterval(() => {
      parallaxPhaseRef.current += 0.032;
      const angle = parallaxBaseAngleRef.current + parallaxPhaseRef.current;
      const radius = Math.sqrt(Math.max(1, baseDist * baseDist - baseY * baseY));
      cam.position.x = Math.sin(angle) * radius;
      cam.position.z = Math.cos(angle) * radius;
      controls.update();
      requestRender();
    }, 33);
    return () => {
      if (parallaxTimerRef.current) {
        window.clearInterval(parallaxTimerRef.current);
        parallaxTimerRef.current = null;
      }
    };
  }, [config.parallaxAuto, requestRender]);

  // Keep wheel zoom & right-click orbit always enabled
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.enabled = true;
    controls.mouseButtons.LEFT =
      tool === 'orbit' || spaceHeldRef.current
        ? THREE.MOUSE.ROTATE
        : (null as unknown as THREE.MOUSE);
  }, [tool]);

  // Layer actions
  const addLayer = (name?: string) => {
    const id = 'layer3d_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
    const nextLayer = createScene3DLayer({
      id,
      name: name || `Capa ${config.layers.length + 1}`,
      depthZ: 0,
    });
    updateConfig((prev) => ({
      ...prev,
      layers: [...prev.layers, nextLayer],
      activeLayerId: id,
    }));
  };

  const duplicateLayer = (layerId: string) => {
    const src = config.layers.find((l) => l.id === layerId);
    if (!src) return;
    const newId = 'layer3d_' + Date.now().toString(36);
    const copyLayer: Scene3DLayer = { ...src, id: newId, name: `${src.name} Copia` };
    const copiedStrokes: Scene3DStroke[] = config.strokes
      .filter((s) => s.layerId === layerId)
      .map((s) => ({
        ...s,
        id: `s_dup_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        layerId: newId,
        points: s.points.map(([x, y, z]) => [x + 0.35, y, z] as Vec3),
      }));
    pushUndoSnapshot(config.strokes);
    updateConfig((prev) => ({
      ...prev,
      layers: [...prev.layers, copyLayer],
      strokes: [...prev.strokes, ...copiedStrokes],
      activeLayerId: newId,
    }));
  };

  const deleteLayer = (layerId: string) => {
    if (config.layers.length <= 1) {
      if (onShowToast) onShowToast('Debe existir al menos una capa');
      return;
    }
    pushUndoSnapshot(config.strokes);
    updateConfig((prev) => {
      const remaining = prev.layers.filter((l) => l.id !== layerId);
      const nextActive = prev.activeLayerId === layerId ? remaining[0].id : prev.activeLayerId;
      return {
        ...prev,
        layers: remaining,
        strokes: prev.strokes.filter((s) => s.layerId !== layerId),
        activeLayerId: nextActive,
      };
    });
  };

  const updateLayer = (layerId: string, patch: Partial<Scene3DLayer>) => {
    updateConfig((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l)),
    }));
  };

  const clearActiveLayerStrokes = () => {
    if (!config.strokes.some((s) => s.layerId === activeLayer.id)) return;
    pushUndoSnapshot(config.strokes);
    updateConfig((prev) => ({
      ...prev,
      strokes: prev.strokes.filter((s) => s.layerId !== activeLayer.id),
    }));
    if (onShowToast) onShowToast(`Trazos de "${activeLayer.name}" borrados`);
  };

  const clearAllStrokes = () => {
    if (config.strokes.length === 0) return;
    pushUndoSnapshot(config.strokes);
    updateConfig((prev) => ({ ...prev, strokes: [] }));
    if (onShowToast) onShowToast('Escenario limpiado');
  };

  const loadDemoScene = () => {
    pushUndoSnapshot(config.strokes);
    updateConfig(() => createParallaxDemoScene3DConfig(), true);
    applyCameraPreset('threeQuarter');
    if (onShowToast) onShowToast('Escena demo 3D libre cargada');
  };

  const handleExportPng = () => {
    setExportMenuOpen(false);
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;
    const prevSym = symAxesGroupRef.current?.visible ?? true;
    const prevCursor = cursorMeshRef.current?.visible ?? false;
    if (symAxesGroupRef.current) symAxesGroupRef.current.visible = false;
    if (cursorMeshRef.current) cursorMeshRef.current.visible = false;
    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');
    if (symAxesGroupRef.current) symAxesGroupRef.current.visible = prevSym;
    if (cursorMeshRef.current) cursorMeshRef.current.visible = prevCursor;
    renderer.render(scene, camera);

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${(title.trim() || 'escenario_3d').replace(/[^a-z0-9_-]/gi, '_')}_render.png`;
    a.click();
    if (onShowToast) onShowToast('Render PNG 3D descargado');
  };

  const handleExportJson = () => {
    setExportMenuOpen(false);
    const blob = new Blob(
      [JSON.stringify({ version: '0.80', type: 'scene3d', name: title, scene3d: config }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title.trim() || 'escenario_3d').replace(/[^a-z0-9_-]/gi, '_')}_3d.json`;
    a.click();
    URL.revokeObjectURL(url);
    if (onShowToast) onShowToast('Escenario 3D JSON exportado');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const rawCfg = parsed.scene3d || parsed;
        if (!Array.isArray(rawCfg.layers) && !Array.isArray(rawCfg.strokes)) {
          if (onShowToast) onShowToast('Archivo JSON 3D no válido');
          return;
        }
        pushUndoSnapshot(config.strokes);
        updateConfig(() => createDefaultScene3DConfig(rawCfg), true);
        if (onShowToast) onShowToast('Escenario 3D importado');
      } catch {
        if (onShowToast) onShowToast('Error al leer el archivo JSON');
      }
    };
    reader.readAsText(file);
  };

  // Sync lighting preset, shadows & Bloom glow (#27, #32)
  useEffect(() => {
    const preset = getLightingPreset3D(config.lightingPreset || 'studio');
    const bloomBoost = config.bloomEnabled ? 1.28 : 1.0;
    if (hemiLightRef.current) {
      hemiLightRef.current.color.set(preset.ambientColor);
      hemiLightRef.current.intensity = preset.ambientIntensity * (config.bloomEnabled ? 1.12 : 1.0);
    }
    if (keyLightRef.current) {
      keyLightRef.current.color.set(preset.keyColor);
      keyLightRef.current.intensity = preset.keyIntensity * bloomBoost;
      keyLightRef.current.position.set(...preset.keyPos);
      keyLightRef.current.castShadow = Boolean(config.shadowsEnabled ?? true);
    }
    if (rimLightRef.current) {
      rimLightRef.current.color.set(preset.fillColor);
      rimLightRef.current.intensity = preset.fillIntensity * (config.bloomEnabled ? 1.6 : 1.0);
    }
    if (pointLightRef.current) {
      pointLightRef.current.color.set(preset.pointColor);
      pointLightRef.current.intensity = preset.pointIntensity * (config.bloomEnabled ? 1.8 : 1.0);
      pointLightRef.current.position.set(...preset.pointPos);
    }
    if (rendererRef.current) {
      rendererRef.current.toneMappingExposure = config.bloomEnabled ? 1.24 : 1.08;
      rendererRef.current.shadowMap.enabled = !softGlRef.current && Boolean(config.shadowsEnabled ?? true);
    }
    if (strokesGroupRef.current) {
      strokesGroupRef.current.traverse((child) => {
        const mesh = child as THREE.Mesh;
        const m = mesh.material;
        if (m instanceof THREE.MeshStandardMaterial && m.emissive && m.emissiveIntensity > 0) {
          m.emissiveIntensity = config.bloomEnabled ? 1.85 : 0.95;
        }
      });
    }
    requestRender();
  }, [config.lightingPreset, config.shadowsEnabled, config.bloomEnabled, config.strokes, requestRender]);

  // Sync 3D primitives (#29)
  useEffect(() => {
    const group = primitivesGroupRef.current;
    if (!group) return;
    while (group.children.length > 0) {
      const child = group.children.pop()!;
      disposeObject3D(child);
    }
    for (const p of config.primitives || []) {
      if (!p.visible) continue;
      group.add(buildPrimitiveMesh(p));
    }
    requestRender();
  }, [config.primitives, requestRender]);

  // Clean up camera keyframe playback timer
  useEffect(() => {
    if (!camKfPlaying) {
      if (camKfTimerRef.current) {
        window.clearInterval(camKfTimerRef.current);
        camKfTimerRef.current = null;
      }
      return;
    }
    const kfs = config.cameraKeyframes || [];
    if (kfs.length < 2) {
      setCamKfPlaying(false);
      return;
    }
    const maxT = Math.max(...kfs.map((k) => k.timeSec));
    const start = performance.now();
    camKfTimerRef.current = window.setInterval(() => {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return;
      const elapsed = ((performance.now() - start) / 1000) % Math.max(0.5, maxT);
      const pose = evaluateCamera3DAtTime(kfs, elapsed);
      if (pose) {
        cam.position.set(...pose.position);
        ctrl.target.set(...pose.target);
        ctrl.update();
        requestRender();
      }
    }, 33);
    return () => {
      if (camKfTimerRef.current) {
        window.clearInterval(camKfTimerRef.current);
        camKfTimerRef.current = null;
      }
    };
  }, [camKfPlaying, config.cameraKeyframes, requestRender]);

  const buildExportGroup = () => {
    const exportRoot = new THREE.Group();
    if (strokesGroupRef.current) exportRoot.add(strokesGroupRef.current.clone(true));
    if (primitivesGroupRef.current) exportRoot.add(primitivesGroupRef.current.clone(true));
    if (importedGroupRef.current) exportRoot.add(importedGroupRef.current.clone(true));
    return exportRoot;
  };

  // #26 Export .OBJ
  const handleExportOBJ = () => {
    setExportMenuOpen(false);
    const objStr = exportObject3DToOBJString(buildExportGroup());
    const blob = new Blob([objStr], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title.trim() || 'escenario_3d').replace(/[^a-z0-9_-]/gi, '_')}.obj`;
    a.click();
    URL.revokeObjectURL(url);
    if (onShowToast) onShowToast('Modelo .OBJ exportado');
  };

  // #26 Export .STL
  const handleExportSTL = () => {
    setExportMenuOpen(false);
    const exporter = new STLExporter();
    const res = exporter.parse(buildExportGroup(), { binary: true });
    const raw = res as unknown as DataView | ArrayBuffer;
    const srcView =
      raw instanceof DataView
        ? new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength)
        : new Uint8Array(raw);
    const bytes = new Uint8Array(srcView.byteLength);
    bytes.set(srcView);
    const blob = new Blob([bytes], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title.trim() || 'escenario_3d').replace(/[^a-z0-9_-]/gi, '_')}.stl`;
    a.click();
    URL.revokeObjectURL(url);
    if (onShowToast) onShowToast('Modelo .STL exportado');
  };

  // #26 Export .GLB
  const handleExportGLB = () => {
    setExportMenuOpen(false);
    const exporter = new GLTFExporter();
    exporter.parse(
      buildExportGroup(),
      (result) => {
        const blob =
          result instanceof ArrayBuffer
            ? new Blob([result], { type: 'model/gltf-binary' })
            : new Blob([JSON.stringify(result)], { type: 'model/gltf+json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(title.trim() || 'escenario_3d').replace(/[^a-z0-9_-]/gi, '_')}.${
          result instanceof ArrayBuffer ? 'glb' : 'gltf'
        }`;
        a.click();
        URL.revokeObjectURL(url);
        if (onShowToast) onShowToast('Modelo .GLB exportado');
      },
      () => {
        if (onShowToast) onShowToast('No se pudo exportar GLB');
      },
      { binary: true }
    );
  };

  // #25 Import external .OBJ / .GLB
  const handleImport3DModel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !importedGroupRef.current) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (ext === 'obj') {
      const reader = new FileReader();
      reader.onload = () => {
        const grp = parseSimpleOBJToGroup(String(reader.result || ''), color);
        if (grp.children.length > 0 && importedGroupRef.current) {
          importedGroupRef.current.add(grp);
          setImportedCount((c) => c + 1);
          requestRender();
          if (onShowToast) onShowToast(`Modelo ${file.name} importado`);
        } else if (onShowToast) {
          onShowToast('Archivo OBJ vacío o inválido');
        }
      };
      reader.readAsText(file);
    } else if (ext === 'glb' || ext === 'gltf') {
      const reader = new FileReader();
      reader.onload = () => {
        const loader = new GLTFLoader();
        loader.parse(
          reader.result as ArrayBuffer,
          '',
          (gltf) => {
            if (importedGroupRef.current) {
              const root = gltf.scene;
              const box = new THREE.Box3().setFromObject(root);
              const size = new THREE.Vector3();
              const center = new THREE.Vector3();
              box.getSize(size);
              box.getCenter(center);
              const maxD = Math.max(size.x, size.y, size.z, 0.001);
              const sc = 4.0 / maxD;
              root.scale.setScalar(sc);
              root.position.set(-center.x * sc, -center.y * sc, -center.z * sc);
              importedGroupRef.current.add(root);
              setImportedCount((c) => c + 1);
              requestRender();
              if (onShowToast) onShowToast(`Modelo ${file.name} importado`);
            }
          },
          () => {
            if (onShowToast) onShowToast('Error al leer modelo GLB/GLTF');
          }
        );
      };
      reader.readAsArrayBuffer(file);
    }
  };

  const addPrimitive3D = (kind: Primitive3DKind) => {
    updateConfig((prev) => ({
      ...prev,
      primitives: [
        ...(prev.primitives || []),
        createScene3DPrimitive(
          kind,
          (prev.primitives || []).length,
          color,
          prev.activeMaterialMode || 'standard'
        ),
      ],
    }));
  };

  const recordCameraKeyframe = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    updateConfig((prev) => {
      const list = prev.cameraKeyframes || [];
      const nextTime = list.length === 0 ? 0 : Math.max(...list.map((k) => k.timeSec)) + 2;
      const kf: CameraKeyframe3D = {
        id: 'ckf_' + Date.now(),
        timeSec: nextTime,
        position: [
          Math.round(cam.position.x * 100) / 100,
          Math.round(cam.position.y * 100) / 100,
          Math.round(cam.position.z * 100) / 100,
        ],
        target: [
          Math.round(ctrl.target.x * 100) / 100,
          Math.round(ctrl.target.y * 100) / 100,
          Math.round(ctrl.target.z * 100) / 100,
        ],
      };
      return { ...prev, cameraKeyframes: [...list, kf] };
    });
    if (onShowToast) onShowToast('Keyframe de cámara 3D guardado');
  };

  const handleBack = () => {
    let thumb: string | null = project.thumbnail;
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (renderer && scene && camera) {
      try {
        renderer.render(scene, camera);
        thumb = renderer.domElement.toDataURL('image/png', 0.85);
      } catch {
        // Ignore
      }
    }
    persistProject(configRef.current, title, true);
    onReturnToGallery(thumb);
  };

  const activeWall = useMemo(
    () => config.walls.find((w) => w.id === config.activeWallId) || config.walls[0] || null,
    [config.walls, config.activeWallId]
  );

  const addWall = (preset: 'front' | 'side' | 'floor' = 'front') => {
    const cam = cameraRef.current;
    const controls = controlsRef.current;
    const basePos: Vec3 = controls
      ? [
          Math.round(controls.target.x * 10) / 10,
          Math.max(-1.0, Math.round((controls.target.y + 0.8) * 10) / 10),
          Math.round(controls.target.z * 10) / 10,
        ]
      : [0, 0.8, 0];
    if (preset === 'floor') basePos[1] = FLOOR_Y + 0.06;
    const rotY =
      preset === 'side'
        ? 90
        : preset === 'front' && cam
          ? Math.round((Math.atan2(cam.position.x - basePos[0], cam.position.z - basePos[2]) * 180) / Math.PI / 5) * 5
          : 0;
    const rotX = preset === 'floor' ? -90 : 0;
    const colors = ['#38bdf8', '#a78bfa', '#f472b6', '#34d399', '#fbbf24'];
    const newWall = createScene3DWall({
      name: `Pared ${config.walls.length + 1}`,
      pos: basePos,
      rotX,
      rotY,
      color: colors[config.walls.length % colors.length],
    });
    updateConfig(
      (prev) => ({
        ...prev,
        walls: [...prev.walls, newWall],
        activeWallId: newWall.id,
        drawMode: 'wall',
      }),
      true
    );
    if (onShowToast) onShowToast(`${newWall.name} añadida — arrástrala para moverla`);
  };

  const updateActiveWall = (patch: Partial<Scene3DWall>) => {
    if (!activeWall) return;
    updateConfig((prev) => ({
      ...prev,
      walls: prev.walls.map((w) => (w.id === activeWall.id ? { ...w, ...patch } : w)),
    }));
  };

  const removeWall = (wallId: string) => {
    updateConfig((prev) => {
      const next = prev.walls.filter((w) => w.id !== wallId);
      const nextActive = prev.activeWallId === wallId ? next[0]?.id ?? null : prev.activeWallId;
      return {
        ...prev,
        walls: next,
        activeWallId: nextActive,
        drawMode: nextActive ? prev.drawMode : 'free',
      };
    }, true);
  };

  const moveCameraStep = (forwardAmt: number, rightAmt: number, upAmt: number) => {
    const cam = cameraRef.current;
    const controls = controlsRef.current;
    if (!cam || !controls) return;
    const fwd = new THREE.Vector3();
    cam.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
    fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const move = new THREE.Vector3()
      .addScaledVector(fwd, forwardAmt)
      .addScaledVector(right, rightAmt);
    move.y += upAmt;
    const limit = (config.worldSize || 44) * 0.52;
    const nx = Math.max(-limit, Math.min(limit, controls.target.x + move.x));
    const ny = Math.max(-2.1, Math.min(18, controls.target.y + move.y));
    const nz = Math.max(-limit, Math.min(limit, controls.target.z + move.z));
    const dx = nx - controls.target.x;
    const dy = ny - controls.target.y;
    const dz = nz - controls.target.z;
    controls.target.set(nx, ny, nz);
    cam.position.x += dx;
    cam.position.y += dy;
    cam.position.z += dz;
    controls.update();
    requestRender();
  };

  const handleSelectBrush3D = (brushId: Scene3DBrushId) => {
    setActiveBrush(brushId);
    activeBrushRef.current = brushId;
    const toolMatch: Scene3DTool =
      brushId === 'tube'
        ? 'tube'
        : brushId === 'spiral'
          ? 'spiral'
          : brushId === 'sparkles'
            ? 'sparkles'
            : 'brush';
    setTool(toolMatch);
    updateConfig((prev) => ({ ...prev, activeBrushStyle: brushId }));
  };

  const getBrushIcon = (id: Scene3DBrushId): React.ReactNode => {
    switch (id) {
      case 'ribbon': return <Paintbrush className="h-3.5 w-3.5" />;
      case 'calligraphy': return <Feather className="h-3.5 w-3.5" />;
      case 'wave': return <Activity className="h-3.5 w-3.5" />;
      case 'double_ribbon': return <Copy className="h-3.5 w-3.5" />;
      case 'zigzag': return <Zap className="h-3.5 w-3.5" />;
      case 'twisted_ribbon': return <RefreshCw className="h-3.5 w-3.5" />;
      case 'scallop_ribbon': return <Ribbon className="h-3.5 w-3.5" />;
      case 'brush_ribbon': return <PanelTop className="h-3.5 w-3.5" />;
      case 'tube': return <Cylinder className="h-3.5 w-3.5" />;
      case 'spiral': return <Waves className="h-3.5 w-3.5" />;
      case 'dna': return <Dna className="h-3.5 w-3.5" />;
      case 'square_tube': return <Box className="h-3.5 w-3.5" />;
      case 'triangle_tube': return <Triangle className="h-3.5 w-3.5" />;
      case 'star_tube': return <Star className="h-3.5 w-3.5" />;
      case 'hex_tube': return <Hexagon className="h-3.5 w-3.5" />;
      case 'fluted_tube': return <SlidersHorizontal className="h-3.5 w-3.5 rotate-90" />;
      case 'beads': return <Circle className="h-3.5 w-3.5" />;
      case 'cubes': return <Square className="h-3.5 w-3.5" />;
      case 'links': return <Link2 className="h-3.5 w-3.5" />;
      case 'rings': return <Orbit className="h-3.5 w-3.5" />;
      case 'spikes': return <Triangle className="h-3.5 w-3.5 rotate-180" />;
      case 'gems': return <Gem className="h-3.5 w-3.5" />;
      case 'arrows_3d': return <Navigation className="h-3.5 w-3.5" />;
      case 'canvas_swatches': return <Layers className="h-3.5 w-3.5" />;
      case 'sparkles': return <Sparkles className="h-3.5 w-3.5" />;
      case 'spray': return <Cloud className="h-3.5 w-3.5" />;
      case 'braid': return <Waves className="h-3.5 w-3.5 rotate-90" />;
      case 'dashed': return <MoreHorizontal className="h-3.5 w-3.5" />;
      case 'leaves': return <Leaf className="h-3.5 w-3.5" />;
      case 'petals': return <Flower2 className="h-3.5 w-3.5" />;
      case 'splatter_3d': return <Droplets className="h-3.5 w-3.5" />;
      case 'mist_3d': return <Cloud className="h-3.5 w-3.5 opacity-70 scale-110" />;
      case 'pleated_ribbon': return <Activity className="h-3.5 w-3.5 rotate-180" />;
      case 'twist_cord': return <Waves className="h-3.5 w-3.5 opacity-90" />;
      case 'lantern_beads': return <Box className="h-3.5 w-3.5 rounded-sm" />;
      case 'embers_3d': return <Zap className="h-3.5 w-3.5 text-amber-300" />;
    }
  };

  const handleSelectTool = (nextTool: Scene3DTool) => {
    setTool(nextTool);
    if (nextTool === 'brush' && ['tube', 'spiral', 'sparkles'].includes(activeBrushRef.current)) {
      setActiveBrush('ribbon');
      activeBrushRef.current = 'ribbon';
      updateConfig((prev) => ({ ...prev, activeBrushStyle: 'ribbon' }));
    } else if (nextTool === 'tube') {
      setActiveBrush('tube');
      activeBrushRef.current = 'tube';
      updateConfig((prev) => ({ ...prev, activeBrushStyle: 'tube' }));
    } else if (nextTool === 'spiral') {
      setActiveBrush('spiral');
      activeBrushRef.current = 'spiral';
      updateConfig((prev) => ({ ...prev, activeBrushStyle: 'spiral' }));
    } else if (nextTool === 'sparkles') {
      setActiveBrush('sparkles');
      activeBrushRef.current = 'sparkles';
      updateConfig((prev) => ({ ...prev, activeBrushStyle: 'sparkles' }));
    } else if (nextTool === 'wall') {
      if (config.walls.length === 0) {
        addWall('front');
      }
      setInspectorTab('wall');
      if (!isMobileUI) setInspectorOpen(true);
    }
  };

  const activeBrushMeta = getScene3DBrushById(activeBrush);
  const filteredBrushes3D =
    brushCategory === 'all'
      ? SCENE_3D_BRUSHES
      : SCENE_3D_BRUSHES.filter((b) => b.category === brushCategory);

  const toolsList: { id: Scene3DTool; label: string; icon: React.ReactNode }[] = [
    { id: 'brush', label: 'Cinta 3D', icon: <Paintbrush className="h-4 w-4" /> },
    { id: 'tube', label: 'Tubo 3D', icon: <Sparkles className="h-4 w-4" /> },
    { id: 'spiral', label: 'Espiral 3D', icon: <Waves className="h-4 w-4" /> },
    { id: 'sparkles', label: 'Chispas', icon: <Star className="h-4 w-4" /> },
    { id: 'line', label: 'Línea', icon: <Minus className="h-4 w-4" /> },
    { id: 'rect', label: 'Rect.', icon: <Square className="h-4 w-4" /> },
    { id: 'circle', label: 'Aro', icon: <Circle className="h-4 w-4" /> },
    { id: 'wall', label: 'Pared (movible)', icon: <PanelTop className="h-4 w-4" /> },
    { id: 'eraser', label: 'Borrador', icon: <Eraser className="h-4 w-4" /> },
    { id: 'eyedropper', label: 'Gotero', icon: <Pipette className="h-4 w-4" /> },
    { id: 'orbit', label: 'Orbitar', icon: <Orbit className="h-4 w-4" /> },
  ];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--studio-bg)] text-[var(--studio-text)]">
      <input
        ref={fileImportRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportJson}
      />

      {/* Top Studio Header */}
      <header className="relative z-40 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--studio-border)] bg-[var(--studio-panel)] px-2.5 sm:px-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            data-testid="btn-3d-back"
            onClick={handleBack}
            className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 text-xs font-bold hover:bg-[var(--studio-hover)]"
            title="Volver a la galería"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {!isMobileUI && <span className="hidden sm:inline">Galería</span>}
          </button>

          <span className="flex shrink-0 items-center gap-1 rounded-lg border border-violet-400/40 bg-violet-500/15 px-2 py-1 text-[10px] font-bold text-violet-300">
            <Box className="h-3 w-3" />
            3D
          </span>

          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              persistProject(configRef.current, e.target.value);
            }}
            className="hidden sm:block w-28 md:w-44 truncate rounded-md bg-transparent px-1.5 py-1 text-xs font-bold outline-none focus:bg-[var(--studio-surface)]"
            aria-label="Título del escenario 3D"
          />
        </div>

        {/* Center All-Sides 360° Camera Presets (Desktop) */}
        {!isMobileUI && (
          <div className="hidden lg:flex items-center gap-0.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-1">
            {SCENE_3D_CAMERA_PRESETS.slice(0, 6).map((cam) => (
              <button
                key={cam.id}
                type="button"
                data-testid={`btn-3d-cam-${cam.id}`}
                onClick={() => applyCameraPreset(cam.id)}
                className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                  config.cameraPreset === cam.id
                    ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                    : 'text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>
        )}

        {/* Right Actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoCount === 0}
            title="Deshacer (Ctrl+Z)"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-text)] disabled:opacity-35 hover:bg-[var(--studio-hover)]"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoCount === 0}
            title="Rehacer (Ctrl+Shift+Z)"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-text)] disabled:opacity-35 hover:bg-[var(--studio-hover)]"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          {!isMobileUI && (
            <button
              type="button"
              data-testid="btn-3d-depth-follow"
              onClick={() =>
                updateConfig((prev) => ({ ...prev, planeDepthFollow: !prev.planeDepthFollow }))
              }
              title="Al acercarte dibujas más lejos; al alejarte dibujas más cerca"
              className={`hidden sm:flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition ${
                config.planeDepthFollow
                  ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
              }`}
            >
              <span>Zoom↔Alcance</span>
            </button>
          )}

          {!isMobileUI && (
            <button
              type="button"
              data-testid="btn-3d-parallax"
              onClick={() => updateConfig((prev) => ({ ...prev, parallaxAuto: !prev.parallaxAuto }))}
              title="Giro 360° automático del escenario"
              className={`hidden sm:flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition ${
                config.parallaxAuto
                  ? 'border-violet-400 bg-violet-500/25 text-violet-200'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
              }`}
            >
              {config.parallaxAuto ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span className="hidden lg:inline">Tour 360°</span>
            </button>
          )}

          <div className="relative">
            <button
              type="button"
              data-testid="btn-3d-export-menu"
              onClick={() => setExportMenuOpen((v) => !v)}
              className="flex h-8 items-center gap-1 rounded-lg bg-[var(--studio-accent)] px-2.5 text-[11px] font-bold text-[var(--studio-accent-fg)] hover:brightness-110"
            >
              <Download className="h-3.5 w-3.5" />
              {!isMobileUI && <span className="hidden sm:inline">Exportar</span>}
            </button>
            {exportMenuOpen && (
              <>
                {createPortal(
                  <div className="fixed inset-0 z-30" onClick={() => setExportMenuOpen(false)} />,
                  document.body
                )}
                <div className="absolute right-0 top-10 z-50 flex w-48 flex-col gap-1 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-1.5 shadow-2xl">
                  <button
                    type="button"
                    onClick={handleExportPng}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-[var(--studio-hover)]"
                  >
                    <Download className="h-3.5 w-3.5 text-sky-400" />
                    Render PNG 3D
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-[var(--studio-hover)]"
                  >
                    <Box className="h-3.5 w-3.5 text-violet-400" />
                    Exportar escena JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      fileImportRef.current?.click();
                    }}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-[var(--studio-hover)]"
                  >
                    <Upload className="h-3.5 w-3.5 text-emerald-400" />
                    Importar JSON 3D
                  </button>
                  <div className="my-0.5 h-px bg-[var(--studio-border)]" />
                  <button
                    type="button"
                    data-testid="btn-3d-export-glb"
                    onClick={handleExportGLB}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-[var(--studio-hover)]"
                  >
                    <Box className="h-3.5 w-3.5 text-cyan-400" />
                    Exportar .GLB
                  </button>
                  <button
                    type="button"
                    data-testid="btn-3d-export-obj"
                    onClick={handleExportOBJ}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-[var(--studio-hover)]"
                  >
                    <Box className="h-3.5 w-3.5 text-amber-400" />
                    Exportar .OBJ
                  </button>
                  <button
                    type="button"
                    data-testid="btn-3d-export-stl"
                    onClick={handleExportSTL}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-[var(--studio-hover)]"
                  >
                    <Box className="h-3.5 w-3.5 text-pink-400" />
                    Exportar .STL (3D Print)
                  </button>
                  <button
                    type="button"
                    data-testid="btn-3d-import-model"
                    onClick={() => {
                      setExportMenuOpen(false);
                      modelImportRef.current?.click();
                    }}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-[var(--studio-hover)]"
                  >
                    <Upload className="h-3.5 w-3.5 text-emerald-400" />
                    Importar .OBJ / .GLB
                  </button>
                </div>
              </>
            )}
          </div>
          <input
            ref={modelImportRef}
            type="file"
            accept=".obj,.glb,.gltf"
            className="hidden"
            onChange={handleImport3DModel}
          />

          <button
            type="button"
            data-testid="btn-3d-inspector-toggle"
            onClick={() => setInspectorOpen((v) => !v)}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
              inspectorOpen
                ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/20 text-[var(--studio-accent)]'
                : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
            }`}
            title="Mostrar/ocultar panel de opciones"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Left Tool Rail */}
        {!isMobileUI && (
          <aside className="flex w-12 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-[var(--studio-border)] bg-[var(--studio-panel)] py-2">
            {toolsList.map((t) => (
              <button
                key={t.id}
                type="button"
                data-testid={`btn-3d-tool-${t.id}`}
                onClick={() => handleSelectTool(t.id)}
                title={t.label}
                className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
                  tool === t.id
                    ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] shadow-md'
                    : 'text-[var(--studio-muted)] hover:bg-[var(--studio-hover)] hover:text-[var(--studio-text)]'
                }`}
              >
                {t.icon}
              </button>
            ))}

            <div className="my-1 h-px w-6 bg-[var(--studio-border)]" />

            <button
              type="button"
              data-testid="btn-3d-sym-x"
              onClick={() => updateConfig((prev) => ({ ...prev, symmetryX: !prev.symmetryX }))}
              title="Simetría horizontal (X)"
              className={`flex h-8 w-8 items-center justify-center rounded-xl border transition ${
                config.symmetryX
                  ? 'border-pink-400 bg-pink-500/20 text-pink-300'
                  : 'border-transparent text-[var(--studio-muted)] hover:bg-[var(--studio-hover)]'
              }`}
            >
              <FlipHorizontal2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              data-testid="btn-3d-sym-y"
              onClick={() => updateConfig((prev) => ({ ...prev, symmetryY: !prev.symmetryY }))}
              title="Simetría vertical (Y)"
              className={`flex h-8 w-8 items-center justify-center rounded-xl border transition ${
                config.symmetryY
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                  : 'border-transparent text-[var(--studio-muted)] hover:bg-[var(--studio-hover)]'
              }`}
            >
              <FlipVertical2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              data-testid="btn-3d-sym-z"
              onClick={() => updateConfig((prev) => ({ ...prev, symmetryZ: !prev.symmetryZ }))}
              title="Simetría profundidad (Z: frente y atrás)"
              className={`flex h-8 w-8 items-center justify-center rounded-xl border font-mono text-[10px] font-bold transition ${
                config.symmetryZ
                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                  : 'border-transparent text-[var(--studio-muted)] hover:bg-[var(--studio-hover)]'
              }`}
            >
              Z
            </button>

            <button
              type="button"
              data-testid="btn-3d-sym-radial"
              onClick={() =>
                updateConfig((prev) => {
                  const cur = prev.radialSymmetry ?? 1;
                  const idx = SCENE_3D_RADIAL_OPTIONS.indexOf(cur);
                  const next = SCENE_3D_RADIAL_OPTIONS[(idx + 1) % SCENE_3D_RADIAL_OPTIONS.length];
                  return { ...prev, radialSymmetry: next };
                })
              }
              title="Simetría radial 360° (pinta todos los lados a la vez)"
              className={`flex h-8 w-8 items-center justify-center rounded-xl border font-mono text-[9px] font-bold transition ${
                (config.radialSymmetry ?? 1) > 1
                  ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                  : 'border-transparent text-[var(--studio-muted)] hover:bg-[var(--studio-hover)]'
              }`}
            >
              {(config.radialSymmetry ?? 1) > 1 ? `${config.radialSymmetry}×` : '360°'}
            </button>

            <button
              type="button"
              onClick={() => applyCameraPreset('threeQuarter')}
              title="Restablecer vista 3/4"
              className="mt-auto flex h-8 w-8 items-center justify-center rounded-xl text-[var(--studio-muted)] hover:bg-[var(--studio-hover)] hover:text-[var(--studio-text)]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <label
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-white/40 shadow"
              style={{ backgroundColor: color }}
              title="Color de trazo"
            >
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="sr-only"
              />
            </label>
          </aside>
        )}

        {/* Open 3D Stage Viewport */}
        <main className="relative flex-1 overflow-hidden">
          {webglError ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center">
              <Box className="h-10 w-10 text-violet-400" />
              <p className="text-sm font-bold">{webglError}</p>
            </div>
          ) : (
            <div
              ref={mountRef}
              data-testid="viewport-3d-canvas-host"
              className="h-full w-full select-none"
              style={{
                cursor:
                  tool === 'orbit'
                    ? 'grab'
                    : tool === 'wall'
                      ? 'move'
                      : 'crosshair',
              }}
            />
          )}

          {/* Minimal top-left HUD readout (no backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)]/92 px-2.5 py-1 text-[10px] font-semibold">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                config.drawMode === 'wall'
                  ? 'bg-violet-400'
                  : config.drawMode === 'floor'
                    ? 'bg-amber-400'
                    : config.drawMode === 'surface'
                      ? 'bg-emerald-400'
                      : config.drawMode === 'sphere'
                        ? 'bg-cyan-400'
                        : 'bg-sky-400'
              }`}
            />
            <span>
              {config.drawMode === 'wall'
                ? `Pared: ${activeWall?.name || '—'}`
                : config.drawMode === 'floor'
                  ? 'Suelo'
                  : config.drawMode === 'surface'
                    ? 'Superficie 3D'
                    : config.drawMode === 'sphere'
                      ? 'Esfera 360°'
                      : 'Espacio libre'}
            </span>
            {(config.radialSymmetry ?? 1) > 1 && (
              <>
                <span className="text-[var(--studio-muted)]">·</span>
                <span className="font-mono text-sky-300">{config.radialSymmetry}× 360°</span>
              </>
            )}
            <span className="text-[var(--studio-muted)]">·</span>
            <span className="font-mono text-sky-300">
              Alcance: {config.drawDistance.toFixed(1)}
            </span>
            <span className="text-[var(--studio-muted)]">·</span>
            <span className="font-mono text-[var(--studio-muted)]">
              Cám: {cameraDistHud.toFixed(1)}
            </span>
            {config.rainbowMode && (
              <span className="rounded bg-gradient-to-r from-pink-500/30 via-amber-400/30 to-sky-400/30 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                Arcoíris
              </span>
            )}
            {config.planeDepthFollow && (
              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sky-300">
                {config.planeDepthInverted ? 'Acercar→Lejos' : 'Acercar→Cerca'}
              </span>
            )}
          </div>

          {/* Floating quick move pad (Desktop bottom left) */}
          {!isMobileUI && (
            <div className="absolute bottom-11 left-3 flex items-center gap-1 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)]/92 p-1 text-[10px] font-bold shadow-lg">
              <div className="grid grid-cols-3 gap-0.5">
                <span />
                <button
                  type="button"
                  data-testid="btn-3d-move-fwd"
                  onClick={() => moveCameraStep(2.5, 0, 0)}
                  title="Avanzar (W / ↑)"
                  className="flex h-6 w-6 items-center justify-center rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-hover)]"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => moveCameraStep(0, 0, 1.8)}
                  title="Subir (E)"
                  className="flex h-6 w-6 items-center justify-center rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[9px] hover:bg-[var(--studio-hover)]"
                >
                  +Y
                </button>
                <button
                  type="button"
                  onClick={() => moveCameraStep(0, -2.5, 0)}
                  title="Izquierda (A / ←)"
                  className="flex h-6 w-6 items-center justify-center rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-hover)]"
                >
                  <ArrowLeft className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => moveCameraStep(-2.5, 0, 0)}
                  title="Retroceder (S / ↓)"
                  className="flex h-6 w-6 items-center justify-center rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-hover)]"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => moveCameraStep(0, 2.5, 0)}
                  title="Derecha (D / →)"
                  className="flex h-6 w-6 items-center justify-center rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-hover)]"
                >
                  <ArrowRight className="h-3 w-3" />
                </button>
                <span />
                <button
                  type="button"
                  onClick={() => applyCameraPreset('threeQuarter')}
                  title="Volver al centro"
                  className="flex h-6 w-6 items-center justify-center rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] text-sky-300 hover:bg-[var(--studio-hover)]"
                >
                  <Move className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => moveCameraStep(0, 0, -1.8)}
                  title="Bajar (Q)"
                  className="flex h-6 w-6 items-center justify-center rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[9px] hover:bg-[var(--studio-hover)]"
                >
                  −Y
                </button>
              </div>
            </div>
          )}

          {/* Floating quick reach / mode pill (Desktop bottom right) */}
          {!isMobileUI && (
            <div className="absolute bottom-11 right-3 flex items-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)]/92 px-2 py-1.5 text-[10px] font-bold shadow-lg">
              <button
                type="button"
                onClick={() =>
                  updateConfig((prev) => ({
                    ...prev,
                    drawDistance: clampDrawDistance(prev.drawDistance - 1.5),
                  }))
                }
                className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 hover:bg-[var(--studio-hover)]"
                title="Dibujar más cerca"
              >
                − Cerca
              </button>
              <span className="w-16 text-center font-mono text-sky-300">
                {config.drawDistance.toFixed(1)} m
              </span>
              <button
                type="button"
                onClick={() =>
                  updateConfig((prev) => ({
                    ...prev,
                    drawDistance: clampDrawDistance(prev.drawDistance + 1.5),
                  }))
                }
                className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2 py-1 hover:bg-[var(--studio-hover)]"
                title="Dibujar más lejos"
              >
                + Lejos
              </button>
            </div>
          )}

          {/* Subtle bottom gesture hint */}
          {!isMobileUI && (
            <div className="hidden sm:block pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-[var(--studio-border)] bg-[var(--studio-panel)]/90 px-3 py-1 text-[10px] text-[var(--studio-muted)] whitespace-nowrap">
              {tool === 'wall'
                ? 'Arrastra la pared para moverla · WASD/QE: recorrer escenario · Clic derecho: orbitar'
                : `WASD/Flechas/QE: moverte · Clic derecho o Espacio: orbitar · Rueda: zoom${config.planeDepthFollow ? ' y alcance' : ''}`}
            </div>
          )}
        </main>

        {/* Right Tabbed Inspector Drawer */}
        {inspectorOpen && (
          <aside
            data-testid="panel-3d-inspector"
            className={`z-30 flex flex-col border-l border-[var(--studio-border)] bg-[var(--studio-panel)] ${
              isMobileUI
                ? 'absolute inset-y-0 right-0 w-72 shadow-2xl'
                : 'max-md:absolute max-md:inset-y-0 max-md:right-0 max-md:shadow-2xl w-72 shrink-0'
            }`}
          >
            <div className="flex items-center gap-0.5 border-b border-[var(--studio-border)] p-1.5">
              {(
                [
                  { id: 'brush', label: 'Pincel', icon: <Paintbrush className="h-3 w-3" /> },
                  { id: 'wall', label: 'Pared', icon: <PanelTop className="h-3 w-3" /> },
                  { id: 'layers', label: 'Capas', icon: <Layers className="h-3 w-3" /> },
                  { id: 'scene', label: 'Escena', icon: <Sun className="h-3 w-3" /> },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`tab-3d-${tab.id}`}
                  onClick={() => setInspectorTab(tab.id)}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-bold transition ${
                    inspectorTab === tab.id
                      ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                      : 'text-[var(--studio-muted)] hover:bg-[var(--studio-hover)] hover:text-[var(--studio-text)]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setInspectorOpen(false)}
                aria-label="Cerrar panel"
                className={`${isMobileUI ? '' : 'md:hidden'} rounded-lg p-1.5 text-[var(--studio-muted)] hover:text-[var(--studio-text)]`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {inspectorTab === 'brush' && (
                <div className="flex flex-col gap-3.5">
                  {/* 36-Brush 3D Catalog */}
                  <div className="flex flex-col gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[11px] font-bold">
                        <Paintbrush className="h-3.5 w-3.5 text-sky-400" />
                        Pinceles 3D
                      </span>
                      <span
                        data-testid="badge-3d-brush-count"
                        className="rounded-md border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sky-300"
                      >
                        {SCENE_3D_BRUSHES.length} pinceles
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {SCENE_3D_BRUSH_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          data-testid={`filter-3d-brush-${cat.id}`}
                          onClick={() => setBrushCategory(cat.id)}
                          className={`rounded-md px-1.5 py-1 text-[9px] font-bold transition ${
                            brushCategory === cat.id
                              ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                              : 'border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    <div
                      data-testid="grid-3d-brushes"
                      className="grid max-h-56 grid-cols-2 gap-1 overflow-y-auto pr-0.5"
                    >
                      {filteredBrushes3D.map((b) => {
                        const isActive =
                          activeBrush === b.id &&
                          ['brush', 'tube', 'spiral', 'sparkles'].includes(tool);
                        return (
                          <button
                            key={b.id}
                            type="button"
                            data-testid={`btn-3d-brush-${b.id}`}
                            onClick={() => handleSelectBrush3D(b.id)}
                            title={b.description}
                            className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[10px] font-semibold transition ${
                              isActive
                                ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/20 text-[var(--studio-accent)] shadow-sm'
                                : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-text)] hover:bg-[var(--studio-hover)]'
                            }`}
                          >
                            <span className="shrink-0 opacity-90">{getBrushIcon(b.id)}</span>
                            <span className="min-w-0 truncate">{b.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="rounded-lg border border-[var(--studio-border)]/70 bg-[var(--studio-surface)]/60 px-2 py-1 text-[9px] text-[var(--studio-muted)]">
                      <span className="font-bold text-[var(--studio-text)]">{activeBrushMeta.name}:</span>{' '}
                      {activeBrushMeta.description}
                    </div>
                  </div>

                  {/* All-Sides 360° Draw Surface Mode */}
                  <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-1.5">
                    <div className="grid grid-cols-5 gap-1">
                      {(
                        [
                          { id: 'free', label: 'Aire', cls: 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]' },
                          { id: 'surface', label: 'Superf.', cls: 'bg-emerald-500 text-slate-950' },
                          { id: 'sphere', label: '360°', cls: 'bg-cyan-400 text-slate-950' },
                          { id: 'floor', label: 'Suelo', cls: 'bg-amber-400 text-slate-950' },
                          { id: 'wall', label: 'Pared', cls: 'bg-violet-500 text-white' },
                        ] as { id: Scene3DDrawMode; label: string; cls: string }[]
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          data-testid={`btn-3d-mode-${m.id}`}
                          onClick={() => {
                            if (m.id === 'wall' && config.walls.length === 0) addWall('front');
                            else updateConfig((prev) => ({ ...prev, drawMode: m.id }));
                          }}
                          className={`rounded-lg py-1.5 text-[9px] font-bold transition ${
                            config.drawMode === m.id
                              ? m.cls
                              : 'text-[var(--studio-muted)] hover:bg-[var(--studio-hover)] hover:text-[var(--studio-text)]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                    {/* 360° Radial Symmetry Selector */}
                    <div className="flex items-center justify-between gap-1 px-0.5 pt-0.5">
                      <span className="text-[9px] font-bold text-[var(--studio-muted)]">
                        Pintar en 360°:
                      </span>
                      <div className="flex gap-0.5">
                        {SCENE_3D_RADIAL_OPTIONS.map((n) => (
                          <button
                            key={n}
                            type="button"
                            data-testid={`btn-3d-radial-${n}`}
                            onClick={() => updateConfig((prev) => ({ ...prev, radialSymmetry: n }))}
                            className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold transition ${
                              (config.radialSymmetry ?? 1) === n
                                ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                                : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-white'
                            }`}
                          >
                            {n === 1 ? 'Off' : `${n}×`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Color Picker */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[11px] font-bold">Color de trazo</span>
                      <span className="font-mono text-[10px] text-[var(--studio-muted)] uppercase">
                        {color}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <label
                        className="h-11 w-12 shrink-0 cursor-pointer rounded-xl border border-white/25 shadow-inner"
                        style={{ backgroundColor: color }}
                      >
                        <input
                          type="color"
                          value={color}
                          onChange={(e) => setColor(e.target.value)}
                          className="sr-only"
                        />
                      </label>
                      <div className="grid flex-1 grid-cols-6 gap-1">
                        {SCENE_3D_QUICK_COLORS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setColor(hex)}
                            aria-label={`Color ${hex}`}
                            className={`h-5 rounded-md border transition ${
                              color.toLowerCase() === hex.toLowerCase()
                                ? 'scale-105 border-white ring-1 ring-[var(--studio-accent)]'
                                : 'border-black/30'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Sliders */}
                  <div className="flex flex-col gap-2.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                        <span>Grosor</span>
                        <input
                          type="number"
                          min={SCENE_3D_MIN_BRUSH_UI}
                          max={SCENE_3D_MAX_BRUSH_UI}
                          value={worldToBrushUi(brushSize)}
                          aria-label="Grosor pincel 3D"
                          data-testid="input-3d-brush-size"
                          onChange={(e) => {
                            const v = parseInt(e.target.value, 10);
                            if (!Number.isNaN(v)) setBrushSize(brushUiToWorld(v));
                          }}
                          className="w-16 rounded-md border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1.5 py-0.5 text-right font-mono text-[11px] font-bold text-[var(--studio-accent)] outline-none focus:border-[var(--studio-accent)]"
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1000}
                        step={1}
                        aria-label="Control de grosor pincel 3D"
                        data-testid="slider-3d-brush-size"
                        value={Math.round(brush3DWorldToSliderProgress(brushSize) * 1000)}
                        onChange={(e) =>
                          setBrushSize(sliderProgressToBrush3DWorld(parseInt(e.target.value, 10) / 1000))
                        }
                        className="accent-[var(--studio-accent)]"
                      />
                      <div className="grid grid-cols-6 gap-1">
                        {[
                          { v: 8, l: '8' },
                          { v: 16, l: '16' },
                          { v: 48, l: '48' },
                          { v: 250, l: '250' },
                          { v: 1000, l: '1K' },
                          { v: 10000, l: '10K' },
                        ].map((p) => (
                          <button
                            key={p.v}
                            type="button"
                            data-testid={`btn-3d-brush-size-${p.v}`}
                            onClick={() => setBrushSize(brushUiToWorld(p.v))}
                            className={`rounded border py-0.5 font-mono text-[9px] font-bold transition ${
                              worldToBrushUi(brushSize) === p.v
                                ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                                : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-white'
                            }`}
                          >
                            {p.l}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="flex flex-col gap-1">
                      <span className="flex justify-between text-[11px] font-semibold">
                        <span>Opacidad</span>
                        <span className="font-mono text-[var(--studio-muted)]">
                          {Math.round(opacity * 100)}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={opacity}
                        onChange={(e) => setOpacity(parseFloat(e.target.value))}
                        className="accent-[var(--studio-accent)]"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="flex justify-between text-[11px] font-semibold">
                        <span>Suavizado</span>
                        <span className="font-mono text-[var(--studio-muted)]">
                          {Math.round(config.smoothing * 100)}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={0.85}
                        step={0.05}
                        value={config.smoothing}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            smoothing: parseFloat(e.target.value),
                          }))
                        }
                        className="accent-[var(--studio-accent)]"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => updateConfig((prev) => ({ ...prev, tapered: !prev.tapered }))}
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
                        config.tapered
                          ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/15 text-[var(--studio-accent)]'
                          : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                      }`}
                    >
                      <span>Puntas finas (Caligrafía)</span>
                      <span className="font-mono text-[10px]">{config.tapered ? 'ON' : 'OFF'}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="btn-3d-rainbow"
                      onClick={() =>
                        updateConfig((prev) => ({ ...prev, rainbowMode: !prev.rainbowMode }))
                      }
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                        config.rainbowMode
                          ? 'border-fuchsia-400 bg-gradient-to-r from-pink-500/20 via-amber-400/20 to-sky-400/20 text-white'
                          : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Rainbow className="h-3.5 w-3.5 text-pink-300" />
                        Arcoíris 3D
                      </span>
                      <span className="font-mono text-[10px]">
                        {config.rainbowMode ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  </div>

                  {/* Reach / Depth Distance Slider */}
                  <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
                    <div className="mb-1 flex justify-between text-[11px] font-bold">
                      <span>Alcance al dibujar</span>
                      <span className="font-mono text-sky-300">
                        {config.drawDistance.toFixed(1)} m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={SCENE_3D_MIN_DRAW_DIST}
                      max={SCENE_3D_MAX_DRAW_DIST}
                      step={0.1}
                      value={config.drawDistance}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          drawDistance: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full accent-sky-400"
                    />
                    <div className="mt-1.5 grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        onClick={() => updateConfig((prev) => ({ ...prev, drawDistance: 5.5 }))}
                        className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1 text-[10px] font-semibold hover:bg-[var(--studio-hover)]"
                      >
                        Cerca
                      </button>
                      <button
                        type="button"
                        onClick={() => updateConfig((prev) => ({ ...prev, drawDistance: 11.5 }))}
                        className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1 text-[10px] font-semibold hover:bg-[var(--studio-hover)]"
                      >
                        Medio
                      </button>
                      <button
                        type="button"
                        onClick={() => updateConfig((prev) => ({ ...prev, drawDistance: 18.5 }))}
                        className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1 text-[10px] font-semibold hover:bg-[var(--studio-hover)]"
                      >
                        Lejos
                      </button>
                    </div>
                  </div>

                  {/* Zoom-coupled depth reach */}
                  <div className="flex flex-col gap-2 rounded-xl border border-sky-400/35 bg-sky-500/10 p-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig((prev) => ({
                          ...prev,
                          planeDepthFollow: !prev.planeDepthFollow,
                        }))
                      }
                      className="flex items-center justify-between text-left"
                    >
                      <div>
                        <div className="text-[11px] font-bold text-sky-200">
                          Alcance por Zoom
                        </div>
                        <div className="text-[10px] text-[var(--studio-muted)]">
                          Cambia qué tan lejos pintas al hacer zoom
                        </div>
                      </div>
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${
                          config.planeDepthFollow
                            ? 'bg-sky-400 text-slate-950'
                            : 'bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                        }`}
                      >
                        {config.planeDepthFollow ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    {config.planeDepthFollow && (
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateConfig((prev) => ({ ...prev, planeDepthInverted: true }))
                          }
                          className={`rounded-md border py-1 text-[10px] font-bold ${
                            config.planeDepthInverted
                              ? 'border-sky-400 bg-sky-500/25 text-white'
                              : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                          }`}
                        >
                          Acercar → Lejos
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateConfig((prev) => ({ ...prev, planeDepthInverted: false }))
                          }
                          className={`rounded-md border py-1 text-[10px] font-bold ${
                            !config.planeDepthInverted
                              ? 'border-sky-400 bg-sky-500/25 text-white'
                              : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                          }`}
                        >
                          Acercar → Cerca
                        </button>
                      </div>
                    )}
                  </div>

                  {/* World Symmetry */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      data-testid="btn-3d-panel-sym-x"
                      onClick={() =>
                        updateConfig((prev) => ({ ...prev, symmetryX: !prev.symmetryX }))
                      }
                      className={`flex items-center justify-center gap-1 rounded-lg border py-2 text-[10px] font-bold ${
                        config.symmetryX
                          ? 'border-pink-400 bg-pink-500/20 text-pink-200'
                          : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                      }`}
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Espejo X</span>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-3d-panel-sym-y"
                      onClick={() =>
                        updateConfig((prev) => ({ ...prev, symmetryY: !prev.symmetryY }))
                      }
                      className={`flex items-center justify-center gap-1 rounded-lg border py-2 text-[10px] font-bold ${
                        config.symmetryY
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                      }`}
                    >
                      <FlipVertical2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Espejo Y</span>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-3d-panel-sym-z"
                      onClick={() =>
                        updateConfig((prev) => ({ ...prev, symmetryZ: !prev.symmetryZ }))
                      }
                      className={`flex items-center justify-center gap-1 rounded-lg border py-2 text-[10px] font-bold ${
                        config.symmetryZ
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                      }`}
                    >
                      <span className="font-mono text-[11px] font-extrabold leading-none">Z</span>
                      <span>Espejo Z</span>
                    </button>
                  </div>
                </div>
              )}

              {inspectorTab === 'wall' && (
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      data-testid="btn-3d-add-wall"
                      onClick={() => addWall('front')}
                      className="rounded-lg bg-[var(--studio-accent)] py-1.5 text-[10px] font-bold text-[var(--studio-accent-fg)] hover:brightness-110"
                    >
                      + Frente
                    </button>
                    <button
                      type="button"
                      onClick={() => addWall('side')}
                      className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1.5 text-[10px] font-bold hover:bg-[var(--studio-hover)]"
                    >
                      + Lateral
                    </button>
                    <button
                      type="button"
                      onClick={() => addWall('floor')}
                      className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1.5 text-[10px] font-bold hover:bg-[var(--studio-hover)]"
                    >
                      + Suelo
                    </button>
                  </div>

                  {config.walls.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-4 text-center text-[11px] text-[var(--studio-muted)]">
                      Sin paredes activas. Crea una pared móvil para apoyar tus trazos y desplazarla por el escenario.
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col gap-1">
                        {config.walls.map((w) => (
                          <div
                            key={w.id}
                            onClick={() => updateConfig((prev) => ({ ...prev, activeWallId: w.id }))}
                            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                              w.id === activeWall?.id
                                ? 'border-violet-400 bg-violet-500/15 text-white'
                                : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                            }`}
                          >
                            <span
                              className="h-3 w-3 shrink-0 rounded"
                              style={{ backgroundColor: w.color }}
                            />
                            <span className="min-w-0 flex-1 truncate">{w.name}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                updateConfig((prev) => ({
                                  ...prev,
                                  walls: prev.walls.map((item) =>
                                    item.id === w.id ? { ...item, visible: !item.visible } : item
                                  ),
                                }));
                              }}
                              className="p-0.5 hover:text-white"
                            >
                              {w.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeWall(w.id);
                              }}
                              className="p-0.5 text-rose-400 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      {activeWall && (
                        <div className="flex flex-col gap-2.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5 text-[10px]">
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                updateConfig((prev) => ({ ...prev, drawMode: 'wall' }));
                                setTool('brush');
                              }}
                              className={`flex-1 rounded-lg py-1.5 font-bold transition ${
                                config.drawMode === 'wall' && tool !== 'wall'
                                  ? 'bg-violet-500 text-white'
                                  : 'border border-violet-400/50 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25'
                              }`}
                            >
                              Pintar aquí
                            </button>
                            <button
                              type="button"
                              onClick={() => setTool('wall')}
                              className={`flex-1 rounded-lg py-1.5 font-bold transition ${
                                tool === 'wall'
                                  ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                                  : 'border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-hover)]'
                              }`}
                            >
                              Mover pared
                            </button>
                          </div>

                          <label className="flex flex-col gap-0.5">
                            <span className="flex justify-between font-semibold">
                              <span>Posición X</span>
                              <span className="font-mono text-sky-300">{activeWall.pos[0].toFixed(1)}</span>
                            </span>
                            <input
                              type="range"
                              min={-20}
                              max={20}
                              step={0.2}
                              value={activeWall.pos[0]}
                              onChange={(e) =>
                                updateActiveWall({
                                  pos: [parseFloat(e.target.value), activeWall.pos[1], activeWall.pos[2]],
                                })
                              }
                              className="accent-violet-400"
                            />
                          </label>

                          <label className="flex flex-col gap-0.5">
                            <span className="flex justify-between font-semibold">
                              <span>Altura Y</span>
                              <span className="font-mono text-sky-300">{activeWall.pos[1].toFixed(1)}</span>
                            </span>
                            <input
                              type="range"
                              min={-2}
                              max={12}
                              step={0.2}
                              value={activeWall.pos[1]}
                              onChange={(e) =>
                                updateActiveWall({
                                  pos: [activeWall.pos[0], parseFloat(e.target.value), activeWall.pos[2]],
                                })
                              }
                              className="accent-violet-400"
                            />
                          </label>

                          <label className="flex flex-col gap-0.5">
                            <span className="flex justify-between font-semibold">
                              <span>Profundidad Z</span>
                              <span className="font-mono text-sky-300">{activeWall.pos[2].toFixed(1)}</span>
                            </span>
                            <input
                              type="range"
                              min={-20}
                              max={20}
                              step={0.2}
                              value={activeWall.pos[2]}
                              onChange={(e) =>
                                updateActiveWall({
                                  pos: [activeWall.pos[0], activeWall.pos[1], parseFloat(e.target.value)],
                                })
                              }
                              className="accent-violet-400"
                            />
                          </label>

                          <label className="flex flex-col gap-0.5">
                            <span className="flex justify-between font-semibold">
                              <span>Rotación Y (Giro)</span>
                              <span className="font-mono text-sky-300">{Math.round(activeWall.rotY)}°</span>
                            </span>
                            <input
                              type="range"
                              min={-180}
                              max={180}
                              step={5}
                              value={activeWall.rotY}
                              onChange={(e) => updateActiveWall({ rotY: parseFloat(e.target.value) })}
                              className="accent-violet-400"
                            />
                          </label>

                          <label className="flex flex-col gap-0.5">
                            <span className="flex justify-between font-semibold">
                              <span>Inclinación X</span>
                              <span className="font-mono text-sky-300">{Math.round(activeWall.rotX)}°</span>
                            </span>
                            <input
                              type="range"
                              min={-90}
                              max={90}
                              step={5}
                              value={activeWall.rotX}
                              onChange={(e) => updateActiveWall({ rotX: parseFloat(e.target.value) })}
                              className="accent-violet-400"
                            />
                          </label>

                          <div className="grid grid-cols-2 gap-2">
                            <label className="flex flex-col gap-0.5">
                              <span className="flex justify-between font-semibold">
                                <span>Ancho</span>
                                <span className="font-mono">{activeWall.width.toFixed(0)}</span>
                              </span>
                              <input
                                type="range"
                                min={3}
                                max={22}
                                step={0.5}
                                value={activeWall.width}
                                onChange={(e) => updateActiveWall({ width: parseFloat(e.target.value) })}
                                className="accent-violet-400"
                              />
                            </label>
                            <label className="flex flex-col gap-0.5">
                              <span className="flex justify-between font-semibold">
                                <span>Alto</span>
                                <span className="font-mono">{activeWall.height.toFixed(0)}</span>
                              </span>
                              <input
                                type="range"
                                min={3}
                                max={16}
                                step={0.5}
                                value={activeWall.height}
                                onChange={(e) => updateActiveWall({ height: parseFloat(e.target.value) })}
                                className="accent-violet-400"
                              />
                            </label>
                          </div>

                          <label className="flex flex-col gap-0.5">
                            <span className="flex justify-between font-semibold">
                              <span>Transparencia</span>
                              <span className="font-mono">{Math.round(activeWall.opacity * 100)}%</span>
                            </span>
                            <input
                              type="range"
                              min={0.05}
                              max={0.5}
                              step={0.02}
                              value={activeWall.opacity}
                              onChange={(e) => updateActiveWall({ opacity: parseFloat(e.target.value) })}
                              className="accent-violet-400"
                            />
                          </label>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {inspectorTab === 'layers' && (
                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    data-testid="btn-3d-add-layer"
                    onClick={() => addLayer()}
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-[var(--studio-accent)] py-2 text-xs font-bold text-[var(--studio-accent-fg)]"
                  >
                    <Plus className="h-4 w-4" /> Nueva capa 3D
                  </button>

                  <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold">Capa activa</span>
                      <span className="font-mono text-[10px] text-sky-300">{activeLayer.name}</span>
                    </div>
                    <label className="flex flex-col gap-0.5">
                      <span className="flex justify-between text-[10px] text-[var(--studio-muted)]">
                        <span>Opacidad</span>
                        <span className="font-mono">{Math.round(activeLayer.opacity * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={0.05}
                        max={1}
                        step={0.05}
                        value={activeLayer.opacity}
                        onChange={(e) =>
                          updateLayer(activeLayer.id, { opacity: parseFloat(e.target.value) })
                        }
                        className="accent-[var(--studio-accent)]"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={clearActiveLayerStrokes}
                        className="flex items-center justify-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 py-1.5 text-[10px] font-bold text-rose-300 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3 w-3" /> Vaciar capa
                      </button>
                      <button
                        type="button"
                        onClick={clearAllStrokes}
                        className="flex items-center justify-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1.5 text-[10px] font-bold text-[var(--studio-muted)] hover:text-white"
                      >
                        Limpiar todo
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--studio-muted)]">
                      Capas ({config.layers.length}) · {config.strokes.length} trazos
                    </span>
                    {config.layers.map((l) => {
                      const isAct = l.id === activeLayer.id;
                      const count = config.strokes.filter((s) => s.layerId === l.id).length;
                      return (
                        <div
                          key={l.id}
                          onClick={() => updateConfig((prev) => ({ ...prev, activeLayerId: l.id }))}
                          className={`flex cursor-pointer items-center gap-1.5 rounded-xl border p-2 transition ${
                            isAct
                              ? 'border-sky-400 bg-sky-500/15'
                              : 'border-[var(--studio-border)] bg-[var(--studio-card-bg)] hover:bg-[var(--studio-hover)]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[11px] font-bold">{l.name}</div>
                            <div className="font-mono text-[9px] text-[var(--studio-muted)]">
                              {count} trazos
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateLayer(l.id, { visible: !l.visible });
                            }}
                            className="rounded p-1 text-[var(--studio-muted)] hover:text-[var(--studio-text)]"
                            title="Mostrar/ocultar"
                          >
                            {l.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateLayer(l.id, { locked: !l.locked });
                            }}
                            className="rounded p-1 text-[var(--studio-muted)] hover:text-[var(--studio-text)]"
                            title="Bloquear/desbloquear"
                          >
                            {l.locked ? <Lock className="h-3.5 w-3.5 text-amber-400" /> : <Unlock className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              duplicateLayer(l.id);
                            }}
                            className="rounded p-1 text-[var(--studio-muted)] hover:text-[var(--studio-text)]"
                            title="Duplicar capa"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          {config.layers.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteLayer(l.id);
                              }}
                              className="rounded p-1 text-rose-400/80 hover:text-rose-300"
                              title="Eliminar capa"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {inspectorTab === 'scene' && (
                <div className="flex flex-col gap-3.5">
                  <div>
                    <span className="text-[11px] font-bold">Vistas de cámara (360°)</span>
                    <div className="mt-1.5 grid grid-cols-4 gap-1">
                      {SCENE_3D_CAMERA_PRESETS.map((cam) => (
                        <button
                          key={cam.id}
                          type="button"
                          onClick={() => applyCameraPreset(cam.id)}
                          className={`rounded-lg border py-1.5 text-[10px] font-bold transition ${
                            config.cameraPreset === cam.id
                              ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                              : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                          }`}
                        >
                          {cam.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      updateConfig((prev) => ({ ...prev, parallaxAuto: !prev.parallaxAuto }))
                    }
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold ${
                      config.parallaxAuto
                        ? 'border-violet-400 bg-violet-500/20 text-violet-200'
                        : 'border-[var(--studio-border)] bg-[var(--studio-card-bg)] text-[var(--studio-text)]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {config.parallaxAuto ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      Tour orbital 360°
                    </span>
                    <span className="font-mono text-[10px]">
                      {config.parallaxAuto ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <div>
                    <span className="text-[11px] font-bold">Ambiente del escenario</span>
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                      {SCENE_3D_BG_PRESETS.map((bg) => (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() =>
                            updateConfig((prev) => ({
                              ...prev,
                              bgPreset: bg.id as Scene3DBgPresetId,
                              bgColor: bg.bgColor,
                            }))
                          }
                          className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                            config.bgPreset === bg.id
                              ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)]/15 text-[var(--studio-text)]'
                              : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                          }`}
                        >
                          <span
                            className="h-4 w-4 shrink-0 rounded border border-white/25"
                            style={{ backgroundColor: bg.bgColor }}
                          />
                          <span>{bg.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig((prev) => ({ ...prev, fogEnabled: !prev.fogEnabled }))
                      }
                      className="flex items-center justify-between text-[11px] font-bold"
                    >
                      <span>Niebla atmosférica</span>
                      <span className="font-mono text-[10px] text-sky-300">
                        {config.fogEnabled ? 'ON' : 'OFF'}
                      </span>
                    </button>
                    {config.fogEnabled && (
                      <input
                        type="range"
                        min={0.005}
                        max={0.11}
                        step={0.005}
                        value={config.fogDensity}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            fogDensity: parseFloat(e.target.value),
                          }))
                        }
                        className="accent-sky-400"
                      />
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      updateConfig((prev) => ({ ...prev, showWorldGrid: !prev.showWorldGrid }))
                    }
                    className="flex items-center justify-between rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] px-3 py-2 text-[11px] font-bold"
                  >
                    <span className="flex items-center gap-1.5">
                      <Grid3X3 className="h-3.5 w-3.5 text-sky-400" />
                      Rejilla del suelo
                    </span>
                    <span
                      className={`font-mono text-[10px] ${
                        config.showWorldGrid ? 'text-sky-300' : 'text-[var(--studio-muted)]'
                      }`}
                    >
                      {config.showWorldGrid ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={loadDemoScene}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-violet-400/40 bg-violet-500/15 py-2 text-[11px] font-bold text-violet-200 hover:bg-violet-500/25"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Cargar escena demo 3D
                  </button>

                  {/* 3D Pro Controls (#25–#32) */}
                  <div className="flex flex-col gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold">
                      <Sun className="h-3.5 w-3.5 text-amber-400" />
                      Luces y Sombras (#27)
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {LIGHTING_PRESETS_3D.map((lp) => (
                        <button
                          key={lp.id}
                          type="button"
                          onClick={() =>
                            updateConfig((prev) => ({
                              ...prev,
                              lightingPreset: lp.id as LightingPreset3DId,
                            }))
                          }
                          className={`rounded border py-1 text-[10px] font-bold ${
                            (config.lightingPreset || 'studio') === lp.id
                              ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                              : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                          }`}
                        >
                          {lp.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            shadowsEnabled: !(prev.shadowsEnabled ?? true),
                          }))
                        }
                        className="flex-1 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1 text-[10px] font-bold"
                      >
                        Sombras: {(config.shadowsEnabled ?? true) ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            bloomEnabled: !prev.bloomEnabled,
                          }))
                        }
                        className={`flex-1 rounded border py-1 text-[10px] font-bold ${
                          config.bloomEnabled
                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                            : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                        }`}
                      >
                        Bloom: {config.bloomEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
                    <span className="text-[11px] font-bold">Material PBR (#28) y Snap (#31)</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          ['standard', 'Estándar'],
                          ['metallic', 'Metal'],
                          ['rough', 'Mate'],
                          ['glass', 'Cristal'],
                          ['emissive', 'Neón'],
                        ] as [PBRMaterialMode, string][]
                      ).map(([m, label]) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() =>
                            updateConfig((prev) => ({ ...prev, activeMaterialMode: m }))
                          }
                          className={`rounded border py-1 text-[10px] font-bold ${
                            (config.activeMaterialMode || 'standard') === m
                              ? 'border-[var(--studio-accent)] bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                              : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig((prev) => ({ ...prev, magneticSnap: !prev.magneticSnap }))
                      }
                      className={`rounded border py-1 text-[10px] font-bold ${
                        config.magneticSnap
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)]'
                      }`}
                    >
                      Snap magnético a rejilla/paredes: {config.magneticSnap ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
                    <span className="text-[11px] font-bold">Primitivos 3D (#29)</span>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          ['sphere', 'Esfera'],
                          ['box', 'Cubo'],
                          ['cylinder', 'Cilind.'],
                          ['cone', 'Cono'],
                        ] as [Primitive3DKind, string][]
                      ).map(([k, lbl]) => (
                        <button
                          key={k}
                          type="button"
                          data-testid={`btn-3d-add-${k}`}
                          onClick={() => addPrimitive3D(k)}
                          className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1 text-[10px] font-bold hover:border-[var(--studio-accent)]"
                        >
                          + {lbl}
                        </button>
                      ))}
                    </div>
                    {(config.primitives || []).length > 0 && (
                      <div className="flex max-h-24 flex-col gap-1 overflow-y-auto pt-1">
                        {(config.primitives || []).map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[10px]"
                          >
                            <span className="truncate font-semibold">{p.name}</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateConfig((prev) => ({
                                  ...prev,
                                  primitives: (prev.primitives || []).filter((x) => x.id !== p.id),
                                }))
                              }
                              className="text-rose-400 hover:text-rose-200"
                              title="Eliminar primitivo"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {importedCount > 0 && (
                      <span className="text-[10px] text-emerald-300">
                        {importedCount} modelo(s) importado(s) en escena
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-card-bg)] p-2.5">
                    <span className="text-[11px] font-bold">
                      Cámara Keyframes 3D (#30) · {(config.cameraKeyframes || []).length}
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        data-testid="btn-3d-add-camkf"
                        onClick={recordCameraKeyframe}
                        className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1 text-[10px] font-bold hover:border-[var(--studio-accent)]"
                      >
                        + Pose
                      </button>
                      <button
                        type="button"
                        onClick={() => setCamKfPlaying((v) => !v)}
                        className="rounded border border-[var(--studio-accent)] bg-[var(--studio-accent)]/20 py-1 text-[10px] font-bold text-[var(--studio-accent)]"
                      >
                        {camKfPlaying ? 'Parar' : 'Reproducir'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCamKfPlaying(false);
                          updateConfig((prev) => ({ ...prev, cameraKeyframes: [] }));
                        }}
                        className="rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] py-1 text-[10px] font-bold text-rose-300"
                      >
                        Limpiar
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Mobile Bottom Touch Toolbar */}
      {isMobileUI && (
        <nav className="flex shrink-0 items-center justify-around border-t border-[var(--studio-border)] bg-[var(--studio-panel)] px-0.5 py-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            data-testid="btn-3d-mobile-brushes"
            onClick={() => {
              setInspectorTab('brush');
              setInspectorOpen(true);
            }}
            className={`flex flex-col items-center gap-0.5 rounded-lg px-1.5 py-1 text-[9px] font-bold ${
              ['brush', 'tube', 'spiral', 'sparkles'].includes(tool)
                ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                : 'text-[var(--studio-muted)]'
            }`}
          >
            <Paintbrush className="h-4 w-4" />
            <span>Pinceles (20)</span>
          </button>
          {(
            [
              { id: 'line', label: 'Línea', icon: <Minus className="h-4 w-4" /> },
              { id: 'wall', label: 'Pared', icon: <PanelTop className="h-4 w-4" /> },
              { id: 'eraser', label: 'Borrar', icon: <Eraser className="h-4 w-4" /> },
              { id: 'orbit', label: 'Orbitar', icon: <Orbit className="h-4 w-4" /> },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelectTool(t.id)}
              className={`flex flex-col items-center gap-0.5 rounded-lg px-1.5 py-1 text-[9px] font-bold ${
                tool === t.id
                  ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)]'
                  : 'text-[var(--studio-muted)]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setInspectorTab('layers');
              setInspectorOpen(true);
            }}
            className="flex flex-col items-center gap-0.5 rounded-lg px-1.5 py-1 text-[9px] font-bold text-[var(--studio-muted)]"
          >
            <Layers className="h-4 w-4" />
            <span>Capas</span>
          </button>
        </nav>
      )}
    </div>
  );
};
