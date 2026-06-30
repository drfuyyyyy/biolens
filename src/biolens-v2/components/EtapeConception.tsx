import React, { useRef, useState, useEffect, Suspense } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera, Text } from "@react-three/drei";
import * as THREE from "three";
import { useBioLensStore } from "../store/bioLensStore";
import { ElementSemelle, Semelle, TypeElement } from "../types";
import { getDimensionsSemelle, COULEURS_ELEMENTS, LABELS_ELEMENTS, genererElementsDepuisBilan, creerFormeSemelle } from "../moteur/moteurConception";
import { FormeElement } from "./FormesElements";
import { BibliothequeStructures } from "./BibliothequeStructures";
import { LatticeAtelier } from "./LatticeAtelier";
import { useVerrou } from "./VerrouFabrication";
import { toast } from "sonner";

// ================================================================
// GEOMETRIES 3D DES ELEMENTS
// ================================================================
function makeElGeometry(el: ElementSemelle): THREE.BufferGeometry {
  const h = el.hauteur / 10;
  const isRound = ["decharge-epine","decharge-mt","decharge-morton","pelote-mt"].includes(el.type);
  const isBarre = ["brc","barre-morton"].includes(el.type);
  const isCoin = el.type.startsWith("coin-");
  const isVoute = el.type === "support-voute" || el.type === "voute-dynamique";

  if (isRound) {
    const d = (el.diametre || 20) / 10;
    return new THREE.CylinderGeometry(d/2, d/2*1.1, h, 32);
  }
  if (isBarre) {
    const l = (el.longueur || 55) / 10;
    const w = (el.largeur || 8) / 10;
    return new THREE.BoxGeometry(w, h, l);
  }
  if (isCoin) {
    const l = (el.longueur || 38) / 10;
    const w = (el.largeur || 18) / 10;
    const shape = new THREE.Shape();
    const isPost = el.type.includes("post");
    const isPro = el.type.includes("pro");
    if (isPro) {
      shape.moveTo(0, 0); shape.lineTo(w, 0); shape.lineTo(w, l); shape.lineTo(0, h*0.3); shape.closePath();
    } else {
      shape.moveTo(0, 0); shape.lineTo(w, h*0.3); shape.lineTo(w, l); shape.lineTo(0, l); shape.closePath();
    }
    return new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
  }
  if (isVoute) {
    const l = (el.longueur || 48) / 10;
    const w = (el.largeur || 28) / 10;
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      pts.push(new THREE.Vector2(t * w, Math.sin(t * Math.PI) * h));
    }
    const shape = new THREE.Shape(pts);
    shape.lineTo(w, 0); shape.lineTo(0, 0);
    return new THREE.ExtrudeGeometry(shape, { depth: l, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 });
  }
  const lx = (el.largeur || 20) / 10;
  const lz = (el.longueur || 30) / 10;
  const geo = new THREE.BoxGeometry(lx, h, lz);
  // Arrondi visuel via bevel
  return geo;
}

// ================================================================
// ELEMENT 3D
// ================================================================
const Element3D: React.FC<{
  element: ElementSemelle;
  semelle: Semelle;
  longueur: number;
  largeur: number;
  selected: boolean;
  onSelect: () => void;
}> = ({ element, semelle, longueur, largeur, selected, onSelect }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const color = COULEURS_ELEMENTS[element.type];
  const L = longueur / 10;
  const W = largeur / 10;
  const mirror = semelle.cote === "droit" ? -1 : 1;
  const x = (element.x - 0.5) * W * mirror;
  const z = (element.y - 0.5) * L;
  const baseH = semelle.epaisseurGlobale / 10;
  const elH = element.hauteur / 10;
  const y = baseH / 2 + elH / 2;
  const geo = makeElGeometry(element);

  useFrame((state) => {
    if (meshRef.current && selected) {
      meshRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 2) * 0.05;
    }
  });

  return (
    <group position={[x, y, z]}>
      <mesh ref={meshRef} geometry={geo} castShadow onClick={(e) => { e.stopPropagation(); onSelect(); }}>
        <meshPhysicalMaterial
          color={color}
          roughness={0.3}
          metalness={0.1}
          transparent
          opacity={selected ? 1 : 0.88}
          emissive={selected ? color : "#000000"}
          emissiveIntensity={selected ? 0.25 : 0}
        />
      </mesh>
      {selected && (
        <mesh geometry={geo} scale={[1.08, 1.08, 1.08]}>
          <meshBasicMaterial color={color} wireframe transparent opacity={0.3}/>
        </mesh>
      )}
    </group>
  );
};

