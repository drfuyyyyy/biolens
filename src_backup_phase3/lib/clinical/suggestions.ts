// ════════════════════════════════════════════════════════════════
// SMART SUGGESTIONS — Moteur d'intelligence clinique
//
// Analyse le bilan + poids + activité + zone pour proposer
// automatiquement la meilleure configuration lattice et confection
// ════════════════════════════════════════════════════════════════

import { NLZone, BilanClinique, NLConfig, ConfectionParams, LatticeType } from "../types";

export interface ZoneSuggestion {
  zoneId: string;
  currentScore: number;      // 0-100 : qualité actuelle
  optimal: Partial<NLZone>;  // config optimale
  reason: string;            // explication clinique
  impact: "critique" | "important" | "mineur";
  revolutionary?: boolean;   // innovation v11+
}

interface SuggestionContext {
  side: "gauche" | "droit";
  weight: number;
  activity: "ville" | "sport" | "running" | "travail" | "diabetique";
  age?: number;
}

// ════════════════════════════════════════════════════════════════
// SUGGESTIONS PAR ZONE
// ════════════════════════════════════════════════════════════════

function suggestTalon(zone: NLZone, bilan: BilanClinique, ctx: SuggestionContext): ZoneSuggestion {
  const isG = ctx.side === "gauche";
  const valgus = isG ? bilan.valgus_g : bilan.valgus_d;
  const varus = isG ? bilan.varus_g : bilan.varus_d;
  const epine = isG ? bilan.epine_g : bilan.epine_d;
  const fascite = isG ? bilan.fascite_g : bilan.fascite_d;

  // Épine calcanéenne → priorité absolue à la décharge
  if (epine) {
    return {
      zoneId: "talon",
      currentScore: zone.structure === "ouvert" ? 90 : 30,
      optimal: { structure: "ouvert", densite: 8, hauteur: 0, correction: "neutre", stimulation: false },
      reason: "Épine calcanéenne détectée : décharge totale avec lattice ouvert 8%. Élimine la pression au point douloureux.",
      impact: "critique",
    };
  }

  // Fasciite plantaire → amorti + stimulation
  if (fascite) {
    return {
      zoneId: "talon",
      currentScore: zone.structure === "gyroide" && zone.densite >= 32 ? 85 : 45,
      optimal: { structure: "gyroide", densite: 35, hauteur: 2, correction: "neutre", stimulation: true },
      reason: "Fasciite : gyroïde dense 35% + stimulation pour effet massage anti-inflammatoire",
      impact: "critique",
    };
  }

  // Diabétique → auxétique révolutionnaire
  if (ctx.activity === "diabetique") {
    return {
      zoneId: "talon",
      currentScore: zone.structure === "auxetique" ? 95 : 40,
      optimal: { structure: "auxetique", densite: 20, hauteur: 2, correction: "neutre", stimulation: true },
      reason: "⚡ Diabétique : Auxétique qui s'épaissit sous pression = répartition unique du poids. Protège contre les ulcères.",
      impact: "critique",
      revolutionary: true,
    };
  }

  // Sport/running → octet truss pour retour d'énergie
  if (ctx.activity === "running" || ctx.activity === "sport") {
    return {
      zoneId: "talon",
      currentScore: zone.structure === "octet_truss" ? 92 : 50,
      optimal: { structure: "octet_truss", densite: 35, hauteur: 3, correction: "neutre", stimulation: false },
      reason: "⚡ Sport : Octet truss aérospatial = meilleur ratio résistance/poids. Retour d'énergie optimal.",
      impact: "important",
      revolutionary: true,
    };
  }

  // Poids élevé → densité augmentée
  if (ctx.weight > 90) {
    const targetDensite = Math.min(42, 28 + (ctx.weight - 70) * 0.3);
    return {
      zoneId: "talon",
      currentScore: zone.densite >= targetDensite - 3 ? 80 : 50,
      optimal: { structure: "gyroide", densite: Math.round(targetDensite), hauteur: 2, correction: "neutre" },
      reason: `Poids ${ctx.weight}kg : densité talon augmentée à ${Math.round(targetDensite)}% pour éviter l'écrasement.`,
      impact: "important",
    };
  }

  // Valgus/Varus → correction asymétrique
  if (valgus >= 5) {
    return {
      zoneId: "talon",
      currentScore: zone.correction === "supination" ? 80 : 40,
      optimal: { structure: "gyroide", densite: 32, hauteur: Math.max(2, Math.round(valgus * 0.3)), correction: "supination" },
      reason: `Valgus ${valgus}° : correction supination + hauteur ${Math.round(valgus * 0.3)}mm.`,
      impact: "important",
    };
  }
  if (varus >= 5) {
    return {
      zoneId: "talon",
      currentScore: zone.correction === "pronation" ? 80 : 40,
      optimal: { structure: "gyroide", densite: 32, hauteur: Math.max(2, Math.round(varus * 0.3)), correction: "pronation" },
      reason: `Varus ${varus}° : correction pronation + hauteur ${Math.round(varus * 0.3)}mm.`,
      impact: "important",
    };
  }

  // Profil senior (age > 65) → Kagome pour proprioception
  if (ctx.age && ctx.age > 65) {
    return {
      zoneId: "talon",
      currentScore: zone.structure === "kagome" ? 85 : 55,
      optimal: { structure: "kagome", densite: 25, hauteur: 2, correction: "neutre", stimulation: true },
      reason: "⚡ Senior : Kagome = amortissement directionnel + stimulation proprioceptive pour l'équilibre.",
      impact: "important",
      revolutionary: true,
    };
  }

  // Standard
  return {
    zoneId: "talon",
    currentScore: 75,
    optimal: { structure: "gyroide", densite: 28, hauteur: 2, correction: "neutre", stimulation: false },
    reason: "Profil standard : gyroïde 28% pour amorti équilibré.",
    impact: "mineur",
  };
}

