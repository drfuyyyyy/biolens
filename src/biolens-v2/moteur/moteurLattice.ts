// ════════════════════════════════════════════════════════════════
// BIOLENS v2 — Moteur Lattice
//  1. Prescription : densité de lattice par zone, dérivée du cas clinique
//  2. Géométrie    : gyroïde TPMS à densité variable (marching cubes)
//  3. Export       : STL binaire + spec JSON pour le slicer
//
// Le marching cubes (polygonizeScalarField) est une fonction PURE (sans three),
// testable isolément. La conversion en BufferGeometry/STL vit au-dessous.
// ════════════════════════════════════════════════════════════════

import * as THREE from "three";
import { Bilan, Patient, RigiditeLevel } from "../types";
import { getDimensionsSemelle } from "./moteurConception";

// ────────────────────────────────────────────────────────────────
// 1. PRESCRIPTION CLINIQUE PAR ZONE
// ────────────────────────────────────────────────────────────────

export type ZoneLattice = "talon" | "arriere" | "voute" | "medio" | "avant" | "orteils";

export const ZONES_LATTICE: ZoneLattice[] = ["talon", "arriere", "voute", "medio", "avant", "orteils"];

export const ZONE_LABELS: Record<ZoneLattice, string> = {
  talon: "Talon",
  arriere: "Arrière-pied",
  voute: "Voûte",
  medio: "Médio-pied",
  avant: "Avant-pied",
  orteils: "Orteils",
};

export interface PrescriptionZone {
  zone: ZoneLattice;
  rigidite: RigiditeLevel;
  densite: number;       // fraction volumique 0..1 (infill)
  cellSize: number;      // taille de cellule mm
  motif: string;         // motif recommandé (pour le slicer)
  shore: string;         // équivalent dureté indicatif
  justification: string;
}

// Rigidité → paramètres lattice (gyroïde infill)
export const RIGIDITE_PARAMS: Record<RigiditeLevel, { densite: number; cellSize: number; motif: string; shore: string }> = {
  decharge: { densite: 0.14, cellSize: 6.0, motif: "Gyroïde (amorti)",  shore: "~20 Shore A" },
  confort:  { densite: 0.27, cellSize: 5.0, motif: "Gyroïde",           shore: "~35 Shore A" },
  soutien:  { densite: 0.45, cellSize: 3.5, motif: "Nid d'abeille",     shore: "~50 Shore A" },
};

function side(val: string, c: "gauche" | "droit") { return val === c || val === "bilateral"; }
function anySide(val: string) { return val !== "non"; }

/**
 * Calcule la rigidité optimale par zone à partir du bilan (synthèse des règles
 * cliniques dominantes). `moteurClinique` reste la source de décision détaillée ;
 * ici on en dérive une carte de densité par zone pour le lattice.
 */
export function prescrireZonesLattice(bilan: Bilan, patient: Patient | null): PrescriptionZone[] {
  const rig: Record<ZoneLattice, RigiditeLevel> = {
    talon: "confort", arriere: "confort", voute: "confort",
    medio: "confort", avant: "confort", orteils: "confort",
  };
  const just: Record<ZoneLattice, string> = {
    talon: "Amorti standard", arriere: "Stabilité standard", voute: "Soutien standard",
    medio: "Confort standard", avant: "Amorti standard", orteils: "Confort standard",
  };

  const plat = bilan.typePiedGauche?.startsWith("plat") || bilan.typePiedDroit?.startsWith("plat");
  const creux = bilan.typePiedGauche?.startsWith("creux") || bilan.typePiedDroit?.startsWith("creux");
  const valgus = Math.max(bilan.valgusGauche, bilan.valgusDroit);
  const varus = Math.max(bilan.varusGauche, bilan.varusDroit);

  // Pied plat / valgus → voûte et arrière-pied fermes (soutien actif)
  if (plat || valgus >= 5) {
    rig.voute = "soutien"; just.voute = "Pied plat / valgus : soutien actif de la voûte";
    rig.arriere = "soutien"; just.arriere = "Stabilisation de l'arrière-pied en pronation";
  }
  // Pied creux → voûte en remplissage doux, avant-pied surchargé déchargé
  if (creux) {
    rig.voute = "confort"; just.voute = "Pied creux : remplissage doux de la voûte";
    rig.avant = "decharge"; just.avant = "Pied creux : décharge de l'avant-pied surchargé";
  }
  if (varus >= 5) {
    rig.arriere = "soutien"; just.arriere = "Varus : stabilisation latérale de l'arrière-pied";
  }
  // Fasciite / épine → talon en décharge
  if (anySide(bilan.fasciitePlantaire) || anySide(bilan.epineCalcaneenne)) {
    rig.talon = "decharge"; just.talon = "Fasciite / épine : décharge du talon";
  }
  // Métatarsalgie / Morton → avant-pied en décharge
  if (anySide(bilan.metatarsalgie) || bilan.morton.cote !== "non") {
    rig.avant = "decharge"; just.avant = "Métatarsalgie / Morton : décharge de l'avant-pied";
  }
  // Tendinite d'Achille → talon ferme (rehausse stable)
  if (anySide(bilan.tendiniteAchille)) {
    rig.talon = "soutien"; just.talon = "Tendinite d'Achille : rehausse talonnière stable";
  }
  // Profil diabétique → tout en décharge (zéro point dur)
  if (patient?.activite === "diabetique") {
    (Object.keys(rig) as ZoneLattice[]).forEach((z) => {
      rig[z] = "decharge"; just[z] = "Profil diabétique : amorti maximal, aucun point dur";
    });
  }
  // Senior → talon plus amortissant
  if ((patient?.age ?? 0) >= 70 && rig.talon !== "soutien") {
    rig.talon = "decharge"; just.talon = "Senior : amorti talonnier renforcé (risque de chute)";
  }
  // Surpoids → base globale plus ferme
  if ((patient?.poids ?? 0) > 90) {
    rig.medio = "soutien"; just.medio = "Surpoids : base médio-pied renforcée";
  }

  return ZONES_LATTICE.map((zone) => {
    const r = rig[zone];
    const p = RIGIDITE_PARAMS[r];
    return {
      zone, rigidite: r, densite: p.densite, cellSize: p.cellSize,
      motif: p.motif, shore: p.shore, justification: just[zone],
    };
  });
}