// ================================================================
// SEMELLE 3D
// ================================================================
const Semelle3D: React.FC<{
  semelle: Semelle;
  elementSelectionne: string | null;
  onSelectElement: (id: string | null) => void;
}> = ({ semelle, elementSelectionne, onSelectElement }) => {
  const { longueur, largeur } = getDimensionsSemelle(semelle.pointure);
  const shape = creerFormeSemelle(longueur, largeur, semelle.cote);
  const epaisseur = semelle.epaisseurGlobale / 10;

  const extrudeSettings = {
    depth: epaisseur,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 4,
  };

  const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geometry.rotateX(-Math.PI / 2);
  geometry.center();

  return (
    <group rotation={[0, Math.PI / 2, 0]}>
      {/* Base semelle */}
      <mesh geometry={geometry} receiveShadow castShadow onClick={() => onSelectElement(null)}>
        <meshPhysicalMaterial
          color="#F4F6F8"
          roughness={0.42}
          metalness={0.02}
          clearcoat={0.22}
          clearcoatRoughness={0.55}
        />
      </mesh>
      <lineSegments geometry={new THREE.EdgesGeometry(geometry, 28)}>
        <lineBasicMaterial color="#AEB8C4" transparent opacity={0.56} />
      </lineSegments>
      {/* Top sheet */}
      <mesh geometry={geometry} position={[0, epaisseur * 0.5 + 0.01, 0]}>
        <meshPhysicalMaterial color="#FFFFFF" roughness={0.72} transparent opacity={0.22}/>
      </mesh>
      {/* Elements */}
      {semelle.elements.map((el) => (
        <Element3D
          key={el.id}
          element={el}
          semelle={semelle}
          longueur={longueur}
          largeur={largeur}
          selected={elementSelectionne === el.id}
          onSelect={() => onSelectElement(el.id === elementSelectionne ? null : el.id)}
        />
      ))}
    </group>
  );
};

// ================================================================
// SCENE 3D
// ================================================================
const Scene3D: React.FC<{
  semelle: Semelle;
  elementSelectionne: string | null;
  onSelectElement: (id: string | null) => void;
}> = ({ semelle, elementSelectionne, onSelectElement }) => {
  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 12, 18]} fov={40}/>
      <OrbitControls
        enablePan={true}
        enableZoom={true}
        enableRotate={true}
        minDistance={8}
        maxDistance={40}
        minPolarAngle={0}
        maxPolarAngle={Math.PI / 1.8}
        target={[0, 0, 0]}
      />
      <ambientLight intensity={0.7}/>
      <directionalLight position={[8, 20, 8]} intensity={1.4} castShadow shadow-mapSize={[2048, 2048]}/>
      <directionalLight position={[-8, 10, -8]} intensity={0.5}/>
      <pointLight position={[0, 18, 0]} intensity={0.6}/>
      <hemisphereLight args={["#EEF2FF", "#F8FAFC", 0.4]}/>
      <Suspense fallback={null}>
        <Semelle3D semelle={semelle} elementSelectionne={elementSelectionne} onSelectElement={onSelectElement}/>
      </Suspense>
      <gridHelper args={[40, 40, "#E2E8F0", "#F1F5F9"]} position={[0, -2, 0]}/>
      <mesh rotation={[-Math.PI/2, 0, 0]} position={[0, -2, 0]} receiveShadow>
        <planeGeometry args={[40, 40]}/>
        <shadowMaterial opacity={0.08}/>
      </mesh>
    </>
  );
};

// ================================================================
// EXPORT STL
// ================================================================
function exporterSTL(semelle: Semelle): void {
  const { longueur, largeur } = getDimensionsSemelle(semelle.pointure);
  const shape = creerFormeSemelle(longueur, largeur, semelle.cote);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: semelle.epaisseurGlobale / 10, bevelEnabled: false });
  geo.center();
  let stl = "solid semelle\n";
  const pos = geo.attributes.position, idx = geo.index;
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i), b = idx.getX(i+1), c = idx.getX(i+2);
      const va = new THREE.Vector3(pos.getX(a), pos.getY(a), pos.getZ(a));
      const vb = new THREE.Vector3(pos.getX(b), pos.getY(b), pos.getZ(b));
      const vc = new THREE.Vector3(pos.getX(c), pos.getY(c), pos.getZ(c));
      const n = new THREE.Vector3().crossVectors(vb.clone().sub(va), vc.clone().sub(va)).normalize();
      stl += `  facet normal ${n.x.toFixed(6)} ${n.y.toFixed(6)} ${n.z.toFixed(6)}\n    outer loop\n      vertex ${va.x.toFixed(6)} ${va.y.toFixed(6)} ${va.z.toFixed(6)}\n      vertex ${vb.x.toFixed(6)} ${vb.y.toFixed(6)} ${vb.z.toFixed(6)}\n      vertex ${vc.x.toFixed(6)} ${vc.y.toFixed(6)} ${vc.z.toFixed(6)}\n    endloop\n  endfacet\n`;
    }
  }
  stl += "endsolid semelle\n";
  const blob = new Blob([stl], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `semelle_${semelle.cote}_p${semelle.pointure}.stl`; a.click();
  URL.revokeObjectURL(url);
}

