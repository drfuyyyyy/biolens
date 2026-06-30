// ════════════════════════════════════════════════════════════════
// Atelier Lattice — prescription par zone + génération 3D gyroïde + export
// Densité variable adaptée au cas clinique. Aperçu 3D réel + STL imprimable.
// ════════════════════════════════════════════════════════════════

import React, { useMemo, useRef, useState, useEffect, Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera, Bounds, useBounds } from "@react-three/drei";
import * as THREE from "three";
import { useBioLensStore } from "../store/bioLensStore";
import { RigiditeLevel, Semelle } from "../types";
import { getDimensionsSemelle } from "../moteur/moteurConception";
import {
  prescrireZonesLattice, latticeParamsDepuisPrescription, prepareLattice, polygonizeScalarField,
  exportStlBinary, exportSpecJson, creerReliefAt, ajouterCuvetteTalon, RIGIDITE_PARAMS,
  LatticeResult, PrescriptionZone, ZONE_LABELS, CONTOUR_PIED, Relief, ZoneLattice,
} from "../moteur/moteurLattice";
import { useVerrou } from "./VerrouFabrication";
import { extraireContourPied } from "../moteur/moteurEmpreinte";
import { toast } from "sonner";

const RIG_COLORS: Record<RigiditeLevel, string> = {
  decharge: "#10B981",  // souple / amorti
  confort: "#6366F1",   // moyen
  soutien: "#EF4444",   // ferme / soutien
};
const RIG_LABELS: Record<RigiditeLevel, string> = {
  decharge: "Décharge", confort: "Confort", soutien: "Soutien",
};

type Finesse = "rapide" | "standard" | "detaille";
const FINESSE_VOXEL: Record<Finesse, number> = { rapide: 1.6, standard: 1.15, detaille: 0.85 };

// Coque translucide du pied. Construite avec EXACTEMENT le même contour et le
// même mapping (nx,ny)→(x,z) que le lattice (cf. prepareLattice) : garantit
// qu'elles sont parfaitement alignées.
const ShellPied: React.FC<{ pointure: number; hauteur: number; cote: "gauche" | "droit" }> = ({ pointure, hauteur, cote }) => {
  const geo = useMemo(() => {
    const { longueur: L, largeur: W } = getDimensionsSemelle(pointure);
    const sx = cote === "droit" ? -1 : 1;
    const shape = new THREE.Shape();
    CONTOUR_PIED.forEach(([nx, ny], idx) => {
      const a = sx * (nx - 0.5) * W;   // = xMm(lattice)
      const b = (0.5 - ny) * L;        // = zMm(lattice)
      if (idx === 0) shape.moveTo(a, b); else shape.lineTo(a, b);
    });
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: hauteur, bevelEnabled: false });
    g.rotateX(Math.PI / 2);            // (x,y,z)→(x,-z,y) : shapeX→X, shapeY(z)→Z, épaisseur→Y
    g.translate(0, hauteur / 2, 0);    // épaisseur centrée (-H/2..H/2), comme le lattice
    return g;
  }, [pointure, hauteur, cote]);
  return (
    <group scale={0.1}>
      <mesh geometry={geo}>
        <meshPhysicalMaterial color="#94A3B8" transparent opacity={0.08} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <lineSegments geometry={useMemo(() => new THREE.EdgesGeometry(geo, 30), [geo])}>
        <lineBasicMaterial color="#94A3B8" transparent opacity={0.35} />
      </lineSegments>
    </group>
  );
};

// Couche de confort (top cover) : dalle pleine du contour, posée SUR le dessus
// du lattice et déformée pour épouser le relief sculpté (voûte, talon, MT…).
function buildCoucheConfort(pointure: number, mirror: boolean, H: number, epaisseur: number, relief?: Relief, contour: [number, number][] = CONTOUR_PIED): THREE.BufferGeometry {
  const { longueur: L, largeur: W } = getDimensionsSemelle(pointure);
  const sx = mirror ? -1 : 1;
  const totalH = H + (relief?.max ?? 0);
  const yBase = H - totalH / 2;        // dessus du corps là où le relief = 0
  const shape = new THREE.Shape();
  contour.forEach(([nx, ny], idx) => {
    const a = sx * (nx - 0.5) * W;
    const b = (0.5 - ny) * L;
    if (idx === 0) shape.moveTo(a, b); else shape.lineTo(a, b);
  });
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: epaisseur, bevelEnabled: false });
  g.rotateX(Math.PI / 2);              // shapeX→X, shapeY→Z, épaisseur→ -Y (−e..0)
  g.translate(0, yBase + epaisseur, 0); // Y ∈ [yBase, yBase+e]
  if (relief) {
    // déplace chaque sommet selon le relief → la couche épouse la surface
    const pos = g.getAttribute("position");
    for (let v = 0; v < pos.count; v++) {
      const u = (sx * pos.getX(v)) / W + 0.5;
      const w = 0.5 - pos.getZ(v) / L;
      pos.setY(v, pos.getY(v) + relief.at(u, w));
    }
    pos.needsUpdate = true;
  }
  g.computeVertexNormals();
  return g;
}

