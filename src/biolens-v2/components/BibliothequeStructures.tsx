import React, { useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { STRUCTURES_FABRICATION, StructureFabrication } from "../moteur/structuresConception";

interface BibliothequeStructuresProps {
  compact?: boolean;
}

const compatLabel: Record<string, string> = {
  oui: "Compatible",
  partiel: "Partiel",
  limite: "Limite",
  excellent: "Excellent",
  non_recommande: "Non recommandé",
};

const zoneType = (zone: string) => {
  const z = zone.toLowerCase();
  if (z.includes("talon")) return "Talon";
  if (z.includes("arche") || z.includes("voute")) return "Voûte";
  if (z.includes("avant")) return "Avant-pied";
  if (z.includes("globale") || z.includes("semelle")) return "Global";
  return "Module";
};

type StructureSpec = {
  pattern: string;
  cellSizeMm: number;
  wallThicknessMm: number;
  heightMm: number;
  centerDensity: number;
  edgeDensity: number;
  gradient: "centre-vers-bord" | "medial" | "lateral" | "avant-pied" | "global";
  shellMm: number;
  millingEquivalent: string;
  validation: string;
};

function getStructureSpec(structure: StructureFabrication): StructureSpec {
  const id = structure.id;
  if (id.includes("heelcloud")) return { pattern: "cellules radiales amortissantes", cellSizeMm: 6, wallThicknessMm: 1.1, heightMm: 5, centerDensity: 28, edgeDensity: 68, gradient: "centre-vers-bord", shellMm: 1.4, millingEquivalent: "Wave Milled Cushion", validation: "Verifier que le centre reste amortissant sans perdre la stabilite du talon." };
  if (id.includes("medialguard")) return { pattern: "nervures progressives mediales", cellSizeMm: 8, wallThicknessMm: 1.8, heightMm: 6, centerDensity: 55, edgeDensity: 82, gradient: "medial", shellMm: 1.8, millingEquivalent: "Solid Gradient Rib medial", validation: "Correction plutot pleine si l'angle est important." };
  if (id.includes("lateralguard")) return { pattern: "nervures progressives laterales", cellSizeMm: 8, wallThicknessMm: 1.8, heightMm: 6, centerDensity: 55, edgeDensity: 82, gradient: "lateral", shellMm: 1.8, millingEquivalent: "Solid Gradient Rib lateral", validation: "Eviter une lattice trop souple pour une correction externe forte." };
  if (id.includes("painhalo")) return { pattern: "cuvette + halo de transition", cellSizeMm: 10, wallThicknessMm: 0.9, heightMm: 4, centerDensity: 12, edgeDensity: 58, gradient: "centre-vers-bord", shellMm: 1.2, millingEquivalent: "Milled Relief Basin", validation: "Le halo doit redistribuer sans creer de bord dur." };
  if (id.includes("metaflow")) return { pattern: "poches M2-M4 + vague retrocapitale", cellSizeMm: 7, wallThicknessMm: 1.2, heightMm: 5, centerDensity: 32, edgeDensity: 62, gradient: "avant-pied", shellMm: 1.3, millingEquivalent: "poches + vague fraisable", validation: "Confirmer la zone douloureuse avant-pied avant export." };
  if (id.includes("archwave")) return { pattern: "ondes de soutien de voute", cellSizeMm: 9, wallThicknessMm: 1.7, heightMm: 7, centerDensity: 62, edgeDensity: 78, gradient: "medial", shellMm: 1.6, millingEquivalent: "nervures ondulees", validation: "Transition longue sous voute pour eviter le point dur." };
  if (id.includes("propulserail")) return { pattern: "rails longitudinaux propulsifs", cellSizeMm: 12, wallThicknessMm: 1.5, heightMm: 4, centerDensity: 48, edgeDensity: 65, gradient: "avant-pied", shellMm: 1.2, millingEquivalent: "rails fraisables", validation: "Aligner les rails avec le deroule reel du patient." };
  if (id.includes("flexline") || id.includes("flex-groove")) return { pattern: "rainures de flexion controlee", cellSizeMm: 11, wallThicknessMm: 1.0, heightMm: 3, centerDensity: 35, edgeDensity: 56, gradient: "avant-pied", shellMm: 1.1, millingEquivalent: "rainures fraisables", validation: "Ne pas fragiliser la coque avant-pied." };
  if (id.includes("balancegrid")) return { pattern: "grille de densite gauche/droite", cellSizeMm: 8, wallThicknessMm: 1.2, heightMm: 4, centerDensity: 42, edgeDensity: 70, gradient: "global", shellMm: 1.5, millingEquivalent: "poches simplifiees", validation: "La correction reste indicative, a valider cote par cote." };
  if (id.includes("ilmi")) return { pattern: "volume progressif de compensation", cellSizeMm: 14, wallThicknessMm: 2.0, heightMm: 8, centerDensity: 70, edgeDensity: 88, gradient: "global", shellMm: 2.0, millingEquivalent: "lift plein degressif", validation: "Transition longue obligatoire pour eviter la marche en marche." };
  if (id.includes("shell")) return { pattern: "coque peripherique + interieur module", cellSizeMm: 10, wallThicknessMm: 2.2, heightMm: 5, centerDensity: 45, edgeDensity: 90, gradient: "global", shellMm: 2.2, millingEquivalent: "coque fraisee", validation: "Conserver une peripherie stable si l'interieur est ajoure." };
  if (id.includes("solid-gradient")) return { pattern: "nervures pleines progressives", cellSizeMm: 9, wallThicknessMm: 2.4, heightMm: 6, centerDensity: 68, edgeDensity: 88, gradient: "medial", shellMm: 1.8, millingEquivalent: "excellent en fraisage", validation: "Prioritaire pour correction angulaire importante." };
  if (id.includes("relief")) return { pattern: "bassin de decharge fraise", cellSizeMm: 12, wallThicknessMm: 1.0, heightMm: 4, centerDensity: 10, edgeDensity: 58, gradient: "centre-vers-bord", shellMm: 1.2, millingEquivalent: "cuvette progressive", validation: "Verifier que la cuvette ne tombe pas hors zone douloureuse." };
  if (id.includes("wave-milled")) return { pattern: "ondulations amortissantes", cellSizeMm: 10, wallThicknessMm: 1.3, heightMm: 4, centerDensity: 30, edgeDensity: 64, gradient: "centre-vers-bord", shellMm: 1.3, millingEquivalent: "excellent en fraisage", validation: "Amplitude des vagues a garder progressive." };
  if (id.includes("hex")) return { pattern: "hexagones densite variable", cellSizeMm: 5, wallThicknessMm: 0.9, heightMm: 4, centerDensity: 24, edgeDensity: 72, gradient: "global", shellMm: 1.5, millingEquivalent: "simplifie en poches", validation: "Limiter en fraisage, reserver aux modules imprimables." };
  if (id.includes("gyroid")) return { pattern: "gyroid amortissant", cellSizeMm: 6, wallThicknessMm: 0.8, heightMm: 4, centerDensity: 22, edgeDensity: 58, gradient: "global", shellMm: 1.4, millingEquivalent: "non recommande", validation: "Impression 3D uniquement, coque peripherique conseillee." };
  if (id.includes("voronoi")) return { pattern: "voronoi confort ventile", cellSizeMm: 7, wallThicknessMm: 0.9, heightMm: 3, centerDensity: 26, edgeDensity: 52, gradient: "global", shellMm: 1.1, millingEquivalent: "limite si motif simplifie", validation: "Usage confort, pas correction principale." };
  return { pattern: "structure hybride progressive", cellSizeMm: 9, wallThicknessMm: 1.4, heightMm: 5, centerDensity: 40, edgeDensity: 70, gradient: "global", shellMm: 1.4, millingEquivalent: "nervures / poches", validation: "Parametres prudents a valider au cas clinique." };
}

export const BibliothequeStructures: React.FC<BibliothequeStructuresProps> = ({ compact = false }) => {
  const structures = compact ? STRUCTURES_FABRICATION.slice(0, 8) : STRUCTURES_FABRICATION;
  const [selectedId, setSelectedId] = useState(structures[0]?.id || "");
  const selected = useMemo(
    () => structures.find((structure) => structure.id === selectedId) || structures[0],
    [selectedId, structures],
  );

  return (
    <section className={`blv2-structures ${compact ? "is-compact" : ""}`}>
      <div className="blv2-structures-title">
        <span>Bibliothèque</span>
        <strong>Structures / lattice</strong>
      </div>

      {selected && (
        <StructureDetail structure={selected} />
      )}

      <div className="blv2-structures-grid">
        {structures.map((structure) => (
          <article
            key={structure.id}
            className={`blv2-structure-card ${selected?.id === structure.id ? "is-active" : ""}`}
            onClick={() => setSelectedId(structure.id)}
          >
            <div className="blv2-structure-card-head">
              <span>{zoneType(structure.zone)}</span>
              <strong>{structure.nom}</strong>
            </div>
            <p>{structure.usage}</p>
            <div className="blv2-structure-principle">{structure.principe}</div>
            <div className="blv2-structure-badges">
              <span>TPU 95A</span>
              <span>3D {compatLabel[structure.impression3d] || structure.impression3d}</span>
              <span>Fraisage {compatLabel[structure.fraisage] || structure.fraisage}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};

const StructureDetail: React.FC<{ structure: StructureFabrication }> = ({ structure }) => {
  const spec = getStructureSpec(structure);
  const [view, setView] = useState<"3d" | "plan" | "fabrication">("3d");

  return (
    <article className="blv2-structure-detail">
      <div className="blv2-structure-detail-visual">
        <div className="blv2-structure-view-tabs" role="tablist" aria-label="Vue structure">
          <button className={view === "3d" ? "is-active" : ""} onClick={() => setView("3d")} type="button">3D</button>
          <button className={view === "plan" ? "is-active" : ""} onClick={() => setView("plan")} type="button">Plan</button>
          <button className={view === "fabrication" ? "is-active" : ""} onClick={() => setView("fabrication")} type="button">Fabrication</button>
        </div>
        {view === "3d" && <StructureMini3D structure={structure} spec={spec} />}
        {view === "plan" && <StructurePlanView structure={structure} spec={spec} />}
        {view === "fabrication" && <StructureFabricationView structure={structure} spec={spec} />}
      </div>
      <div className="blv2-structure-detail-body">
        <span className="blv2-structure-kicker">Structure paramétrique</span>
        <h3>{structure.nom}</h3>
        <div className="blv2-structure-chain">
          <div>
            <span>Clinique</span>
            <strong>{structure.usage}</strong>
          </div>
          <div>
            <span>Géométrie</span>
            <strong>{spec.pattern} · hauteur {spec.heightMm} mm · coque {spec.shellMm} mm</strong>
          </div>
          <div>
            <span>Fabrication</span>
            <strong>3D {compatLabel[structure.impression3d]} · fraisage {compatLabel[structure.fraisage]} · équivalent : {spec.millingEquivalent}</strong>
          </div>
        </div>

        <div className="blv2-param-grid">
          <ParamTile label="Cellule" value={`${spec.cellSizeMm} mm`} />
          <ParamTile label="Paroi" value={`${spec.wallThicknessMm} mm`} />
          <ParamTile label="Densité centre" value={`${spec.centerDensity}%`} />
          <ParamTile label="Densité bord" value={`${spec.edgeDensity}%`} />
          <ParamTile label="Gradient" value={spec.gradient} />
          <ParamTile label="Rigidité" value={suggestRigidity(structure)} />
        </div>

        <div className="blv2-structure-validation">
          <span>Point praticien</span>
          <strong>{spec.validation}</strong>
        </div>
      </div>
    </article>
  );
};

const StructurePlanView: React.FC<{ structure: StructureFabrication; spec: StructureSpec }> = ({ structure, spec }) => (
  <div className="blv2-structure-plan">
    <div className="blv2-structure-plan-svg">
      <StructureDiagram structure={structure} />
    </div>
    <div className="blv2-structure-legend">
      <span><i className="legend-shell" /> Coque {spec.shellMm} mm</span>
      <span><i className="legend-density" /> Gradient {spec.centerDensity}% → {spec.edgeDensity}%</span>
      <span><i className="legend-relief" /> Zone clinique : {structure.zone}</span>
    </div>
  </div>
);

const StructureFabricationView: React.FC<{ structure: StructureFabrication; spec: StructureSpec }> = ({ structure, spec }) => (
  <div className="blv2-fab-view">
    <div>
      <span>Mode préféré</span>
      <strong>{structure.impression3d === "excellent" || structure.fraisage === "non_recommande" ? "Impression 3D" : "Hybride 3D + fraisage"}</strong>
    </div>
    <div>
      <span>Équivalent fraisage</span>
      <strong>{spec.millingEquivalent}</strong>
    </div>
    <div>
      <span>Paramètres</span>
      <strong>cellule {spec.cellSizeMm} mm · paroi {spec.wallThicknessMm} mm · hauteur {spec.heightMm} mm</strong>
    </div>
    <div>
      <span>Sécurité clinique</span>
      <strong>{spec.validation}</strong>
    </div>
  </div>
);

const ParamTile: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="blv2-param-tile">
    <span>{label}</span>
    <strong>{value}</strong>
  </div>
);

const StructureMini3D: React.FC<{ structure: StructureFabrication; spec: StructureSpec }> = ({ structure, spec }) => (
  <div className="blv2-structure-3d-wrap">
    <Canvas camera={{ position: [5, 4, 6], fov: 42 }} dpr={[1, 1.6]}>
      <ambientLight intensity={0.85} />
      <directionalLight position={[5, 8, 4]} intensity={1.3} />
      <directionalLight position={[-4, 3, -5]} intensity={0.45} />
      <StructureMesh structure={structure} spec={spec} />
      <OrbitControls enablePan={false} minDistance={4} maxDistance={10} target={[0, 0, 0]} />
    </Canvas>
    <div className="blv2-structure-3d-caption">
      <strong>Vue structure</strong>
      <span>rotation libre</span>
    </div>
  </div>
);

const StructureMesh: React.FC<{ structure: StructureFabrication; spec: StructureSpec }> = ({ structure, spec }) => {
  const id = structure.id;
  const color = id.includes("pain") || id.includes("relief")
    ? "#DC2626"
    : id.includes("guard") || id.includes("solid") || id.includes("shell")
    ? "#0F1F3D"
    : id.includes("heel") || id.includes("wave")
    ? "#16A34A"
    : "#D4A017";

  return (
    <group rotation={[-0.35, 0.25, 0]}>
      <FootplateMesh shellMm={spec.shellMm} />

      {(id.includes("heel") || id.includes("wave")) && <HeelCloudMesh color={color} spec={spec} />}
      {(id.includes("medial") || id.includes("lateral") || id.includes("solid")) && <GuardMesh color={color} spec={spec} lateral={id.includes("lateral")} />}
      {(id.includes("pain") || id.includes("relief")) && <ReliefMesh color={color} spec={spec} />}
      {(id.includes("meta") || id.includes("propulse") || id.includes("flex")) && <FlowMesh color={color} spec={spec} />}
      {(id.includes("hex") || id.includes("gyroid") || id.includes("voronoi") || id.includes("balance")) && <LatticeMesh color={color} spec={spec} />}
      {(id.includes("arch") || id.includes("lift") || id.includes("shell")) && <ArchShellMesh color={color} spec={spec} />}
    </group>
  );
};

const FootplateMesh: React.FC<{ shellMm: number }> = ({ shellMm }) => {
  const shape = new THREE.Shape();
  shape.moveTo(-1.8, -0.92);
  shape.bezierCurveTo(-2.05, -0.45, -1.88, 0.72, -1.18, 0.98);
  shape.bezierCurveTo(-0.32, 1.28, 1.44, 0.88, 1.72, 0.1);
  shape.bezierCurveTo(1.96, -0.58, 0.88, -1.12, -0.36, -1.08);
  shape.bezierCurveTo(-1.1, -1.06, -1.58, -1.12, -1.8, -0.92);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 5 });
  geometry.rotateX(-Math.PI / 2);
  geometry.center();
  return (
    <>
      <mesh geometry={geometry} position={[0, -0.13, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#E8EEF6" roughness={0.55} metalness={0.04} />
      </mesh>
      <mesh geometry={geometry} position={[0, -0.02, 0]} scale={[1 + shellMm / 90, 1, 1 + shellMm / 90]}>
        <meshStandardMaterial color="#FFFFFF" roughness={0.6} transparent opacity={0.58} />
      </mesh>
    </>
  );
};

const HeelCloudMesh: React.FC<{ color: string; spec: StructureSpec }> = ({ color, spec }) => (
  <group>
    {[-0.86, -0.32, 0.32, 0.86].map((x, index) => (
      <mesh key={x} position={[x, 0.11 + index * 0.018, 0.02]} castShadow>
        <cylinderGeometry args={[spec.cellSizeMm / 28, spec.cellSizeMm / 22, spec.heightMm / 16, 32]} />
        <meshStandardMaterial color={color} roughness={0.35} transparent opacity={0.52 + spec.centerDensity / 180} />
      </mesh>
    ))}
    <mesh position={[0, 0.13, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[1.35, spec.shellMm / 26, 12, 96]} />
      <meshStandardMaterial color="#0F1F3D" roughness={0.45} />
    </mesh>
  </group>
);

const GuardMesh: React.FC<{ color: string; spec: StructureSpec; lateral?: boolean }> = ({ color, spec, lateral }) => {
  const side = lateral ? 1 : -1;
  const ribs = [0, 1, 2, 3, 4, 5].map((i) => {
    const offset = -0.78 + i * 0.3;
    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 1.26, 0.08 + i * 0.018, offset - 0.18),
      new THREE.Vector3(side * 1.03, 0.2 + i * 0.025, offset),
      new THREE.Vector3(side * 0.72, 0.16 + i * 0.018, offset + 0.24),
    ]);
  });

  return (
    <group>
      {ribs.map((curve, i) => (
        <mesh key={i} castShadow>
          <tubeGeometry args={[curve, 28, spec.wallThicknessMm / 20 + i * 0.004, 14, false]} />
          <meshStandardMaterial color={color} roughness={0.34} />
        </mesh>
      ))}
      <mesh position={[side * 1.42, 0.15, 0]} rotation={[0, 0, 0.04 * side]} castShadow>
        <boxGeometry args={[0.16, spec.heightMm / 16, 1.85]} />
        <meshStandardMaterial color="#D4A017" roughness={0.4} />
      </mesh>
      <mesh position={[side * 0.92, 0.08, 0]} rotation={[0, 0, 0.04 * side]}>
        <boxGeometry args={[0.08, 0.06, 1.65]} />
        <meshStandardMaterial color={color} roughness={0.4} transparent opacity={0.34} />
      </mesh>
    </group>
  );
};

const ReliefMesh: React.FC<{ color: string; spec: StructureSpec }> = ({ color, spec }) => (
  <group>
    <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.78, spec.wallThicknessMm / 14, 16, 80]} />
      <meshStandardMaterial color="#D4A017" roughness={0.38} />
    </mesh>
    <mesh position={[0, 0.2, 0]} castShadow>
      <cylinderGeometry args={[spec.cellSizeMm / 24, spec.cellSizeMm / 18, 0.12, 48]} />
      <meshStandardMaterial color={color} roughness={0.5} transparent opacity={0.2} />
    </mesh>
  </group>
);