// Densité (fraction volumique) → isovaleur gyroïde. Solide là où G ≥ iso ;
// plus iso est grand, plus le réseau est fin (densité faible).
export function densiteToIso(densite: number): number {
  const d = Math.max(0.05, Math.min(0.6, densite));
  return 1.4 - 2.6 * d;
}

// Quelle zone à la position normalisée (u = médio-latéral, w = talon→orteils).
export function zoneAt(u: number, w: number): ZoneLattice {
  if (w < 0.16) return "talon";
  if (w < 0.32) return "arriere";
  if (w < 0.60) return u < 0.42 ? "voute" : "medio";
  if (w < 0.85) return "avant";
  return "orteils";
}

// ────────────────────────────────────────────────────────────────
// 2. MARCHING CUBES (cœur pur, sans dépendance three)
// ────────────────────────────────────────────────────────────────

// Table de triangulation standard (Paul Bourke), -1 = fin de ligne.
// Indexée par le code des 8 sommets ; donne les arêtes formant les triangles.
const TRI_TABLE: number[][] = [
  [],
  [0,8,3],[0,1,9],[1,8,3,9,8,1],[1,2,10],[0,8,3,1,2,10],[9,2,10,0,2,9],[2,8,3,2,10,8,10,9,8],
  [3,11,2],[0,11,2,8,11,0],[1,9,0,2,3,11],[1,11,2,1,9,11,9,8,11],[3,10,1,11,10,3],[0,10,1,0,8,10,8,11,10],[3,9,0,3,11,9,11,10,9],[9,8,10,10,8,11],
  [4,7,8],[4,3,0,7,3,4],[0,1,9,8,4,7],[4,1,9,4,7,1,7,3,1],[1,2,10,8,4,7],[3,4,7,3,0,4,1,2,10],[9,2,10,9,0,2,8,4,7],[2,10,9,2,9,7,2,7,3,7,9,4],
  [8,4,7,3,11,2],[11,4,7,11,2,4,2,0,4],[9,0,1,8,4,7,2,3,11],[4,7,11,9,4,11,9,11,2,9,2,1],[3,10,1,3,11,10,7,8,4],[1,11,10,1,4,11,1,0,4,7,11,4],[4,7,8,9,0,11,9,11,10,11,0,3],[4,7,11,4,11,9,9,11,10],
  [9,5,4],[9,5,4,0,8,3],[0,5,4,1,5,0],[8,5,4,8,3,5,3,1,5],[1,2,10,9,5,4],[3,0,8,1,2,10,4,9,5],[5,2,10,5,4,2,4,0,2],[2,10,5,3,2,5,3,5,4,3,4,8],
  [9,5,4,2,3,11],[0,11,2,0,8,11,4,9,5],[0,5,4,0,1,5,2,3,11],[2,1,5,2,5,8,2,8,11,4,8,5],[10,3,11,10,1,3,9,5,4],[4,9,5,0,8,1,8,10,1,8,11,10],[5,4,0,5,0,11,5,11,10,11,0,3],[5,4,8,5,8,10,10,8,11],
  [9,7,8,5,7,9],[9,3,0,9,5,3,5,7,3],[0,7,8,0,1,7,1,5,7],[1,5,3,3,5,7],[9,7,8,9,5,7,10,1,2],[10,1,2,9,5,0,5,3,0,5,7,3],[8,0,2,8,2,5,8,5,7,10,5,2],[2,10,5,2,5,3,3,5,7],
  [7,9,5,7,8,9,3,11,2],[9,5,7,9,7,2,9,2,0,2,7,11],[2,3,11,0,1,8,1,7,8,1,5,7],[11,2,1,11,1,7,7,1,5],[9,5,8,8,5,7,10,1,3,10,3,11],[5,7,0,5,0,9,7,11,0,1,0,10,11,10,0],[11,10,0,11,0,3,10,5,0,8,0,7,5,7,0],[11,10,5,7,11,5],
  [10,6,5],[0,8,3,5,10,6],[9,0,1,5,10,6],[1,8,3,1,9,8,5,10,6],[1,6,5,2,6,1],[1,6,5,1,2,6,3,0,8],[9,6,5,9,0,6,0,2,6],[5,9,8,5,8,2,5,2,6,3,2,8],
  [2,3,11,10,6,5],[11,0,8,11,2,0,10,6,5],[0,1,9,2,3,11,5,10,6],[5,10,6,1,9,2,9,11,2,9,8,11],[6,3,11,6,5,3,5,1,3],[0,8,11,0,11,5,0,5,1,5,11,6],[3,11,6,0,3,6,0,6,5,0,5,9],[6,5,9,6,9,11,11,9,8],
  [5,10,6,4,7,8],[4,3,0,4,7,3,6,5,10],[1,9,0,5,10,6,8,4,7],[10,6,5,1,9,7,1,7,3,7,9,4],[6,1,2,6,5,1,4,7,8],[1,2,5,5,2,6,3,0,4,3,4,7],[8,4,7,9,0,5,0,6,5,0,2,6],[7,3,9,7,9,4,3,2,9,5,9,6,2,6,9],
  [3,11,2,7,8,4,10,6,5],[5,10,6,4,7,2,4,2,0,2,7,11],[0,1,9,4,7,8,2,3,11,5,10,6],[9,2,1,9,11,2,9,4,11,7,11,4,5,10,6],[8,4,7,3,11,5,3,5,1,5,11,6],[5,1,11,5,11,6,1,0,11,7,11,4,0,4,11],[0,5,9,0,6,5,0,3,6,11,6,3,8,4,7],[6,5,9,6,9,11,4,7,9,7,11,9],
  [10,4,9,6,4,10],[4,10,6,4,9,10,0,8,3],[10,0,1,10,6,0,6,4,0],[8,3,1,8,1,6,8,6,4,6,1,10],[1,4,9,1,2,4,2,6,4],[3,0,8,1,2,9,2,4,9,2,6,4],[0,2,4,4,2,6],[8,3,2,8,2,4,4,2,6],
  [10,4,9,10,6,4,11,2,3],[0,8,2,2,8,11,4,9,10,4,10,6],[3,11,2,0,1,6,0,6,4,6,1,10],[6,4,1,6,1,10,4,8,1,2,1,11,8,11,1],[9,6,4,9,3,6,9,1,3,11,6,3],[8,11,1,8,1,0,11,6,1,9,1,4,6,4,1],[3,11,6,3,6,0,0,6,4],[6,4,8,11,6,8],
  [7,10,6,7,8,10,8,9,10],[0,7,3,0,10,7,0,9,10,6,7,10],[10,6,7,1,10,7,1,7,8,1,8,0],[10,6,7,10,7,1,1,7,3],[1,2,6,1,6,8,1,8,9,8,6,7],[2,6,9,2,9,1,6,7,9,0,9,3,7,3,9],[7,8,0,7,0,6,6,0,2],[7,3,2,6,7,2],
  [2,3,11,10,6,8,10,8,9,8,6,7],[2,0,7,2,7,11,0,9,7,6,7,10,9,10,7],[1,8,0,1,7,8,1,10,7,6,7,10,2,3,11],[11,2,1,11,1,7,10,6,1,6,7,1],[8,9,6,8,6,7,9,1,6,11,6,3,1,3,6],[0,9,1,11,6,7],[7,8,0,7,0,6,3,11,0,11,6,0],[7,11,6],
  [7,6,11],[3,0,8,11,7,6],[0,1,9,11,7,6],[8,1,9,8,3,1,11,7,6],[10,1,2,6,11,7],[1,2,10,3,0,8,6,11,7],[2,9,0,2,10,9,6,11,7],[6,11,7,2,10,3,10,8,3,10,9,8],
  [7,2,3,6,2,7],[7,0,8,7,6,0,6,2,0],[2,7,6,2,3,7,0,1,9],[1,6,2,1,8,6,1,9,8,8,7,6],[10,7,6,10,1,7,1,3,7],[10,7,6,1,7,10,1,8,7,1,0,8],[0,3,7,0,7,10,0,10,9,6,10,7],[7,6,10,7,10,8,8,10,9],
  [6,8,4,11,8,6],[3,6,11,3,0,6,0,4,6],[8,6,11,8,4,6,9,0,1],[9,4,6,9,6,3,9,3,1,11,3,6],[6,8,4,6,11,8,2,10,1],[1,2,10,3,0,11,0,6,11,0,4,6],[4,11,8,4,6,11,0,2,9,2,10,9],[10,9,3,10,3,2,9,4,3,11,3,6,4,6,3],
  [8,2,3,8,4,2,4,6,2],[0,4,2,4,6,2],[1,9,0,2,3,4,2,4,6,4,3,8],[1,9,4,1,4,2,2,4,6],[8,1,3,8,6,1,8,4,6,6,10,1],[10,1,0,10,0,6,6,0,4],[4,6,3,4,3,8,6,10,3,0,3,9,10,9,3],[10,9,4,6,10,4],
  [4,9,5,7,6,11],[0,8,3,4,9,5,11,7,6],[5,0,1,5,4,0,7,6,11],[11,7,6,8,3,4,3,5,4,3,1,5],[9,5,4,10,1,2,7,6,11],[6,11,7,1,2,10,0,8,3,4,9,5],[7,6,11,5,4,10,4,2,10,4,0,2],[3,4,8,3,5,4,3,2,5,10,5,2,11,7,6],
  [7,2,3,7,6,2,5,4,9],[9,5,4,0,8,6,0,6,2,6,8,7],[3,6,2,3,7,6,1,5,0,5,4,0],[6,2,8,6,8,7,2,1,8,4,8,5,1,5,8],[9,5,4,10,1,6,1,7,6,1,3,7],[1,6,10,1,7,6,1,0,7,8,7,0,9,5,4],[4,0,10,4,10,5,0,3,10,6,10,7,3,7,10],[7,6,10,7,10,8,5,4,10,4,8,10],
  [6,9,5,6,11,9,11,8,9],[3,6,11,0,6,3,0,5,6,0,9,5],[0,11,8,0,5,11,0,1,5,5,6,11],[6,11,3,6,3,5,5,3,1],[1,2,10,9,5,11,9,11,8,11,5,6],[0,11,3,0,6,11,0,9,6,5,6,9,1,2,10],[11,8,5,11,5,6,8,0,5,10,5,2,0,2,5],[6,11,3,6,3,5,2,10,3,10,5,3],
  [5,8,9,5,2,8,5,6,2,3,8,2],[9,5,6,9,6,0,0,6,2],[1,5,8,1,8,0,5,6,8,3,8,2,6,2,8],[1,5,6,2,1,6],[1,3,6,1,6,10,3,8,6,5,6,9,8,9,6],[10,1,0,10,0,6,9,5,0,5,6,0],[0,3,8,5,6,10],[10,5,6],
  [11,5,10,7,5,11],[11,5,10,11,7,5,8,3,0],[5,11,7,5,10,11,1,9,0],[10,7,5,10,11,7,9,8,1,8,3,1],[11,1,2,11,7,1,7,5,1],[0,8,3,1,2,7,1,7,5,7,2,11],[9,7,5,9,2,7,9,0,2,2,11,7],[7,5,2,7,2,11,5,9,2,3,2,8,9,8,2],
  [2,5,10,2,3,5,3,7,5],[8,2,0,8,5,2,8,7,5,10,2,5],[9,0,1,5,10,3,5,3,7,3,10,2],[9,8,2,9,2,1,8,7,2,10,2,5,7,5,2],[1,3,5,3,7,5],[0,8,7,0,7,1,1,7,5],[9,0,3,9,3,5,5,3,7],[9,8,7,5,9,7],
  [5,8,4,5,10,8,10,11,8],[5,0,4,5,11,0,5,10,11,11,3,0],[0,1,9,8,4,10,8,10,11,10,4,5],[10,11,4,10,4,5,11,3,4,9,4,1,3,1,4],[2,5,1,2,8,5,2,11,8,4,5,8],[0,4,11,0,11,3,4,5,11,2,11,1,5,1,11],[0,2,5,0,5,9,2,11,5,4,5,8,11,8,5],[9,4,5,2,11,3],
  [2,5,10,3,5,2,3,4,5,3,8,4],[5,10,2,5,2,4,4,2,0],[3,10,2,3,5,10,3,8,5,4,5,8,0,1,9],[5,10,2,5,2,4,1,9,2,9,4,2],[8,4,5,8,5,3,3,5,1],[0,4,5,1,0,5],[8,4,5,8,5,3,9,0,5,0,3,5],[9,4,5],
  [4,11,7,4,9,11,9,10,11],[0,8,3,4,9,7,9,11,7,9,10,11],[1,10,11,1,11,4,1,4,0,7,4,11],[3,1,4,3,4,8,1,10,4,7,4,11,10,11,4],[4,11,7,9,11,4,9,2,11,9,1,2],[9,7,4,9,11,7,9,1,11,2,11,1,0,8,3],[11,7,4,11,4,2,2,4,0],[11,7,4,11,4,2,8,3,4,3,2,4],
  [2,9,10,2,7,9,2,3,7,7,4,9],[9,10,7,9,7,4,10,2,7,8,7,0,2,0,7],[3,7,10,3,10,2,7,4,10,1,10,0,4,0,10],[1,10,2,8,7,4],[4,9,1,4,1,7,7,1,3],[4,9,1,4,1,7,0,8,1,8,7,1],[4,0,3,7,4,3],[4,8,7],
  [9,10,8,10,11,8],[3,0,9,3,9,11,11,9,10],[0,1,10,0,10,8,8,10,11],[3,1,10,11,3,10],[1,2,11,1,11,9,9,11,8],[3,0,9,3,9,11,1,2,9,2,11,9],[0,2,11,8,0,11],[3,2,11],
  [2,3,8,2,8,10,10,8,9],[9,10,2,0,9,2],[2,3,8,2,8,10,0,1,8,1,10,8],[1,10,2],[1,3,8,9,1,8],[0,9,1],[0,3,8],[],
];