// Coque externe : solide FERMÉ (dessous plat + parois + dessus sculpté) qui
// enveloppe le lattice → aspect fini + maillage étanche imprimable. Construit
// par extrusion du contour (watertight), dessus abaissé pour suivre le relief.
function buildCoqueExterne(pointure: number, mirror: boolean, H: number, relief?: Relief, contour: [number, number][] = CONTOUR_PIED): THREE.BufferGeometry {
  const { longueur: L, largeur: W } = getDimensionsSemelle(pointure);
  const sx = mirror ? -1 : 1;
  const totalH = H + (relief?.max ?? 0);
  const shape = new THREE.Shape();
  contour.forEach(([nx, ny], idx) => {
    const a = sx * (nx - 0.5) * W;
    const b = (0.5 - ny) * L;
    if (idx === 0) shape.moveTo(a, b); else shape.lineTo(a, b);
  });
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: totalH, bevelEnabled: false, steps: 1 });
  g.rotateX(Math.PI / 2);
  g.translate(0, totalH / 2, 0);   // dessous −totalH/2, dessus +totalH/2 (plat)
  // abaisse les sommets du dessus vers la surface sculptée yTop(u,w)
  const pos = g.getAttribute("position");
  const yFlat = totalH / 2;
  for (let v = 0; v < pos.count; v++) {
    if (pos.getY(v) > yFlat - 0.01) {
      const u = (sx * pos.getX(v)) / W + 0.5;
      const w = 0.5 - pos.getZ(v) / L;
      pos.setY(v, (H + (relief?.at(u, w) ?? 0)) - totalH / 2);
    }
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

const CoqueExterneMesh: React.FC<{ geometry: THREE.BufferGeometry }> = ({ geometry }) => (
  <group scale={0.1}>
    <mesh geometry={geometry} frustumCulled={false}>
      <meshPhysicalMaterial color="#CBD5E1" roughness={0.7} transparent opacity={0.28} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  </group>
);

const CoucheConfortMesh: React.FC<{ geometry: THREE.BufferGeometry }> = ({ geometry }) => (
  <group scale={0.1}>
    <mesh geometry={geometry} frustumCulled={false}>
      <meshPhysicalMaterial color="#F8C9A0" roughness={0.85} transparent opacity={0.62} side={THREE.DoubleSide} />
    </mesh>
  </group>
);

const LatticeMesh: React.FC<{ geometry: THREE.BufferGeometry }> = ({ geometry }) => (
  <group scale={0.1}>
    {/* frustumCulled=false : la géométrie grandit pendant la génération, on ne veut pas qu'elle soit cullée. */}
    <mesh geometry={geometry} frustumCulled={false}>
      <meshPhysicalMaterial color="#6366F1" roughness={0.35} metalness={0.05} side={THREE.DoubleSide} />
    </mesh>
  </group>
);

// Recadre la caméra sur toute la semelle quand `trigger` change (fin de génération).
const FitOnChange: React.FC<{ trigger: number }> = ({ trigger }) => {
  const bounds = useBounds();
  useEffect(() => {
    if (trigger > 0) bounds.refresh().clip().fit();
  }, [trigger, bounds]);
  return null;
};

export const LatticeAtelier: React.FC<{ semelle: Semelle; cote: "gauche" | "droit" }> = ({ semelle, cote }) => {
  const consultation = useBioLensStore((s) => s.getCurrentConsultation());
  const patient = useBioLensStore((s) => s.getCurrentPatient());
  const updateConsultation = useBioLensStore((s) => s.updateCurrentConsultation);
  const verrou = useVerrou();

  const [hauteur, setHauteur] = useState(10);
  const [cellSize, setCellSize] = useState(5);
  const [finesse, setFinesse] = useState<Finesse>("standard");
  const [topActif, setTopActif] = useState(true);
  const [epaisseurTop, setEpaisseurTop] = useState(2);
  const [coqueActif, setCoqueActif] = useState(true);   // coque externe fermée
  const [cuvetteActif, setCuvetteActif] = useState(false); // cuvette talon
  const [graverActif, setGraverActif] = useState(true);  // gravure côté/pointure
  const [contourBusy, setContourBusy] = useState(false);
  const [result, setResult] = useState<LatticeResult | null>(null);
  const [generating, setGenerating] = useState(false);
  const [applique, setApplique] = useState(false);
  const [progress, setProgress] = useState(0);
  const [fitTick, setFitTick] = useState(0);
  const resultRef = useRef<LatticeResult | null>(null);
  const rafRef = useRef<number | null>(null);

  const prescription = useMemo<PrescriptionZone[]>(
    () => prescrireZonesLattice(consultation?.bilan ?? ({} as never), patient),
    [consultation?.bilan, patient],
  );
  // Surcharges manuelles de rigidité par zone (le praticien valide/ajuste).
  const [overrides, setOverrides] = useState<Partial<Record<ZoneLattice, RigiditeLevel>>>({});
  const prescriptionEff = useMemo<PrescriptionZone[]>(
    () => prescription.map((p) => {
      const r = overrides[p.zone] ?? p.rigidite;
      if (r === p.rigidite) return p;
      const rp = RIGIDITE_PARAMS[r];
      return { ...p, rigidite: r, densite: rp.densite, cellSize: rp.cellSize, motif: rp.motif, shore: rp.shore };
    }),
    [prescription, overrides],
  );
  const cycleRigidite = (zone: ZoneLattice, actuel: RigiditeLevel) => {
    const ordre: RigiditeLevel[] = ["decharge", "confort", "soutien"];
    const next = ordre[(ordre.indexOf(actuel) + 1) % ordre.length];
    setOverrides((o) => ({ ...o, [zone]: next }));
  };
  // Relief sculpté (voûte, talon, MT, coins) dérivé du bilan, par côté.
  const relief = useMemo<Relief>(
    () => creerReliefAt(consultation?.bilan ?? ({} as never), patient, cote),
    [consultation?.bilan, patient, cote],
  );
  // Relief effectif = relief clinique + option cuvette talon.
  const reliefEff = useMemo<Relief>(
    () => (cuvetteActif ? ajouterCuvetteTalon(relief) : relief),
    [relief, cuvetteActif],
  );

  // Contour réel du pied (photo) si disponible, sinon contour générique.
  // Avec un contour réel, pas de miroir (la latéralité est déjà dans le contour).
  const sideContour = (cote === "gauche" ? consultation?.contourGauche : consultation?.contourDroit) as [number, number][] | undefined;
  const contourActif = sideContour ?? CONTOUR_PIED;
  const mirror = !sideContour && cote === "droit";

  // Couche de confort (top cover) — géométrie mémoïsée + libération.
  const comfortGeo = useMemo(
    () => (topActif ? buildCoucheConfort(semelle.pointure, mirror, hauteur, epaisseurTop, reliefEff, contourActif) : null),
    [topActif, semelle.pointure, mirror, hauteur, epaisseurTop, reliefEff, contourActif],
  );
  useEffect(() => () => { comfortGeo?.dispose(); }, [comfortGeo]);

  const coqueGeo = useMemo(
    () => (coqueActif ? buildCoqueExterne(semelle.pointure, mirror, hauteur, reliefEff, contourActif) : null),
    [coqueActif, semelle.pointure, mirror, hauteur, reliefEff, contourActif],
  );
  useEffect(() => () => { coqueGeo?.dispose(); }, [coqueGeo]);

  // Libère la géométrie précédente + annule une génération en cours.
  useEffect(() => () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    resultRef.current?.geometry.dispose();
  }, []);

  // Tout changement de paramètre géométrique (pied, hauteur, cellule, finesse,
  // relief/cuvette, pointure) invalide le lattice déjà généré → on réinitialise
  // l'aperçu pour forcer une régénération cohérente avec la coque et la couche.
  useEffect(() => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    resultRef.current?.geometry.dispose();
    resultRef.current = null;
    setResult(null);
    setGenerating(false);
    setProgress(0);
  }, [cote, hauteur, cellSize, finesse, reliefEff, prescriptionEff, semelle.pointure, sideContour]);

  // Les surcharges manuelles de densité ne valent que pour le pied/bilan courant.
  useEffect(() => { setOverrides({}); }, [cote, prescription]);

  // Export STL : lattice + coque externe + couche de confort fusionnés.
  const exporterStl = () => {
    if (!result) return;
    const parts: Float32Array[] = [result.geometry.getAttribute("position").array as Float32Array];
    if (coqueActif) {
      const c = buildCoqueExterne(semelle.pointure, mirror, hauteur, reliefEff, contourActif).toNonIndexed();
      parts.push(c.getAttribute("position").array as Float32Array);
      c.dispose();
    }
    if (topActif) {
      const t = buildCoucheConfort(semelle.pointure, mirror, hauteur, epaisseurTop, reliefEff, contourActif).toNonIndexed();
      parts.push(t.getAttribute("position").array as Float32Array);
      t.dispose();
    }
    const total = parts.reduce((s, a) => s + a.length, 0);
    const merged = new Float32Array(total);
    let off = 0;
    for (const a of parts) { merged.set(a, off); off += a.length; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(merged, 3));
    const ref = graverActif ? `_${cote}_p${semelle.pointure}` : "";
    exportStlBinary(geo, `semelle${ref}.stl`);
    geo.dispose();
  };

  // Import d'une photo (silhouette / contour tracé) → contour réel du pied.
  const importerContour = (file: File | null) => {
    if (!file || !consultation) return;
    setContourBusy(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const pts = await extraireContourPied(reader.result as string);
        if (!pts) { toast.error("Forme non détectée — utilise une silhouette nette du pied."); return; }
        updateConsultation({ [cote === "gauche" ? "contourGauche" : "contourDroit"]: pts });
        toast.success(`Forme du pied ${cote} importée`);
      } catch (e) {
        console.error("[contour]", e);
        toast.error("Impossible de lire l'image");
      } finally {
        setContourBusy(false);
      }
    };
    reader.readAsDataURL(file);
  };
  const reinitContour = () => {
    if (!consultation) return;
    updateConsultation({ [cote === "gauche" ? "contourGauche" : "contourDroit"]: undefined });
  };

  // Génération PROGRESSIVE : on polygonise tranche par tranche (le long du pied),
  // en mettant à jour le maillage à chaque frame → on voit la structure se
  // construire en direct, avec une barre de progression. Ne bloque pas le thread.
  const generer = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setGenerating(true);
    setProgress(0);
    setTimeout(() => {
      try {
        const params = latticeParamsDepuisPrescription(semelle.pointure, prescriptionEff, {
          hauteur, cellSize, cote, mirror, contour: contourActif, relief: reliefEff,
          voxel: Math.max(0.8, cellSize / 3.2) * FINESSE_VOXEL[finesse] / FINESSE_VOXEL.standard,
        });
        const prep = prepareLattice(params);
        resultRef.current?.geometry.dispose();
        const positions: number[] = [];

        // ~170 frames affichées → quelques secondes, fluide.
        const batchK = Math.max(1, Math.ceil(prep.NZ / 170));
        let k = 0;
        // À chaque tranche on construit une NOUVELLE géométrie (nouvelle
        // référence) → r3f la ré-uploade et l'affiche sur tous les navigateurs
        // (Safari ne rafraîchit pas une géo mutée en place). On dispose les
        // anciennes avec 2 frames de retard (plus rendues → pas de flash).
        const geos: THREE.BufferGeometry[] = [];
        const step = () => {
          const kEnd = Math.min(prep.NZ, k + batchK);
          polygonizeScalarField(prep.NX, prep.NY, prep.NZ, prep.value, prep.coord, prep.cellActive, k, kEnd, positions);
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
          g.computeVertexNormals();
          g.computeBoundingSphere();
          geos.push(g);
          while (geos.length > 2) geos.shift()!.dispose();
          const triangles = positions.length / 9;
          resultRef.current = { geometry: g, triangles };
          setResult({ geometry: g, triangles });
          k = kEnd;
          setProgress(k / prep.NZ);
          if (k < prep.NZ) {
            rafRef.current = requestAnimationFrame(step);
          } else {
            setGenerating(false);
            setFitTick((t) => t + 1); // recadre la caméra sur toute la semelle
            rafRef.current = null;
          }
        };
        rafRef.current = requestAnimationFrame(step);
      } catch (e) {
        console.error("[lattice] génération", e);
        setGenerating(false);
      }
    }, 30);
  };

  const appliquerAuModele = () => {
    if (!consultation) return;
    const zones = {
      talon: byZone("talon"), arriere: byZone("arriere"), voute: byZone("voute"),
      medio: byZone("medio"), avant: byZone("avant"), orteils: byZone("orteils"),
    };
    updateConsultation({
      semelleGauche: { ...consultation.semelleGauche, zones },
      semelleDroit: { ...consultation.semelleDroit, zones },
    });
    setApplique(true);
    setTimeout(() => setApplique(false), 2000);
    function byZone(z: PrescriptionZone["zone"]): RigiditeLevel {
      return prescriptionEff.find((p) => p.zone === z)?.rigidite ?? "confort";
    }
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 340px", gap: 16, marginTop: 14 }}>
      {/* Aperçu 3D */}
      <div style={{ borderRadius: 14, overflow: "hidden", border: "1px solid #E2E8F0", height: "min(72vh, 720px)", minHeight: 460, background: "linear-gradient(180deg,#F8FAFC,#EEF2F7)", position: "relative" }}>
        <div style={{ position: "absolute", top: 10, left: 12, zIndex: 2, fontSize: 11, fontWeight: 700, color: "#475569", background: "rgba(255,255,255,0.85)", padding: "4px 10px", borderRadius: 8 }}>
          Lattice gyroïde · densité variable{generating ? ` · construction ${Math.round(progress * 100)}%` : result && result.triangles ? ` · ${result.triangles.toLocaleString("fr-FR")} triangles` : ""}
        </div>
        {generating && (
          <div style={{ position: "absolute", left: 12, right: 12, bottom: 12, zIndex: 3 }}>
            <div style={{ height: 8, background: "rgba(226,232,240,0.85)", borderRadius: 99, overflow: "hidden", boxShadow: "0 1px 3px rgba(15,23,42,0.08)" }}>
              <div style={{ width: `${Math.round(progress * 100)}%`, height: "100%", background: "linear-gradient(90deg,#6366F1,#8B5CF6)", borderRadius: 99, transition: "width 90ms linear" }} />
            </div>
            <div style={{ marginTop: 5, fontSize: 11, fontWeight: 700, color: "#6366F1", textAlign: "center", textShadow: "0 1px 2px rgba(255,255,255,0.8)" }}>
              Construction du lattice… {Math.round(progress * 100)}%
            </div>
          </div>
        )}
        <Canvas shadows onWheel={(e) => e.stopPropagation()}>
          <PerspectiveCamera makeDefault position={[0, 11, 16]} fov={38} />
          <OrbitControls makeDefault enablePan={false} minDistance={4} maxDistance={90} enableDamping dampingFactor={0.08} maxPolarAngle={Math.PI / 2.05} />
          <ambientLight intensity={0.9} />
          <directionalLight position={[6, 14, 8]} intensity={1.3} />
          <directionalLight position={[-7, 6, -5]} intensity={0.5} />
          <hemisphereLight args={["#FFFFFF", "#DDE7F2", 0.7]} />
          <Suspense fallback={null}>
            <Bounds clip margin={1.15}>
              <FitOnChange trigger={fitTick} />
              {result && <LatticeMesh geometry={result.geometry} />}
              {result && comfortGeo && <CoucheConfortMesh geometry={comfortGeo} />}
              {result && coqueGeo && <CoqueExterneMesh geometry={coqueGeo} />}
            </Bounds>
          </Suspense>
          <gridHelper args={[20, 20, "#D7DEE8", "#EDF1F6"]} position={[0, -1.6, 0]} />
        </Canvas>
        {!result && !generating && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 10, pointerEvents: "none" }}>
            <div style={{ fontSize: 13, color: "#94A3B8", fontWeight: 600 }}>Aucun lattice généré</div>
            <div style={{ fontSize: 12, color: "#CBD5E1" }}>Clique sur « Générer le lattice 3D »</div>
          </div>
        )}
      </div>

      {/* Panneau prescription + contrôles */}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ background: "#fff", borderRadius: 14, border: "1px solid #E2E8F0", padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#0F172A", marginBottom: 4 }}>Prescription lattice par zone</div>
          <div style={{ fontSize: 11, color: "#64748B", marginBottom: 12 }}>Densité dérivée du bilan clinique — ajustable.</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {prescriptionEff.map((p) => (
              <div key={p.zone} title={p.justification}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
                    {ZONE_LABELS[p.zone]}{overrides[p.zone] !== undefined ? " ✎" : ""}
                  </span>
                  <button onClick={() => cycleRigidite(p.zone, p.rigidite)} title="Cliquer pour ajuster la rigidité"
                    style={{ border: "none", background: "transparent", cursor: "pointer", padding: 0, fontSize: 11, fontWeight: 700, color: RIG_COLORS[p.rigidite] }}>
                    {Math.round(p.densite * 100)}% · {RIG_LABELS[p.rigidite]} ⌄
                  </button>
                </div>
                <div style={{ height: 8, background: "#F1F5F9", borderRadius: 99, overflow: "hidden" }}>
                  <div style={{ width: `${Math.round(p.densite * 100)}%`, height: "100%", background: RIG_COLORS[p.rigidite], borderRadius: 99 }} />
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px solid #F1F5F9", fontSize: 11, color: "#94A3B8", lineHeight: 1.45 }}>
            ⚠ Valeurs indicatives générées automatiquement — <strong style={{ color: "#64748B" }}>à valider par le praticien</strong>. Aide à la décision, ne remplace pas l'examen clinique.
          </div>
        </div>

        <div style={{ background: "#fff", borderRadius: 14, border: "1px solid #E2E8F0", padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: "#64748B" }}>FORME DU PIED</label>
              <span style={{ fontSize: 11, fontWeight: 700, color: sideContour ? "#14b8a6" : "#94A3B8" }}>{sideContour ? "réelle (photo)" : "générique"}</span>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <label style={{ flex: 1, padding: "8px", borderRadius: 8, border: "1px dashed #CBD5E1", textAlign: "center", fontSize: 11, fontWeight: 700, color: "#475569", cursor: contourBusy ? "wait" : "pointer", background: "#F8FAFC" }}>
                {contourBusy ? "Lecture…" : "📷 Importer une photo du pied"}
                <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => importerContour(e.target.files?.[0] ?? null)} />
              </label>
              {sideContour && (
                <button onClick={reinitContour} title="Revenir au contour générique" style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #E2E8F0", background: "#fff", fontSize: 11, fontWeight: 700, color: "#475569", cursor: "pointer" }}>↺</button>
              )}
            </div>
            <div style={{ fontSize: 10, color: "#94A3B8", marginTop: 4, lineHeight: 1.4 }}>
              Silhouette ou contour tracé du pied {cote}. La taille suit la pointure.
            </div>
          </div>
          <Slider label="Hauteur du corps" value={hauteur} min={4} max={20} unit="mm" onChange={setHauteur} />
          <Slider label="Taille de cellule" value={cellSize} min={3} max={9} unit="mm" onChange={setCellSize} />
          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: topActif ? 8 : 0 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: "#64748B" }}>COUCHE DE CONFORT (dessus)</label>
              <button onClick={() => setTopActif((v) => !v)} style={{
                padding: "4px 10px", borderRadius: 7, fontSize: 10, fontWeight: 700, cursor: "pointer",
                background: topActif ? "#14b8a6" : "#F8FAFC", color: topActif ? "#fff" : "#475569",
                border: `1.5px solid ${topActif ? "transparent" : "#E2E8F0"}`,
              }}>{topActif ? "Activée" : "Désactivée"}</button>
            </div>
            {topActif && <Slider label="Épaisseur confort" value={epaisseurTop} min={1} max={5} unit="mm" onChange={setEpaisseurTop} />}
          </div>
          <div style={{ borderTop: "1px solid #E2E8F0", paddingTop: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 8 }}>FINITION EXTÉRIEURE</div>
            <ToggleRow label="Coque externe (dessous fermé)" on={coqueActif} onToggle={() => setCoqueActif((v) => !v)} />
            <ToggleRow label="Cuvette talon (maintien)" on={cuvetteActif} onToggle={() => setCuvetteActif((v) => !v)} />
            <ToggleRow label="Gravure côté · pointure" on={graverActif} onToggle={() => setGraverActif((v) => !v)} />
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#64748B", marginBottom: 6 }}>FINESSE DU MAILLAGE</div>
            <div style={{ display: "flex", gap: 5 }}>
              {(["rapide", "standard", "detaille"] as Finesse[]).map((f) => (
                <button key={f} onClick={() => setFinesse(f)}
                  style={{ flex: 1, padding: "7px 4px", borderRadius: 7, fontSize: 10, fontWeight: 700, cursor: "pointer",
                    background: finesse === f ? "#6366F1" : "#F8FAFC", color: finesse === f ? "#fff" : "#475569",
                    border: `1.5px solid ${finesse === f ? "transparent" : "#E2E8F0"}` }}>
                  {f === "rapide" ? "Rapide" : f === "standard" ? "Standard" : "Détaillé"}
                </button>
              ))}
            </div>
          </div>
          <button onClick={generer} disabled={generating}
            style={{ padding: "11px", background: generating ? "#CBD5E1" : "linear-gradient(135deg,#6366F1,#8B5CF6)", color: "#fff", border: "none", borderRadius: 9, fontSize: 13, fontWeight: 700, cursor: generating ? "wait" : "pointer" }}>
            {generating ? "Génération…" : result ? "↻ Régénérer le lattice 3D" : "Générer le lattice 3D"}
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <button onClick={() => result && verrou.garde(exporterStl)} disabled={!result}
            style={{ padding: "10px", background: result ? "#0F172A" : "#E2E8F0", color: result ? "#fff" : "#94A3B8", border: "none", borderRadius: 9, fontSize: 12, fontWeight: 700, cursor: result ? "pointer" : "not-allowed" }}>
            {verrou.autorise ? "⬇ Export STL semelle" : "🔒 Export STL semelle"}
          </button>
          <button onClick={() => verrou.garde(() => exportSpecJson(prescriptionEff, { pointure: semelle.pointure, cote, hauteur, cellSizeGlobal: cellSize, confort: { actif: topActif, epaisseur: epaisseurTop }, coque: coqueActif, cuvette: cuvetteActif, gravure: graverActif }, `spec_lattice_${cote}.json`))}
            style={{ padding: "10px", background: "#fff", color: "#475569", border: "1px solid #CBD5E1", borderRadius: 9, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
            {verrou.autorise ? "⬇ Export spec (.json) pour slicer" : "🔒 Export spec (.json) pour slicer"}
          </button>
          <button onClick={appliquerAuModele}
            style={{ padding: "10px", background: applique ? "#F0FDF4" : "#EDE9FE", color: applique ? "#166534" : "#6366F1", border: `1px solid ${applique ? "#86EFAC" : "#DDD6FE"}`, borderRadius: 9, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
            {applique ? "✓ Prescription appliquée" : "Appliquer la prescription au modèle"}
          </button>
          {verrou.modal}
        </div>
      </div>
    </div>
  );
};

const Slider: React.FC<{ label: string; value: number; min: number; max: number; unit: string; onChange: (v: number) => void }> = ({ label, value, min, max, unit, onChange }) => (
  <div>
    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
      <label style={{ fontSize: 11, fontWeight: 600, color: "#64748B" }}>{label.toUpperCase()}</label>
      <span style={{ fontSize: 11, fontWeight: 700, color: "#6366F1" }}>{value} {unit}</span>
    </div>
    <input type="range" min={min} max={max} step={0.5} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ width: "100%", accentColor: "#6366F1" }} />
  </div>
);

const ToggleRow: React.FC<{ label: string; on: boolean; onToggle: () => void }> = ({ label, on, onToggle }) => (
  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
    <span style={{ fontSize: 11, fontWeight: 600, color: "#475569" }}>{label}</span>
    <button onClick={onToggle} style={{
      padding: "4px 12px", borderRadius: 7, fontSize: 10, fontWeight: 700, cursor: "pointer",
      background: on ? "#14b8a6" : "#F8FAFC", color: on ? "#fff" : "#475569",
      border: `1.5px solid ${on ? "transparent" : "#E2E8F0"}`,
    }}>{on ? "Oui" : "Non"}</button>
  </div>
);
