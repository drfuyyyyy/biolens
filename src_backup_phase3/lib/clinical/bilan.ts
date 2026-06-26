// ════════════════════════════════════════════════════════════════
// CLINICAL — Bilan podologique + conversion bilan → configuration
// ════════════════════════════════════════════════════════════════

import { BilanClinique, NLConfig, NLZone } from "../types";

// ── Bilan par défaut ─────────────────────────────────────────
export const defaultBilan = (): BilanClinique => ({
  valgus_g: 0, valgus_d: 0,
  varus_g: 0, varus_d: 0,
  instabilite_arriere: false,
  pied_plat_g: 0, pied_plat_d: 0,
  pied_creux_g: false, pied_creux_d: false,
  effondrement_plantaire: false,
  avp_plat: false, avp_creux: false,
  fascite_g: false, fascite_d: false,
  epine_g: false, epine_d: false,
  morton: false, morton_espace: 3,
  metatarsalgie: false,
  hallux_valgus_g: false, hallux_valgus_d: false,
  ilmi_mm: 0, ilmi_cote: "aucun",
  genu_valgum: false, genu_varum: false,
});

// ── Zones par défaut (profil standard) ────────────────────────
export const defaultZones = (): Record<string, NLZone> => ({
  talon: {
    id: "talon", label: "Talon", structure: "gyroide", densite: 28, hauteur: 2,
    stimulation: false, correction: "neutre", color: "#6366f1",
    normX: 0.20, normY: 0.74, normW: 0.60, normH: 0.24,
    descClinique: "Dissipation choc. Gyroïde 28% allège la structure tout en maintenant l'amorti.",
  },
  arriere: {
    id: "arriere", label: "Arrière-pied", structure: "gyroide", densite: 20, hauteur: 1,
    stimulation: true, correction: "neutre", color: "#8b5cf6",
    normX: 0.12, normY: 0.54, normW: 0.76, normH: 0.20,
    descClinique: "Transition talon → voûte. Densité réduite = structure plus légère.",
  },
  voute: {
    id: "voute", label: "Voûte plantaire", structure: "voronoi", densite: 30, hauteur: 5,
    stimulation: true, correction: "neutre", color: "#0ea5e9",
    normX: 0.01, normY: 0.38, normW: 0.55, normH: 0.18,
    descClinique: "Soutien de l'arche plantaire. Zone la plus haute (+5mm). Voronoï dense 30%.",
  },
  medio: {
    id: "medio", label: "Médio-pied", structure: "voronoi", densite: 16, hauteur: 1,
    stimulation: false, correction: "neutre", color: "#06b6d4",
    normX: 0.10, normY: 0.28, normW: 0.72, normH: 0.10,
    descClinique: "Stabilisation médio-latérale. Voronoï souple 16%.",
  },
  avant: {
    id: "avant", label: "Avant-pied", structure: "hexagonale", densite: 12, hauteur: 1,
    stimulation: false, correction: "neutre", color: "#f59e0b",
    normX: 0.10, normY: 0.08, normW: 0.80, normH: 0.20,
    descClinique: "Avant-pied large. Hexagonale 12% = très souple, propulsion naturelle.",
  },
  orteils: {
    id: "orteils", label: "Orteils", structure: "micro_gyroide", densite: 8, hauteur: 0,
    stimulation: true, correction: "neutre", color: "#ef4444",
    normX: 0.16, normY: 0.00, normW: 0.68, normH: 0.08,
    descClinique: "Micro-gyroïde fine 8%. Ultra souple, stimulation proprioceptive.",
  },
});

export const defaultConfig = (): NLConfig => ({
  poids: 70, activite: "ville", pointure: 43, longueur: 280, largeur: 91, epaisseur: 3,
  zones: defaultZones(),
});

