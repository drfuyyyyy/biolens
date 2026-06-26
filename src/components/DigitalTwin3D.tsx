import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Text, Line, ContactShadows, Float } from "@react-three/drei";
import * as THREE from "three";
import { Landmark, Scores } from "@/types/posture";

export interface OrthoticCorrection {
  leftHeelLift: number;
  rightHeelLift: number;
  leftPronation: number;
  rightPronation: number;
  leftSupination: number;
  rightSupination: number;
}

interface DigitalTwinProps {
  landmarks: Landmark[];
  scores: Scores;
  corrections?: OrthoticCorrection;
}

// ─── COULEURS PAR SCORE ───────────────────────────────────────────────────────
function scoreToColor(score: number): string {
  if (score >= 80) return "#22c55e";
  if (score >= 60) return "#0ea5e9";
  if (score >= 40) return "#f59e0b";
  return "#ef4444";
}

function deviationToColor(deviation: number, normal: number): string {
  if (deviation <= normal) return "#22c55e";
  if (deviation <= normal * 1.5) return "#f59e0b";
  return "#ef4444";
}

// ─── CONVERSION 2D → 3D ───────────────────────────────────────────────────────
function landmarkTo3D(l: Landmark, correctionY = 0): [number, number, number] {
  return [
    (l.x - 0.5) * 4,
    -(l.y - 0.5) * 6 + correctionY,
    0,
  ];
}

// ─── SEGMENT ANIMÉ ────────────────────────────────────────────────────────────
function AnimatedSegment({
  start, end, radius, color, pulseSpeed = 0,
}: {
  start: [number, number, number];
  end: [number, number, number];
  radius: number;
  color: string;
  pulseSpeed?: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (meshRef.current && pulseSpeed > 0) {
      const t = state.clock.getElapsedTime();
      const scale = 1 + Math.sin(t * pulseSpeed) * 0.04;
      meshRef.current.scale.setScalar(scale);
    }
  });

  const direction = useMemo(() => {
    const s = new THREE.Vector3(...start);
    const e = new THREE.Vector3(...end);
    return new THREE.Vector3().subVectors(e, s);
  }, [start, end]);

  const length = direction.length();
  const midpoint = useMemo(() => {
    const s = new THREE.Vector3(...start);
    const e = new THREE.Vector3(...end);
    return new THREE.Vector3().addVectors(s, e).multiplyScalar(0.5);
  }, [start, end]);

  const quaternion = useMemo(() => {
    const dir = direction.clone().normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(up, dir);
    return q;
  }, [direction]);

  return (
    <mesh
      ref={meshRef}
      position={[midpoint.x, midpoint.y, midpoint.z]}
      quaternion={quaternion}
    >
      <capsuleGeometry args={[radius, length, 6, 12]} />
      <meshStandardMaterial
        color={color}
        roughness={0.3}
        metalness={0.4}
        emissive={color}
        emissiveIntensity={0.1}
      />
    </mesh>
  );
}

// ─── ARTICULATION ANIMÉE ──────────────────────────────────────────────────────
function AnimatedJoint({
  position, radius, color, animate = false,
}: {
  position: [number, number, number];
  radius: number;
  color: string;
  animate?: boolean;
}) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (meshRef.current && animate) {
      const t = state.clock.getElapsedTime();
      const scale = 1 + Math.sin(t * 2.5) * 0.15;
      meshRef.current.scale.setScalar(scale);
    }
  });

  return (
    <mesh ref={meshRef} position={position}>
      <sphereGeometry args={[radius, 16, 16]} />
      <meshStandardMaterial
        color={color}
        roughness={0.2}
        metalness={0.6}
        emissive={color}
        emissiveIntensity={animate ? 0.4 : 0.15}
      />
    </mesh>
  );
}

