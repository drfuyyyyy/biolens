import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

// A capsule-shaped body segment between two joints
export function BodySegment({ 
  start, 
  end, 
  radius = 0.06,
  color = "#1a3a4a",
  emissive = "#0a1520",
  opacity = 0.85 
}: {
  start: [number, number, number];
  end: [number, number, number];
  radius?: number;
  color?: string;
  emissive?: string;
  opacity?: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);

  const { position, quaternion, length } = useMemo(() => {
    const s = new THREE.Vector3(...start);
    const e = new THREE.Vector3(...end);
    const mid = s.clone().add(e).multiplyScalar(0.5);
    const dir = e.clone().sub(s);
    const len = dir.length();
    dir.normalize();

    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

    return {
      position: [mid.x, mid.y, mid.z] as [number, number, number],
      quaternion: q,
      length: len,
    };
  }, [start, end]);

  return (
    <mesh ref={meshRef} position={position} quaternion={quaternion}>
      <capsuleGeometry args={[radius, length, 8, 16]} />
      <meshPhysicalMaterial
        color={color}
        emissive={emissive}
        emissiveIntensity={0.15}
        roughness={0.6}
        metalness={0.2}
        transparent
        opacity={opacity}
        clearcoat={0.3}
        clearcoatRoughness={0.4}
      />
    </mesh>
  );
}

// Anatomical joint sphere with subtle pulse
export function JointSphere({ 
  position, 
  radius = 0.07, 
  color = "#0ea5e9",
  pulseSpeed = 0,
  confidence = 1 
}: {
  position: [number, number, number];
  radius?: number;
  color?: string;
  pulseSpeed?: number;
  confidence?: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (meshRef.current && pulseSpeed > 0) {
      const s = 1 + Math.sin(state.clock.elapsedTime * pulseSpeed) * 0.08;
      meshRef.current.scale.setScalar(s);
    }
    if (glowRef.current) {
      const mat = glowRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.08 + Math.sin(state.clock.elapsedTime * 1.5) * 0.04;
    }
  });

  const jointColor = confidence >= 0.8 ? color : confidence >= 0.5 ? "#eab308" : "#ef4444";

  return (
    <group position={position}>
      <mesh ref={meshRef}>
        <sphereGeometry args={[radius, 24, 24]} />
        <meshPhysicalMaterial
          color={jointColor}
          emissive={jointColor}
          emissiveIntensity={0.4}
          roughness={0.3}
          metalness={0.5}
          transparent
          opacity={0.9}
          clearcoat={0.8}
        />
      </mesh>
      {/* Glow halo */}
      <mesh ref={glowRef} scale={2.2}>
        <sphereGeometry args={[radius, 16, 16]} />
        <meshBasicMaterial color={jointColor} transparent opacity={0.1} />
      </mesh>
    </group>
  );
}