// ════════════════════════════════════════════════════════════════
// BILAN → CONFIG — Traduit un bilan clinique en zones NeuroLattice
// ════════════════════════════════════════════════════════════════
export function bilanToConfig(
  bilan: BilanClinique,
  base: NLConfig,
  side: "gauche" | "droit"
): NLConfig {
  const isG = side === "gauche";
  const valgus = isG ? bilan.valgus_g : bilan.valgus_d;
  const varus = isG ? bilan.varus_g : bilan.varus_d;
  const piedPlat = isG ? bilan.pied_plat_g : bilan.pied_plat_d;
  const piedCreux = isG ? bilan.pied_creux_g : bilan.pied_creux_d;
  const fascite = isG ? bilan.fascite_g : bilan.fascite_d;
  const epine = isG ? bilan.epine_g : bilan.epine_d;
  const hvalgus = isG ? bilan.hallux_valgus_g : bilan.hallux_valgus_d;
  const ilmiSide = bilan.ilmi_cote === side;
  const z = JSON.parse(JSON.stringify(base.zones)) as Record<string, NLZone>;

  // TALON
  if (epine) {
    z.talon = { ...z.talon, structure: "ouvert", densite: 12, hauteur: 1, stimulation: false, correction: "neutre" };
  } else if (fascite) {
    z.talon = {
      ...z.talon, structure: "gyroide", densite: 30,
      hauteur: Math.max(2, Math.round(valgus * 0.25 + 1.5)),
      stimulation: true,
      correction: valgus > 3 ? "supination" : varus > 3 ? "pronation" : "neutre",
    };
  } else if (valgus >= 8) {
    z.talon = {
      ...z.talon, structure: "gyroide", densite: Math.min(35, 25 + valgus),
      hauteur: Math.min(8, Math.round(valgus * 0.35 + 2.5)),
      correction: "supination", stimulation: bilan.instabilite_arriere,
    };
  } else if (valgus >= 4) {
    z.talon = {
      ...z.talon, structure: "gyroide", densite: 28,
      hauteur: Math.round(valgus * 0.3 + 1.5), correction: "supination", stimulation: false,
    };
  } else if (varus >= 4) {
    z.talon = {
      ...z.talon, structure: "gyroide", densite: Math.min(35, 25 + varus),
      hauteur: Math.min(8, Math.round(varus * 0.35 + 2.5)),
      correction: "pronation", stimulation: bilan.instabilite_arriere,
    };
  } else {
    z.talon = {
      ...z.talon, structure: "gyroide", densite: 28, hauteur: 2,
      correction: "neutre", stimulation: bilan.instabilite_arriere,
    };
  }
  if (ilmiSide && bilan.ilmi_mm > 0)
    z.talon.hauteur = Math.max(z.talon.hauteur, Math.min(bilan.ilmi_mm, 10));
  if (bilan.genu_valgum && z.talon.correction === "neutre") z.talon.correction = "supination";
  if (bilan.genu_varum && z.talon.correction === "neutre") z.talon.correction = "pronation";

  // ARRIÈRE-PIED
  z.arriere = {
    ...z.arriere, structure: "gyroide",
    densite: bilan.instabilite_arriere ? 28 : fascite ? 26 : 20,
    hauteur: bilan.instabilite_arriere || fascite ? 2 : 1,
    stimulation: bilan.instabilite_arriere || fascite,
    correction: valgus > 3 ? "supination" : varus > 3 ? "pronation" : "neutre",
  };

  // VOÛTE — coordonnées étendues maintenues dans toutes les branches
  if (piedCreux) {
    z.voute = {
      ...z.voute, structure: "voronoi", densite: 14, hauteur: 2,
      normX: 0.01, normY: 0.38, normW: 0.55, normH: 0.18,
      stimulation: true, correction: "neutre",
    };
  } else if (bilan.effondrement_plantaire || piedPlat >= 2) {
    const d = piedPlat === 3 ? 35 : bilan.effondrement_plantaire ? 32 : 28;
    const h = piedPlat === 3 ? 8 : bilan.effondrement_plantaire ? 7 : 5;
    z.voute = {
      ...z.voute, structure: "voronoi", densite: d, hauteur: h,
      normX: 0.01, normY: 0.36, normW: 0.58, normH: 0.20,
      stimulation: true, correction: valgus > 3 ? "supination" : "neutre",
    };
  } else if (piedPlat === 1) {
    z.voute = {
      ...z.voute, structure: "voronoi", densite: 25, hauteur: 4,
      normX: 0.01, normY: 0.38, normW: 0.55, normH: 0.18,
      stimulation: true, correction: valgus > 2 ? "supination" : "neutre",
    };
  } else {
    z.voute = {
      ...z.voute, structure: "voronoi", densite: 20, hauteur: 3,
      normX: 0.01, normY: 0.38, normW: 0.55, normH: 0.18,
      stimulation: false, correction: "neutre",
    };
  }

  // MÉDIO-PIED
  z.medio = {
    ...z.medio, structure: "voronoi",
    densite: piedPlat >= 2 || bilan.effondrement_plantaire ? 22 : piedCreux ? 14 : 16,
    hauteur: piedPlat >= 2 || bilan.effondrement_plantaire ? 2 : 1,
    correction: (piedPlat >= 2 && valgus > 3) ? "supination" : "neutre",
  };

  // AVANT-PIED
  if (bilan.metatarsalgie || bilan.morton) {
    z.avant = {
      ...z.avant, structure: "hexagonale",
      densite: bilan.morton ? 8 : 10, hauteur: 1, stimulation: false, correction: "neutre",
    };
  } else if (hvalgus) {
    z.avant = {
      ...z.avant, structure: "hexagonale", densite: 9, hauteur: 1,
      stimulation: true, correction: "neutre",
    };
  } else if (bilan.avp_creux || piedCreux) {
    z.avant = {
      ...z.avant, structure: "hexagonale", densite: 10, hauteur: 1,
      stimulation: false, correction: "neutre",
    };
  } else if (bilan.avp_plat) {
    z.avant = {
      ...z.avant, structure: "hexagonale", densite: 18, hauteur: 2,
      stimulation: false, correction: "neutre",
    };
  } else {
    z.avant = {
      ...z.avant, structure: "hexagonale", densite: 14, hauteur: 1,
      stimulation: false, correction: "neutre",
    };
  }

  // ORTEILS
  z.orteils = {
    ...z.orteils, structure: "micro_gyroide",
    densite: bilan.morton || hvalgus ? 8 : 9, hauteur: 0,
    stimulation: bilan.morton || hvalgus,
  };

  return { ...base, zones: z };
}

