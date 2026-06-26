import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { ZoneGeometryData, ZoneConfig } from "./useInsoleGeometry";
import { ZONE_COLORS } from "./ZoneMesh";

interface LatticeOverlayProps {
  data: ZoneGeometryData;
  zone: ZoneConfig;
}

export const LatticeOverlay: React.FC<LatticeOverlayProps> = ({ data, zone }) => {
  if (!zone.active) return null;

  if (zone.infillPattern === "rectilinear") {
    return <RectilinearLattice data={data} zone={zone} />;
  }

  return <GyroidLattice data={data} zone={zone} />;
};

const RectilinearLattice: React.FC<LatticeOverlayProps> = ({ data, zone }) => {
  const geometry = useMemo(() => {
    const spacing = THREE.MathUtils.clamp(7.8 / Math.max(zone.infillDensity, 8), 0.16, 0.62);
    const halfWidth = data.widthAtCenter / 2;
    const [zMin, zMax] = data.lengthRange;
    const vertices: number[] = [];
    const y = data.height + 0.035;

    for (let x = -halfWidth; x <= halfWidth; x += spacing) {
      vertices.push(x, y, zMin + 0.12, x, y, zMax - 0.12);
    }
    for (let z = zMin + 0.12; z <= zMax - 0.12; z += spacing) {
      vertices.push(-halfWidth * 0.88, y, z, halfWidth * 0.88, y, z);
    }

    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    return lineGeometry;
  }, [data.height, data.lengthRange, data.widthAtCenter, zone.infillDensity]);

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color={ZONE_COLORS[data.id].lattice} transparent opacity={0.82} />
    </lineSegments>
  );
};

const GyroidLattice: React.FC<LatticeOverlayProps> = ({ data, zone }) => {
  const { matrices, count } = useMemo(() => {
    const freq = THREE.MathUtils.lerp(0.45, 1.4, zone.infillDensity / 100);
    const step = THREE.MathUtils.clamp(1.6 / Math.max(zone.infillDensity / 20, 0.8), 0.36, 0.92);
    const halfWidth = data.widthAtCenter / 2;
    const [zMin, zMax] = data.lengthRange;
    const dummy = new THREE.Object3D();
    const result: THREE.Matrix4[] = [];

    for (let x = -halfWidth * 0.9; x <= halfWidth * 0.9; x += step) {
      for (let z = zMin + 0.16; z <= zMax - 0.16; z += step) {
        const wave = Math.sin(x * freq * 2.1) * Math.cos(z * freq * 2.1);
        if (wave > -0.12) {
          dummy.position.set(x, data.height + 0.045 + wave * 0.025, z);
          dummy.scale.setScalar(THREE.MathUtils.lerp(0.045, 0.085, zone.infillDensity / 100));
          dummy.updateMatrix();
          result.push(dummy.matrix.clone());
        }
      }
    }

    return { matrices: result, count: result.length };
  }, [data.height, data.lengthRange, data.widthAtCenter, zone.infillDensity]);

  return (
    <GyroidInstances matrices={matrices} count={count} color={ZONE_COLORS[data.id].lattice} />
  );
};

const GyroidInstances: React.FC<{ matrices: THREE.Matrix4[]; count: number; color: string }> = ({ matrices, count, color }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
  }, [matrices]);

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial color={color} transparent opacity={0.78} />
    </instancedMesh>
  );
};
