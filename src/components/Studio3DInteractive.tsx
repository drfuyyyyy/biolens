// ════════════════════════════════════════════════════════════════
// STUDIO 3D INTERACTIF — Three.js + zones cliquables
// ════════════════════════════════════════════════════════════════
// • Vraie semelle 3D tournable à la souris
// • Chaque zone est un mesh séparé (talon, voûte...) qu'on peut cliquer
// • Raycasting pour détecter le clic
// • State Zustand → tout change en direct quand on modifie
// ════════════════════════════════════════════════════════════════

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { useEditorStore, ZoneId, ZoneData } from "../store/editorStore";

// ── Contour anatomique du pied (normalisé) ────────────────────
const FOOT_SHAPE: [number, number][] = [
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

// ── Définition des zones (plage de y normalisé) ───────────────
const ZONE_RANGES: Record<ZoneId, { yMin: number; yMax: number }> = {
  orteils: { yMin: 0.00, yMax: 0.08 },
  avant:   { yMin: 0.08, yMax: 0.28 },
  medio:   { yMin: 0.28, yMax: 0.38 },
  voute:   { yMin: 0.38, yMax: 0.56 },
  arriere: { yMin: 0.56, yMax: 0.74 },
  talon:   { yMin: 0.74, yMax: 1.00 },
};

// ── Paramètres de la semelle ──────────────────────────────────
const SOLE_LENGTH = 270;  // mm
const SOLE_WIDTH = 90;    // mm
const SOLE_BASE_THICKNESS = 3;  // mm

interface Studio3DProps {
  height?: number;
}

export const Studio3DInteractive: React.FC<Studio3DProps> = ({ height = 500 }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    zoneMeshes: Map<ZoneId, THREE.Mesh>;
    hoverMesh: ZoneId | null;
    animId?: number;
  } | null>(null);

  const zones = useEditorStore((s) => s.zones);
  const selectedZone = useEditorStore((s) => s.selectedZone);
  const selectZone = useEditorStore((s) => s.selectZone);
  const side = useEditorStore((s) => s.side);

  // Utilise une ref pour avoir accès aux dernières zones dans les callbacks
  const zonesRef = useRef(zones);
  const selectedRef = useRef(selectedZone);
  zonesRef.current = zones;
  selectedRef.current = selectedZone;

  // ══ INIT THREE.JS (une seule fois) ══════════════════════════
  useEffect(() => {
    if (!mountRef.current) return;
    const mount = mountRef.current;
    const w = mount.clientWidth;
    const h = height;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#050514");

    // Camera
    const camera = new THREE.PerspectiveCamera(35, w / h, 1, 2000);
    camera.position.set(0, -350, 280);
    camera.lookAt(0, 0, 0);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(window.devicePixelRatio);
    mount.appendChild(renderer.domElement);

    // Lumières
    scene.add(new THREE.AmbientLight(0xffffff, 0.4));
    const mainLight = new THREE.DirectionalLight(0xffffff, 1.0);
    mainLight.position.set(100, -100, 200);
    scene.add(mainLight);
    const fillLight = new THREE.DirectionalLight(0x6366f1, 0.4);
    fillLight.position.set(-100, 100, 100);
    scene.add(fillLight);

    // Grille au sol
    const grid = new THREE.GridHelper(500, 25, 0x2a2a44, 0x1a1a2e);
    grid.rotation.x = Math.PI / 2;
    grid.position.z = -5;
    scene.add(grid);

    // Création des zones (meshes séparés)
    const zoneMeshes = new Map<ZoneId, THREE.Mesh>();
    sceneRef.current = { scene, camera, renderer, zoneMeshes, hoverMesh: null };

    buildZones();

    // ── Contrôles souris (rotation + zoom) ──
    let isDragging = false;
    let lastX = 0, lastY = 0;
    let rotX = 0, rotZ = 0;

    const soleGroup = new THREE.Group();
    scene.children.filter(c => c.userData.isSole).forEach(c => soleGroup.add(c));

    const onDown = (e: MouseEvent) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: MouseEvent) => {
      if (!isDragging || !sceneRef.current) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      rotZ += dx * 0.008;
      rotX += dy * 0.008;
      rotX = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, rotX));
      sceneRef.current.zoneMeshes.forEach((mesh) => {
        mesh.rotation.x = rotX;
        mesh.rotation.z = rotZ;
      });
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => { isDragging = false; };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const zoom = e.deltaY > 0 ? 1.1 : 0.9;
      camera.position.multiplyScalar(zoom);
    };

    // ── Click / Hover (raycasting) ──
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const getIntersects = (clientX: number, clientY: number) => {
      if (!sceneRef.current) return [];
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const meshes = Array.from(sceneRef.current.zoneMeshes.values());
      return raycaster.intersectObjects(meshes);
    };

    const onClick = (e: MouseEvent) => {
      // Ne sélectionne que si c'est un vrai clic (pas un drag)
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) return;

      const intersects = getIntersects(e.clientX, e.clientY);
      if (intersects.length > 0) {
        const zoneId = intersects[0].object.userData.zoneId as ZoneId;
        if (zoneId) selectZone(zoneId);
      }
    };

    const onHover = (e: MouseEvent) => {
      if (!sceneRef.current) return;
      const intersects = getIntersects(e.clientX, e.clientY);
      const hovered = intersects.length > 0
        ? (intersects[0].object.userData.zoneId as ZoneId)
        : null;

      if (hovered !== sceneRef.current.hoverMesh) {
        sceneRef.current.hoverMesh = hovered;
        renderer.domElement.style.cursor = hovered ? "pointer" : "grab";
        updateZoneColors();
      }
    };

    renderer.domElement.addEventListener("mousedown", (e) => {
      onDown(e);
    });
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    renderer.domElement.addEventListener("click", onClick);
    renderer.domElement.addEventListener("mousemove", onHover);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
    renderer.domElement.style.cursor = "grab";

    // ── Animation loop ──
    const animate = () => {
      if (!sceneRef.current) return;
      renderer.render(scene, camera);
      sceneRef.current.animId = requestAnimationFrame(animate);
    };
    animate();

    // ── Resize ──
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
      renderer.domElement.removeEventListener("click", onClick);
      renderer.domElement.removeEventListener("mousemove", onHover);
      renderer.domElement.removeEventListener("wheel", onWheel);
      renderer.dispose();
      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height]);

  // ══ BUILD ZONES (géométrie à partir du contour) ══════════════
  const buildZones = () => {
    if (!sceneRef.current) return;
    const { scene, zoneMeshes } = sceneRef.current;

    // Nettoyer anciens meshes
    zoneMeshes.forEach((m) => {
      scene.remove(m);
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
    zoneMeshes.clear();

    const currentZones = zonesRef.current;
    const isFlipped = side === "droit";

    (Object.keys(ZONE_RANGES) as ZoneId[]).forEach((zoneId) => {
      const zoneData = currentZones[zoneId];
      const range = ZONE_RANGES[zoneId];

      // Construire le polygone de cette zone (slice du contour)
      const polygon: THREE.Vector2[] = [];
      // Côté gauche du contour (y croissant)
      for (const [fx, fy] of FOOT_SHAPE) {
        if (fy >= range.yMin && fy <= range.yMax) {
          const x = (isFlipped ? 1 - fx : fx) * SOLE_WIDTH - SOLE_WIDTH / 2;
          const y = fy * SOLE_LENGTH - SOLE_LENGTH / 2;
          polygon.push(new THREE.Vector2(x, y));
        }
      }
      if (polygon.length < 3) return;

      // Trier par Y pour reconstruire le polygone proprement
      const leftSide = polygon.filter(p => p.x < 0).sort((a, b) => a.y - b.y);
      const rightSide = polygon.filter(p => p.x >= 0).sort((a, b) => b.y - a.y);
      const orderedPolygon = [...leftSide, ...rightSide];
      if (orderedPolygon.length < 3) return;

      const shape = new THREE.Shape(orderedPolygon);

      // Extrusion avec épaisseur = base + zone.epaisseur
      const thickness = SOLE_BASE_THICKNESS + zoneData.epaisseur;
      const extrudeSettings = {
        depth: thickness,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.8,
        bevelThickness: 0.8,
        steps: 1,
      };

      const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
      geometry.computeVertexNormals();

      const material = new THREE.MeshPhongMaterial({
        color: new THREE.Color(zoneData.color),
        specular: 0x222222,
        shininess: 50,
        flatShading: false,
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.userData.zoneId = zoneId;
      mesh.userData.isSole = true;
      scene.add(mesh);
      zoneMeshes.set(zoneId, mesh);
    });

    updateZoneColors();
  };

  // ══ UPDATE COLORS (sans rebuild) ═════════════════════════════
  const updateZoneColors = () => {
    if (!sceneRef.current) return;
    const { zoneMeshes, hoverMesh } = sceneRef.current;
    const currentZones = zonesRef.current;
    const currentSelected = selectedRef.current;

    zoneMeshes.forEach((mesh, zoneId) => {
      const zoneData = currentZones[zoneId];
      const material = mesh.material as THREE.MeshPhongMaterial;
      const isSelected = zoneId === currentSelected;
      const isHovered = zoneId === hoverMesh;

      material.color = new THREE.Color(zoneData.color);

      if (isSelected) {
        material.emissive = new THREE.Color(zoneData.color);
        material.emissiveIntensity = 0.4;
        material.opacity = 1;
      } else if (isHovered) {
        material.emissive = new THREE.Color(zoneData.color);
        material.emissiveIntensity = 0.2;
        material.opacity = 1;
      } else {
        material.emissive = new THREE.Color(0x000000);
        material.emissiveIntensity = 0;
        material.opacity = 0.85;
      }
      material.transparent = !isSelected;
      material.needsUpdate = true;
    });
  };

  // ══ REBUILD quand les propriétés de zones changent ═══════════
  useEffect(() => {
    // Rebuild complet si l'épaisseur change (géométrie change)
    buildZones();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    zones.talon.epaisseur, zones.arriere.epaisseur, zones.voute.epaisseur,
    zones.medio.epaisseur, zones.avant.epaisseur, zones.orteils.epaisseur,
    side,
  ]);

  // Juste update des couleurs si c'est la sélection qui change
  useEffect(() => {
    updateZoneColors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selectedZone,
    zones.talon.color, zones.arriere.color, zones.voute.color,
    zones.medio.color, zones.avant.color, zones.orteils.color,
  ]);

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
          background: "rgba(14,14,36,0.8)",
          fontSize: 10,
          color: "#94a3b8",
          fontFamily: "monospace",
          pointerEvents: "none",
        }}
      >
        🖱 Glisser pour tourner · Molette pour zoomer · Clic sur une zone
      </div>
    </div>
  );
};
