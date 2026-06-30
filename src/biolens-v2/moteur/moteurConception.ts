import { Bilan, ElementSemelle, Semelle, TypeElement } from "../types";
import { AnalyseEmpreinte } from "../types";
import * as THREE from "three";

// ================================================================
// CONTOUR REEL EXTRAIT DE LA PHOTO DE SEMELLE (normalise 0-1)
// ================================================================
const CONTOUR_SEMELLE_BASE = [
  [0.7039, 0.9847], [0.5658, 0.9694], [0.4276, 0.8991], [0.3289, 0.7951],
  [0.2763, 0.6667], [0.2829, 0.5474], [0.3684, 0.3578], [0.3882, 0.1101],
  [0.4276, 0.055],  [0.5263, 0.0031], [0.7237, 0.0031], [0.8289, 0.0734],
  [0.8355, 0.1957], [0.7763, 0.4251], [0.9539, 0.6636], [0.9539, 0.7584],
  [0.9013, 0.8716], [0.8224, 0.9511],
];

// ================================================================
// DIMENSIONS PAR POINTURE
// ================================================================
export function getDimensionsSemelle(pointure: number): { longueur: number; largeur: number } {
  const base = 220 + (pointure - 35) * 6.67;
  return { longueur: Math.round(base), largeur: Math.round(base * 0.38) };
}

// ================================================================
// FORME THREE.JS DEPUIS CONTOUR REEL
// ================================================================
export function creerFormeSemelle(longueur: number, largeur: number, cote: "gauche" | "droit"): THREE.Shape {
  const l = longueur / 10;
  const w = largeur / 10;
  const shape = new THREE.Shape();

  const pts = CONTOUR_SEMELLE_BASE.map(([nx, ny]) => {
    const x = cote === "gauche"
      ? (nx - 0.5) * w
      : (0.5 - nx) * w;
    const y = (ny - 0.5) * l;
    return { x, y };
  });

  shape.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[(i + 1) % pts.length];
    const cpx1 = prev.x + (curr.x - prev.x) * 0.5;
    const cpy1 = prev.y + (curr.y - prev.y) * 0.5;
    const cpx2 = curr.x - (next.x - prev.x) * 0.15;
    const cpy2 = curr.y - (next.y - prev.y) * 0.15;
    shape.bezierCurveTo(cpx1, cpy1, cpx2, cpy2, curr.x, curr.y);
  }
  shape.closePath();
  return shape;
}

// ================================================================
// COULEURS ET LABELS
// ================================================================
export const COULEURS_ELEMENTS: Record<TypeElement, string> = {
  "support-voute": "#6366F1",
  "coin-supi-post": "#8B5CF6",
  "coin-pro-post": "#A78BFA",
  "coin-supi-ant": "#7C3AED",
  "coin-pro-ant": "#C4B5FD",
  "talonnette": "#EF4444",
  "decharge-epine": "#F97316",
  "decharge-mt": "#F59E0B",
  "decharge-morton": "#EAB308",
  "brc": "#10B981",
  "pelote-mt": "#14B8A6",
  "barre-morton": "#06B6D4",
  "compensation-ilmi": "#3B82F6",
  "semelle-compensee": "#1D4ED8",
  "voute-dynamique": "#EC4899",
};

export const LABELS_ELEMENTS: Record<TypeElement, string> = {
  "support-voute": "Support voute",
  "coin-supi-post": "Coin supi post",
  "coin-pro-post": "Coin prono post",
  "coin-supi-ant": "Coin supi ant",
  "coin-pro-ant": "Coin prono ant",
  "talonnette": "Talonnette",
  "decharge-epine": "Decharge epine",
  "decharge-mt": "Decharge metatarse",
  "decharge-morton": "Decharge Morton",
  "brc": "BRC",
  "pelote-mt": "Pelote metatarsale",
  "barre-morton": "Barre Morton",
  "compensation-ilmi": "Compensation ILMI",
  "semelle-compensee": "Semelle compensee",
  "voute-dynamique": "Voute dynamique",
};

// ================================================================
// MAKE ELEMENT
// ================================================================
function makeElement(type: TypeElement, x: number, y: number, hauteur: number, extra?: Partial<ElementSemelle>): ElementSemelle {
  return { id: crypto.randomUUID(), type, x, y, hauteur, rigidite: "soutien", ...extra };
}

