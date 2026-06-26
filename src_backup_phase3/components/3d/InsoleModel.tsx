import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { OrthoticCorrection } from "@/components/DigitalTwin3D";

interface InsoleModelProps {
  position: [number, number, number];
  isLeft: boolean;
  correction: OrthoticCorrection;
  anklePos?: [number, number, number];
  heelPos?: [number, number, number];
  forePos?: [number, number, number];
}

// ─── SEMELLE 3D RÉALISTE ──────────────────────────────────────────────────────

export function RealisticInsole({
  position, isLeft, correction, anklePos, heelPos, forePos,
}: InsoleModelProps) {
  const groupRef = useRef<THREE.Group>(null);

  const heelLift = isLeft ? correction.leftHeelLift : correction.rightHeelLift;
  const pronation = isLeft ? correction.leftPronation : correction.rightPronation;
  const supination = isLeft ? correction.leftSupination : correction.rightSupination;

  const hasHeelLift = heelLift > 0;
  const hasPronation = pronation > 0;
  const hasSupination = supination > 0;

  // Couleur selon type de correction
  const heelColor = hasHeelLift ? "#f59e0b" : "#1e40af";
  const archColor = hasPronation || hasSupination ? "#22c55e" : "#1e3a5f";
  const foreColor = "#1e3a5f";

  // Légère animation de pulsation si corrections actives
  useFrame((state) => {
    if (groupRef.current && (hasHeelLift || hasPronation || hasSupination)) {
      const t = state.clock.getElapsedTime();
      const pulse = 1 + Math.sin(t * 1.5) * 0.015;
      groupRef.current.scale.y = pulse;
    }
  });

  const sign = isLeft ? 1 : -1;
  const rotY = isLeft ? 0 : Math.PI;
  const rotZ = hasPronation ? -pronation * 0.015 : hasSupination ? supination * 0.015 * sign : 0;

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={[0, rotY, rotZ]}
    >
      {/* ── CORPS PRINCIPAL SEMELLE ── */}
      {/* Avant-pied */}
      <mesh position={[0, 0, -0.28]} castShadow>
        <boxGeometry args={[0.22, 0.025, 0.16]} />
        <meshStandardMaterial
          color={foreColor}
          roughness={0.6}
          metalness={0.1}
          transparent
          opacity={0.92}
        />
      </mesh>

      {/* Zone métatarsienne (milieu) */}
      <mesh position={[sign * 0.02, 0, -0.1]} castShadow>
        <boxGeometry args={[0.18, 0.028, 0.14]} />
        <meshStandardMaterial
          color={archColor}
          roughness={0.5}
          metalness={0.15}
          emissive={archColor}
          emissiveIntensity={hasPronation || hasSupination ? 0.15 : 0}
          transparent
          opacity={0.92}
        />
      </mesh>

      {/* Voûte plantaire (relief) */}
      <mesh position={[sign * 0.04, 0.01, -0.05]} castShadow>
        <boxGeometry args={[0.08, 0.025, 0.1]} />
        <meshStandardMaterial
          color="#0f4c8a"
          roughness={0.4}
          metalness={0.2}
          transparent
          opacity={0.85}
        />
      </mesh>

      {/* Zone talon */}
      <mesh
        position={[0, hasHeelLift ? heelLift * 0.002 : 0, 0.14]}
        castShadow
      >
        <boxGeometry args={[0.2, hasHeelLift ? 0.025 + heelLift * 0.003 : 0.025, 0.18]} />
        <meshStandardMaterial
          color={heelColor}
          roughness={0.5}
          metalness={0.2}
          emissive={heelColor}
          emissiveIntensity={hasHeelLift ? 0.2 : 0}
          transparent
          opacity={0.92}
        />
      </mesh>

      {/* Coque talonnière (si talonnette) */}
      {hasHeelLift && (
        <mesh position={[0, -0.01, 0.14]}>
          <torusGeometry args={[0.09, 0.015, 6, 12, Math.PI]} />
          <meshStandardMaterial
            color="#f59e0b"
            roughness={0.3}
            metalness={0.4}
            emissive="#f59e0b"
            emissiveIntensity={0.3}
          />
        </mesh>
      )}

      {/* Coin supinateur (bord externe surélevé) */}
      {hasSupination && (
        <mesh
          position={[sign * -0.09, 0.008, 0]}
          rotation={[0, 0, sign * supination * 0.03]}
        >
          <boxGeometry args={[0.04, 0.02 + supination * 0.003, 0.3]} />
          <meshStandardMaterial
            color="#22c55e"
            roughness={0.4}
            metalness={0.2}
            emissive="#22c55e"
            emissiveIntensity={0.25}
            transparent
            opacity={0.88}
          />
        </mesh>
      )}

      {/* Coin pronateur (bord interne surélevé) */}
      {hasPronation && (
        <mesh
          position={[sign * 0.09, 0.008, 0]}
          rotation={[0, 0, sign * -pronation * 0.03]}
        >
          <boxGeometry args={[0.04, 0.02 + pronation * 0.003, 0.3]} />
          <meshStandardMaterial
            color="#22c55e"
            roughness={0.4}
            metalness={0.2}
            emissive="#22c55e"
            emissiveIntensity={0.25}
            transparent
            opacity={0.88}
          />
        </mesh>
      )}

      {/* Contour lumineux */}
      <lineSegments>
        <edgesGeometry
          args={[new THREE.BoxGeometry(0.22, 0.03, 0.42)]}
        />
        <lineBasicMaterial
          color={hasHeelLift || hasPronation || hasSupination ? "#22c55e" : "#1e40af"}
          transparent
          opacity={0.4}
        />
      </lineSegments>

      {/* Label talonnette */}
      {hasHeelLift && (
        <mesh position={[0, 0.06, 0.14]}>
          <planeGeometry args={[0.12, 0.04]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0} />
        </mesh>
      )}
    </group>
  );
}

// ─── PAIRE DE SEMELLES ────────────────────────────────────────────────────────

interface InsolePairProps {
  corrections: OrthoticCorrection;
  leftAnkle?: [number, number, number] | null;
  rightAnkle?: [number, number, number] | null;
}

export function InsolePair({ corrections, leftAnkle, rightAnkle }: InsolePairProps) {
  const hasAnyCorrection = Object.values(corrections).some((v) => v !== 0);
  if (!hasAnyCorrection) return null;

  // Position par défaut si pas de landmarks
  const lPos: [number, number, number] = leftAnkle
    ? [leftAnkle[0], leftAnkle[1] - 0.42, leftAnkle[2] + 0.05]
    : [-0.35, -3.15, 0.05];

  const rPos: [number, number, number] = rightAnkle
    ? [rightAnkle[0], rightAnkle[1] - 0.42, rightAnkle[2] + 0.05]
    : [0.35, -3.15, 0.05];

  return (
    <group>
      <RealisticInsole
        position={lPos}
        isLeft={true}
        correction={corrections}
      />
      <RealisticInsole
        position={rPos}
        isLeft={false}
        correction={corrections}
      />
    </group>
  );
}

export default InsolePair;