const FlowMesh: React.FC<{ color: string; spec: StructureSpec }> = ({ color, spec }) => (
  <group>
    {[-0.9, -0.3, 0.3, 0.9].map((x, index) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x - 0.12, 0.12, -0.85),
        new THREE.Vector3(x + 0.12, 0.22 + index * 0.018, 0),
        new THREE.Vector3(x - 0.1, 0.14, 0.86),
      ]);
      return (
        <mesh key={x} castShadow>
          <tubeGeometry args={[curve, 30, spec.wallThicknessMm / 18, 12, false]} />
          <meshStandardMaterial color={color} roughness={0.35} />
        </mesh>
      );
    })}
    <mesh position={[0, 0.22, 0.7]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[1.05, 0.045, 8, 80, Math.PI]} />
      <meshStandardMaterial color="#0F1F3D" roughness={0.4} />
    </mesh>
  </group>
);

const LatticeMesh: React.FC<{ color: string; spec: StructureSpec }> = ({ color, spec }) => (
  <group>
    {[-1.2, -0.6, 0, 0.6, 1.2].map((x, col) =>
      [-0.68, -0.18, 0.32, 0.82].map((z, row) => (
        <mesh key={`${x}-${z}`} position={[x, 0.16, z]} rotation={[0, 0, Math.PI / 6]} castShadow>
          <cylinderGeometry args={[spec.cellSizeMm / 42, spec.cellSizeMm / 42, 0.14 + (row + col) * 0.01, 6]} />
          <meshStandardMaterial color={color} roughness={0.36} transparent opacity={0.52 + (spec.centerDensity + row * 7) / 180} />
        </mesh>
      )),
    )}
    {[-0.7, 0, 0.7].map((x) => (
      <mesh key={x} position={[x, 0.17, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.035, 0.035, 1.85, 12]} />
        <meshStandardMaterial color="#0F1F3D" roughness={0.45} />
      </mesh>
    ))}
  </group>
);

