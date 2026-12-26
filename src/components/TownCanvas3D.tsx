import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  BuildingShape,
  EmptyPlot,
  NoteItem,
  RenderStyle,
  ThemeBuilding,
  VaultMeta,
  ViewMode,
} from '../types';
import { computeProvenanceStats } from '../lib/provenance';
import { Box, Calendar, Compass, Layers, RotateCcw } from 'lucide-react';

interface Props {
  meta: VaultMeta;
  notes: NoteItem[];
  selectedNoteId: string | null;
  viewMode: ViewMode;
  renderStyle: RenderStyle;
  focusRequest: { targetKey: string; nonce: number } | null;
  onViewModeChange: (mode: ViewMode) => void;
  onRenderStyleChange: (style: RenderStyle) => void;
  onSelectNote: (noteId: string) => void;
  onClickEmptyPlot: (plot: EmptyPlot) => void;
  onSelectTheme: (themeId: string) => void;
}

interface LabelAnchor {
  key: string;
  text: string;
  subtext?: string;
  worldPos: THREE.Vector3;
  kind: 'theme' | 'landmark' | 'caption' | 'day' | 'plot';
  active?: boolean;
  isFocus?: boolean;
  themeId?: string;
  noteId?: string;
  plot?: EmptyPlot;
}

interface HoverInfo {
  x: number;
  y: number;
  title: string;
  subtitle?: string;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Create a warm paper-facade window texture colored by the note's tricolor provenance stats.
 */
function createFacadeTexture(
  note: NoteItem | null,
  cols: number,
  rows: number,
  isSelected: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Warm architectural cream wall
  ctx.fillStyle = isSelected ? '#F7EFE0' : '#ECE6DA';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle horizontal slab edge line at top/bottom
  ctx.fillStyle = isSelected ? '#E09F2D' : '#D8D0C2';
  ctx.fillRect(0, 0, canvas.width, 5);
  ctx.fillRect(0, canvas.height - 4, canvas.width, 4);

  const stats = note
    ? computeProvenanceStats(note.content, note.spans)
    : { human: 0, ai: 0, co: 0, total: 0, humanPct: 0, aiPct: 0, coPct: 0 };

  const totalPanes = cols * rows;
  const colors: string[] = [];

  if (!note || stats.total === 0) {
    for (let i = 0; i < totalPanes; i++) colors.push('#D9D2C5');
  } else {
    const hCount = Math.round((stats.human / stats.total) * totalPanes);
    const aCount = Math.round((stats.ai / stats.total) * totalPanes);
    const cCount = Math.max(0, totalPanes - hCount - aCount);
    for (let i = 0; i < hCount; i++) colors.push('#E8AA35'); // human warm amber
    for (let i = 0; i < aCount; i++) colors.push('#5592D0'); // AI slate blue
    for (let i = 0; i < cCount; i++) colors.push('#9B6BCC'); // co-authored purple
    while (colors.length < totalPanes) colors.push('#E8AA35');
    while (colors.length > totalPanes) colors.pop();

    // Deterministic organic shuffle so panes look like a lively illuminated facade
    let seed = hashSeed(note.id + note.updatedAt);
    for (let i = colors.length - 1; i > 0; i--) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [colors[i], colors[j]] = [colors[j], colors[i]];
    }
  }

  const padX = 16;
  const padY = 18;
  const gapX = 10;
  const gapY = 10;
  const winW = (canvas.width - padX * 2 - gapX * (cols - 1)) / cols;
  const winH = (canvas.height - padY * 2 - gapY * (rows - 1)) / rows;

  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = padX + c * (winW + gapX);
      const y = padY + r * (winH + gapY);
      const col = colors[idx++] || '#D9D2C5';

      // Subtle window recess frame
      ctx.fillStyle = 'rgba(70, 62, 52, 0.14)';
      ctx.fillRect(x - 1.5, y - 1.5, winW + 3, winH + 3);

      // Colored glass pane
      ctx.fillStyle = col;
      ctx.fillRect(x, y, winW, winH);

      // Tiny bright glint at top edge
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x, y, winW, Math.max(2, winH * 0.18));
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create a clean ground pad texture with border & Chinese label (matching Screenshot 2).
 */