// ================================================================
// DESCRIPTIONS IMPRESSION 3D
// ================================================================
const DESCRIPTIONS: Record<TypeElement, { usage: string; position: string; materiau: string; epaisseurRef: string }> = {
  "talonnette":        { usage: "Amortissement et stabilisation du talon", position: "Zone talonniere centrale", materiau: "EVA 35-45 Shore A", epaisseurRef: "4-8 mm" },
  "decharge-epine":    { usage: "Decharge epine calcanéenne et fasciite", position: "Centre talon - sous epine", materiau: "EVA souple 25-35 Shore A", epaisseurRef: "3-6 mm" },
  "support-voute":     { usage: "Soutien voute plantaire mediale", position: "Voute mediale medio-pied", materiau: "EVA semi-rigide 45-55 Shore A", epaisseurRef: "4-12 mm" },
  "voute-dynamique":   { usage: "Soutien dynamique avec retour d energie", position: "Voute plantaire mediale", materiau: "TPU 80-90 Shore A", epaisseurRef: "4-10 mm" },
  "coin-pro-post":     { usage: "Correction valgus pronation arriere-pied", position: "Bord medial talonniere", materiau: "EVA 45 Shore A biseaute", epaisseurRef: "2-6 mm biseaute" },
  "coin-supi-post":    { usage: "Correction varus supination arriere-pied", position: "Bord lateral talonniere", materiau: "EVA 45 Shore A biseaute", epaisseurRef: "2-6 mm biseaute" },
  "coin-pro-ant":      { usage: "Correction pronation avant-pied", position: "Bord medial avant-pied", materiau: "EVA 40 Shore A biseaute", epaisseurRef: "2-4 mm biseaute" },
  "coin-supi-ant":     { usage: "Correction supination avant-pied", position: "Bord lateral avant-pied", materiau: "EVA 40 Shore A biseaute", epaisseurRef: "2-4 mm biseaute" },
  "brc":               { usage: "Barre retrocapitale decharge metatarses", position: "Sous-capital arriere tetes MT", materiau: "EVA 35-45 Shore A", epaisseurRef: "4-8 mm" },
  "pelote-mt":         { usage: "Soutien inter-metatarsien", position: "Entre tetes metatarsiennes", materiau: "Silicone 20-30 Shore A", epaisseurRef: "3-6 mm" },
  "decharge-mt":       { usage: "Decharge tete metatarsienne douloureuse", position: "Sous tete MT concernee", materiau: "EVA souple 25-35 Shore A", epaisseurRef: "3-5 mm" },
  "decharge-morton":   { usage: "Decharge nevrome de Morton", position: "Inter-espace metatarsien", materiau: "Silicone souple", epaisseurRef: "2-4 mm" },
  "barre-morton":      { usage: "Barre de Morton soutien inter-MT", position: "Transversale sous-capitales", materiau: "EVA 40 Shore A", epaisseurRef: "4-6 mm" },
  "compensation-ilmi": { usage: "Compensation inegalite longueur membres", position: "Talonniere complete cote court", materiau: "EVA rigide 55-65 Shore A", epaisseurRef: "= valeur ILMI mm" },
  "semelle-compensee": { usage: "Compensation globale releve pied", position: "Semelle complete", materiau: "EVA rigide 55-65 Shore A", epaisseurRef: "Variable prescription" },
};

// ================================================================
// PANEL ELEMENT
// ================================================================
type EditableNumericKey = "hauteur" | "longueur" | "largeur" | "diametre" | "angle";
type PositionKey = "x" | "y";

type SliderField = {
  label: string;
  key: EditableNumericKey;
  min: number;
  max: number;
  unit: string;
};

