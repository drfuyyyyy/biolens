// ════════════════════════════════════════════════════════════════
// MOTEUR CLINIQUE — Transforme les inputs cliniques en config zones
//
// Règles basées sur la biomécanique podologique :
//   - Effondrement voûte → gradient médial dense
//   - Valgus → correction latérale talon
//   - Fasciite → décharge talon + soutien voûte
//   - Métatarsalgie → décharge avant-pied
//   - etc.
// ════════════════════════════════════════════════════════════════

import { ZoneId, ZoneData, ClinicalInput, LatticePattern, Rigidite, TopSheetConfig } from "../store/editorStore";

export interface ClinicalAnalysis {
  diagnostics: string[];      // Liste des pathologies détectées
  zones: Record<ZoneId, Partial<ZoneData>>;
  topSheet: TopSheetConfig;
  recommandations: string[];  // Conseils cliniques
}

// ── Fonction principale ──────────────────────────────────────
export function analyzeAndGenerate(input: ClinicalInput): ClinicalAnalysis {
  const diagnostics: string[] = [];
  const recommandations: string[] = [];

  // Config zones de départ (neutre)
  const zones: Record<ZoneId, Partial<ZoneData>> = {
    talon:   { epaisseur: 2, rigidite: "medium", pattern: "gyroide",    densite: 28 },
    arriere: { epaisseur: 1, rigidite: "medium", pattern: "gyroide",    densite: 22 },
    voute:   { epaisseur: 4, rigidite: "medium", pattern: "voronoi",    densite: 25 },
    medio:   { epaisseur: 1, rigidite: "souple", pattern: "voronoi",    densite: 16 },
    avant:   { epaisseur: 1, rigidite: "souple", pattern: "hexagonale", densite: 14 },
    orteils: { epaisseur: 0, rigidite: "souple", pattern: "hexagonale", densite: 9 },
  };

  let topSheetThickness = 1.5;
  let topSheetMaterial: TopSheetConfig["material"] = "tpu87a";

  // ══ RÈGLE 1 — Type de pied ══════════════════════════════════
  if (input.typePied === "plat" || input.hauteurVoute < 35) {
    diagnostics.push("🔵 Pied plat / Effondrement voûte plantaire");
    recommandations.push(
      "Soutien actif de la voûte plantaire avec gradient de densité " +
      "(dense côté médial → souple côté latéral)"
    );
    // Voûte : lattice dense avec gradient médial-latéral
    zones.voute = {
      epaisseur: 6,
      rigidite: "rigide",
      pattern: "gradient",
      densite: 35,
      gradient: { start: 40, end: 20, direction: "mediale_laterale" },
    };
    // Arrière-pied renforcé pour stabilisation
    zones.arriere = { epaisseur: 2, rigidite: "medium", pattern: "gyroide", densite: 28 };
    // Médio-pied avec support
    zones.medio = { epaisseur: 2, rigidite: "medium", pattern: "voronoi", densite: 22 };
  } else if (input.typePied === "creux" || input.hauteurVoute > 75) {
    diagnostics.push("🟠 Pied creux / Arche hypertrophique");
    recommandations.push(
      "Remplissage doux de la voûte sans surélévation. " +
      "Décharge répartie sur toute la surface."
    );
    zones.voute = { epaisseur: 2, rigidite: "souple", pattern: "voronoi", densite: 14 };
    zones.avant = { epaisseur: 1, rigidite: "souple", pattern: "voronoi", densite: 10 };
    zones.talon = { epaisseur: 3, rigidite: "medium", pattern: "gyroide", densite: 30 };
  }

  // ══ RÈGLE 2 — Valgus (pied qui bascule vers l'intérieur) ════
  if (input.valgus >= 3) {
    diagnostics.push(`🟣 Valgus ${input.valgus}° — Correction biomécanique`);
    recommandations.push(
      `Talon externe renforcé en hexagonal (rigide) pour recréer l'axe vertical. ` +
      `Talon interne souple pour compenser.`
    );
    // Talon avec asymétrie : extérieur rigide, intérieur souple
    zones.talon = {
      epaisseur: Math.max(2, Math.round(input.valgus * 0.4 + 1)),
      rigidite: "rigide",
      pattern: "hexagonale",
      densite: 35 + input.valgus,
    };
    zones.arriere = {
      epaisseur: 2,
      rigidite: "medium",
      pattern: "hexagonale",
      densite: 28,
    };
  }

  // ══ RÈGLE 3 — Varus ═════════════════════════════════════════
  if (input.varus >= 3) {
    diagnostics.push(`🟣 Varus ${input.varus}° — Correction biomécanique`);
    recommandations.push(
      `Talon interne renforcé pour compenser la supination excessive.`
    );
    zones.talon = {
      epaisseur: Math.max(2, Math.round(input.varus * 0.4 + 1)),
      rigidite: "rigide",
      pattern: "hexagonale",
      densite: 32,
    };
  }

  // ══ RÈGLE 4 — Fasciite plantaire ═══════════════════════════
  if (input.fasciitePlantaire) {
    diagnostics.push("🔥 Fasciite plantaire");
    recommandations.push(
      "Décharge progressive du talon + soutien actif de l'arche. " +
      "TPU souple recommandé pour le top sheet."
    );
    zones.talon = { epaisseur: 1, rigidite: "souple", pattern: "voronoi", densite: 15 };
    zones.voute = {
      epaisseur: 5,
      rigidite: "medium",
      pattern: "gradient",
      densite: 28,
      gradient: { start: 35, end: 18, direction: "mediale_laterale" },
    };
    topSheetMaterial = "tpu80a";  // plus souple
    topSheetThickness = 2;
  }

  // ══ RÈGLE 5 — Épine calcanéenne ═══════════════════════════
  if (input.epineCalcaneenne) {
    diagnostics.push("🔴 Épine calcanéenne — Décharge totale talon");
    recommandations.push(
      "Lattice ouvert sous le point douloureux. " +
      "Pas de rigidité ponctuelle sous l'épine."
    );
    zones.talon = { epaisseur: 0, rigidite: "souple", pattern: "ouvert", densite: 10 };
    zones.arriere = { epaisseur: 2, rigidite: "souple", pattern: "voronoi", densite: 20 };
  }

  // ══ RÈGLE 6 — Hallux valgus ═══════════════════════════════
  if (input.halluxValgus) {
    diagnostics.push("⚪ Hallux valgus — Décharge M1");
    recommandations.push(
      "Décharge sous la tête du 1er métatarsien. " +
      "Orteils libres de toute pression."
    );
    zones.avant = { epaisseur: 0, rigidite: "souple", pattern: "ouvert", densite: 8 };
    zones.orteils = { epaisseur: 0, rigidite: "souple", pattern: "ouvert", densite: 5 };
  }

  // ══ RÈGLE 7 — Métatarsalgie ═══════════════════════════════
  if (input.metatarsalgie) {
    diagnostics.push("🟡 Métatarsalgie — Décharge avant-pied");
    recommandations.push(
      "Voronoï souple sous les têtes métatarsiennes pour absorption dynamique."
    );
    zones.avant = { epaisseur: 1, rigidite: "souple", pattern: "voronoi", densite: 10 };
    zones.medio = { epaisseur: 2, rigidite: "medium", pattern: "voronoi", densite: 20 };
  }

  // ══ RÈGLE 8 — Névrome de Morton ═══════════════════════════
  if (input.morton) {
    diagnostics.push("⚡ Névrome de Morton — Décharge interdigitale");
    recommandations.push(
      "Décharge ciblée en avant-pied avec barre rétro-capitale souple."
    );
    zones.avant = { epaisseur: 1, rigidite: "souple", pattern: "voronoi", densite: 10 };
    zones.orteils = { epaisseur: 0, rigidite: "souple", pattern: "ouvert", densite: 6 };
  }

  // ══ RÈGLE 9 — Répartition de pression ═════════════════════
  if (input.repartitionAvant > 55) {
    diagnostics.push(`📊 Appui antérieur excessif (${input.repartitionAvant}%)`);
    recommandations.push(
      "Décharge avant-pied + reculer le centre de pression vers l'arrière."
    );
    zones.avant = { ...zones.avant, densite: Math.max(8, (zones.avant.densite || 14) - 4) };
    zones.medio = { ...zones.medio, pattern: "gradient", densite: 22 };
  } else if (input.repartitionAvant < 40) {
    diagnostics.push(`📊 Appui postérieur excessif (${input.repartitionAvant}%)`);
    recommandations.push(
      "Amorti talon renforcé + redistribution vers l'avant."
    );
    zones.talon = { ...zones.talon, densite: Math.max(20, (zones.talon.densite || 28) + 5) };
  }

  // ══ RÈGLE 10 — Activité ═══════════════════════════════════
  if (input.activite === "sport") {
    diagnostics.push("🏃 Profil sport — Retour d'énergie");
    recommandations.push(
      "Lattice hexagonal dense pour rebond + talon amortissant."
    );
    zones.talon = { ...zones.talon, pattern: "hexagonale", densite: 35 };
    zones.avant = { ...zones.avant, pattern: "hexagonale", densite: 18 };
    topSheetThickness = 1;  // fin pour réactivité
  } else if (input.activite === "diabetique") {
    diagnostics.push("⚠ Profil diabétique — Protection maximale");
    recommandations.push(
      "Décharge totale + top sheet épais en TPU ultra-souple. " +
      "Prévention ulcère prioritaire."
    );
    zones.talon = { ...zones.talon, rigidite: "souple", densite: 18 };
    zones.avant = { epaisseur: 0, rigidite: "souple", pattern: "ouvert", densite: 6 };
    zones.orteils = { epaisseur: 0, rigidite: "souple", pattern: "ouvert", densite: 5 };
    topSheetMaterial = "tpu80a";
    topSheetThickness = 3;
  }

  // ══ RÈGLE 11 — Poids élevé ═══════════════════════════════
  if (input.poids > 90) {
    diagnostics.push(`⚖ Poids ${input.poids}kg — Densification structurelle`);
    recommandations.push(
      "Densités augmentées pour éviter l'écrasement du lattice."
    );
    const factor = 1 + (input.poids - 90) * 0.015;
    (Object.keys(zones) as ZoneId[]).forEach((id) => {
      if (zones[id].densite) {
        zones[id].densite = Math.min(45, Math.round(zones[id].densite! * factor));
      }
    });
  }

  // Si rien détecté
  if (diagnostics.length === 0) {
    diagnostics.push("✓ Profil normal — Configuration standard");
    recommandations.push(
      "Lattice équilibré pour marche quotidienne sans pathologie spécifique."
    );
  }

  return {
    diagnostics,
    zones,
    topSheet: {
      active: true,
      thickness: topSheetThickness,
      material: topSheetMaterial,
    },
    recommandations,
  };
}
