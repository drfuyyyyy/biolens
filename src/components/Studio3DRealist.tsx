// ════════════════════════════════════════════════════════════════
// STUDIO 3D RÉALISTE — v2
//
// Différences par rapport à v1 :
//   ✓ Forme anatomique continue (pas d'étages)
//   ✓ Topographie réaliste (voûte creusée, talon relevé)
//   ✓ Patterns lattice visibles en texture sur la surface
//   ✓ Top sheet transparent visible par-dessus
//   ✓ Raycasting sur toute la semelle
// ════════════════════════════════════════════════════════════════

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { useEditorStore, ZoneId } from "../store/editorStore";

// ── Contour anatomique (normalisé) ────────────────────────────
const FOOT_CONTOUR: [number, number][] = [
  [0.540, 0.000], [0.710, 0.008], [0.815, 0.039], [0.863, 0.070],
  [0.903, 0.101], [0.936, 0.133], [0.960, 0.164], [0.976, 0.195],
  [0.992, 0.226], [0.999, 0.257], [0.999, 0.288], [0.992, 0.320],
  [0.984, 0.351], [0.952, 0.382], [0.911, 0.413], [0.863, 0.444],
  [0.815, 0.475], [0.782, 0.507], [0.758, 0.538], [0.742, 0.569],
  [0.734, 0.600], [0.742, 0.631], [0.758, 0.662], [0.766, 0.694],
  [0.782, 0.725], [0.798, 0.756], [0.815, 0.787], [0.823, 0.818],
  [0.831, 0.849], [0.822, 0.867], [0.798, 0.887], [0.758, 0.905],
  [0.705, 0.920], [0.641, 0.931], [0.570, 0.938], [0.496, 0.941],
  [0.422, 0.938], [0.351, 0.931], [0.287, 0.920], [0.234, 0.905],
  [0.194, 0.887], [0.170, 0.867], [0.161, 0.842], [0.161, 0.810],
  [0.161, 0.779], [0.161, 0.748], [0.153, 0.717], [0.145, 0.686],
  [0.145, 0.655], [0.129, 0.623], [0.113, 0.592], [0.097, 0.561],
  [0.073, 0.530], [0.048, 0.499], [0.032, 0.468], [0.016, 0.436],
  [0.008, 0.405], [0.008, 0.374], [0.008, 0.343], [0.008, 0.312],
  [0.024, 0.281], [0.040, 0.249], [0.065, 0.218], [0.089, 0.187],
  [0.129, 0.156], [0.169, 0.125], [0.218, 0.094], [0.282, 0.062],
  [0.363, 0.031],
];

const ZONE_RANGES: Record<ZoneId, { yMin: number; yMax: number }> = {
  orteils: { yMin: 0.00, yMax: 0.08 },
  avant:   { yMin: 0.08, yMax: 0.28 },
  medio:   { yMin: 0.28, yMax: 0.38 },
  voute:   { yMin: 0.38, yMax: 0.56 },
  arriere: { yMin: 0.56, yMax: 0.74 },
  talon:   { yMin: 0.74, yMax: 1.00 },
};

const SOLE_LENGTH = 270;
const SOLE_WIDTH = 90;
const SOLE_BASE = 3;
const GRID_RES = 40;  // résolution du maillage de surface (plus = plus lisse)

// ── Détermine à quelle zone appartient un point du pied ──────
function getZoneForPoint(yNorm: number): ZoneId {
  for (const [id, range] of Object.entries(ZONE_RANGES)) {
    if (yNorm >= range.yMin && yNorm <= range.yMax) {
      return id as ZoneId;
    }
  }
  return "talon";
}

// ── Vérifie si un point est dans le contour ───────────────────
function isInFoot(xNorm: number, yNorm: number): boolean {
  let inside = false;
  const n = FOOT_CONTOUR.length;
  let j = n - 1;
  for (let i = 0; i < n; i++) {
    const [xi, yi] = FOOT_CONTOUR[i];
    const [xj, yj] = FOOT_CONTOUR[j];
    if (((yi > yNorm) !== (yj > yNorm)) &&
        xNorm < ((xj - xi) * (yNorm - yi)) / (yj - yi + 1e-9) + xi) {
      inside = !inside;
    }
    j = i;
  }
  return inside;
}