// ================================================================
// MOTEUR PRINCIPAL : BILAN + EMPREINTE -> ELEMENTS
// ================================================================
export function genererElementsDepuisBilan(
  bilan: Bilan,
  cote: "gauche" | "droit",
  empreinte?: AnalyseEmpreinte | null
): ElementSemelle[] {
  const elements: ElementSemelle[] = [];
  const estConcerne = (val: string) => val === cote || val === "bilateral";

  // -- Type de pied (bilan + empreinte combinés) --
  const typePiedBilan = cote === "gauche" ? bilan.typePiedGauche : bilan.typePiedDroit;
  const typeVouteEmpreinte = cote === "gauche" ? empreinte?.typeVouteGauche : empreinte?.typeVouteDroit;
  const typePied = typePiedBilan || (typeVouteEmpreinte === "plate" ? "plat-2" : typeVouteEmpreinte === "creuse" ? "creux-1" : typeVouteEmpreinte === "tres-creuse" ? "creux-2" : null);

  // -- Valgus/varus (bilan + empreinte combinés) --
  const valgusBilan = cote === "gauche" ? bilan.valgusGauche : bilan.valgusDroit;
  const scorePronation = cote === "gauche" ? (empreinte?.scorePronationGauche || 0) : (empreinte?.scorePronationDroit || 0);
  const valgus = valgusBilan > 0 ? valgusBilan : scorePronation > 2 ? Math.min(scorePronation * 1.5, 15) : 0;

  const varusBilan = cote === "gauche" ? bilan.varusGauche : bilan.varusDroit;
  const varus = varusBilan > 0 ? varusBilan : scorePronation < -2 ? Math.min(Math.abs(scorePronation) * 1.5, 15) : 0;

  // -- Surface medio-pied depuis empreinte --
  const surfaceMedio = cote === "gauche" ? (empreinte?.surfaceMedioGauche || 0) : (empreinte?.surfaceMedioDroit || 0);

  // ── TALON ──────────────────────────────────────────────────────
  if (estConcerne(bilan.fasciitePlantaire)) {
    elements.push(makeElement("talonnette", 0.5, 0.1, 6, { rigidite: "soutien", longueur: 42, largeur: 36 }));
    elements.push(makeElement("decharge-epine", 0.5, 0.1, 4, { diametre: 22 }));
  } else if (estConcerne(bilan.epineCalcaneenne)) {
    elements.push(makeElement("decharge-epine", 0.5, 0.1, 3, { diametre: 18 }));
  } else {
    // Talonnette de confort si pied plat ou pronateur
    if (typePied?.includes("plat") || valgus > 5) {
      elements.push(makeElement("talonnette", 0.5, 0.1, 3, { rigidite: "confort", longueur: 38, largeur: 32 }));
    }
  }

  // ── COMPENSATION ILMI ──────────────────────────────────────────
  if (Math.abs(bilan.ilmiMm) > 3) {
    if (cote === "gauche" && bilan.ilmiMm > 0) {
      elements.push(makeElement("compensation-ilmi", 0.5, 0.1, bilan.ilmiMm, { longueur: 62, largeur: 52 }));
    } else if (cote === "droit" && bilan.ilmiMm < 0) {
      elements.push(makeElement("compensation-ilmi", 0.5, 0.1, Math.abs(bilan.ilmiMm), { longueur: 62, largeur: 52 }));
    }
  }

  // ── VOUTE PLANTAIRE ────────────────────────────────────────────
  if (typePied?.includes("plat")) {
    const grade = parseInt(typePied.split("-")[1]) || 1;
    // Hauteur voute calibree par surface medio si empreinte dispo
    const hauteurVoute = surfaceMedio > 0
      ? Math.max(grade * 2, Math.round(surfaceMedio / 15))
      : grade * 3;
    elements.push(makeElement("support-voute", 0.3, 0.42, Math.min(hauteurVoute, 12), { longueur: 48, largeur: 28 }));
    if (grade >= 2) {
      elements.push(makeElement("voute-dynamique", 0.35, 0.5, grade * 2, { longueur: 35, largeur: 20 }));
    }
  } else if (typePied?.includes("creux")) {
    const grade = parseInt(typePied.split("-")[1]) || 1;
    elements.push(makeElement("decharge-mt", 0.5, 0.72, grade * 2, { diametre: 25 }));
  }

  // ── CORRECTIONS VALGUS/VARUS ────────────────────────────────────
  // ⚠️ Convention clinique unique (source de vérité : moteurClinique.ts, R9-R14) :
  //   - valgus = arrière-pied en pronation  → coin SUPINATEUR (relève le bord interne)
  //   - varus  = arrière-pied en supination → coin PRONATEUR  (relève le bord externe)
  // Seuil aligné sur le moteur clinique (déclenchement dès 2°) pour éviter qu'un
  // coin proposé en Validation n'apparaisse pas en Conception.
  if (valgus >= 2) {
    const h = Math.min(valgus / 3, 6);
    elements.push(makeElement("coin-supi-post", 0.5, 0.15, h, { angle: valgus, longueur: 38, largeur: 18 }));
    if (valgus > 10) {
      elements.push(makeElement("coin-supi-ant", 0.5, 0.72, h * 0.6, { angle: valgus * 0.5, longueur: 28, largeur: 12 }));
    }
  }
  if (varus >= 2) {
    const h = Math.min(varus / 3, 6);
    elements.push(makeElement("coin-pro-post", 0.5, 0.15, h, { angle: varus, longueur: 38, largeur: 18 }));
    if (varus > 10) {
      elements.push(makeElement("coin-pro-ant", 0.5, 0.72, h * 0.6, { angle: varus * 0.5, longueur: 28, largeur: 12 }));
    }
  }

  // ── AVANT-PIED ─────────────────────────────────────────────────
  if (estConcerne(bilan.metatarsalgie)) {
    elements.push(makeElement("brc", 0.5, 0.74, 4, { longueur: 58, largeur: 9 }));
  }
  if (bilan.morton?.cote && estConcerne(bilan.morton.cote)) {
    elements.push(makeElement("decharge-morton", 0.5, 0.68, 3, { espaceMorton: bilan.morton.espace || "M3-M4", diametre: 16 }));
    elements.push(makeElement("barre-morton", 0.5, 0.72, 3, { longueur: 40, largeur: 7 }));
  }
  if (estConcerne(bilan.halluxValgus)) {
    elements.push(makeElement("pelote-mt", 0.22, 0.8, 4, { teteMt: 1, diametre: 20 }));
  }
  if (estConcerne(bilan.tendiniteAchille)) {
    elements.push(makeElement("talonnette", 0.5, 0.08, 5, { rigidite: "decharge", longueur: 36, largeur: 30 }));
  }

  return elements;
}