// Torso mesh - an ellipsoid-like shape
export function TorsoMesh({
  topLeft,
  topRight,
  bottomLeft,
  bottomRight,
}: {
  topLeft: [number, number, number];
  topRight: [number, number, number];
  bottomLeft: [number, number, number];
  bottomRight: [number, number, number];
}) {
  const geometry = useMemo(() => {
    const tl = new THREE.Vector3(...topLeft);
    const tr = new THREE.Vector3(...topRight);
    const bl = new THREE.Vector3(...bottomLeft);
    const br = new THREE.Vector3(...bottomRight);

    const center = tl.clone().add(tr).add(bl).add(br).multiplyScalar(0.25);
    const width = tl.distanceTo(tr);
    const height = tl.clone().add(tr).multiplyScalar(0.5).distanceTo(bl.clone().add(br).multiplyScalar(0.5));
    const depth = Math.min(width, height) * 0.4;

    // Create a rounded box-like geometry for the torso
    const geo = new THREE.CylinderGeometry(width * 0.5, width * 0.48, height, 16, 4, false);
    
    // Flatten in Z to create an elliptical cross-section
    const positions = geo.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      positions.setZ(i, z * 0.45); // Flatten depth
    }
    geo.computeVertexNormals();

    return { geometry: geo, center, height };
  }, [topLeft, topRight, bottomLeft, bottomRight]);

  const midTop = useMemo(() => {
    const tl = new THREE.Vector3(...topLeft);
    const tr = new THREE.Vector3(...topRight);
    return tl.add(tr).multiplyScalar(0.5);
  }, [topLeft, topRight]);

  const midBottom = useMemo(() => {
    const bl = new THREE.Vector3(...bottomLeft);
    const br = new THREE.Vector3(...bottomRight);
    return bl.add(br).multiplyScalar(0.5);
  }, [bottomLeft, bottomRight]);

  // Orient the cylinder to align between top and bottom
  const quaternion = useMemo(() => {
    const dir = midTop.clone().sub(midBottom).normalize();
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return q;
  }, [midTop, midBottom]);

  return (
    <mesh 
      position={[geometry.center.x, geometry.center.y, geometry.center.z]} 
      quaternion={quaternion}
      geometry={geometry.geometry}
    >
      <meshPhysicalMaterial
        color="#142a35"
        emissive="#071218"
        emissiveIntensity={0.1}
        roughness={0.7}
        metalness={0.15}
        transparent
        opacity={0.7}
        clearcoat={0.2}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// Head - elongated sphere
export function HeadMesh({ position, radius = 0.18 }: {
  position: [number, number, number];
  radius?: number;
}) {
  return (
    <group position={position}>
      {/* Skull */}
      <mesh scale={[1, 1.25, 0.9]}>
        <sphereGeometry args={[radius, 24, 24]} />
        <meshPhysicalMaterial
          color="#1a3545"
          emissive="#0a1820"
          emissiveIntensity={0.15}
          roughness={0.5}
          metalness={0.2}
          transparent
          opacity={0.8}
          clearcoat={0.4}
        />
      </mesh>
      {/* Face indicator */}
      <mesh position={[0, -0.02, radius * 0.85]} scale={[0.6, 0.5, 0.15]}>
        <sphereGeometry args={[radius * 0.5, 16, 16]} />
        <meshPhysicalMaterial
          color="#1a4055"
          emissive="#0a2030"
          emissiveIntensity={0.1}
          roughness={0.6}
          metalness={0.15}
          transparent
          opacity={0.5}
        />
      </mesh>
    </group>
  );
}

// Foot - wedge/block shape
export function FootMesh({ 
  heelPos, 
  toePos, 
  anklePos,
  isLeft,
  correction = 0 
}: {
  heelPos: [number, number, number];
  toePos: [number, number, number];
  anklePos: [number, number, number];
  isLeft: boolean;
  correction?: number;
}) {
  const { position, quaternion, length } = useMemo(() => {
    const heel = new THREE.Vector3(...heelPos);
    const toe = new THREE.Vector3(...toePos);
    const mid = heel.clone().add(toe).multiplyScalar(0.5);
    const dir = toe.clone().sub(heel).normalize();
    const len = heel.distanceTo(toe);
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    return { position: [mid.x, mid.y, mid.z] as [number, number, number], quaternion: q, length: len };
  }, [heelPos, toePos]);

  return (
    <group position={position} quaternion={quaternion}>
      {/* Foot body */}
      <mesh>
        <boxGeometry args={[0.12, 0.06, length]} />
        <meshPhysicalMaterial
          color="#1a3a4a"
          emissive="#0a1520"
          emissiveIntensity={0.15}
          roughness={0.5}
          metalness={0.2}
          transparent
          opacity={0.85}
          clearcoat={0.3}
        />
      </mesh>
      {/* Toe rounding */}
      <mesh position={[0, 0, length * 0.4]}>
        <sphereGeometry args={[0.06, 12, 12]} />
        <meshPhysicalMaterial
          color="#1a3a4a"
          emissive="#0a1520"
          emissiveIntensity={0.15}
          roughness={0.5}
          metalness={0.2}
          transparent
          opacity={0.85}
        />
      </mesh>
    </group>
  );
}