function suggestArrierePied(zone: NLZone, bilan: BilanClinique, ctx: SuggestionContext): ZoneSuggestion {
  const isG = ctx.side === "gauche";
  const valgus = isG ? bilan.valgus_g : bilan.valgus_d;
  const piedPlat = isG ? bilan.pied_plat_g : bilan.pied_plat_d;

  if (bilan.instabilite_arriere) {
    return {
      zoneId: "arriere",
      currentScore: zone.structure === "biomimetic" ? 92 : 45,
      optimal: { structure: "biomimetic", densite: 30, hauteur: 2, correction: "neutre", stimulation: true },
      reason: "⚡ Instabilité chronique : Biomimétique os + stimulation = proprioception maximale, rééducation passive.",
      impact: "critique",
      revolutionary: true,
    };
  }

  if (piedPlat >= 2) {
    return {
      zoneId: "arriere",
      currentScore: zone.densite >= 26 && zone.correction === "supination" ? 85 : 45,
      optimal: { structure: "voronoi", densite: 28, hauteur: 2, correction: "supination" },
      reason: `Pied plat grade ${piedPlat} : Voronoï 28% supination pour compenser l'effondrement.`,
      impact: "critique",
    };
  }

  if (ctx.activity === "sport" && ctx.weight > 70) {
    return {
      zoneId: "arriere",
      currentScore: zone.structure === "diamant" ? 88 : 55,
      optimal: { structure: "diamant", densite: 25, hauteur: 1, correction: "neutre" },
      reason: "Sportif : Diamant = rigidité latérale (stabilité) + souplesse verticale (amorti).",
      impact: "important",
    };
  }

  return {
    zoneId: "arriere",
    currentScore: 75,
    optimal: { structure: "gyroide", densite: 22, hauteur: 1, correction: valgus > 3 ? "supination" : "neutre", stimulation: false },
    reason: "Transition fluide talon → voûte.",
    impact: "mineur",
  };
}