const ArchShellMesh: React.FC<{ color: string; spec: StructureSpec }> = ({ color, spec }) => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.4, 0.05, -0.65),
    new THREE.Vector3(-0.6, spec.heightMm / 14, -0.2),
    new THREE.Vector3(0.35, spec.heightMm / 12, 0.15),
    new THREE.Vector3(1.35, 0.16, 0.65),
  ]);
  return (
    <group>
      <mesh castShadow>
        <tubeGeometry args={[curve, 40, spec.wallThicknessMm / 14, 16, false]} />
        <meshStandardMaterial color={color} roughness={0.34} />
      </mesh>
      <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.7, 0.055, 10, 100]} />
        <meshStandardMaterial color="#D4A017" roughness={0.45} />
      </mesh>
    </group>
  );
};

export const StructureDiagram: React.FC<{ structure: StructureFabrication }> = ({ structure }) => {
  const id = structure.id;

  if (id.includes("heelcloud") || id.includes("wave-milled")) {
    return (
      <svg viewBox="0 0 180 120" role="img" aria-label={structure.nom}>
        <rect x="18" y="18" width="144" height="84" rx="42" className="diagram-shell" />
        <circle cx="90" cy="60" r="28" className="diagram-soft" />
        <circle cx="90" cy="60" r="42" className="diagram-transition" />
        <path d="M48 70 C70 50 110 50 132 70" className="diagram-line" />
      </svg>
    );
  }

  if (id.includes("medialguard") || id.includes("lateralguard") || id.includes("solid-gradient")) {
    const medial = id.includes("medial") || id.includes("solid");
    return (
      <svg viewBox="0 0 180 120" role="img" aria-label={structure.nom}>
        <path d="M50 14 C100 6 140 34 144 70 C148 104 84 112 48 96 C20 84 20 28 50 14Z" className="diagram-shell" />
        <path d={medial ? "M50 18 C68 34 68 86 48 98" : "M134 32 C114 46 112 88 136 98"} className="diagram-guard" />
        <path d={medial ? "M66 22 C82 40 82 82 64 98" : "M118 24 C102 42 102 82 120 98"} className="diagram-transition" />
      </svg>
    );
  }

  if (id.includes("painhalo") || id.includes("relief")) {
    return (
      <svg viewBox="0 0 180 120" role="img" aria-label={structure.nom}>
        <path d="M48 18 C98 6 142 34 146 70 C150 104 82 112 46 96 C18 82 20 28 48 18Z" className="diagram-shell" />
        <circle cx="88" cy="62" r="18" className="diagram-relief" />
        <circle cx="88" cy="62" r="34" className="diagram-transition" />
      </svg>
    );
  }

  if (id.includes("meta") || id.includes("propulse") || id.includes("flex")) {
    return (
      <svg viewBox="0 0 180 120" role="img" aria-label={structure.nom}>
        <path d="M46 16 C94 8 138 30 144 66 C150 102 82 112 44 96 C18 84 18 30 46 16Z" className="diagram-shell" />
        <path d="M42 80 C62 58 82 58 102 80 C116 96 132 92 144 74" className="diagram-line" />
        <path d="M70 28 L70 100 M92 28 L92 104 M114 36 L114 96" className="diagram-groove" />
      </svg>
    );
  }

  if (id.includes("hex") || id.includes("gyroid") || id.includes("voronoi") || id.includes("balance")) {
    return (
      <svg viewBox="0 0 180 120" role="img" aria-label={structure.nom}>
        <path d="M44 16 C96 6 140 34 144 70 C148 104 82 112 44 96 C18 82 18 28 44 16Z" className="diagram-shell" />
        {[0, 1, 2, 3].map((row) =>
          [0, 1, 2, 3].map((col) => (
            <polygon
              key={`${row}-${col}`}
              points={`${58 + col * 20},${34 + row * 14} ${66 + col * 20},${30 + row * 14} ${74 + col * 20},${34 + row * 14} ${74 + col * 20},${44 + row * 14} ${66 + col * 20},${48 + row * 14} ${58 + col * 20},${44 + row * 14}`}
              className={row + col > 3 ? "diagram-soft" : "diagram-transition"}
            />
          )),
        )}
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 180 120" role="img" aria-label={structure.nom}>
      <path d="M48 16 C98 6 140 34 146 70 C152 104 82 112 46 96 C18 82 18 28 48 16Z" className="diagram-shell" />
      <path d="M58 30 C82 48 82 82 58 96" className="diagram-transition" />
      <path d="M122 34 C106 52 106 82 124 96" className="diagram-line" />
    </svg>
  );
};

function suggestInfill(structure: StructureFabrication): string {
  if (structure.id.includes("guard") || structure.id.includes("solid")) return "55-80%";
  if (structure.id.includes("gyroid") || structure.id.includes("hex")) return "25-45%";
  if (structure.id.includes("pain") || structure.id.includes("relief")) return "15-35% local";
  return "35-55%";
}

function suggestRigidity(structure: StructureFabrication): string {
  if (structure.id.includes("guard") || structure.id.includes("solid") || structure.id.includes("shell")) return "ferme progressive";
  if (structure.id.includes("pain") || structure.id.includes("heel") || structure.id.includes("gyroid")) return "souple amortissante";
  return "moyenne variable";
}

function needsShell(structure: StructureFabrication): boolean {
  return structure.id.includes("hex") || structure.id.includes("gyroid") || structure.id.includes("voronoi") || structure.id.includes("pain");
}
