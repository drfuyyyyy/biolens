// ════════════════════════════════════════════════════════════════
// PREVIEW 3D — Visualisation interactive du STL (Three.js/WebGL)
// L'utilisateur peut tourner la semelle à la souris
//
// Dépendance : three
//   npm install three @types/three
// ════════════════════════════════════════════════════════════════

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { TOKENS, RADIUS, FONT } from "../theme/tokens";

interface Preview3DProps {
  stlContent: string | null;
  color?: string;
  height?: number;
}

/**
 * Parse le STL ASCII en BufferGeometry Three.js.
 */
function parseSTL(stl: string): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];

  const facetRegex = /facet normal\s+([-\d.e+]+)\s+([-\d.e+]+)\s+([-\d.e+]+)[\s\S]*?vertex\s+([-\d.e+]+)\s+([-\d.e+]+)\s+([-\d.e+]+)[\s\S]*?vertex\s+([-\d.e+]+)\s+([-\d.e+]+)\s+([-\d.e+]+)[\s\S]*?vertex\s+([-\d.e+]+)\s+([-\d.e+]+)\s+([-\d.e+]+)/g;

  let m;
  while ((m = facetRegex.exec(stl)) !== null) {
    const nx = +m[1], ny = +m[2], nz = +m[3];
    for (let i = 0; i < 3; i++) {
      positions.push(+m[4 + i * 3], +m[5 + i * 3], +m[6 + i * 3]);
      normals.push(nx, ny, nz);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.computeBoundingBox();
  return geo;
}

export const Preview3D: React.FC<Preview3DProps> = ({ stlContent, color = TOKENS.accent, height = 400 }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    mesh?: THREE.Mesh;
    animId?: number;
  } | null>(null);
  const rotationRef = useRef({ x: 0, y: 0, dragging: false, lastX: 0, lastY: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Init Three.js une seule fois
  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    const w = container.clientWidth;
    const h = height;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(TOKENS.bg);

    const camera = new THREE.PerspectiveCamera(45, w / h, 1, 2000);
    camera.position.set(0, -250, 250);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(renderer.domElement);

    // Lumières
    const ambient = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambient);
    const dir1 = new THREE.DirectionalLight(0xffffff, 0.8);
    dir1.position.set(100, 100, 200);
    scene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0x6366f1, 0.3);
    dir2.position.set(-100, -100, 100);
    scene.add(dir2);

    // Sol gridded
    const gridHelper = new THREE.GridHelper(400, 40, 0x2a2a44, 0x1a1a2e);
    gridHelper.rotation.x = Math.PI / 2;
    scene.add(gridHelper);

    sceneRef.current = { scene, camera, renderer };

    // Contrôles souris
    const onDown = (e: MouseEvent) => {
      rotationRef.current.dragging = true;
      rotationRef.current.lastX = e.clientX;
      rotationRef.current.lastY = e.clientY;
    };
    const onMove = (e: MouseEvent) => {
      if (!rotationRef.current.dragging) return;
      const dx = e.clientX - rotationRef.current.lastX;
      const dy = e.clientY - rotationRef.current.lastY;
      rotationRef.current.y += dx * 0.01;
      rotationRef.current.x += dy * 0.01;
      rotationRef.current.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, rotationRef.current.x));
      rotationRef.current.lastX = e.clientX;
      rotationRef.current.lastY = e.clientY;
    };
    const onUp = () => { rotationRef.current.dragging = false; };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const zoom = e.deltaY > 0 ? 1.1 : 0.9;
      camera.position.multiplyScalar(zoom);
    };

    renderer.domElement.addEventListener("mousedown", onDown);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

    // Boucle de rendu
    const animate = () => {
      if (!sceneRef.current) return;
      const { scene, camera, renderer, mesh } = sceneRef.current;
      if (mesh) {
        mesh.rotation.x = rotationRef.current.x;
        mesh.rotation.z = rotationRef.current.y;
      }
      renderer.render(scene, camera);
      sceneRef.current.animId = requestAnimationFrame(animate);
    };
    animate();

    // Resize
    const onResize = () => {
      if (!containerRef.current || !sceneRef.current) return;
      const newW = containerRef.current.clientWidth;
      sceneRef.current.camera.aspect = newW / height;
      sceneRef.current.camera.updateProjectionMatrix();
      sceneRef.current.renderer.setSize(newW, height);
    };
    window.addEventListener("resize", onResize);

    return () => {
      if (sceneRef.current?.animId) cancelAnimationFrame(sceneRef.current.animId);
      renderer.domElement.removeEventListener("mousedown", onDown);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      container.removeChild(renderer.domElement);
      sceneRef.current = null;
    };
  }, [height]);

  // Charger le mesh quand le STL change
  useEffect(() => {
    if (!sceneRef.current || !stlContent) return;
    setLoading(true);
    setError(null);
    try {
      // Retirer l'ancien mesh
      if (sceneRef.current.mesh) {
        sceneRef.current.scene.remove(sceneRef.current.mesh);
        sceneRef.current.mesh.geometry.dispose();
        (sceneRef.current.mesh.material as THREE.Material).dispose();
      }

      const geo = parseSTL(stlContent);
      // Centrer le mesh
      geo.computeBoundingBox();
      if (geo.boundingBox) {
        const center = new THREE.Vector3();
        geo.boundingBox.getCenter(center);
        geo.translate(-center.x, -center.y, -center.z);
      }

      const mat = new THREE.MeshPhongMaterial({
        color: new THREE.Color(color),
        specular: 0x222222,
        shininess: 30,
        side: THREE.DoubleSide,
        flatShading: false,
      });

      const mesh = new THREE.Mesh(geo, mat);
      sceneRef.current.scene.add(mesh);
      sceneRef.current.mesh = mesh;

      // Ajuster caméra selon taille
      if (geo.boundingBox) {
        const size = new THREE.Vector3();
        geo.boundingBox.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z);
        const dist = maxDim * 1.5;
        sceneRef.current.camera.position.set(0, -dist, dist * 0.6);
        sceneRef.current.camera.lookAt(0, 0, 0);
      }
      setLoading(false);
    } catch (e) {
      setError("Erreur de parsing STL");
      setLoading(false);
    }
  }, [stlContent, color]);

  return (
    <div style={{ position: "relative" as const }}>
      <div
        ref={containerRef}
        style={{
          width: "100%",
          height,
          borderRadius: RADIUS.md,
          overflow: "hidden" as const,
          cursor: "grab",
          border: `1px solid ${TOKENS.border}`,
        }}
      />
      {(loading || error || !stlContent) && (
        <div style={{
          position: "absolute" as const,
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: TOKENS.bg + "cc",
          borderRadius: RADIUS.md,
          pointerEvents: "none" as const,
        }}>
          <div style={{
            fontSize: FONT.size.sm,
            color: error ? TOKENS.red : TOKENS.muted,
            fontFamily: FONT.mono,
            textAlign: "center" as const,
          }}>
            {error || (loading ? "⟳ Chargement du modèle 3D..." : "Générez une semelle pour la voir ici")}
          </div>
        </div>
      )}
      {stlContent && !loading && !error && (
        <div style={{
          position: "absolute" as const,
          bottom: 8,
          left: 8,
          padding: "4px 8px",
          borderRadius: 6,
          background: TOKENS.card + "cc",
          fontSize: FONT.size.xs,
          color: TOKENS.muted,
          fontFamily: FONT.mono,
          pointerEvents: "none" as const,
        }}>
          🖱 Glisser pour tourner · Molette pour zoom
        </div>
      )}
    </div>
  );
};