// ─── AVATAR AVEC DÉVIATIONS ANIMÉES ──────────────────────────────────────────
function PosturalAvatar({
  landmarks, scores, corrections,
}: {
  landmarks: Landmark[];
  scores: Scores;
  corrections?: OrthoticCorrection;
}) {
  const groupRef = useRef<THREE.Group>(null);

  // Légère oscillation de respiration
  useFrame((state) => {
    if (groupRef.current) {
      const t = state.clock.getElapsedTime();
      groupRef.current.rotation.z = Math.sin(t * 0.4) * 0.005;
      groupRef.current.position.y = Math.sin(t * 0.6) * 0.02;
    }
  });

  const find = (name: string) =>
    landmarks.find((l) => l.name.toLowerCase().includes(name.toLowerCase()) && l.visible);

  const getPos = (name: string, corrY = 0): [number, number, number] | null => {
    const l = find(name);
    if (!l) return null;
    let pos = landmarkTo3D(l);
    if (corrections) {
      const isLeft = name.includes("gauche");
      const isRight = name.includes("droit");
      if (name.includes("talon") || name.includes("cheville") || name.includes("avant-pied")) {
        const lift = isLeft ? corrections.leftHeelLift : isRight ? corrections.rightHeelLift : 0;
        pos = [pos[0], pos[1] + lift * 0.005, pos[2]];
      }
      if (name.includes("genou")) {
        const lift = isLeft ? corrections.leftHeelLift : isRight ? corrections.rightHeelLift : 0;
        pos = [pos[0], pos[1] + lift * 0.003, pos[2]];
      }
    }
    return [pos[0], pos[1] + corrY, pos[2]];
  };

  // Couleurs basées sur les vrais scores
  const symColor = scoreToColor(scores.symmetry);
  const alignColor = scoreToColor(scores.alignment);
  const stabColor = scoreToColor(scores.stability);

  // Positions clés
  const lShoulder = getPos("acromion gauche");
  const rShoulder = getPos("acromion droit");
  const lHip = getPos("EIAS gauche");
  const rHip = getPos("EIAS droite");
  const lKnee = getPos("genou gauche");
  const rKnee = getPos("genou droit");
  const lAnkle = getPos("cheville gauche");
  const rAnkle = getPos("cheville droite");
  const lHeel = getPos("talon gauche");
  const rHeel = getPos("talon droit");
  const lFore = getPos("avant-pied gauche");
  const rFore = getPos("avant-pied droit");
  const centreBassin = getPos("centre bassin");
  const sternum = getPos("sternum");

  // Tête approximée
  const headPos = useMemo((): [number, number, number] | null => {
    const nose = find("nez");
    if (!nose) return null;
    const pos = landmarkTo3D(nose);
    return [pos[0], pos[1] + 0.15, pos[2]];
  }, [landmarks]);

  // Déviation épaules pour animation
  const shoulderDeviation = useMemo(() => {
    if (!lShoulder || !rShoulder) return 0;
    return Math.abs(lShoulder[1] - rShoulder[1]) * 10;
  }, [lShoulder, rShoulder]);

  // Déviation bassin
  const pelvisDeviation = useMemo(() => {
    if (!lHip || !rHip) return 0;
    return Math.abs(lHip[1] - rHip[1]) * 10;
  }, [lHip, rHip]);

  return (
    <group ref={groupRef}>

      {/* ── TÊTE ── */}
      {headPos && (
        <mesh position={headPos}>
          <sphereGeometry args={[0.18, 24, 24]} />
          <meshStandardMaterial color="#1e40af" roughness={0.3} metalness={0.5} emissive="#1e40af" emissiveIntensity={0.2} />
        </mesh>
      )}

      {/* ── COU ── */}
      {headPos && lShoulder && rShoulder && (() => {
        const neckBase: [number, number, number] = [
          (lShoulder[0] + rShoulder[0]) / 2,
          (lShoulder[1] + rShoulder[1]) / 2 + 0.1,
          0,
        ];
        const neckTop: [number, number, number] = [headPos[0], headPos[1] - 0.18, headPos[2]];
        return <AnimatedSegment start={neckBase} end={neckTop} radius={0.06} color="#2563eb" />;
      })()}

      {/* ── TRONC ── */}
      {sternum && centreBassin && (
        <AnimatedSegment
          start={sternum}
          end={centreBassin}
          radius={0.12}
          color={stabColor}
          pulseSpeed={stabColor === "#ef4444" ? 2 : 0}
        />
      )}

      {/* ── BARRE ÉPAULES (colorée selon symétrie) ── */}
      {lShoulder && rShoulder && (
        <>
          <AnimatedSegment
            start={lShoulder}
            end={rShoulder}
            radius={0.07}
            color={deviationToColor(shoulderDeviation, 3)}
            pulseSpeed={shoulderDeviation > 5 ? 1.5 : 0}
          />
          <AnimatedJoint
            position={lShoulder}
            radius={0.09}
            color={symColor}
            animate={shoulderDeviation > 5}
          />
          <AnimatedJoint
            position={rShoulder}
            radius={0.09}
            color={symColor}
            animate={shoulderDeviation > 5}
          />
        </>
      )}

      {/* ── BARRE BASSIN (colorée selon symétrie) ── */}
      {lHip && rHip && (
        <>
          <AnimatedSegment
            start={lHip}
            end={rHip}
            radius={0.065}
            color={deviationToColor(pelvisDeviation, 3)}
            pulseSpeed={pelvisDeviation > 6 ? 1.5 : 0}
          />
          <AnimatedJoint
            position={lHip}
            radius={0.08}
            color={deviationToColor(pelvisDeviation, 3)}
            animate={pelvisDeviation > 6}
          />
          <AnimatedJoint
            position={rHip}
            radius={0.08}
            color={deviationToColor(pelvisDeviation, 3)}
            animate={pelvisDeviation > 6}
          />
        </>
      )}

      {/* ── MEMBRES SUPÉRIEURS ── */}
      {lShoulder && find("coude gauche") && (() => {
        const elbow = getPos("coude gauche");
        if (!elbow) return null;
        return (
          <>
            <AnimatedSegment start={lShoulder} end={elbow} radius={0.055} color="#3b82f6" />
            <AnimatedSegment start={elbow} end={[elbow[0] - 0.1, elbow[1] - 0.5, 0]} radius={0.045} color="#3b82f6" />
          </>
        );
      })()}
      {rShoulder && find("coude droit") && (() => {
        const elbow = getPos("coude droit");
        if (!elbow) return null;
        return (
          <>
            <AnimatedSegment start={rShoulder} end={elbow} radius={0.055} color="#3b82f6" />
            <AnimatedSegment start={elbow} end={[elbow[0] + 0.1, elbow[1] - 0.5, 0]} radius={0.045} color="#3b82f6" />
          </>
        );
      })()}

      {/* ── CUISSE GAUCHE ── */}
      {lHip && lKnee && (
        <AnimatedSegment start={lHip} end={lKnee} radius={0.075} color={alignColor} />
      )}

      {/* ── CUISSE DROITE ── */}
      {rHip && rKnee && (
        <AnimatedSegment start={rHip} end={rKnee} radius={0.075} color={alignColor} />
      )}

      {/* ── JAMBE GAUCHE ── */}
      {lKnee && lAnkle && (
        <>
          <AnimatedSegment start={lKnee} end={lAnkle} radius={0.06} color={alignColor} />
          <AnimatedJoint
            position={lKnee}
            radius={0.075}
            color={alignColor}
            animate={scores.alignment < 60}
          />
        </>
      )}

      {/* ── JAMBE DROITE ── */}
      {rKnee && rAnkle && (
        <>
          <AnimatedSegment start={rKnee} end={rAnkle} radius={0.06} color={alignColor} />
          <AnimatedJoint
            position={rKnee}
            radius={0.075}
            color={alignColor}
            animate={scores.alignment < 60}
          />
        </>
      )}

      {/* ── PIEDS ── */}
      {lAnkle && lHeel && lFore && (
        <>
          <AnimatedSegment start={lHeel} end={lAnkle} radius={0.045} color="#0ea5e9" />
          <AnimatedSegment start={lAnkle} end={lFore} radius={0.04} color="#0ea5e9" />
        </>
      )}
      {rAnkle && rHeel && rFore && (
        <>
          <AnimatedSegment start={rHeel} end={rAnkle} radius={0.045} color="#0ea5e9" />
          <AnimatedSegment start={rAnkle} end={rFore} radius={0.04} color="#0ea5e9" />
        </>
      )}

      {/* ── SEMELLES (si corrections actives) ── */}
      {corrections && (corrections.leftHeelLift > 0 || corrections.rightHeelLift > 0) && (
        <>
          {lAnkle && (
            <mesh position={[lAnkle[0], lAnkle[1] - 0.35, 0.05]}>
              <boxGeometry args={[0.25, 0.04, 0.4]} />
              <meshStandardMaterial color="#22c55e" roughness={0.5} transparent opacity={0.85} emissive="#22c55e" emissiveIntensity={0.3} />
            </mesh>
          )}
          {rAnkle && (
            <mesh position={[rAnkle[0], rAnkle[1] - 0.35, 0.05]}>
              <boxGeometry args={[0.25, 0.04, 0.4]} />
              <meshStandardMaterial color="#22c55e" roughness={0.5} transparent opacity={0.85} emissive="#22c55e" emissiveIntensity={0.3} />
            </mesh>
          )}
        </>
      )}

      {/* ── ANNOTATIONS DÉVIATIONS ── */}
      {shoulderDeviation > 3 && lShoulder && (
        <Float speed={2} floatIntensity={0.3}>
          <Text
            position={[lShoulder[0] - 0.6, lShoulder[1] + 0.2, 0.5]}
            fontSize={0.12}
            color="#f59e0b"
            anchorX="right"
          >
            {`épaules ${shoulderDeviation.toFixed(1)}°`}
          </Text>
        </Float>
      )}
      {pelvisDeviation > 3 && lHip && (
        <Float speed={1.5} floatIntensity={0.3}>
          <Text
            position={[lHip[0] - 0.6, lHip[1], 0.5]}
            fontSize={0.12}
            color="#f59e0b"
            anchorX="right"
          >
            {`bassin ${pelvisDeviation.toFixed(1)}°`}
          </Text>
        </Float>
      )}
      {scores.alignment < 70 && centreBassin && (
        <Float speed={1.8} floatIntensity={0.2}>
          <Text
            position={[centreBassin[0] + 0.8, centreBassin[1], 0.5]}
            fontSize={0.11}
            color="#ef4444"
            anchorX="left"
          >
            {`alignement ${Math.round(scores.alignment)}/100`}
          </Text>
        </Float>
      )}

      {/* ── AXE VERTICAL DE RÉFÉRENCE ── */}
      <Line
        points={[[0, -3.2, -0.1], [0, 3.2, -0.1]]}
        color="#1e293b"
        lineWidth={1}
        dashed
        dashScale={20}
      />
    </group>
  );
}