/**
 * Polygonise un champ scalaire (isovaleur 0). Fonction pure (sans three) :
 * retourne un tableau plat de positions [x,y,z, x,y,z, ...] (triangles, non
 * indexé). Le solide correspond à `value >= 0`.
 *
 * @param NX,NY,NZ nombre de cellules par axe (sommets = N+1)
 * @param value    valeurs aux sommets, index = (i*(NY+1)+j)*(NZ+1)+k
 * @param coord    position monde d'un sommet (i,j,k)
 * @param cellActive colonne (i,k) à l'intérieur du contour ? (clipping)
 */
export function polygonizeScalarField(
  NX: number, NY: number, NZ: number,
  value: Float32Array,
  coord: (i: number, j: number, k: number) => [number, number, number],
  cellActive: (i: number, k: number) => boolean,
  kStart = 0, kEnd = NZ, out: number[] = [],
): number[] {
  const V = (i: number, j: number, k: number) => value[(i * (NY + 1) + j) * (NZ + 1) + k];

  // décalages des 8 sommets (ordre Bourke)
  const C: [number, number, number][] = [
    [0,0,0],[1,0,0],[1,0,1],[0,0,1],[0,1,0],[1,1,0],[1,1,1],[0,1,1],
  ];
  // arêtes → paire de sommets
  const E: [number, number][] = [
    [0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7],
  ];

  const cv = new Array(8);
  const cp: [number, number, number][] = new Array(8) as [number, number, number][];

  for (let i = 0; i < NX; i++) {
    for (let k = kStart; k < kEnd && k < NZ; k++) {
      if (!(cellActive(i, k) && cellActive(i + 1, k) && cellActive(i, k + 1) && cellActive(i + 1, k + 1))) continue;
      for (let j = 0; j < NY; j++) {
        let cubeindex = 0;
        for (let c = 0; c < 8; c++) {
          const [di, dj, dk] = C[c];
          const v = V(i + di, j + dj, k + dk);
          cv[c] = v;
          cp[c] = coord(i + di, j + dj, k + dk);
          if (v < 0) cubeindex |= 1 << c;
        }
        const tris = TRI_TABLE[cubeindex];
        if (!tris.length) continue;
        for (let t = 0; t < tris.length; t += 3) {
          for (let e = 0; e < 3; e++) {
            const [a, b] = E[tris[t + e]];
            const va = cv[a], vb = cv[b];
            const pa = cp[a], pb = cp[b];
            const denom = vb - va;
            const mu = Math.abs(denom) < 1e-9 ? 0.5 : (0 - va) / denom;
            out.push(
              pa[0] + mu * (pb[0] - pa[0]),
              pa[1] + mu * (pb[1] - pa[1]),
              pa[2] + mu * (pb[2] - pa[2]),
            );
          }
        }
      }
    }
  }
  return out;
}