function suggestVoute(zone: NLZone, bilan: BilanClinique, ctx: SuggestionContext): ZoneSuggestion {
  const isG = ctx.side === "gauche";
  const piedPlat = isG ? bilan.pied_plat_g : bilan.pied_plat_d;
  const piedCreux = isG ? bilan.pied_creux_g : bilan.pied_creux_d;
  const fascite = isG ? bilan.fascite_g : bilan.fascite_d;

  // Pied plat sévère
  if (piedPlat === 3 || bilan.effondrement_plantaire) {
    return {
      zoneId: "voute",
      currentScore: zone.hauteur >= 7 && zone.densite >= 32 ? 90 : 35,
      optimal: { structure: "voronoi", densite: 35, hauteur: 8, correction: "supination", stimulation: true, normX: 0.01, normY: 0.36, normW: 0.58, normH: 0.20 },
      reason: "🔴 Pied plat sévère : Voronoï 35% + 8mm rigide. Relève activement l'arche effondrée.",
      impact: "critique",
    };
  }

  // Pied creux
  if (piedCreux) {
    return {
      zoneId: "voute",
      currentScore: zone.structure === "random_foam" ? 90 : 45,
      optimal: { structure: "random_foam", densite: 15, hauteur: 2, correction: "neutre", stimulation: false },
      reason: "⚡ Pied creux : Random foam doux = remplit l'espace sous l'arche sans la surélever. Confort maximal.",
      impact: "important",
      revolutionary: true,
    };
  }

  // Fasciite → schwarz P révolutionnaire
  if (fascite) {
    return {
      zoneId: "voute",
      currentScore: zone.structure === "schwarz_p" ? 92 : 50,
      optimal: { structure: "schwarz_p", densite: 28, hauteur: 5, correction: "neutre", stimulation: true },
      reason: "⚡ Fasciite : TPMS Schwarz P = surface triplement minimale, soutien sans point dur. Soulagement progressif.",
      impact: "critique",
      revolutionary: true,
    };
  }

  // Marathon/ultra
  if (ctx.activity === "running" && ctx.weight < 80) {
    return {
      zoneId: "voute",
      currentScore: zone.structure === "spirale" ? 90 : 55,
      optimal: { structure: "spirale", densite: 28, hauteur: 4, correction: "neutre" },
      reason: "⚡ Running : Spirale = ressorts hélicoïdaux, retour d'énergie continu à chaque foulée.",
      impact: "important",
      revolutionary: true,
    };
  }

  // Jeune (< 16 ans)
  if (ctx.age && ctx.age < 16) {
    return {
      zoneId: "voute",
      currentScore: zone.structure === "biomimetic" ? 88 : 50,
      optimal: { structure: "biomimetic", densite: 20, hauteur: 3, correction: "neutre", stimulation: true },
      reason: "⚡ Pied en croissance : Biomimétique mime l'os naturel, soutient sans contraindre le développement.",
      impact: "important",
      revolutionary: true,
    };
  }

  return {
    zoneId: "voute",
    currentScore: 75,
    optimal: { structure: "voronoi", densite: 25, hauteur: 4, correction: "neutre" },
    reason: "Voûte standard : Voronoï 25% + 4mm.",
    impact: "mineur",
  };
}

function suggestMedio(zone: NLZone, bilan: BilanClinique, ctx: SuggestionContext): ZoneSuggestion {
  if (ctx.activity === "diabetique") {
    return {
      zoneId: "medio",
      currentScore: zone.structure === "auxetique" ? 92 : 40,
      optimal: { structure: "auxetique", densite: 12, hauteur: 1, correction: "neutre", stimulation: true },
      reason: "⚡ Diabétique : Auxétique médio-pied = zone transition ultra-protégée contre les ulcères.",
      impact: "critique",
      revolutionary: true,
    };
  }

  return {
    zoneId: "medio",
    currentScore: 75,
    optimal: { structure: "voronoi", densite: 16, hauteur: 1, correction: "neutre" },
    reason: "Médio-pied standard : Voronoï léger.",
    impact: "mineur",
  };
}