const PanelElement: React.FC<{
  element: ElementSemelle;
  onUpdate: (patch: Partial<ElementSemelle>) => void;
  onDelete: () => void;
  onClose: () => void;
}> = ({ element, onUpdate, onDelete, onClose }) => {
  const color = COULEURS_ELEMENTS[element.type];
  const desc = DESCRIPTIONS[element.type];
  const sliders: SliderField[] = [
    { label: "Hauteur", key: "hauteur", min: 1, max: 20, unit: "mm" },
    ...(element.longueur !== undefined ? [{ label: "Longueur", key: "longueur" as const, min: 10, max: 80, unit: "mm" }] : []),
    ...(element.largeur !== undefined ? [{ label: "Largeur", key: "largeur" as const, min: 5, max: 60, unit: "mm" }] : []),
    ...(element.diametre !== undefined ? [{ label: "Diametre", key: "diametre" as const, min: 8, max: 40, unit: "mm" }] : []),
    ...(element.angle !== undefined ? [{ label: "Angle", key: "angle" as const, min: -15, max: 15, unit: "deg" }] : []),
  ];

  const updateNumeric = (key: EditableNumericKey, value: number) => {
    onUpdate({ [key]: value } as Partial<Pick<ElementSemelle, EditableNumericKey>>);
  };

  const updatePosition = (key: PositionKey, value: number) => {
    onUpdate({ [key]: value } as Partial<Pick<ElementSemelle, PositionKey>>);
  };

  const valuePill = (value: string | number) => (
    <span
      style={{
        background: color,
        color: "#ffffff",
        padding: "1px 8px",
        borderRadius: 6,
        fontSize: 11,
        fontWeight: 700,
        boxShadow: `0 3px 10px ${color}44`,
        lineHeight: 1.5,
      }}
    >
      {value}
    </span>
  );

  return (
    <div style={{ background: "#ffffff", borderRadius: 14, border: "1px solid #E2E8F0", overflow: "hidden", boxShadow: "0 8px 32px rgba(99,102,241,0.1)", height: "fit-content" }}>
      <div style={{ padding: "14px 16px", background: `linear-gradient(135deg, ${color}, ${color}bb)`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 12,
              background: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: `0 8px 24px ${color}4D`,
              flexShrink: 0,
            }}
          >
            <FormeElement type={element.type} color={color} size={52} selected={true} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.82)", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>Élément sélectionné</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: "#ffffff", lineHeight: 1.25, marginTop: 3 }}>{LABELS_ELEMENTS[element.type]}</div>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.8)", marginTop: 2 }}>{desc?.materiau}</div>
          </div>
        </div>
        <button onClick={onClose} style={{ background: "rgba(255,255,255,0.2)", border: "none", color: "#ffffff", borderRadius: 8, cursor: "pointer", padding: "4px 10px", fontSize: 13, flexShrink: 0 }}>×</button>
      </div>
      {desc && (
        <div style={{ padding: "10px 14px", background: "#F8FAFC", borderBottom: "1px solid #E2E8F0" }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "#0F172A", marginBottom: 3 }}>{desc.usage}</div>
          <div style={{ fontSize: 11, color: "#64748B" }}>Position : {desc.position}</div>
          <div style={{ fontSize: 11, color: "#64748B" }}>Epaisseur ref : <strong style={{ color }}>{desc.epaisseurRef}</strong></div>
        </div>
      )}
      <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
        {sliders.map((f) => {
          const currentValue = element[f.key] ?? 0;
          return (
            <div key={f.key}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4, alignItems: "center", gap: 8 }}>
                <label style={{ fontSize: 11, color: "#64748B", fontWeight: 600 }}>{f.label.toUpperCase()}</label>
                {valuePill(`${currentValue} ${f.unit}`)}
              </div>
              <input type="range" min={f.min} max={f.max} value={currentValue}
                onChange={(e) => updateNumeric(f.key, Number(e.target.value))}
                style={{ width: "100%", accentColor: color }}/>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4, fontSize: 9, color: "#CBD5E1", fontWeight: 600 }}>
                <span>{f.min} {f.unit}</span>
                <span>{f.max} {f.unit}</span>
              </div>
            </div>
          );
        })}
        <div>
          <label style={{ fontSize: 11, color: "#64748B", fontWeight: 600, display: "block", marginBottom: 6 }}>RIGIDITE</label>
          <div style={{ display: "flex", gap: 5 }}>
            {(["decharge", "confort", "soutien"] as const).map(r => (
              <button key={r} onClick={() => onUpdate({ rigidite: r })}
                style={{ flex: 1, padding: "7px 4px", background: element.rigidite === r ? color : "#F8FAFC", color: element.rigidite === r ? "#ffffff" : "#475569", border: `1.5px solid ${element.rigidite === r ? "transparent" : "#E2E8F0"}`, borderRadius: 7, fontSize: 10, fontWeight: 700, cursor: "pointer" }}>
                {r.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {[
            { label: "Axe médio-latéral", key: "x" as const, minLabel: "0%", maxLabel: "100%" },
            { label: "Axe talon→orteils", key: "y" as const, minLabel: "0%", maxLabel: "100%" },
          ].map(f => {
            const percent = Math.round(element[f.key] * 100);
            return (
              <div key={f.key}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3, alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 10, color: "#94A3B8", fontWeight: 600 }}>{f.label}</span>
                  {valuePill(`${percent}%`)}
                </div>
                <input type="range" min={0} max={100} value={percent}
                  onChange={(e) => updatePosition(f.key, Number(e.target.value) / 100)}
                  style={{ width: "100%", accentColor: color }}/>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4, fontSize: 9, color: "#CBD5E1", fontWeight: 600 }}>
                  <span>{f.minLabel}</span>
                  <span>{f.maxLabel}</span>
                </div>
              </div>
            );
          })}
        </div>
        <button onClick={onDelete} style={{ width: "100%", padding: "9px", background: "#FEF2F2", color: "#EF4444", border: "1px solid #FECACA", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
          🗑 Supprimer
        </button>
      </div>
    </div>
  );
};

// ================================================================
// MODAL AJOUT
// ================================================================
const CATEGORIES = [
  { label: "Talon", color: "#EF4444", types: ["talonnette", "decharge-epine", "compensation-ilmi"] as TypeElement[] },
  { label: "Corrections", color: "#8B5CF6", types: ["coin-pro-post", "coin-supi-post", "coin-pro-ant", "coin-supi-ant"] as TypeElement[] },
  { label: "Voute", color: "#6366F1", types: ["support-voute", "voute-dynamique"] as TypeElement[] },
  { label: "Avant-pied", color: "#10B981", types: ["brc", "pelote-mt", "decharge-mt", "decharge-morton", "barre-morton"] as TypeElement[] },
  { label: "Global", color: "#F59E0B", types: ["semelle-compensee"] as TypeElement[] },
];