/**
 * Génère les explications cliniques associées au bilan.
 */
export function genExplication(bilan: BilanClinique, side: "gauche" | "droit"): string[] {
  const isG = side === "gauche";
  const valgus = isG ? bilan.valgus_g : bilan.valgus_d;
  const varus = isG ? bilan.varus_g : bilan.varus_d;
  const piedPlat = isG ? bilan.pied_plat_g : bilan.pied_plat_d;
  const piedCreux = isG ? bilan.pied_creux_g : bilan.pied_creux_d;
  const fascite = isG ? bilan.fascite_g : bilan.fascite_d;
  const epine = isG ? bilan.epine_g : bilan.epine_d;
  const lines: string[] = [];
  if (valgus > 3) lines.push(`Valgus calcanéen ${valgus}° → CSP lattice, talon médial +${Math.round(valgus * 0.35)}mm`);
  if (varus > 3) lines.push(`Varus calcanéen ${varus}° → CPP lattice, talon latéral renforcé`);
  if (piedPlat > 0) lines.push(`Pied plat grade ${piedPlat} → Voronoï voûte ${[22, 25, 30][piedPlat - 1]}% +${[3, 4, 7][piedPlat - 1]}mm`);
  if (piedCreux) lines.push(`Pied creux → Voronoï voûte souple 15%, avant-pied 10%`);
  if (fascite) lines.push(`Fasciite plantaire → Gyroïde talon 42% + stimulation arc médial`);
  if (epine) lines.push(`Épine calcanéenne → Décharge totale talon (lattice ouvert 12%)`);
  if (bilan.metatarsalgie) lines.push(`Métatarsalgie → Hexagonale avant-pied 10%, décharge têtes MT`);
  if (bilan.morton) lines.push(`Névrome Morton espace ${bilan.morton_espace}-${bilan.morton_espace + 1} → Hexagonale 8%, micro-gyroïde orteils`);
  if (bilan.instabilite_arriere) lines.push(`Instabilité arrière-pied → Micro-reliefs proprioceptifs actifs`);
  if (bilan.ilmi_mm > 0 && bilan.ilmi_cote === side) lines.push(`ILMI ${bilan.ilmi_mm}mm → Talonnette intégrée +${bilan.ilmi_mm}mm`);
  if (isG ? bilan.hallux_valgus_g : bilan.hallux_valgus_d) lines.push(`Hallux valgus → Décharge M1, hexagonale 9% + neuro orteils`);
  if (bilan.genu_valgum) lines.push(`Genu valgum → Supination globale intégrée`);
  if (bilan.genu_varum) lines.push(`Genu varum → Pronation globale intégrée`);
  if (bilan.effondrement_plantaire) lines.push(`Effondrement plantaire → Voronoï dense 28% +6mm soutien total`);
  if (lines.length === 0) lines.push("Profil standard — configuration NeuroLattice™ équilibrée");
  return lines;
}