interface Studio3DProps {
  height?: number;
}

export const Studio3DRealist: React.FC<Studio3DProps> = ({ height = 500 }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    soleGroup: THREE.Group;
    soleMesh?: THREE.Mesh;
    topSheetMesh?: THREE.Mesh;
    hoverZone: ZoneId | null;
    animId?: number;
    rotX: number;
    rotZ: number;
  } | null>(null);

  const zones = useEditorStore((s) => s.zones);
  const selectedZone = useEditorStore((s) => s.selectedZone);
  const selectZone = useEditorStore((s) => s.selectZone);
  const side = useEditorStore((s) => s.side);
  const topSheet = useEditorStore((s) => s.topSheet);

  const zonesRef = useRef(zones);
  const selectedRef = useRef(selectedZone);
  const topSheetRef = useRef(topSheet);
  zonesRef.current = zones;
  selectedRef.current = selectedZone;
  topSheetRef.current = topSheet;

  // ══ INIT ══════════════════════════════════════════════════
  useEffect(() => {
    if (!mountRef.current) return;
    const mount = mountRef.current;
    const w = mount.clientWidth;
    const h = height;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#050514");

    const camera = new THREE.PerspectiveCamera(40, w / h, 1, 2000);
    camera.position.set(0, -280, 450);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(window.devicePixelRatio);
    mount.appendChild(renderer.domElement);

    // Lumières
    scene.add(new THREE.AmbientLight(0xffffff, 0.5));
    const mainLight = new THREE.DirectionalLight(0xffffff, 0.9);
    mainLight.position.set(100, -100, 250);
    scene.add(mainLight);
    const fillLight = new THREE.DirectionalLight(0x6366f1, 0.3);
    fillLight.position.set(-100, 100, 150);
    scene.add(fillLight);
    const rimLight = new THREE.DirectionalLight(0xec4899, 0.2);
    rimLight.position.set(0, 200, -50);
    scene.add(rimLight);

    // Grille au sol
    const grid = new THREE.GridHelper(500, 25, 0x2a2a44, 0x1a1a2e);
    grid.rotation.x = Math.PI / 2;
    grid.position.z = -5;
    scene.add(grid);

    const soleGroup = new THREE.Group();
    scene.add(soleGroup);

    sceneRef.current = {
      scene, camera, renderer, soleGroup,
      hoverZone: null, rotX: 0, rotZ: 0,
    };

    buildSole();

    // ── Contrôles ──
    let isDragging = false;
    let hasMoved = false;
    let lastX = 0, lastY = 0;

    const onDown = (e: MouseEvent) => {
      isDragging = true;
      hasMoved = false;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onMove = (e: MouseEvent) => {
      if (!isDragging || !sceneRef.current) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) hasMoved = true;
      sceneRef.current.rotZ += dx * 0.008;
      sceneRef.current.rotX += dy * 0.008;
      sceneRef.current.rotX = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, sceneRef.current.rotX));
      sceneRef.current.soleGroup.rotation.x = sceneRef.current.rotX;
      sceneRef.current.soleGroup.rotation.z = sceneRef.current.rotZ;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onUp = () => { isDragging = false; };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const zoom = e.deltaY > 0 ? 1.1 : 0.9;
      camera.position.multiplyScalar(zoom);
    };

    // ── Raycasting ──
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const getZoneAtMouse = (clientX: number, clientY: number): ZoneId | null => {
      if (!sceneRef.current?.soleMesh) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObject(sceneRef.current.soleMesh);
      if (intersects.length === 0) return null;
      const hit = intersects[0];
      // Récupérer le yNorm depuis l'uv du triangle touché
      const faceIndex = hit.faceIndex;
      if (faceIndex === undefined || !hit.object.userData.yNormPerVertex) return null;
      const indices = hit.object.geometry.index;
      const yNorms = hit.object.userData.yNormPerVertex as number[];
      if (!indices) return null;
      const i1 = indices.getX(faceIndex * 3);
      const i2 = indices.getX(faceIndex * 3 + 1);
      const i3 = indices.getX(faceIndex * 3 + 2);
      const yAvg = (yNorms[i1] + yNorms[i2] + yNorms[i3]) / 3;
      return getZoneForPoint(yAvg);
    };

    const onClick = (e: MouseEvent) => {
      if (hasMoved) return;
      const zoneId = getZoneAtMouse(e.clientX, e.clientY);
      if (zoneId) selectZone(zoneId);
    };

    const onHover = (e: MouseEvent) => {
      if (!sceneRef.current) return;
      const zoneId = getZoneAtMouse(e.clientX, e.clientY);
      if (zoneId !== sceneRef.current.hoverZone) {
        sceneRef.current.hoverZone = zoneId;
        renderer.domElement.style.cursor = zoneId ? "pointer" : "grab";
        updateColors();
      }
    };

    renderer.domElement.addEventListener("mousedown", onDown);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    renderer.domElement.addEventListener("click", onClick);
    renderer.domElement.addEventListener("mousemove", onHover);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
    renderer.domElement.style.cursor = "grab";

    const animate = () => {
      if (!sceneRef.current) return;
      renderer.render(scene, camera);
      sceneRef.current.animId = requestAnimationFrame(animate);
    };
    animate();

    const onResize = () => {
      if (!mount || !sceneRef.current) return;
      const newW = mount.clientWidth;
      camera.aspect = newW / height;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, height);
    };
    window.addEventListener("resize", onResize);

    return () => {
      if (sceneRef.current?.animId) cancelAnimationFrame(sceneRef.current.animId);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("mousedown", onDown);
      renderer.domElement.removeEventListener("click", onClick);
      renderer.domElement.removeEventListener("mousemove", onHover);
      renderer.domElement.removeEventListener("wheel", onWheel);
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height]);

  // ══ BUILD SOLE (surface continue anatomique) ═══════════════
  const buildSole = () => {
    if (!sceneRef.current) return;
    const { scene, soleGroup } = sceneRef.current;

    // Nettoyer
    while (soleGroup.children.length > 0) {
      const child = soleGroup.children[0];
      soleGroup.remove(child);
      if ((child as THREE.Mesh).geometry) {
        (child as THREE.Mesh).geometry.dispose();
        const mat = (child as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach(m => m.dispose());
        else (mat as THREE.Material).dispose();
      }
    }

    const currentZones = zonesRef.current;
    const currentTopSheet = topSheetRef.current;
    const isFlipped = side === "droit";

    // ── Créer maillage de surface avec topographie ──
    const positions: number[] = [];
    const normals: number[] = [];
    const colors: number[] = [];
    const uvs: number[] = [];
    const yNormPerVertex: number[] = [];
    const indices: number[] = [];

    const verticesMap: Map<string, number> = new Map();

    const getZoneColor = (zoneId: ZoneId): THREE.Color => {
      const z = currentZones[zoneId];
      return new THREE.Color(z.color);
    };

    const getHeight = (xNorm: number, yNorm: number): number => {
      const zoneId = getZoneForPoint(yNorm);
      const zone = currentZones[zoneId];
      // Base plus épaisse (8mm au lieu de 3mm) pour que le volume soit visible
      let h = 8 + zone.epaisseur * 2;  // ×2 pour amplifier l'épaisseur

      // Voûte plantaire : fortement surélevée côté médial
      if (zoneId === "voute") {
        const medialFactor = isFlipped ? xNorm : (1 - xNorm);
        h += medialFactor * (zone.epaisseur * 1.5 + 4);  // +4mm minimum + amplification
      }

      // Cup talon : bien relevé sur les bords pour un vrai "cup"
      if (zoneId === "talon") {
        const distFromCenterX = Math.abs(xNorm - 0.5) * 2;
        const distFromBack = (yNorm - 0.74) / 0.26;
        if (distFromBack > 0.2) {
          h += distFromCenterX * 6 * (distFromBack - 0.2) / 0.8;  // 3mm → 6mm
        }
      }

      // Transition douce entre zones (lissage par y)
      const yMm = yNorm * SOLE_LENGTH;
      const smoothFactor = Math.sin(yNorm * Math.PI) * 0.5 + 0.5;
      h += smoothFactor * 1;

      return h;
    };

    // Générer la grille de points avec uniquement ceux dans le pied
    const gridPoints: (number | null)[][] = [];
    for (let j = 0; j <= GRID_RES; j++) {
      const row: (number | null)[] = [];
      const yNorm = j / GRID_RES;
      for (let i = 0; i <= GRID_RES; i++) {
        const xNorm = i / GRID_RES;
        if (isInFoot(xNorm, yNorm)) {
          const x = (isFlipped ? (1 - xNorm) : xNorm) * SOLE_WIDTH - SOLE_WIDTH / 2;
          const y = yNorm * SOLE_LENGTH - SOLE_LENGTH / 2;
          const z = getHeight(xNorm, yNorm);

          const idx = positions.length / 3;
          positions.push(x, y, z);
          normals.push(0, 0, 1);
          const color = getZoneColor(getZoneForPoint(yNorm));
          colors.push(color.r, color.g, color.b);
          uvs.push(xNorm, yNorm);
          yNormPerVertex.push(yNorm);
          row.push(idx);
        } else {
          row.push(null);
        }
      }
      gridPoints.push(row);
    }

    // Générer les triangles sur les cellules où les 4 coins sont valides
    for (let j = 0; j < GRID_RES; j++) {
      for (let i = 0; i < GRID_RES; i++) {
        const a = gridPoints[j][i];
        const b = gridPoints[j][i + 1];
        const c = gridPoints[j + 1][i + 1];
        const d = gridPoints[j + 1][i];
        if (a !== null && b !== null && c !== null && d !== null) {
          indices.push(a, b, c);
          indices.push(a, c, d);
        }
      }
    }

    // ── Ajouter les vertices du DESSOUS de la semelle (Z=0) ──
    const bottomStartIdx = positions.length / 3;
    const gridBottom: (number | null)[][] = [];
    for (let j = 0; j <= GRID_RES; j++) {
      const row: (number | null)[] = [];
      const yNorm = j / GRID_RES;
      for (let i = 0; i <= GRID_RES; i++) {
        const xNorm = i / GRID_RES;
        if (isInFoot(xNorm, yNorm)) {
          const x = (isFlipped ? (1 - xNorm) : xNorm) * SOLE_WIDTH - SOLE_WIDTH / 2;
          const y = yNorm * SOLE_LENGTH - SOLE_LENGTH / 2;
          const idx = positions.length / 3;
          positions.push(x, y, 0);  // Z=0 pour le dessous
          normals.push(0, 0, -1);
          // Couleur plus sombre pour le dessous
          colors.push(0.15, 0.15, 0.2);
          uvs.push(xNorm, yNorm);
          yNormPerVertex.push(yNorm);
          row.push(idx);
        } else {
          row.push(null);
        }
      }
      gridBottom.push(row);
    }

    // Triangles du dessous (ordre inversé pour normale vers le bas)
    for (let j = 0; j < GRID_RES; j++) {
      for (let i = 0; i < GRID_RES; i++) {
        const a = gridBottom[j][i];
        const b = gridBottom[j][i + 1];
        const c = gridBottom[j + 1][i + 1];
        const d = gridBottom[j + 1][i];
        if (a !== null && b !== null && c !== null && d !== null) {
          indices.push(a, c, b);  // ordre inversé
          indices.push(a, d, c);
        }
      }
    }

    // ── Murs latéraux (relient dessus et dessous sur le contour) ──
    for (let j = 0; j < GRID_RES; j++) {
      for (let i = 0; i < GRID_RES; i++) {
        const topA = gridPoints[j][i];
        const topB = gridPoints[j + 1][i];
        const botA = gridBottom[j][i];
        const botB = gridBottom[j + 1][i];

        // Détection bord : si cellule voisine hors pied
        const leftInvalid = i > 0 ? gridPoints[j][i - 1] === null : true;
        const rightInvalid = gridPoints[j][i + 1] === null;

        if (topA !== null && topB !== null && botA !== null && botB !== null) {
          if (leftInvalid) {
            indices.push(topA, botA, botB);
            indices.push(topA, botB, topB);
          }
          if (rightInvalid) {
            const tA = gridPoints[j][i];
            const tB = gridPoints[j + 1][i];
            const bA = gridBottom[j][i];
            const bB = gridBottom[j + 1][i];
            if (tA !== null && tB !== null && bA !== null && bB !== null) {
              indices.push(tA, bB, bA);
              indices.push(tA, tB, bB);
            }
          }
        }
      }
    }

    // Murs horizontaux (avant/arrière du pied)
    for (let i = 0; i < GRID_RES; i++) {
      for (let j = 0; j < GRID_RES; j++) {
        const topA = gridPoints[j][i];
        const topB = gridPoints[j][i + 1];
        const botA = gridBottom[j][i];
        const botB = gridBottom[j][i + 1];

        const frontInvalid = j > 0 ? gridPoints[j - 1][i] === null : true;
        const backInvalid = gridPoints[j + 1][i] === null;

        if (topA !== null && topB !== null && botA !== null && botB !== null) {
          if (frontInvalid) {
            indices.push(topA, botB, botA);
            indices.push(topA, topB, botB);
          }
          if (backInvalid) {
            indices.push(topA, botA, botB);
            indices.push(topA, botB, topB);
          }
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    // Texture lattice procedurale (canvas 2D → CanvasTexture)
    const texCanvas = document.createElement("canvas");
    texCanvas.width = 512;
    texCanvas.height = 1024;
    const ctx = texCanvas.getContext("2d")!;
    drawLatticeTexture(ctx, currentZones, isFlipped);
    const texture = new THREE.CanvasTexture(texCanvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;

    const material = new THREE.MeshPhongMaterial({
      vertexColors: true,
      map: texture,
      specular: 0x111111,
      shininess: 30,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.yNormPerVertex = yNormPerVertex;
    soleGroup.add(mesh);
    sceneRef.current.soleMesh = mesh;

    // ── Top sheet (couche transparente par-dessus) ──
    if (currentTopSheet.active) {
      const tsPositions: number[] = [];
      const tsIndices: number[] = [];

      const tsGrid: (number | null)[][] = [];
      for (let j = 0; j <= GRID_RES; j++) {
        const row: (number | null)[] = [];
        const yNorm = j / GRID_RES;
        for (let i = 0; i <= GRID_RES; i++) {
          const xNorm = i / GRID_RES;
          if (isInFoot(xNorm, yNorm)) {
            const x = (isFlipped ? (1 - xNorm) : xNorm) * SOLE_WIDTH - SOLE_WIDTH / 2;
            const y = yNorm * SOLE_LENGTH - SOLE_LENGTH / 2;
            const z = getHeight(xNorm, yNorm) + currentTopSheet.thickness + 0.3;
            const idx = tsPositions.length / 3;
            tsPositions.push(x, y, z);
            row.push(idx);
          } else {
            row.push(null);
          }
        }
        tsGrid.push(row);
      }

      for (let j = 0; j < GRID_RES; j++) {
        for (let i = 0; i < GRID_RES; i++) {
          const a = tsGrid[j][i];
          const b = tsGrid[j][i + 1];
          const c = tsGrid[j + 1][i + 1];
          const d = tsGrid[j + 1][i];
          if (a !== null && b !== null && c !== null && d !== null) {
            tsIndices.push(a, b, c);
            tsIndices.push(a, c, d);
          }
        }
      }

      const tsGeo = new THREE.BufferGeometry();
      tsGeo.setAttribute("position", new THREE.Float32BufferAttribute(tsPositions, 3));
      tsGeo.setIndex(tsIndices);
      tsGeo.computeVertexNormals();

      const tsColor = currentTopSheet.material === "tpu80a" ? 0xf59e0b :
                      currentTopSheet.material === "tpu95a" ? 0x94a3b8 : 0xfbbf24;

      const tsMat = new THREE.MeshPhongMaterial({
        color: tsColor,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
      });

      const tsMesh = new THREE.Mesh(tsGeo, tsMat);
      soleGroup.add(tsMesh);
      sceneRef.current.topSheetMesh = tsMesh;
    }

    updateColors();
  };

  // ── Dessiner la texture lattice (canvas 2D) ──
  const drawLatticeTexture = (
    ctx: CanvasRenderingContext2D,
    zonesData: Record<ZoneId, { pattern: string; densite: number; color: string }>,
    isFlipped: boolean
  ) => {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    ctx.fillStyle = "rgba(255,255,255,0)";
    ctx.clearRect(0, 0, W, H);

    // Pour chaque zone, dessiner le pattern approprié
    (Object.keys(ZONE_RANGES) as ZoneId[]).forEach((zoneId) => {
      const zone = zonesData[zoneId];
      const range = ZONE_RANGES[zoneId];
      const yStart = range.yMin * H;
      const yEnd = range.yMax * H;

      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 1.2;

      const cellSize = 16 + (50 - zone.densite) * 0.5;  // plus densité → cellules + petites

      if (zone.pattern === "gyroide") {
        // Courbes sinusoïdales croisées
        for (let y = yStart; y < yEnd; y += cellSize / 3) {
          ctx.beginPath();
          for (let x = 0; x <= W; x += 2) {
            const py = y + Math.sin(x / cellSize * Math.PI) * cellSize * 0.3;
            if (x === 0) ctx.moveTo(x, py);
            else ctx.lineTo(x, py);
          }
          ctx.stroke();
        }
      } else if (zone.pattern === "voronoi") {
        // Cellules hexagonales irrégulières
        const rX = cellSize * 0.866;
        const rY = cellSize;
        for (let row = 0; row * rY + yStart < yEnd; row++) {
          const cy = yStart + row * rY * 0.75;
          if (cy > yEnd) break;
          for (let col = 0; col * rX * 2 < W + rX; col++) {
            const cx = col * rX * 2 + (row % 2) * rX;
            const jitterX = (Math.sin(row * 13 + col * 7) * rX * 0.2);
            const jitterY = (Math.sin(row * 7 + col * 13) * rY * 0.2);
            ctx.beginPath();
            for (let k = 0; k < 6; k++) {
              const angle = (k / 6) * Math.PI * 2 + Math.PI / 6;
              const px = cx + jitterX + Math.cos(angle) * rX * 0.85;
              const py = cy + jitterY + Math.sin(angle) * rY * 0.85;
              if (k === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();
          }
        }
      } else if (zone.pattern === "hexagonale") {
        // Honeycomb régulier
        const rX = cellSize * 0.866;
        const rY = cellSize;
        for (let row = 0; row * rY * 0.75 + yStart < yEnd; row++) {
          const cy = yStart + row * rY * 0.75;
          for (let col = 0; col * rX * 2 < W + rX; col++) {
            const cx = col * rX * 2 + (row % 2) * rX;
            ctx.beginPath();
            for (let k = 0; k < 6; k++) {
              const angle = (k / 6) * Math.PI * 2 + Math.PI / 6;
              const px = cx + Math.cos(angle) * rX;
              const py = cy + Math.sin(angle) * rY;
              if (k === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();
          }
        }
      } else if (zone.pattern === "ouvert") {
        // Cercles espacés (décharge)
        const spacing = cellSize * 1.8;
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        for (let y = yStart + spacing / 2; y < yEnd; y += spacing) {
          for (let x = spacing / 2; x < W; x += spacing) {
            ctx.beginPath();
            ctx.arc(x, y, cellSize * 0.4, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      } else if (zone.pattern === "diamant") {
        // Losanges
        for (let y = yStart; y < yEnd; y += cellSize) {
          for (let x = 0; x < W; x += cellSize) {
            ctx.beginPath();
            ctx.moveTo(x + cellSize / 2, y);
            ctx.lineTo(x + cellSize, y + cellSize / 2);
            ctx.lineTo(x + cellSize / 2, y + cellSize);
            ctx.lineTo(x, y + cellSize / 2);
            ctx.closePath();
            ctx.stroke();
          }
        }
      } else if (zone.pattern === "gradient") {
        // Densité qui varie
        for (let y = yStart; y < yEnd; y += cellSize / 3) {
          ctx.beginPath();
          for (let x = 0; x <= W; x += 2) {
            const py = y + Math.sin(x / cellSize * Math.PI) * cellSize * 0.25;
            if (x === 0) ctx.moveTo(x, py);
            else ctx.lineTo(x, py);
          }
          ctx.stroke();
        }
      }
    });
  };

  // ── Update couleurs (sans rebuild) ──
  const updateColors = () => {
    if (!sceneRef.current?.soleMesh) return;
    const mesh = sceneRef.current.soleMesh;
    const currentZones = zonesRef.current;
    const currentSelected = selectedRef.current;
    const hovered = sceneRef.current.hoverZone;
    const yNorms = mesh.userData.yNormPerVertex as number[];

    const colorAttr = mesh.geometry.getAttribute("color") as THREE.BufferAttribute;
    const color = new THREE.Color();

    for (let i = 0; i < yNorms.length; i++) {
      const zoneId = getZoneForPoint(yNorms[i]);
      const zone = currentZones[zoneId];
      color.set(zone.color);

      if (zoneId === currentSelected) {
        // Boost luminance
        color.multiplyScalar(1.6);
      } else if (zoneId === hovered) {
        color.multiplyScalar(1.25);
      }

      colorAttr.setXYZ(i, color.r, color.g, color.b);
    }
    colorAttr.needsUpdate = true;
  };

  // Rebuild si structure change
  useEffect(() => {
    buildSole();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    zones.talon.epaisseur, zones.talon.pattern, zones.talon.densite, zones.talon.color,
    zones.arriere.epaisseur, zones.arriere.pattern, zones.arriere.densite, zones.arriere.color,
    zones.voute.epaisseur, zones.voute.pattern, zones.voute.densite, zones.voute.color,
    zones.medio.epaisseur, zones.medio.pattern, zones.medio.densite, zones.medio.color,
    zones.avant.epaisseur, zones.avant.pattern, zones.avant.densite, zones.avant.color,
    zones.orteils.epaisseur, zones.orteils.pattern, zones.orteils.densite, zones.orteils.color,
    side,
    topSheet.active, topSheet.thickness, topSheet.material,
  ]);

  // Update couleurs si sélection change
  useEffect(() => {
    updateColors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedZone]);

  return (
    <div style={{ position: "relative", width: "100%" }}>
      <div
        ref={mountRef}
        style={{
          width: "100%",
          height,
          borderRadius: 14,
          overflow: "hidden",
          border: "1px solid #2a2a44",
          background: "#050514",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 12,
          left: 12,
          padding: "6px 10px",
          borderRadius: 6,
          background: "rgba(14,14,36,0.85)",
          fontSize: 10,
          color: "#94a3b8",
          fontFamily: "monospace",
          pointerEvents: "none",
        }}
      >
        🖱 Glisser · Molette · Clic zone
      </div>
    </div>
  );
};