// ────────────────────────────────────────────────────────────────
// 3. GÉNÉRATION DU LATTICE GYROÏDE (three.js)
// ────────────────────────────────────────────────────────────────

function pointInPolygon(x: number, y: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// ── Relief 3D : champ de hauteur dérivé du bilan ─────────────────
// Sculpte le dessus de la semelle (voûte, cuvette talon, pelote MT, coins).
export interface Relief {
  at: (u: number, w: number) => number; // hauteur ajoutée (mm) à la position normalisée
  max: number;                          // hauteur max (mm), pour dimensionner le volume
}

export function creerReliefAt(bilan: Bilan, _patient: Patient | null, cote: "gauche" | "droit"): Relief {
  const typePied = cote === "gauche" ? bilan.typePiedGauche : bilan.typePiedDroit;
  const valgus = cote === "gauche" ? bilan.valgusGauche : bilan.valgusDroit;
  const varus = cote === "gauche" ? bilan.varusGauche : bilan.varusDroit;
  const side = (v: string) => v === cote || v === "bilateral";
  const fasciite = side(bilan.fasciitePlantaire) || side(bilan.epineCalcaneenne);
  const tendinite = side(bilan.tendiniteAchille);
  const metat = side(bilan.metatarsalgie) || side(bilan.morton.cote);
  const ilmi = Math.abs(bilan.ilmiMm);
  const coteCourt = bilan.ilmiMm > 0 ? "gauche" : "droit";

  // bosses gaussiennes (uc,wc = centre ; su,sw = étalement ; a = amplitude mm)
  const bumps: { uc: number; wc: number; su: number; sw: number; a: number }[] = [];

  // Voûte médiale (mid-pied) — pied plat ou valgus
  const platGrade = typePied?.startsWith("plat") ? (parseInt(typePied.split("-")[1]) || 1) : 0;
  const archH = platGrade * 2.5 + (valgus >= 3 ? valgus * 0.5 : 0);
  if (archH > 0.5) bumps.push({ uc: 0.30, wc: 0.46, su: 0.16, sw: 0.17, a: Math.min(archH, 12) });

  // Cuvette / rehausse talon — fasciite, épine, tendinite d'Achille
  if (fasciite || tendinite) bumps.push({ uc: 0.5, wc: 0.09, su: 0.24, sw: 0.10, a: tendinite ? 7 : 5 });

  // Pelote rétro-capitale — métatarsalgie / Morton
  if (metat) bumps.push({ uc: 0.5, wc: 0.62, su: 0.22, sw: 0.06, a: 4.5 });

  // Coins (postings) arrière-pied : valgus → relève médial, varus → relève latéral
  if (valgus >= 3) bumps.push({ uc: 0.18, wc: 0.14, su: 0.18, sw: 0.16, a: Math.min(valgus * 0.4, 6) });
  if (varus >= 3) bumps.push({ uc: 0.82, wc: 0.14, su: 0.18, sw: 0.16, a: Math.min(varus * 0.4, 6) });

  // Compensation ILMI — rehausse talon du côté court
  if (ilmi >= 3 && cote === coteCourt) bumps.push({ uc: 0.5, wc: 0.10, su: 0.34, sw: 0.16, a: Math.min(ilmi, 12) });

  const at = (u: number, w: number) => {
    let h = 0;
    for (const b of bumps) {
      const du = (u - b.uc) / b.su, dw = (w - b.wc) / b.sw;
      h += b.a * Math.exp(-(du * du + dw * dw));
    }
    return h;
  };
  let max = 0;
  for (let i = 0; i <= 48; i++) for (let k = 0; k <= 48; k++) { const v = at(i / 48, k / 48); if (v > max) max = v; }
  return { at, max };
}

// Option : cuvette talon (heel cup) — rebord talonnier surélevé, centre plus bas,
// pour tenir et stabiliser l'arrière-pied. S'ajoute au relief clinique.
export function ajouterCuvetteTalon(base: Relief): Relief {
  const cup = (u: number, w: number) => {
    const heel = Math.exp(-Math.pow((w - 0.04) / 0.10, 2)); // poids zone talon
    const rim = Math.min(1, 3 * Math.abs(u - 0.5));         // 0 au centre, 1 aux bords
    return 6 * heel * rim;                                   // mm (cuvette)
  };
  const at = (u: number, w: number) => base.at(u, w) + cup(u, w);
  let max = 0;
  for (let i = 0; i <= 48; i++) for (let k = 0; k <= 48; k++) { const v = at(i / 48, k / 48); if (v > max) max = v; }
  return { at, max };
}

export interface LatticeParams {
  longueur: number;          // mm
  largeur: number;           // mm
  hauteur: number;           // mm (épaisseur de base du corps)
  cellSize: number;          // mm (période gyroïde)
  voxel: number;             // mm (résolution d'échantillonnage)
  contour: [number, number][]; // contour normalisé 0..1 du pied
  densiteAt: (u: number, w: number) => number; // densité à la position normalisée
  cote?: "gauche" | "droit"; // orientation (miroir médial/latéral pour le droit)
  mirror?: boolean;          // forcer le miroir X (contour générique droit) ; faux si contour réel
  reliefAt?: (u: number, w: number) => number; // hauteur sculptée (mm)
  reliefMax?: number;        // hauteur max du relief (mm)
}

export interface LatticeResult {
  geometry: THREE.BufferGeometry;
  triangles: number;
}

export interface LatticePrep {
  NX: number; NY: number; NZ: number;
  value: Float32Array;
  coord: (i: number, j: number, k: number) => [number, number, number];
  cellActive: (i: number, k: number) => boolean;
}

/** Précalcule le champ scalaire (gyroïde - iso) clippé au contour. Centré en X/Y/Z. */
export function prepareLattice(p: LatticeParams): LatticePrep {
  const { longueur: L, largeur: W, hauteur: H, cellSize, voxel, contour, densiteAt } = p;
  const reliefAt = p.reliefAt ?? (() => 0);
  const reliefMax = p.reliefMax ?? 0;
  const totalH = H + reliefMax;               // volume = base + relief sculpté
  const NX = Math.max(2, Math.round(W / voxel));
  const NY = Math.max(2, Math.round(totalH / voxel));
  const NZ = Math.max(2, Math.round(L / voxel));
  const f = (2 * Math.PI) / cellSize;

  // Orientation alignée sur la coque : talon +Z, orteils −Z ; médial/latéral
  // miroité pour le pied droit. Y centré sur le volume total.
  const sx = (p.mirror ?? (p.cote === "droit")) ? -1 : 1;
  const xMm = (i: number) => sx * (i / NX - 0.5) * W;
  const yMm = (j: number) => (j / NY - 0.5) * totalH;
  const zMm = (k: number) => (0.5 - k / NZ) * L;

  // iso + masque + surface du dessus (yTop) par colonne (u,w)
  const isoCol = new Float32Array((NX + 1) * (NZ + 1));
  const insideCol = new Uint8Array((NX + 1) * (NZ + 1));
  const yTopCol = new Float32Array((NX + 1) * (NZ + 1));
  for (let i = 0; i <= NX; i++) {
    const u = i / NX;
    for (let k = 0; k <= NZ; k++) {
      const w = k / NZ;
      const idx = i * (NZ + 1) + k;
      insideCol[idx] = pointInPolygon(u, w, contour) ? 1 : 0;
      isoCol[idx] = densiteToIso(densiteAt(u, w));
      yTopCol[idx] = (H + reliefAt(u, w)) - totalH / 2; // dessus sculpté (monde)
    }
  }

  // champ scalaire : gyroïde sous la surface sculptée, vide au-dessus
  const value = new Float32Array((NX + 1) * (NY + 1) * (NZ + 1));
  for (let i = 0; i <= NX; i++) {
    const x = xMm(i);
    for (let k = 0; k <= NZ; k++) {
      const z = zMm(k);
      const col = i * (NZ + 1) + k;
      const yTop = yTopCol[col];
      const iso = isoCol[col];
      for (let j = 0; j <= NY; j++) {
        const y = yMm(j);
        let val: number;
        if (y > yTop) {
          val = -1e6; // au-dessus de la surface → vide
        } else {
          val = Math.sin(f * x) * Math.cos(f * y)
              + Math.sin(f * y) * Math.cos(f * z)
              + Math.sin(f * z) * Math.cos(f * x) - iso;
        }
        value[(i * (NY + 1) + j) * (NZ + 1) + k] = val;
      }
    }
  }

  const coord = (i: number, j: number, k: number): [number, number, number] => [xMm(i), yMm(j), zMm(k)];
  const cellActive = (i: number, k: number) => insideCol[i * (NZ + 1) + k] === 1;
  return { NX, NY, NZ, value, coord, cellActive };
}

/** Génère la géométrie gyroïde complète (one-shot). */
export function genererLatticeGyroid(p: LatticeParams): LatticeResult {
  const prep = prepareLattice(p);
  const positions = polygonizeScalarField(prep.NX, prep.NY, prep.NZ, prep.value, prep.coord, prep.cellActive);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return { geometry, triangles: positions.length / 9 };
}

/** Construit les params lattice à partir d'une prescription + pointure. */
export function latticeParamsDepuisPrescription(
  pointure: number,
  prescription: PrescriptionZone[],
  options?: { hauteur?: number; cellSize?: number; voxel?: number; contour?: [number, number][]; cote?: "gauche" | "droit"; mirror?: boolean; relief?: Relief },
): LatticeParams {
  const { longueur, largeur } = getDimensionsSemelle(pointure);
  const byZone = new Map(prescription.map((p) => [p.zone, p]));
  const densiteAt = (u: number, w: number) => byZone.get(zoneAt(u, w))?.densite ?? 0.27;
  const cellSize = options?.cellSize ?? 5;
  return {
    longueur, largeur,
    hauteur: options?.hauteur ?? 10,
    cellSize,
    voxel: options?.voxel ?? Math.max(0.9, cellSize / 3.2),
    contour: options?.contour ?? CONTOUR_PIED,
    densiteAt,
    cote: options?.cote ?? "gauche",
    mirror: options?.mirror,
    reliefAt: options?.relief?.at,
    reliefMax: options?.relief?.max,
  };
}

// Contour normalisé du pied (repris de moteurConception, mêmes points).
export const CONTOUR_PIED: [number, number][] = [
  [0.7039, 0.9847], [0.5658, 0.9694], [0.4276, 0.8991], [0.3289, 0.7951],
  [0.2763, 0.6667], [0.2829, 0.5474], [0.3684, 0.3578], [0.3882, 0.1101],
  [0.4276, 0.055],  [0.5263, 0.0031], [0.7237, 0.0031], [0.8289, 0.0734],
  [0.8355, 0.1957], [0.7763, 0.4251], [0.9539, 0.6636], [0.9539, 0.7584],
  [0.9013, 0.8716], [0.8224, 0.9511],
];

// ────────────────────────────────────────────────────────────────
// 4. EXPORTS
// ────────────────────────────────────────────────────────────────

/** Export STL binaire d'une BufferGeometry non indexée (triangles bruts). */
export function exportStlBinary(geometry: THREE.BufferGeometry, filename: string): void {
  const pos = geometry.getAttribute("position");
  const nTri = Math.floor(pos.count / 3);
  const buffer = new ArrayBuffer(84 + nTri * 50);
  const dv = new DataView(buffer);
  dv.setUint32(80, nTri, true);
  let off = 84;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3();
  for (let t = 0; t < nTri; t++) {
    a.set(pos.getX(t * 3), pos.getY(t * 3), pos.getZ(t * 3));
    b.set(pos.getX(t * 3 + 1), pos.getY(t * 3 + 1), pos.getZ(t * 3 + 1));
    c.set(pos.getX(t * 3 + 2), pos.getY(t * 3 + 2), pos.getZ(t * 3 + 2));
    ab.subVectors(b, a); ac.subVectors(c, a); n.crossVectors(ab, ac).normalize();
    dv.setFloat32(off, n.x, true); dv.setFloat32(off + 4, n.y, true); dv.setFloat32(off + 8, n.z, true);
    dv.setFloat32(off + 12, a.x, true); dv.setFloat32(off + 16, a.y, true); dv.setFloat32(off + 20, a.z, true);
    dv.setFloat32(off + 24, b.x, true); dv.setFloat32(off + 28, b.y, true); dv.setFloat32(off + 32, b.z, true);
    dv.setFloat32(off + 36, c.x, true); dv.setFloat32(off + 40, c.y, true); dv.setFloat32(off + 44, c.z, true);
    dv.setUint16(off + 48, 0, true);
    off += 50;
  }
  telecharger(new Blob([buffer], { type: "application/octet-stream" }), filename);
}

/** Export de la spec lattice (JSON) — exploitable par un slicer / CAD. */
export function exportSpecJson(
  prescription: PrescriptionZone[],
  meta: { pointure: number; cote: string; hauteur: number; cellSizeGlobal: number; confort?: { actif: boolean; epaisseur: number }; coque?: boolean; cuvette?: boolean; gravure?: boolean },
  filename: string,
): void {
  const spec = {
    produit: "BioLens — semelle orthopédique",
    avertissement: "Paramètres générés automatiquement à partir du bilan — indicatifs, à valider par le praticien (podologue). Aide à la conception, ne remplace pas l'examen clinique ni le jugement professionnel.",
    genere_le: new Date().toISOString(),
    pointure: meta.pointure,
    cote: meta.cote,
    corps: { hauteur_mm: meta.hauteur, structure: "gyroïde TPMS", cellule_globale_mm: meta.cellSizeGlobal },
    couche_confort: meta.confort && meta.confort.actif
      ? { epaisseur_mm: meta.confort.epaisseur, materiau: "top cover souple (TPU/EVA souple)" }
      : null,
    finitions: {
      coque_externe: !!meta.coque,
      cuvette_talon: !!meta.cuvette,
      gravure: meta.gravure ? `${meta.cote} · pointure ${meta.pointure}` : null,
    },
    zones: prescription.map((p) => ({
      zone: ZONE_LABELS[p.zone],
      rigidite: p.rigidite,
      densite_infill_pct: Math.round(p.densite * 100),
      taille_cellule_mm: p.cellSize,
      motif_recommande: p.motif,
      durete_indicative: p.shore,
      justification: p.justification,
    })),
  };
  telecharger(new Blob([JSON.stringify(spec, null, 2)], { type: "application/json" }), filename);
}

function telecharger(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