// ─── PANNEAU SCORES ───────────────────────────────────────────────────────────
function ScorePanel({ scores }: { scores: Scores }) {
  const items = [
    { label: "Global", value: scores.global },
    { label: "Symétrie", value: scores.symmetry },
    { label: "Alignement", value: scores.alignment },
    { label: "Stabilité", value: scores.stability },
  ];

  return (
    <group position={[-2.6, 2.4, 0]}>
      {items.map((item, i) => (
        <group key={i} position={[0, -i * 0.28, 0]}>
          <Text fontSize={0.1} color="#64748b" anchorX="left" position={[0, 0, 0]}>
            {item.label}
          </Text>
          <Text fontSize={0.13} color={scoreToColor(item.value)} anchorX="left" position={[0.7, 0, 0]}>
            {`${Math.round(item.value)}`}
          </Text>
        </group>
      ))}
    </group>
  );
}

// ─── COMPOSANT PRINCIPAL ──────────────────────────────────────────────────────
const DigitalTwin3D = ({ landmarks, scores, corrections }: DigitalTwinProps) => {
  const hasCorrections = corrections && Object.values(corrections).some((v) => v !== 0);

  return (
    <div className="w-full h-[520px] rounded-xl overflow-hidden relative" style={{ border: "1px solid hsl(var(--border))" }}>
      <Canvas
        camera={{ position: [0, 0, 7], fov: 45 }}
        style={{ background: "linear-gradient(180deg, hsl(220 20% 4%), hsl(220 18% 8%))" }}
        shadows
      >
        {/* Éclairage */}
        <ambientLight intensity={0.3} />
        <directionalLight position={[4, 8, 4]} intensity={0.7} color="#60a5fa" castShadow />
        <directionalLight position={[-4, -2, 4]} intensity={0.25} color="#818cf8" />
        <pointLight position={[0, -3, 2]} intensity={0.2} color="#22c55e" />
        <spotLight position={[0, 7, 2]} intensity={0.5} color="#ffffff" angle={0.5} penumbra={0.9} />

        {/* Avatar postural animé */}
        <PosturalAvatar landmarks={landmarks} scores={scores} corrections={corrections} />

        {/* Scores */}
        <ScorePanel scores={scores} />

        {/* Sol */}
        <ContactShadows position={[0, -3.2, 0]} opacity={0.5} scale={8} blur={2.5} far={5} color="#0ea5e9" />
        <gridHelper args={[8, 20, "#1a2a3a", "#0d1b2a"]} position={[0, -3.2, 0]} />

        {/* Contrôles orbite */}
        <OrbitControls
          enablePan={false}
          enableZoom={true}
          enableRotate={true}
          autoRotate
          autoRotateSpeed={0.5}
          minDistance={4}
          maxDistance={14}
        />
      </Canvas>

      {/* Labels overlay */}
      <div className="absolute top-3 left-3 flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
        <span className="font-mono text-[10px] tracking-widest text-primary/80 uppercase">
          Avatar Postural Animé
        </span>
      </div>

      {/* Légende */}
      <div className="absolute bottom-3 left-3 flex gap-3">
        {[
          { color: "#22c55e", label: "Normal" },
          { color: "#f59e0b", label: "Modéré" },
          { color: "#ef4444", label: "Significatif" },
        ].map((item) => (
          <div key={item.label} className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full" style={{ background: item.color }} />
            <span className="text-[9px] font-mono" style={{ color: item.color }}>{item.label}</span>
          </div>
        ))}
      </div>

      {hasCorrections && (
        <div className="absolute top-3 right-3 flex items-center gap-1 px-2 py-1 rounded-md" style={{ background: "hsl(158 68% 42% / 0.15)", border: "1px solid hsl(158 68% 42% / 0.3)" }}>
          <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
          <span className="text-[9px] font-mono text-green-400">Semelles actives</span>
        </div>
      )}
    </div>
  );
};

export default DigitalTwin3D;