function createDistrictPadTexture(
  name: string,
  fillColor: string,
  borderColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = fillColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  // District title painted along front edge
  ctx.fillStyle = borderColor;
  ctx.font = '600 32px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(name, canvas.width / 2, canvas.height - 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create dashed empty plot texture ("空地，等你来定").
 */
function createEmptyPlotTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 200;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgba(242, 237, 227, 0.55)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#9C9488';
  ctx.lineWidth = 5;
  ctx.setLineDash([16, 12]);
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  ctx.fillStyle = '#746C61';
  ctx.font = '500 28px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, canvas.width / 2, canvas.height / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create dashed road texture.
 */
function createRoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#C9C4BC';
  ctx.fillRect(0, 0, 512, 128);

  // Subtle curb edges
  ctx.fillStyle = '#B8B2A8';
  ctx.fillRect(0, 0, 512, 8);
  ctx.fillRect(0, 120, 512, 8);

  // White dashed center markings
  ctx.fillStyle = '#F3EFE6';
  for (let x = 16; x < 512; x += 64) {
    ctx.fillRect(x, 60, 32, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function getFloorGeometryParams(
  shape: BuildingShape,
  floorIndex: number,
  totalFloors: number
): { w: number; d: number; h: number; rotY: number; offsetX: number; offsetZ: number; isCylinder?: boolean } {
  const t = totalFloors > 1 ? floorIndex / (totalFloors - 1) : 0;
  const h = 0.85;
  switch (shape) {
    case 'stepped': {
      const shrink = floorIndex >= Math.ceil(totalFloors * 0.6) ? 0.72 : 1;
      return { w: 1.55 * shrink, d: 1.55 * shrink, h, rotY: 0, offsetX: 0, offsetZ: 0 };
    }
    case 'twisted': {
      return {
        w: 1.45,
        d: 1.45,
        h,
        rotY: floorIndex * 0.22,
        offsetX: 0,
        offsetZ: 0,
      };
    }
    case 'tower':
      return { w: 1.35, d: 1.35, h: 0.92, rotY: 0, offsetX: 0, offsetZ: 0 };
    case 'cantilever': {
      const shift = floorIndex % 2 === 0 ? -0.18 : 0.18;
      return { w: 1.55, d: 1.3, h, rotY: 0, offsetX: shift, offsetZ: 0 };
    }
    case 'pagoda': {
      const scale = 1 - t * 0.42;
      return { w: 1.75 * scale, d: 1.75 * scale, h: 0.82, rotY: 0, offsetX: 0, offsetZ: 0 };
    }
    case 'twin':
      return { w: 1.65, d: 1.2, h, rotY: 0, offsetX: 0, offsetZ: 0 };
    case 'cylinder':
      return { w: 1.45, d: 1.45, h: 0.86, rotY: 0, offsetX: 0, offsetZ: 0, isCylinder: true };
    case 'pyramid': {
      const scale = 1 - t * 0.52;
      return { w: 1.85 * scale, d: 1.85 * scale, h: 0.85, rotY: 0, offsetX: 0, offsetZ: 0 };
    }
    default:
      return { w: 1.45, d: 1.45, h, rotY: 0, offsetX: 0, offsetZ: 0 };
  }
}

export const TownCanvas3D: React.FC<Props> = ({
  meta,
  notes,
  selectedNoteId,
  viewMode,
  renderStyle,
  focusRequest,
  onViewModeChange,
  onRenderStyleChange,
  onSelectNote,
  onClickEmptyPlot,
  onSelectTheme,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const labelLayerRef = useRef<HTMLDivElement | null>(null);

  const [labels, setLabels] = useState<LabelAnchor[]>([]);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);

  // Refs for Three.js objects that persist across scene rebuilds
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const worldGroupRef = useRef<THREE.Group | null>(null);
  const pickablesRef = useRef<THREE.Object3D[]>([]);
  const targetPositionsRef = useRef<Map<string, THREE.Vector3>>(new Map());
  const labelAnchorsRef = useRef<LabelAnchor[]>([]);
  const labelElsRef = useRef<Map<string, HTMLButtonElement | HTMLDivElement>>(new Map());

  // Camera smooth fly-to state
  const flyRef = useRef<{
    active: boolean;
    startTime: number;
    duration: number;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
    fromZoom: number;
    toZoom: number;
  } | null>(null);

  // Keep latest callbacks in refs for event listeners
  const callbacksRef = useRef({ onSelectNote, onClickEmptyPlot, onSelectTheme });
  callbacksRef.current = { onSelectNote, onClickEmptyPlot, onSelectTheme };

  const defaultCameraForMode = useMemo(
    () => (mode: ViewMode) =>
      mode === 'town'
        ? { pos: new THREE.Vector3(14, 18, 25), target: new THREE.Vector3(0, 1.2, 1.2), zoom: 0.92 }
        : { pos: new THREE.Vector3(10, 16, 23), target: new THREE.Vector3(0, 1.0, 0.8), zoom: 0.95 },
    []
  );

  // 1. Initialize Three.js renderer, camera, lights, OrbitControls once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;
    const aspect = width / height;
    const computeFrustum = (asp: number) => (asp < 1.35 ? Math.min(44, 29 / Math.max(asp, 0.55)) : 22);
    const frustumSize = computeFrustum(aspect);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F2EDE3');
    sceneRef.current = scene;

    const camera = new THREE.OrthographicCamera(
      (-frustumSize * aspect) / 2,
      (frustumSize * aspect) / 2,
      frustumSize / 2,
      -frustumSize / 2,
      -80,
      200
    );
    camera.position.set(14, 18, 25);
    camera.zoom = 0.92;
    camera.updateProjectionMatrix();
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Warm paper-model studio lighting
    const hemiLight = new THREE.HemisphereLight('#FFFDF8', '#DDD3C2', 1.05);
    hemiLight.position.set(0, 40, 0);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight('#FFF6E8', 0.92);
    dirLight.position.set(18, 32, 16);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 90;
    const d = 28;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight('#E8EEFA', 0.35);
    fillLight.position.set(-20, 14, -12);
    scene.add(fillLight);

    // Subtle warm paper grid ground
    const groundGeo = new THREE.PlaneGeometry(160, 160);
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#F2EDE3',
      roughness: 0.98,
      metalness: 0,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    scene.add(ground);

    const grid = new THREE.GridHelper(120, 80, '#E1D9CB', '#E7E0D3');
    grid.position.y = -0.005;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.65;
    scene.add(grid);

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);
    worldGroupRef.current = worldGroup;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minPolarAngle = Math.PI / 8;
    controls.minZoom = 0.55;
    controls.maxZoom = 2.6;
    controls.target.set(0, 1.5, 0.5);
    controls.update();
    controlsRef.current = controls;

    // Cancel camera fly-to when user manually interacts
    const cancelFly = () => {
      flyRef.current = null;
    };
    controls.addEventListener('start', cancelFly);

    // Raycasting for hover and click
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const getIntersections = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      return { hits: raycaster.intersectObjects(pickablesRef.current, false), rect };
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const { hits, rect } = getIntersections(e.clientX, e.clientY);
      if (hits.length > 0) {
        const metaData = hits[0].object.userData;
        renderer.domElement.style.cursor = 'pointer';
        if (metaData?.hoverTitle) {
          setHoverInfo({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            title: metaData.hoverTitle,
            subtitle: metaData.hoverSubtitle,
          });
          return;
        }
      }
      renderer.domElement.style.cursor = 'grab';
      setHoverInfo(null);
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Was a drag, not a click
      const { hits } = getIntersections(e.clientX, e.clientY);
      if (hits.length === 0) return;
      const data = hits[0].object.userData;
      if (data?.noteId) {
        callbacksRef.current.onSelectNote(data.noteId);
      } else if (data?.emptyPlot) {
        callbacksRef.current.onClickEmptyPlot(data.emptyPlot);
      } else if (data?.themeId) {
        callbacksRef.current.onSelectTheme(data.themeId);
      }
    };

    const onPointerLeave = () => {
      setHoverInfo(null);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    // ResizeObserver for smooth responsive canvas
    const handleResize = () => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      const asp = w / h;
      const fs = computeFrustum(asp);
      camera.left = (-fs * asp) / 2;
      camera.right = (fs * asp) / 2;
      camera.top = fs / 2;
      camera.bottom = -fs / 2;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Animation loop + crisp 2D DOM label projection
    let rafId = 0;
    const projVec = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);

      // Handle smooth camera fly-to
      const fly = flyRef.current;
      if (fly && fly.active) {
        const elapsed = performance.now() - fly.startTime;
        const p = Math.min(1, elapsed / fly.duration);
        const ease = 1 - Math.pow(1 - p, 3);
        controls.target.lerpVectors(fly.fromTarget, fly.toTarget, ease);
        camera.zoom = fly.fromZoom + (fly.toZoom - fly.fromZoom) * ease;
        camera.updateProjectionMatrix();
        if (p >= 1) fly.active = false;
      }

      controls.update();
      renderer.render(scene, camera);

      // Project label anchors directly onto DOM elements
      const w = renderer.domElement.clientWidth;
      const h = renderer.domElement.clientHeight;
      for (const anchor of labelAnchorsRef.current) {
        const el = labelElsRef.current.get(anchor.key);
        if (!el) continue;
        projVec.copy(anchor.worldPos).project(camera);
        if (projVec.z > 1) {
          el.style.opacity = '0';
          continue;
        }
        const sx = (projVec.x * 0.5 + 0.5) * w;
        const sy = (-projVec.y * 0.5 + 0.5) * h;
        el.style.opacity = '1';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', cancelFly);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // 2. Rebuild 3D world geometry whenever meta, notes, selection, viewMode, or renderStyle changes
  useEffect(() => {
    const group = worldGroupRef.current;
    if (!group) return;

    // Cleanly dispose previous world meshes
    const texturesToDispose: THREE.Texture[] = [];
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            const std = m as THREE.MeshStandardMaterial;
            if (std.map) std.map.dispose();
            m.dispose();
          }
        }
      });
    }

    const pickables: THREE.Object3D[] = [];
    const anchors: LabelAnchor[] = [];
    const targetPositions = new Map<string, THREE.Vector3>();
    const isWire = renderStyle === 'wireframe';

    const addBuildingFloor = (
      parent: THREE.Group,
      note: NoteItem | null,
      x: number,
      y: number,
      z: number,
      params: { w: number; d: number; h: number; rotY: number; offsetX: number; offsetZ: number; isCylinder?: boolean },
      isSelectedFloor: boolean,
      isFocusBuilding: boolean,
      hoverTitle: string,
      hoverSubtitle: string,
      fallbackThemeId?: string
    ) => {
      const geo = params.isCylinder
        ? new THREE.CylinderGeometry(params.w * 0.52, params.w * 0.52, params.h, 14)
        : new THREE.BoxGeometry(params.w, params.h, params.d);

      let mesh: THREE.Mesh;
      if (isWire) {
        const wireFill = isSelectedFloor
          ? '#F3C56B'
          : isFocusBuilding
          ? '#F6D899'
          : '#EFE8DB';
        const mat = new THREE.MeshStandardMaterial({
          color: wireFill,
          transparent: true,
          opacity: isSelectedFloor ? 0.52 : isFocusBuilding ? 0.34 : 0.24,
          roughness: 0.85,
          depthWrite: false,
        });
        mesh = new THREE.Mesh(geo, mat);
        const edges = new THREE.EdgesGeometry(geo);
        const edgeMat = new THREE.LineBasicMaterial({
          color: isSelectedFloor ? '#C47B14' : isFocusBuilding ? '#D99326' : '#857B6E',
          transparent: true,
          opacity: isSelectedFloor ? 0.95 : 0.72,
        });
        const line = new THREE.LineSegments(edges, edgeMat);
        mesh.add(line);
      } else {
        const sideTex = createFacadeTexture(note, params.isCylinder ? 8 : 5, 2, isSelectedFloor);
        texturesToDispose.push(sideTex);

        if (params.isCylinder) {
          const topMat = new THREE.MeshStandardMaterial({
            color: isSelectedFloor ? '#F5DFB0' : '#E9E2D4',
            roughness: 0.9,
          });
          const sideMat = new THREE.MeshStandardMaterial({
            map: sideTex,
            roughness: 0.85,
          });
          mesh = new THREE.Mesh(geo, [sideMat, topMat, topMat]);
        } else {
          const sideMat = new THREE.MeshStandardMaterial({
            map: sideTex,
            roughness: 0.85,
          });
          const roofMat = new THREE.MeshStandardMaterial({
            color: isSelectedFloor ? '#F2D28B' : '#E7E0D2',
            roughness: 0.92,
          });
          mesh = new THREE.Mesh(geo, [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat]);
        }
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        if (isSelectedFloor) {
          const edges = new THREE.EdgesGeometry(geo);
          const edgeMat = new THREE.LineBasicMaterial({ color: '#D98E1F' });
          mesh.add(new THREE.LineSegments(edges, edgeMat));
        }
      }

      mesh.position.set(x + params.offsetX, y + params.h / 2, z + params.offsetZ);
      mesh.rotation.y = params.rotY;
      mesh.userData = {
        noteId: note?.id || null,
        themeId: fallbackThemeId || note?.themeId || null,
        hoverTitle,
        hoverSubtitle,
      };
      parent.add(mesh);
      pickables.push(mesh);

      if (note) {
        targetPositions.set(note.id, new THREE.Vector3(x, y + params.h / 2, z));
      }
    };

    const addCabin = (
      parent: THREE.Group,
      note: NoteItem,
      x: number,
      z: number,
      isSelected: boolean
    ) => {
      const cabinGroup = new THREE.Group();
      cabinGroup.position.set(x, 0, z);
      const stats = computeProvenanceStats(note.content, note.spans);
      const primaryColor =
        stats.ai > stats.human && stats.ai >= stats.co
          ? '#5592D0'
          : stats.co > stats.human
          ? '#9B6BCC'
          : '#E8AA35';

      const bodyGeo = new THREE.BoxGeometry(0.95, 0.72, 0.82);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: isSelected ? '#F9EFD8' : '#EFE8DC',
        roughness: 0.9,
        transparent: isWire,
        opacity: isWire ? 0.5 : 1,
      });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 0.36;
      body.castShadow = !isWire;
      body.receiveShadow = true;
      body.userData = {
        noteId: note.id,
        hoverTitle: `小屋 · ${note.title}`,
        hoverSubtitle: `${note.date} · 未归类散念`,
      };
      cabinGroup.add(body);
      pickables.push(body);

      // Pitched terracotta roof
      const roofGeo = new THREE.ConeGeometry(0.76, 0.48, 4);
      const roofMat = new THREE.MeshStandardMaterial({
        color: isSelected ? '#E09250' : '#D59578',
        roughness: 0.85,
      });
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.y = 0.95;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = !isWire;
      roof.userData = body.userData;
      cabinGroup.add(roof);
      pickables.push(roof);

      // Tiny colored window on front
      const winGeo = new THREE.PlaneGeometry(0.26, 0.24);
      const winMat = new THREE.MeshBasicMaterial({ color: primaryColor });
      const win = new THREE.Mesh(winGeo, winMat);
      win.position.set(0, 0.4, 0.415);
      cabinGroup.add(win);

      if (isSelected) {
        const ringGeo = new THREE.RingGeometry(0.68, 0.78, 24);
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#E5A32E',
          side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.03;
        cabinGroup.add(ring);
      }

      parent.add(cabinGroup);
      targetPositions.set(note.id, new THREE.Vector3(x, 0.6, z));
    };

    const addTree = (
      parent: THREE.Group,
      note: NoteItem,
      x: number,
      z: number,
      isSelected: boolean
    ) => {
      const treeGroup = new THREE.Group();
      treeGroup.position.set(x, 0, z);

      const trunkGeo = new THREE.CylinderGeometry(0.08, 0.11, 0.55, 7);
      const trunkMat = new THREE.MeshStandardMaterial({ color: '#9D846E', roughness: 0.9 });
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.275;
      trunk.castShadow = !isWire;
      treeGroup.add(trunk);

      const crownGeo = new THREE.DodecahedronGeometry(0.48, 0);
      const crownMat = new THREE.MeshStandardMaterial({
        color: isSelected ? '#6F9F63' : '#90B185',
        roughness: 0.88,
        flatShading: true,
      });
      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.position.y = 0.92;
      crown.scale.set(1, 1.15, 1);
      crown.castShadow = !isWire;
      crown.userData = {
        noteId: note.id,
        hoverTitle: `片段树 · ${note.title}`,
        hoverSubtitle: `${note.date} · 见闻与素材`,
      };
      treeGroup.add(crown);
      pickables.push(crown);

      if (isSelected) {
        const ringGeo = new THREE.RingGeometry(0.48, 0.58, 20);
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#E5A32E',
          side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.03;
        treeGroup.add(ring);
      }

      parent.add(treeGroup);
      targetPositions.set(note.id, new THREE.Vector3(x, 0.8, z));
    };

    const addRoadWithLamps = (length: number, zPos: number) => {
      const roadTex = createRoadTexture();
      roadTex.repeat.set(Math.max(4, Math.round(length / 4.5)), 1);
      const roadGeo = new THREE.PlaneGeometry(length, 1.85);
      const roadMat = new THREE.MeshStandardMaterial({
        map: roadTex,
        roughness: 0.95,
      });
      const road = new THREE.Mesh(roadGeo, roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.015, zPos);
      road.receiveShadow = true;
      group.add(road);

      // Cute miniature warm street lamps along the road
      const lampCount = Math.floor(length / 4.2);
      const startX = -length / 2 + 2;
      for (let i = 0; i < lampCount; i++) {
        const lx = startX + i * 4.2;
        const postGeo = new THREE.CylinderGeometry(0.03, 0.035, 0.95, 6);
        const postMat = new THREE.MeshStandardMaterial({ color: '#8F877B' });
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(lx, 0.475, zPos + 1.05);
        group.add(post);

        const bulbGeo = new THREE.SphereGeometry(0.075, 8, 8);
        const bulbMat = new THREE.MeshBasicMaterial({ color: '#F7D27A' });
        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(lx, 0.97, zPos + 1.05);
        group.add(bulb);
      }
    };

    if (viewMode === 'town') {
      // ==================== THEME TOWN VIEW ====================
      const districts = meta.districts;
      const distWidth = 8.4;
      const distDepth = 6.8;
      const distGap = 0.9;
      const totalDistSpan = districts.length * distWidth + (districts.length - 1) * distGap;
      const startX = -totalDistSpan / 2 + distWidth / 2;
      const roadZ = 4.65;

      addRoadWithLamps(totalDistSpan + 10, roadZ);

      // 1. Entry Gate (初念 · 城门) on left of main road
      const gateNote = notes.find((n) => n.kind === 'gate');
      const gateX = -totalDistSpan / 2 - 2.3;
      const gateSelected = gateNote?.id === selectedNoteId;
      const gateGroup = new THREE.Group();
      gateGroup.position.set(gateX, 0, roadZ);

      const stoneMat = new THREE.MeshStandardMaterial({
        color: gateSelected ? '#E0B48D' : '#D2B59A',
        roughness: 0.9,
      });
      const pillarGeo = new THREE.BoxGeometry(0.65, 2.5, 0.65);
      const leftPillar = new THREE.Mesh(pillarGeo, stoneMat);
      leftPillar.position.set(0, 1.25, -1.35);
      leftPillar.castShadow = true;
      const rightPillar = new THREE.Mesh(pillarGeo, stoneMat);
      rightPillar.position.set(0, 1.25, 1.35);
      rightPillar.castShadow = true;
      const lintelGeo = new THREE.BoxGeometry(0.75, 0.68, 3.6);
      const lintel = new THREE.Mesh(lintelGeo, stoneMat);
      lintel.position.set(0, 2.7, 0);
      lintel.castShadow = true;
      const capGeo = new THREE.BoxGeometry(0.86, 0.25, 3.85);
      const cap = new THREE.Mesh(capGeo, stoneMat);
      cap.position.set(0, 3.16, 0);
      cap.castShadow = true;

      [leftPillar, rightPillar, lintel, cap].forEach((part) => {
        part.userData = {
          noteId: gateNote?.id || null,
          hoverTitle: gateNote ? `初念 · 城门：${gateNote.title}` : '初念 · 城门',
          hoverSubtitle: '点击打开起点随想',
        };
        gateGroup.add(part);
        pickables.push(part);
      });
      group.add(gateGroup);
      if (gateNote) {
        targetPositions.set(gateNote.id, new THREE.Vector3(gateX, 1.6, roadZ));
      }
      anchors.push({
        key: 'landmark-gate',
        text: '初念 · 城门',
        worldPos: new THREE.Vector3(gateX, 3.65, roadZ),
        kind: 'landmark',
        active: gateSelected,
        noteId: gateNote?.id,
      });

      // 2. Reflection Plaza (回响 · 广场) on right of main road
      const plazaNote = notes.find((n) => n.kind === 'plaza');
      const plazaX = totalDistSpan / 2 + 2.8;
      const plazaSelected = plazaNote?.id === selectedNoteId;
      const plazaGroup = new THREE.Group();
      plazaGroup.position.set(plazaX, 0, roadZ - 1.2);

      const outerDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(2.15, 2.25, 0.14, 32),
        new THREE.MeshStandardMaterial({
          color: plazaSelected ? '#EFE0C4' : '#E7DEC9',
          roughness: 0.92,
        })
      );
      outerDisc.position.y = 0.07;
      outerDisc.receiveShadow = true;
      outerDisc.userData = {
        noteId: plazaNote?.id || null,
        hoverTitle: plazaNote ? `回响 · 广场：${plazaNote.title}` : '回响 · 广场',
        hoverSubtitle: '点击打开阶段复盘',
      };
      plazaGroup.add(outerDisc);
      pickables.push(outerDisc);

      const innerDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.0, 0.24, 24),
        new THREE.MeshStandardMaterial({
          color: plazaSelected ? '#DFAD76' : '#D5B89B',
          roughness: 0.88,
        })
      );
      innerDisc.position.y = 0.12;
      innerDisc.userData = outerDisc.userData;
      plazaGroup.add(innerDisc);
      pickables.push(innerDisc);

      // Ring of slim plaza columns
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.04, 0.95, 6),
          new THREE.MeshStandardMaterial({ color: '#B4A99A' })
        );
        col.position.set(Math.cos(ang) * 1.85, 0.55, Math.sin(ang) * 1.85);
        plazaGroup.add(col);
      }
      group.add(plazaGroup);
      if (plazaNote) {
        targetPositions.set(plazaNote.id, new THREE.Vector3(plazaX, 0.8, roadZ - 1.2));
      }
      anchors.push({
        key: 'landmark-plaza',
        text: '回响 · 广场',
        worldPos: new THREE.Vector3(plazaX, 1.6, roadZ - 1.2),
        kind: 'landmark',
        active: plazaSelected,
        noteId: plazaNote?.id,
      });

      // 3. Districts & Theme Buildings
      districts.forEach((dist, dIdx) => {
        const dx = startX + dIdx * (distWidth + distGap);
        const dz = 0;

        const padTex = createDistrictPadTexture(dist.name, dist.color, dist.borderColor);
        const padGeo = new THREE.PlaneGeometry(distWidth, distDepth);
        const padMat = new THREE.MeshStandardMaterial({
          map: padTex,
          roughness: 0.96,
        });
        const pad = new THREE.Mesh(padGeo, padMat);
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(dx, 0.015, dz);
        pad.receiveShadow = true;
        group.add(pad);

        const distThemes = meta.themes.filter((t) => t.districtId === dist.id);
        const cols = Math.min(3, Math.max(2, distThemes.length));

        distThemes.forEach((theme: ThemeBuilding, tIdx: number) => {
          const col = tIdx % cols;
          const row = Math.floor(tIdx / cols);
          const bx = dx + (col - (cols - 1) / 2) * 2.55;
          const bz = dz - 1.05 + row * 2.45 + (col % 2 === 0 ? -0.3 : 0.35);

          const themeNotes = notes
            .filter((n) => n.kind === 'floor' && n.themeId === theme.id)
            .sort((a, b) => (a.order || 0) - (b.order || 0) || a.date.localeCompare(b.date));

          const floorCount = Math.max(2, themeNotes.length);
          const isFocus = meta.weeklyFocus?.targetThemeId === theme.id;
          const hasSelectedNote = themeNotes.some((n) => n.id === selectedNoteId);

          let currentY = 0.04;
          for (let f = 0; f < floorCount; f++) {
            const note = themeNotes[f] || null;
            const params = getFloorGeometryParams(theme.shape, f, floorCount);
            const isSelFloor = note ? note.id === selectedNoteId : false;

            addBuildingFloor(
              group,
              note,
              bx,
              currentY,
              bz,
              params,
              isSelFloor,
              isFocus || hasSelectedNote,
              note ? `${theme.number}.${f + 1} ${note.title}` : `${theme.number} ${theme.name}（空楼层）`,
              note ? `${note.date} · ${theme.fullTitle}` : '点击新增一条随想',
              theme.id
            );
            currentY += params.h + 0.04;
          }

          // Golden highlight base ring for weekly focus building
          if (isFocus || hasSelectedNote) {
            const baseGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(2.05, 0.08, 2.05));
            const baseMat = new THREE.LineBasicMaterial({ color: '#E29E26' });
            const baseFrame = new THREE.LineSegments(baseGeo, baseMat);
            baseFrame.position.set(bx, 0.06, bz);
            group.add(baseFrame);
          }

          targetPositions.set(`theme:${theme.id}`, new THREE.Vector3(bx, currentY * 0.55, bz));

          anchors.push({
            key: `theme-${theme.id}`,
            text: `${theme.number} ${theme.name}`,
            worldPos: new THREE.Vector3(bx, currentY + 0.55, bz),
            kind: 'theme',
            active: hasSelectedNote,
            isFocus,
            themeId: theme.id,
          });
        });
      });

      // 4. Roadside Cabins (小屋：还没归类的散念)
      const cabins = notes.filter((n) => n.kind === 'cabin');
      const cabinStartX = -7.8;
      cabins.forEach((cabin, idx) => {
        const cx = cabinStartX + (idx % 5) * 1.55;
        const cz = roadZ + 2.35 + Math.floor(idx / 5) * 1.45 + (idx % 2 === 0 ? 0 : 0.25);
        addCabin(group, cabin, cx, cz, cabin.id === selectedNoteId);
      });
      anchors.push({
        key: 'caption-cabins',
        text: `小屋：还没归类的散念 (${cabins.length})`,
        worldPos: new THREE.Vector3(cabinStartX + Math.min(cabins.length, 4) * 0.72, 0.1, roadZ + 3.9),
        kind: 'caption',
      });

      // 5. Roadside Trees (树：流进脑海的片段)
      const trees = notes.filter((n) => n.kind === 'tree');
      const treeStartX = 2.6;
      trees.forEach((tree, idx) => {
        const tx = treeStartX + (idx % 6) * 1.35;
        const tz = roadZ + 2.25 + Math.floor(idx / 6) * 1.35 + (idx % 2 === 0 ? 0.2 : -0.15);
        addTree(group, tree, tx, tz, tree.id === selectedNoteId);
      });
      anchors.push({
        key: 'caption-trees',
        text: `树：流进脑海的片段 (${trees.length})`,
        worldPos: new THREE.Vector3(treeStartX + Math.min(trees.length, 5) * 0.62, 0.1, roadZ + 3.85),
        kind: 'caption',
      });

      // 6. Empty Plots (空地，等你来定)
      const plotPositions: Record<string, [number, number]> = {
        'left-front': [-11.8, roadZ + 2.6],
        'left-back': [-15.8, -1.6],
        'right-back': [16.0, -1.8],
        'right-front': [13.2, roadZ + 2.5],
      };

      (meta.emptyPlots || []).forEach((plot) => {
        const coords = plotPositions[plot.position] || [14, 7];
        const tex = createEmptyPlotTexture(plot.label);
        const geo = new THREE.PlaneGeometry(4.2, 2.35);
        const mat = new THREE.MeshStandardMaterial({
          map: tex,
          transparent: true,
          roughness: 0.98,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(coords[0], 0.02, coords[1]);
        mesh.userData = {
          emptyPlot: plot,
          hoverTitle: '空地，等你来定',
          hoverSubtitle: '点击在这块空地上新建一座主题大楼',
        };
        group.add(mesh);
        pickables.push(mesh);
      });
    } else {
      // ==================== TIMELINE STREET VIEW (时间长街) ====================
      const byDate = new Map<string, NoteItem[]>();
      for (const n of notes) {
        const list = byDate.get(n.date) || [];
        list.push(n);
        byDate.set(n.date, list);
      }
      const dates = Array.from(byDate.keys()).sort();
      const spacing = 3.6;
      const totalSpan = Math.max(14, dates.length * spacing + 4);
      const startX = -((dates.length - 1) * spacing) / 2;
      const roadZ = 3.2;

      addRoadWithLamps(totalSpan, roadZ);

      const shapes: BuildingShape[] = ['stepped', 'tower', 'cantilever', 'cylinder', 'twisted', 'pagoda'];
      const todayStr = new Date().toISOString().slice(0, 10);

      dates.forEach((date, dIdx) => {
        const dayNotes = byDate.get(date) || [];
        const x = startX + dIdx * spacing;
        const isToday = date === todayStr;

        // Warm day pad behind road
        const padColor = isToday ? '#F2DFBD' : dIdx % 2 === 0 ? '#DDE6D8' : '#E6DDD2';
        const borderColor = isToday ? '#D8962B' : '#B5ABA0';
        const padTex = createDistrictPadTexture(date.slice(5), padColor, borderColor);
        const pad = new THREE.Mesh(
          new THREE.PlaneGeometry(3.0, 4.4),
          new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.95 })
        );
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(x, 0.015, -0.35);
        pad.receiveShadow = true;
        group.add(pad);

        const mainNotes = dayNotes.filter((n) => n.kind !== 'cabin' && n.kind !== 'tree');
        const dayCabins = dayNotes.filter((n) => n.kind === 'cabin');
        const dayTrees = dayNotes.filter((n) => n.kind === 'tree');

        let currentY = 0.04;
        const shape = shapes[dIdx % shapes.length];
        const stackNotes = mainNotes.length > 0 ? mainNotes : [];

        stackNotes.forEach((note, fIdx) => {
          const words = (note.content || '').replace(/\s+/g, '').length;
          const baseParams = getFloorGeometryParams(shape, fIdx, Math.max(2, stackNotes.length));
          const dynamicH = Math.min(1.55, Math.max(0.72, 0.65 + words / 380));
          const isSel = note.id === selectedNoteId;

          addBuildingFloor(
            group,
            note,
            x,
            currentY,
            -0.55,
            { ...baseParams, h: dynamicH },
            isSel,
            isToday,
            `${date} · ${note.title}`,
            `${words} 字`
          );
          currentY += dynamicH + 0.05;
        });

        // Side cabins & trees for that exact day
        dayCabins.forEach((c, cIdx) => {
          addCabin(group, c, x - 0.7 + cIdx * 0.9, roadZ + 1.9, c.id === selectedNoteId);
        });
        dayTrees.forEach((t, tIdx) => {
          addTree(group, t, x + 0.65 - tIdx * 0.8, roadZ + 2.0, t.id === selectedNoteId);
        });

        const totalDayWords = dayNotes.reduce(
          (acc, n) => acc + (n.content || '').replace(/\s+/g, '').length,
          0
        );
        const hasSel = dayNotes.some((n) => n.id === selectedNoteId);
        const labelY = Math.max(1.3, currentY + 0.55);

        anchors.push({
          key: `day-${date}`,
          text: isToday ? `今天 ${date.slice(5)}` : date.slice(5),
          subtext: `${dayNotes.length} 念 · ${totalDayWords} 字`,
          worldPos: new THREE.Vector3(x, labelY, -0.55),
          kind: 'day',
          active: hasSel,
          isFocus: isToday,
          noteId: dayNotes[0]?.id,
        });
      });
    }

    pickablesRef.current = pickables;
    targetPositionsRef.current = targetPositions;
    labelAnchorsRef.current = anchors;
    setLabels(anchors);

    return () => {
      texturesToDispose.forEach((t) => t.dispose());
    };
  }, [meta, notes, selectedNoteId, viewMode, renderStyle]);

  // 3. Smooth camera reset when switching between Theme Town and Timeline Street
  useEffect(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const preset = defaultCameraForMode(viewMode);
    flyRef.current = {
      active: true,
      startTime: performance.now(),
      duration: 520,
      fromTarget: controls.target.clone(),
      toTarget: preset.target.clone(),
      fromZoom: camera.zoom,
      toZoom: preset.zoom,
    };
  }, [viewMode, defaultCameraForMode]);

  // 4. Smooth camera fly-to when user clicks a sidebar item or "带我过去"
  useEffect(() => {
    if (!focusRequest) return;
    const target = targetPositionsRef.current.get(focusRequest.targetKey);
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!target || !camera || !controls) return;

    flyRef.current = {
      active: true,
      startTime: performance.now(),
      duration: 600,
      fromTarget: controls.target.clone(),
      toTarget: target.clone(),
      fromZoom: camera.zoom,
      toZoom: Math.max(camera.zoom, 1.38),
    };
  }, [focusRequest]);

  const handleResetView = () => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const preset = defaultCameraForMode(viewMode);
    camera.position.copy(preset.pos);
    flyRef.current = {
      active: true,
      startTime: performance.now(),
      duration: 450,
      fromTarget: controls.target.clone(),
      toTarget: preset.target.clone(),
      fromZoom: camera.zoom,
      toZoom: preset.zoom,
    };
  };

  return (
    <div className="relative h-full w-full overflow-hidden select-none bg-[#F2EDE3]">
      {/* WebGL Canvas Host */}
      <div ref={containerRef} className="h-full w-full" />

      {/* Crisp Projected 2D Architectural Pill Labels */}
      <div ref={labelLayerRef} className="pointer-events-none absolute inset-0 overflow-hidden">
        {labels.map((item) => {
          if (item.kind === 'caption') {
            return (
              <div
                key={item.key}
                ref={(el) => {
                  if (el) labelElsRef.current.set(item.key, el);
                  else labelElsRef.current.delete(item.key);
                }}
                style={{ opacity: 0 }}
                className="absolute left-0 top-0 whitespace-nowrap text-[12px] font-medium tracking-wide text-ink-600/85"
              >
                {item.text}
              </div>
            );
          }

          if (item.kind === 'landmark') {
            return (
              <button
                key={item.key}
                type="button"
                ref={(el) => {
                  if (el) labelElsRef.current.set(item.key, el);
                  else labelElsRef.current.delete(item.key);
                }}
                style={{ opacity: 0 }}
                onClick={() => item.noteId && onSelectNote(item.noteId)}
                className={`pointer-events-auto absolute left-0 top-0 whitespace-nowrap rounded-md px-2 py-0.5 text-[11.5px] font-medium shadow-sm backdrop-blur-sm transition-colors ${
                  item.active
                    ? 'bg-ink-900 text-white'
                    : 'bg-paper-50/90 text-ink-800 border border-paper-400/80 hover:bg-white'
                }`}
              >
                {item.text}
              </button>
            );
          }

          return (
            <button
              key={item.key}
              type="button"
              ref={(el) => {
                if (el) labelElsRef.current.set(item.key, el);
                else labelElsRef.current.delete(item.key);
              }}
              style={{ opacity: 0 }}
              onClick={() => {
                if (item.themeId) onSelectTheme(item.themeId);
                else if (item.noteId) onSelectNote(item.noteId);
              }}
              className={`pointer-events-auto absolute left-0 top-0 flex flex-col items-center whitespace-nowrap rounded-md px-2.5 py-1 text-[12px] font-medium shadow-sm transition-colors ${
                item.isFocus
                  ? 'bg-[#E7A637] text-ink-900 shadow-amber-900/10'
                  : item.active
                  ? 'bg-ink-900 text-white'
                  : 'bg-paper-50/92 text-ink-800 border border-paper-400/80 hover:bg-white'
              }`}
            >
              <span>{item.text}</span>
              {item.subtext && (
                <span
                  className={`text-[10px] leading-tight ${
                    item.isFocus ? 'text-ink-900/75' : item.active ? 'text-white/75' : 'text-ink-400'
                  }`}
                >
                  {item.subtext}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Hover Floor/Object Tooltip */}
      {hoverInfo && (
        <div
          style={{
            left: Math.min(hoverInfo.x + 14, (containerRef.current?.clientWidth || 800) - 240),
            top: Math.max(12, hoverInfo.y - 44),
          }}
          className="pointer-events-none absolute z-20 max-w-[260px] rounded-lg border border-paper-400/90 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-sm"
        >
          <div className="truncate text-[12.5px] font-medium text-ink-900">{hoverInfo.title}</div>
          {hoverInfo.subtitle && (
            <div className="truncate text-[11px] text-ink-500">{hoverInfo.subtitle}</div>
          )}
        </div>
      )}

      {/* Subtle top-right view hints */}
      <div className="pointer-events-none absolute right-3 top-3 hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-paper-400/70 bg-paper-50/85 px-2.5 py-1 text-[11px] text-ink-500 backdrop-blur-sm sm:flex">
        <Compass className="h-3.5 w-3.5 shrink-0 text-ink-400" />
        <span>拖拽旋转 · 滚轮缩放 · 点击楼层/小屋/空地</span>
      </div>

      {/* Bottom Floating Control Pill (echoing Screenshot 1's bottom switcher) */}
      <div className="absolute bottom-4 left-1/2 z-10 flex max-w-[94%] -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-full border border-paper-400/90 bg-paper-50/95 p-1 shadow-md backdrop-blur-md">
        <button
          type="button"
          onClick={() => onViewModeChange('town')}
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11.5px] font-medium transition-all ${
            viewMode === 'town'
              ? 'bg-ink-900 text-white shadow-sm'
              : 'text-ink-600 hover:bg-paper-200'
          }`}
        >
          <Box className="h-3.5 w-3.5 shrink-0" />
          <span>主题小镇</span>
        </button>
        <button
          type="button"
          onClick={() => onViewModeChange('timeline')}
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11.5px] font-medium transition-all ${
            viewMode === 'timeline'
              ? 'bg-ink-900 text-white shadow-sm'
              : 'text-ink-600 hover:bg-paper-200'
          }`}
        >
          <Calendar className="h-3.5 w-3.5 shrink-0" />
          <span>时间长街</span>
        </button>

        <div className="mx-0.5 h-4 w-[1px] shrink-0 bg-paper-400" />

        <button
          type="button"
          onClick={() => onRenderStyleChange(renderStyle === 'solid' ? 'wireframe' : 'solid')}
          className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11.5px] font-medium text-ink-700 transition-colors hover:bg-paper-200"
          title="切换实景窗户 / 建筑骨架线框"
        >
          <Layers className="h-3.5 w-3.5 shrink-0" />
          <span>{renderStyle === 'solid' ? '实景窗' : '骨架线框'}</span>
        </button>

        <button
          type="button"
          onClick={handleResetView}
          className="flex shrink-0 items-center justify-center rounded-full p-1.5 text-ink-500 transition-colors hover:bg-paper-200 hover:text-ink-900"
          title="重置 3D 视角"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