const ModalAjout: React.FC<{ onAdd: (type: TypeElement) => void; onClose: () => void }> = ({ onAdd, onClose }) => {
  const [hovered, setHovered] = useState<TypeElement | null>(null);

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, backdropFilter: "blur(4px)" }}>
      <div style={{ background: "#ffffff", borderRadius: 16, padding: 24, width: 500, maxHeight: "85vh", overflow: "auto", boxShadow: "0 24px 64px rgba(0,0,0,0.25)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#0F172A" }}>Ajouter un élément</h3>
          <button onClick={onClose} style={{ background: "#F1F5F9", border: "none", borderRadius: 8, cursor: "pointer", padding: "5px 12px", fontSize: 14 }}>×</button>
        </div>
        {CATEGORIES.map(cat => (
          <div key={cat.label} style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: cat.color, letterSpacing: "0.08em", marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: cat.color }}/>{cat.label.toUpperCase()}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
              {cat.types.map(type => {
                const color = COULEURS_ELEMENTS[type];
                const isHov = hovered === type;

                return (
                  <button
                    key={type}
                    onClick={() => { onAdd(type); onClose(); }}
                    onMouseEnter={() => setHovered(type)}
                    onMouseLeave={() => setHovered(null)}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 6,
                      padding: "14px 8px",
                      background: isHov ? `${color}12` : "#ffffff",
                      border: isHov ? `1.5px solid ${color}` : "1px solid #E2E8F0",
                      borderRadius: 12,
                      cursor: "pointer",
                      transform: isHov ? "translateY(-2px)" : "translateY(0)",
                      boxShadow: isHov ? `0 6px 20px ${color}22` : "0 2px 8px rgba(15, 23, 42, 0.04)",
                      transition: "all 180ms ease",
                    }}
                  >
                    <FormeElement type={type} color={color} size={44} selected={isHov} />
                    <span style={{ fontSize: 11, color: isHov ? color : "#0F172A", fontWeight: 600, textAlign: "center" as const, lineHeight: 1.3, transition: "color 180ms ease" }}>{LABELS_ELEMENTS[type]}</span>
                    <span style={{ fontSize: 9, color: "#94A3B8", textAlign: "center" as const }}>{DESCRIPTIONS[type]?.epaisseurRef}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const RecapClinique: React.FC<{ consultation: any }> = ({ consultation }) => {
  const b = consultation.bilan;
  const e = consultation.analyseEmpreinte || null;
  const items = [
    b.typePiedGauche && { label: "Pied G", value: b.typePiedGauche, color: "#6366F1" },
    b.typePiedDroit && { label: "Pied D", value: b.typePiedDroit, color: "#6366F1" },
    b.valgusGauche > 0 && { label: "Valgus G", value: `${b.valgusGauche}°`, color: "#8B5CF6" },
    b.valgusDroit > 0 && { label: "Valgus D", value: `${b.valgusDroit}°`, color: "#8B5CF6" },
    b.ilmiMm > 0 && { label: "ILMI", value: `${b.ilmiMm}mm`, color: "#3B82F6" },
    b.fasciitePlantaire !== "non" && { label: "Fasciite", value: b.fasciitePlantaire, color: "#EF4444" },
    e?.surfaceMedioGauche && { label: "Medio G", value: `${e.surfaceMedioGauche}%`, color: "#10B981" },
    e?.surfaceMedioDroit && { label: "Medio D", value: `${e.surfaceMedioDroit}%`, color: "#10B981" },
  ].filter(Boolean) as any[];
  if (!items.length) return null;
  return (
    <div style={{ padding: "10px 14px", background: "#F8FAFC", borderRadius: 10, border: "1px solid #E2E8F0", marginBottom: 14 }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", marginBottom: 8 }}>DONNEES CLINIQUES</div>
      <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 5 }}>
        {items.map((item: any, i: number) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 5, padding: "3px 9px", background: "#ffffff", borderRadius: 6, border: "1px solid #E2E8F0" }}>
            <div style={{ width: 5, height: 5, borderRadius: "50%", background: item.color }}/>
            <span style={{ fontSize: 11, color: "#64748B" }}>{item.label}</span>
            <span style={{ fontSize: 11, fontWeight: 700, color: item.color }}>{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ================================================================
// APERÇU — récap des deux semelles + export
// ================================================================
const ApercuConception: React.FC<{ consultation: any; onExport: (s: Semelle) => void }> = ({ consultation, onExport }) => {
  const sides: { label: string; semelle: Semelle }[] = [
    { label: "Pied gauche", semelle: consultation.semelleGauche },
    { label: "Pied droit", semelle: consultation.semelleDroit },
  ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
      {sides.map(({ label, semelle }) => (
        <div key={label} style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: "#0F172A", marginBottom: 6 }}>{label}</div>
          <div style={{ fontSize: 12, color: "#64748B", marginBottom: 10 }}>
            Pointure {semelle.pointure} · {semelle.elements.length} élément(s)
          </div>
          {semelle.elements.length === 0 ? (
            <div style={{ fontSize: 12, color: "#94A3B8", marginBottom: 12 }}>Aucun élément posé.</div>
          ) : (
            <ul style={{ margin: "0 0 12px 0", paddingLeft: 16 }}>
              {semelle.elements.map((el: ElementSemelle) => (
                <li key={el.id} style={{ fontSize: 12, color: "#475569", marginBottom: 2 }}>{LABELS_ELEMENTS[el.type]}</li>
              ))}
            </ul>
          )}
          <button onClick={() => onExport(semelle)} style={{ padding: "8px 14px", background: "#0F172A", color: "#fff", border: "none", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
            ⬇ Export STL (coque)
          </button>
        </div>
      ))}
      <div style={{ gridColumn: "1 / -1", padding: "12px 14px", background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 10, fontSize: 12, color: "#1E40AF" }}>
        💡 Pour le devis chiffré et la commande de fabrication, passe à l'étape « Devis & fabrication ».
      </div>
    </div>
  );
};

// ================================================================
// COMPOSANT PRINCIPAL
// ================================================================
export const EtapeConception: React.FC = () => {
  const consultation = useBioLensStore((s) => s.getCurrentConsultation());
  const updateConsultation = useBioLensStore((s) => s.updateCurrentConsultation);
  const verrou = useVerrou();
  const [coteCourant, setCoteCourant] = useState<"gauche" | "droit">("gauche");
  const [elementSelectionne, setElementSelectionne] = useState<string | null>(null);
  const [showModalAjout, setShowModalAjout] = useState(false);
  const [showBibliotheque, setShowBibliotheque] = useState(false);
  const [sousOnglet, setSousOnglet] = useState<"elements" | "lattice" | "apercu">("lattice");
  const [iaAppliquee, setIaAppliquee] = useState(false);
  const [vueMode, setVueMode] = useState<"ensemble" | "dessus" | "perspective" | "profil">("ensemble");

  if (!consultation) return null;

  const empreinte = consultation.analyseEmpreinte || null;
  const semelle = coteCourant === "gauche" ? consultation.semelleGauche : consultation.semelleDroit;
  const { longueur, largeur } = getDimensionsSemelle(semelle.pointure);
  const totalG = consultation.semelleGauche.elements.length;
  const totalD = consultation.semelleDroit.elements.length;

  const updateSemelle = (patch: Partial<Semelle>) => {
    if (coteCourant === "gauche") updateConsultation({ semelleGauche: { ...consultation.semelleGauche, ...patch } });
    else updateConsultation({ semelleDroit: { ...consultation.semelleDroit, ...patch } });
  };
  const updateElement = (id: string, patch: Partial<ElementSemelle>) =>
    updateSemelle({ elements: semelle.elements.map(el => el.id === id ? { ...el, ...patch } : el) });
  const deleteElement = (id: string) => { setElementSelectionne(null); updateSemelle({ elements: semelle.elements.filter(el => el.id !== id) }); };
  const addElement = (type: TypeElement) => {
    const newEl: ElementSemelle = { id: crypto.randomUUID(), type, x: 0.5, y: 0.5, hauteur: 4, rigidite: "confort", longueur: 30, largeur: 20 };
    updateSemelle({ elements: [...semelle.elements, newEl] });
    setElementSelectionne(newEl.id);
  };
  const appliquerIA = () => {
    updateConsultation({
      semelleGauche: { ...consultation.semelleGauche, elements: genererElementsDepuisBilan(consultation.bilan, "gauche", empreinte) },
      semelleDroit: { ...consultation.semelleDroit, elements: genererElementsDepuisBilan(consultation.bilan, "droit", empreinte) },
    });
    setIaAppliquee(true); setElementSelectionne(null);
  };
  // Copie TOUTE la conception du pied courant vers l'autre : données cliniques
  // par côté (qui pilotent le lattice + le relief) ET éléments posés (miroités).
  const copier = () => {
    const srcCote = coteCourant;
    const destCote: "gauche" | "droit" = srcCote === "gauche" ? "droit" : "gauche";
    const srcSemelle = srcCote === "gauche" ? consultation.semelleGauche : consultation.semelleDroit;
    const destKey = destCote === "gauche" ? "semelleGauche" : "semelleDroit";
    const destBase = destCote === "gauche" ? consultation.semelleGauche : consultation.semelleDroit;

    const b = consultation.bilan;
    const sc = srcCote === "gauche" ? "Gauche" : "Droit";
    const dc = destCote === "gauche" ? "Gauche" : "Droit";
    // Pathologie encodée par côté → la présence du côté dest devient celle du src.
    const copyCote = (c: string): string => {
      let g = c === "gauche" || c === "bilateral";
      let d = c === "droit" || c === "bilateral";
      if (srcCote === "gauche") d = g; else g = d;
      return g && d ? "bilateral" : g ? "gauche" : d ? "droit" : "non";
    };
    const br = b as unknown as Record<string, unknown>;
    const bilanPatch: Record<string, unknown> = {
      [`typePied${dc}`]: br[`typePied${sc}`],
      [`hauteurVoute${dc}`]: br[`hauteurVoute${sc}`],
      [`valgus${dc}`]: br[`valgus${sc}`],
      [`varus${dc}`]: br[`varus${sc}`],
      [`angleMarche${dc}`]: br[`angleMarche${sc}`],
      [`attaque${dc}`]: br[`attaque${sc}`],
      [`appui${dc}`]: br[`appui${sc}`],
      fasciitePlantaire: copyCote(b.fasciitePlantaire),
      epineCalcaneenne: copyCote(b.epineCalcaneenne),
      halluxValgus: copyCote(b.halluxValgus),
      metatarsalgie: copyCote(b.metatarsalgie),
      tendiniteAchille: copyCote(b.tendiniteAchille),
      morton: { ...b.morton, cote: copyCote(b.morton.cote) },
    };

    updateConsultation({
      bilan: { ...b, ...bilanPatch } as unknown as typeof b,
      [destKey]: {
        ...destBase,
        cote: destCote,
        elements: srcSemelle.elements.map((el) => ({ ...el, id: crypto.randomUUID(), x: 1 - el.x })),
      },
    });
    setCoteCourant(destCote); // on bascule sur le pied copié pour le voir/régénérer
    toast.success(`Conception copiée vers le pied ${destCote}`);
  };

  const elementActif = semelle.elements.find(el => el.id === elementSelectionne) || null;
  const camPos: [number, number, number] = vueMode === "ensemble"
    ? [0, 12, 17]
    : vueMode === "dessus"
    ? [0, 19, 0.01]
    : vueMode === "profil"
    ? [13, 4, 0]
    : [8, 7, 10];

  return (
    <div className="blv2-conception-card" style={{ fontFamily: "'Inter', sans-serif", display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="blv2-conception-shell" style={{ background: "#ffffff", borderRadius: 16, padding: 24, border: "1px solid #E2E8F0", boxShadow: "0 1px 3px rgba(15,23,42,0.05)" }}>
        {/* Header */}
        <div className="blv2-conception-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#0F172A" }}>Conception de semelle</h2>
            <p style={{ margin: "3px 0 0 0", fontSize: 12, color: "#64748B" }}>
              Pointure {semelle.pointure} — {longueur}×{largeur}mm — {semelle.elements.length} element{semelle.elements.length > 1 ? "s" : ""}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" as const }}>
            {!iaAppliquee ? (
              <button onClick={appliquerIA} style={{ padding: "9px 16px", background: "linear-gradient(135deg,#6366F1,#8B5CF6)", color: "#fff", border: "none", borderRadius: 9, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>IA Auto</button>
            ) : (
              <div style={{ padding: "7px 12px", background: "#F0FDF4", border: "1px solid #86EFAC", borderRadius: 8, fontSize: 11, color: "#166534", fontWeight: 600 }}>IA OK</div>
            )}
            <button onClick={copier} style={{ padding: "9px 14px", background: "#EDE9FE", color: "#6366F1", border: "1px solid #DDD6FE", borderRadius: 9, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
              Copier {coteCourant === "gauche" ? "G→D" : "D→G"}
            </button>
            <button onClick={() => verrou.garde(() => exporterSTL(semelle))} style={{ padding: "9px 16px", background: "#0F172A", color: "#fff", border: "none", borderRadius: 9, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
              {verrou.autorise ? "Export STL" : "🔒 Export STL"}
            </button>
            <button onClick={() => setShowBibliotheque(v => !v)} style={{ padding: "9px 14px", background: showBibliotheque ? "#FFFBEB" : "#ffffff", color: showBibliotheque ? "#7A5600" : "#0F1F3D", border: `1px solid ${showBibliotheque ? "#F3C66A" : "#CBD5E1"}`, borderRadius: 9, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
              {showBibliotheque ? "Masquer structures" : "Voir structures"}
            </button>
          </div>
        </div>

        {/* Sous-onglets : Lattice (principal) + Aperçu à gauche ; Éléments en
            mode « avancé », repoussé à droite et discret. */}
        <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 16, borderBottom: "1px solid #E2E8F0" }}>
          {([
            { id: "lattice", label: "Lattice" },
            { id: "apercu", label: "Aperçu" },
          ] as const).map(t => (
            <button key={t.id} onClick={() => setSousOnglet(t.id)}
              style={{
                padding: "10px 18px", border: "none", background: "transparent", cursor: "pointer",
                fontSize: 13, fontWeight: 700, marginBottom: -1,
                color: sousOnglet === t.id ? "#6366F1" : "#64748B",
                borderBottom: sousOnglet === t.id ? "2px solid #6366F1" : "2px solid transparent",
              }}>
              {t.label}
            </button>
          ))}
          <button onClick={() => setSousOnglet("elements")}
            title="Pose manuelle des éléments (talonnette, coins, BRC…)"
            style={{
              marginLeft: "auto", padding: "8px 14px", border: "none", background: "transparent", cursor: "pointer",
              fontSize: 12, fontWeight: 600, marginBottom: -1,
              color: sousOnglet === "elements" ? "#6366F1" : "#94A3B8",
              borderBottom: sousOnglet === "elements" ? "2px solid #6366F1" : "2px solid transparent",
            }}>
            ⚙ Éléments (avancé)
          </button>
        </div>

        {showBibliotheque && sousOnglet === "elements" && (
          <div className="blv2-conception-library">
            <BibliothequeStructures />
          </div>
        )}

        <RecapClinique consultation={consultation}/>

        {sousOnglet === "elements" && (<>
        <div className="blv2-workbench-toolbar">
          <div className="blv2-workbench-group">
            {(["gauche", "droit"] as const).map(c => (
              <button key={c} className={coteCourant === c ? "is-active" : ""} onClick={() => { setCoteCourant(c); setElementSelectionne(null); }}>
                Pied {c === "gauche" ? "Gauche" : "Droit"}
                <span>{c === "gauche" ? totalG : totalD}</span>
              </button>
            ))}
          </div>
          <div className="blv2-workbench-group">
            {[{ id: "ensemble", label: "Ensemble" }, { id: "perspective", label: "3/4" }, { id: "dessus", label: "Dessus" }, { id: "profil", label: "Profil" }].map(v => (
              <button key={v.id} className={vueMode === v.id ? "is-active" : ""} onClick={() => setVueMode(v.id as any)}>
                {v.label}
              </button>
            ))}
          </div>
          <div className="blv2-workbench-help">Clic pour sélectionner · glisser pour tourner · scroll pour zoomer</div>
        </div>

        {/* Zone principale */}
        <div className={`blv2-workbench-grid ${elementActif ? "has-selection" : ""}`} style={{ display: "grid", gridTemplateColumns: elementActif ? "minmax(0, 1fr) 320px" : "1fr", gap: 20 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {/* Canvas 3D */}
            <div
              className="blv2-workbench-viewport"
              onWheel={(e) => e.stopPropagation()}
              style={{ borderRadius: 14, overflow: "hidden", border: "1px solid #E2E8F0", height: 520, background: "linear-gradient(180deg, #F8FAFC 0%, #EEF2F7 100%)", boxShadow: "0 8px 32px rgba(99,102,241,0.12)" }}
            >
              <div className="blv2-viewport-label">
                <span>Atelier éléments</span>
                <strong>
                  {elementActif ? LABELS_ELEMENTS[elementActif.type] : "Aucun élément sélectionné"}
                </strong>
              </div>
              <Canvas shadows style={{ width: "100%", height: "100%" }} onClick={() => setElementSelectionne(null)}>
                <PerspectiveCamera makeDefault position={camPos} fov={vueMode === "ensemble" ? 38 : 32}/>
                <OrbitControls
                  enablePan={false}
                  enableZoom
                  enableRotate
                  minDistance={vueMode === "ensemble" ? 10 : 7}
                  maxDistance={vueMode === "ensemble" ? 26 : 18}
                  zoomSpeed={0.45}
                  rotateSpeed={0.55}
                  enableDamping
                  dampingFactor={0.08}
                  minPolarAngle={vueMode === "dessus" ? 0 : 0.18}
                  maxPolarAngle={vueMode === "dessus" ? 0.08 : Math.PI / 2.05}
                  target={[0, 0, 0]}
                />
                <ambientLight intensity={0.95}/>
                <directionalLight position={[6, 12, 7]} intensity={1.45} castShadow shadow-mapSize={[2048, 2048]}/>
                <directionalLight position={[-7, 6, -5]} intensity={0.6}/>
                <pointLight position={[0, 10, 0]} intensity={0.34}/>
                <hemisphereLight args={["#FFFFFF", "#DDE7F2", 0.75]}/>
                <Suspense fallback={null}>
                  <Semelle3D semelle={semelle} elementSelectionne={elementSelectionne} onSelectElement={setElementSelectionne}/>
                </Suspense>
                <gridHelper args={[22, 22, "#D7DEE8", "#EDF1F6"]} position={[0, -2.5, 0]}/>
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.53, 0]} receiveShadow>
                  <planeGeometry args={[24, 24]} />
                  <shadowMaterial opacity={0.11} />
                </mesh>
              </Canvas>
            </div>
            {/* Badges elements */}
            <div className="blv2-element-strip" style={{ display: "flex", gap: 5, flexWrap: "wrap" as const }}>
              {semelle.elements.map(el => {
                const color = COULEURS_ELEMENTS[el.type];
                const isSel = elementSelectionne === el.id;

                return (
                  <button key={el.id} onClick={() => setElementSelectionne(isSel ? null : el.id)}
                    style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 10px", background: isSel ? color : "#ffffff", color: isSel ? "#ffffff" : "#475569", border: `1px solid ${isSel ? color : "#E2E8F0"}`, borderRadius: 16, fontSize: 11, fontWeight: 600, cursor: "pointer", boxShadow: isSel ? `0 4px 12px ${color}44` : "0 2px 8px rgba(15, 23, 42, 0.06)", transition: "all 160ms ease" }}>
                    <FormeElement type={el.type} color={isSel ? "#ffffff" : color} size={20} selected={false} />
                    {LABELS_ELEMENTS[el.type]}
                  </button>
                );
              })}
              <button onClick={() => setShowModalAjout(true)} style={{ padding: "5px 10px", background: "#EDE9FE", color: "#6366F1", border: "1.5px dashed #C7D2FE", borderRadius: 16, fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
                + Ajouter
              </button>
              {semelle.elements.length === 0 && (
                <span className="blv2-empty-strip-note">Aucun élément : lance IA Auto ou ajoute un module manuellement.</span>
              )}
            </div>
          </div>

          {elementActif && (
            <PanelElement
              element={elementActif}
              onUpdate={(patch) => updateElement(elementActif.id, patch)}
              onDelete={() => deleteElement(elementActif.id)}
              onClose={() => setElementSelectionne(null)}
            />
          )}
        </div>
        </>)}

        {sousOnglet === "lattice" && (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              {(["gauche", "droit"] as const).map(c => (
                <button key={c} onClick={() => setCoteCourant(c)} style={{
                  padding: "7px 14px", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer",
                  background: coteCourant === c ? "#6366F1" : "#F8FAFC", color: coteCourant === c ? "#fff" : "#475569",
                  border: `1.5px solid ${coteCourant === c ? "transparent" : "#E2E8F0"}`,
                }}>Pied {c === "gauche" ? "gauche" : "droit"}</button>
              ))}
            </div>
            <p style={{ margin: "0 0 6px 0", fontSize: 12, color: "#64748B" }}>
              Structure interne gyroïde à densité variable, adaptée au bilan. Génère l'aperçu 3D puis exporte le STL imprimable.
            </p>
            <LatticeAtelier semelle={semelle} cote={coteCourant} />
          </div>
        )}

        {sousOnglet === "apercu" && (
          <ApercuConception consultation={consultation} onExport={(s) => verrou.garde(() => exporterSTL(s))} />
        )}
      </div>
      {showModalAjout && <ModalAjout onAdd={addElement} onClose={() => setShowModalAjout(false)}/>}
      {verrou.modal}
    </div>
  );
};