function suggestAvant(zone: NLZone, bilan: BilanClinique, ctx: SuggestionContext): ZoneSuggestion {
  const isG = ctx.side === "gauche";
  const hvalgus = isG ? bilan.hallux_valgus_g : bilan.hallux_valgus_d;

  if (bilan.morton) {
    return {
      zoneId: "avant",
      currentScore: zone.structure === "hexagonale" && zone.densite <= 10 ? 85 : 40,
      optimal: { structure: "hexagonale", densite: 8, hauteur: 0, correction: "neutre" },
      reason: "Névrome Morton : hexagonale ultra-souple 8%. À combiner avec niche Morton.",
      impact: "critique",
    };
  }

  if (bilan.metatarsalgie) {
    return {
      zoneId: "avant",
      currentScore: zone.structure === "kagome" ? 88 : 50,
      optimal: { structure: "kagome", densite: 10, hauteur: 1, correction: "neutre" },
      reason: "⚡ Métatarsalgie : Kagome = répartition directionnelle du choc, décharge les têtes MT.",
      impact: "critique",
      revolutionary: true,
    };
  }

  if (hvalgus) {
    return {
      zoneId: "avant",
      currentScore: zone.densite <= 10 ? 80 : 40,
      optimal: { structure: "hexagonale", densite: 9, hauteur: 1, correction: "neutre", stimulation: true },
      reason: "Hallux valgus : décharge M1 + stimulation proprioceptive orteils.",
      impact: "important",
    };
  }

  if (ctx.activity === "running") {
    return {
      zoneId: "avant",
      currentScore: zone.structure === "octet_truss" ? 90 : 55,
      optimal: { structure: "octet_truss", densite: 18, hauteur: 2, correction: "neutre" },
      reason: "⚡ Running : Octet truss avant-pied = propulsion explosive, pas d'énergie perdue.",
      impact: "important",
      revolutionary: true,
    };
  }

  return {
    zoneId: "avant",
    currentScore: 75,
    optimal: { structure: "hexagonale", densite: 14, hauteur: 1, correction: "neutre" },
    reason: "Avant-pied standard : hexagonale 14%.",
    impact: "mineur",
  };
}

function suggestOrteils(zone: NLZone, bilan: BilanClinique, ctx: SuggestionContext): ZoneSuggestion {
  if (ctx.activity === "diabetique") {
    return {
      zoneId: "orteils",
      currentScore: zone.structure === "ouvert" && zone.densite <= 6 ? 90 : 40,
      optimal: { structure: "ouvert", densite: 5, hauteur: 0, correction: "neutre", stimulation: false },
      reason: "Diabétique : zone ultra-déchargée. Aucune pression sur les orteils sensibles.",
      impact: "critique",
    };
  }

  if (bilan.morton || bilan.metatarsalgie) {
    return {
      zoneId: "orteils",
      currentScore: zone.stimulation ? 80 : 50,
      optimal: { structure: "micro_gyroide", densite: 8, hauteur: 0, stimulation: true },
      reason: "Stimulation orteils = effet proprioceptif qui détourne la douleur MT.",
      impact: "important",
    };
  }

  return {
    zoneId: "orteils",
    currentScore: 75,
    optimal: { structure: "micro_gyroide", densite: 9, hauteur: 0, stimulation: false },
    reason: "Orteils standard : micro-gyroïde 9%.",
    impact: "mineur",
  };
}

// ════════════════════════════════════════════════════════════════
// FONCTION PRINCIPALE — génère toutes les suggestions
// ════════════════════════════════════════════════════════════════

export function generateSuggestions(
  config: NLConfig,
  bilan: BilanClinique,
  side: "gauche" | "droit",
  weight: number,
  activity: NLConfig["activite"] = "ville",
  age?: number
): ZoneSuggestion[] {
  const ctx: SuggestionContext = { side, weight, activity, age };
  const zones = config.zones;

  return [
    suggestTalon(zones.talon, bilan, ctx),
    suggestArrierePied(zones.arriere, bilan, ctx),
    suggestVoute(zones.voute, bilan, ctx),
    suggestMedio(zones.medio, bilan, ctx),
    suggestAvant(zones.avant, bilan, ctx),
    suggestOrteils(zones.orteils, bilan, ctx),
  ];
}

/**
 * Applique toutes les suggestions à une config existante.
 */
export function applyAllSuggestions(
  config: NLConfig,
  suggestions: ZoneSuggestion[]
): NLConfig {
  const newZones = { ...config.zones };
  for (const s of suggestions) {
    if (newZones[s.zoneId]) {
      newZones[s.zoneId] = { ...newZones[s.zoneId], ...s.optimal };
    }
  }
  return { ...config, zones: newZones };
}

/**
 * Score global de la config (moyenne pondérée).
 */
export function getGlobalScore(suggestions: ZoneSuggestion[]): number {
  const weights = { talon: 2, voute: 2.5, arriere: 1.5, medio: 1, avant: 1.5, orteils: 1 };
  let total = 0, sum = 0;
  for (const s of suggestions) {
    const w = weights[s.zoneId as keyof typeof weights] || 1;
    total += s.currentScore * w;
    sum += w;
  }
  return Math.round(total / sum);
}
