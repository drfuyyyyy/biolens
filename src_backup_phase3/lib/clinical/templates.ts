// ════════════════════════════════════════════════════════════════
// TEMPLATES CLINIQUES — 8 pathologies prédéfinies
// 1 clic → configuration complète prête pour impression
// ════════════════════════════════════════════════════════════════

import { ClinicalTemplate, NLConfig, ConfectionParams, BilanClinique, NLZone } from "../types";

export const CLINICAL_TEMPLATES: ClinicalTemplate[] = [
  {
    id: "pied_plat", label: "Pied plat", emoji: "🔵", color: "#0ea5e9",
    shortDesc: "Effondrement arche médiale",
    indication: "Pied plat grade 1-3, effondrement plantaire, hyperpronation",
    zones: {
      talon:   { structure: "gyroide", densite: 30, hauteur: 2, correction: "supination" },
      arriere: { structure: "gyroide", densite: 22, hauteur: 2, correction: "supination" },
      voute:   { structure: "voronoi", densite: 35, hauteur: 7, correction: "supination", stimulation: true },
      medio:   { structure: "voronoi", densite: 22, hauteur: 2, correction: "supination" },
      avant:   { structure: "hexagonale", densite: 14, hauteur: 1, correction: "neutre" },
      orteils: { structure: "micro_gyroide", densite: 9, hauteur: 0, stimulation: true },
    },
    confectionPatch: {
      sdvM: { active: true, hauteur: 7, rigidite: "rigide", angle: 0, longueur: 0, largeur: 0 },
      sdvA: { active: true, hauteur: 4, rigidite: "neutre", angle: 0, longueur: 0, largeur: 0 },
      csp:  { active: true, angle: 4, hauteur: 3, rigidite: "neutre", longueur: 0, largeur: 0 },
    },
    bilanPreset: { pied_plat_g: 2, pied_plat_d: 2, effondrement_plantaire: true, valgus_g: 5, valgus_d: 5 },
  },
  {
    id: "valgus", label: "Valgus calcanéen", emoji: "🟣", color: "#8b5cf6",
    shortDesc: "Correction biomécanique",
    indication: "Valgus calcanéen >4°, hyperpronation, genu valgum",
    zones: {
      talon:   { structure: "gyroide", densite: 35, hauteur: 3, correction: "supination" },
      arriere: { structure: "gyroide", densite: 28, hauteur: 2, correction: "supination" },
      voute:   { structure: "voronoi", densite: 28, hauteur: 5, correction: "supination" },
      medio:   { structure: "voronoi", densite: 18, hauteur: 1, correction: "neutre" },
      avant:   { structure: "hexagonale", densite: 14, hauteur: 1, correction: "neutre" },
      orteils: { structure: "micro_gyroide", densite: 9, hauteur: 0 },
    },
    confectionPatch: {
      csp:  { active: true, angle: 6, hauteur: 4, rigidite: "rigide", longueur: 0, largeur: 0 },
      sdvM: { active: true, hauteur: 5, rigidite: "neutre", angle: 0, longueur: 0, largeur: 0 },
      hemicouleInterne: { active: true, hauteur: 4, rigidite: "rigide", angle: 0, longueur: 0, largeur: 0 },
    },
    bilanPreset: { valgus_g: 7, valgus_d: 7, genu_valgum: true },
  },
  {
    id: "epine", label: "Épine calcanéenne", emoji: "🔴", color: "#ef4444",
    shortDesc: "Décharge totale calcanéum",
    indication: "Épine calcanéenne, fasciite sévère, enthésopathie",
    zones: {
      talon:   { structure: "ouvert", densite: 8, hauteur: 0, correction: "neutre" },
      arriere: { structure: "gyroide", densite: 20, hauteur: 1, correction: "neutre", stimulation: true },
      voute:   { structure: "voronoi", densite: 25, hauteur: 4, correction: "neutre", stimulation: true },
      medio:   { structure: "voronoi", densite: 18, hauteur: 1, correction: "neutre" },
      avant:   { structure: "hexagonale", densite: 14, hauteur: 1, correction: "neutre" },
      orteils: { structure: "micro_gyroide", densite: 9, hauteur: 0 },
    },
    confectionPatch: {
      talonnette: { active: true, type: "anneau", hauteur: 0, angle: 0, base: 0, evidement: 1.5 },
      sdvA: { active: true, hauteur: 5, rigidite: "neutre", angle: 0, longueur: 0, largeur: 0 },
    },
    bilanPreset: { epine_g: true, epine_d: true, fascite_g: true, fascite_d: true },
  },
  {
    id: "fasciite", label: "Fasciite plantaire", emoji: "🟠", color: "#f97316",
    shortDesc: "Soutien arc + décharge",
    indication: "Fasciite plantaire chronique, douleur réveil matinal",
    zones: {
      talon:   { structure: "gyroide", densite: 35, hauteur: 2, correction: "neutre", stimulation: true },
      arriere: { structure: "gyroide", densite: 28, hauteur: 2, correction: "neutre", stimulation: true },
      voute:   { structure: "voronoi", densite: 30, hauteur: 5, correction: "neutre", stimulation: true },
      medio:   { structure: "voronoi", densite: 20, hauteur: 1, correction: "neutre" },
      avant:   { structure: "hexagonale", densite: 10, hauteur: 1, correction: "neutre" },
      orteils: { structure: "micro_gyroide", densite: 8, hauteur: 0, stimulation: true },
    },
    confectionPatch: {
      sdvM: { active: true, hauteur: 6, rigidite: "neutre", angle: 0, longueur: 0, largeur: 0 },
      sdvA: { active: true, hauteur: 4, rigidite: "neutre", angle: 0, longueur: 0, largeur: 0 },
      talonnette: { active: true, type: "amortissante", hauteur: 2, angle: 0, base: 0, evidement: 1 },
    },
    bilanPreset: { fascite_g: true, fascite_d: true, effondrement_plantaire: true },
  },
  {
    id: "diabetique", label: "Diabétique", emoji: "🟡", color: "#eab308",
    shortDesc: "Zéro pression, protection max",
    indication: "Diabète, neuropathie, risque ulcère, pied de Charcot",
    zones: {
      talon:   { structure: "gyroide", densite: 22, hauteur: 2, correction: "neutre", stimulation: true },
      arriere: { structure: "ouvert", densite: 10, hauteur: 1, correction: "neutre", stimulation: true },
      voute:   { structure: "voronoi", densite: 28, hauteur: 5, correction: "neutre", stimulation: true },
      medio:   { structure: "micro_gyroide", densite: 10, hauteur: 1, correction: "neutre", stimulation: true },
      avant:   { structure: "ouvert", densite: 6, hauteur: 0, correction: "neutre", stimulation: true },
      orteils: { structure: "ouvert", densite: 5, hauteur: 0, correction: "neutre", stimulation: true },
    },
    confectionPatch: {
      microPerforations: true,
      peloteMeta: { active: true, hauteur: 3, rigidite: "souple", angle: 0, longueur: 0, largeur: 0 },
    },
    bilanPreset: {},
  },
  {
    id: "sport", label: "Sport / Running", emoji: "🟢", color: "#10b981",
    shortDesc: "Performance & retour énergie",
    indication: "Running, sport intensif, propulsion, prévention blessures",
    zones: {
      talon:   { structure: "gyroide", densite: 35, hauteur: 3, correction: "neutre" },
      arriere: { structure: "gyroide", densite: 28, hauteur: 2, correction: "neutre" },
      voute:   { structure: "voronoi", densite: 25, hauteur: 3, correction: "neutre" },
      medio:   { structure: "hexagonale", densite: 20, hauteur: 1, correction: "neutre" },
      avant:   { structure: "hexagonale", densite: 18, hauteur: 2, correction: "neutre" },
      orteils: { structure: "micro_gyroide", densite: 12, hauteur: 1, stimulation: true },
    },
    confectionPatch: {
      barreRetroMeta: { active: true, hauteur: 4, rigidite: "rigide", angle: 0, longueur: 0, largeur: 0 },
      sdvA: { active: true, hauteur: 3, rigidite: "rigide", angle: 0, longueur: 0, largeur: 0 },
      talonnette: { active: true, type: "amortissante", hauteur: 3, angle: 0, base: 0, evidement: 0.5 },
    },
    bilanPreset: {},
  },
  {
    id: "hallux", label: "Hallux valgus", emoji: "⚪", color: "#94a3b8",
    shortDesc: "Décharge M1 + correction",
    indication: "Hallux valgus, bunion, douleur 1er rayon",
    zones: {
      talon:   { structure: "gyroide", densite: 28, hauteur: 2, correction: "neutre" },
      arriere: { structure: "gyroide", densite: 22, hauteur: 1, correction: "neutre" },
      voute:   { structure: "voronoi", densite: 22, hauteur: 3, correction: "neutre" },
      medio:   { structure: "voronoi", densite: 16, hauteur: 1, correction: "neutre" },
      avant:   { structure: "hexagonale", densite: 8, hauteur: 0, correction: "neutre" },
      orteils: { structure: "ouvert", densite: 5, hauteur: 0, stimulation: true },
    },
    confectionPatch: {
      coinPayr: { active: true, hauteur: 3, rigidite: "neutre", angle: 0, longueur: 0, largeur: 0 },
      sdvA: { active: true, hauteur: 3, rigidite: "neutre", angle: 0, longueur: 0, largeur: 0 },
    },
    bilanPreset: { hallux_valgus_g: true, hallux_valgus_d: true },
  },
  {
    id: "morton", label: "Névrome de Morton", emoji: "🔷", color: "#06b6d4",
    shortDesc: "Décharge espace interdigital",
    indication: "Névrome de Morton, métatarsalgie, douleur irradiante orteils",
    zones: {
      talon:   { structure: "gyroide", densite: 28, hauteur: 2, correction: "neutre" },
      arriere: { structure: "gyroide", densite: 20, hauteur: 1, correction: "neutre" },
      voute:   { structure: "voronoi", densite: 22, hauteur: 3, correction: "neutre" },
      medio:   { structure: "voronoi", densite: 16, hauteur: 1, correction: "neutre" },
      avant:   { structure: "hexagonale", densite: 8, hauteur: 0, correction: "neutre" },
      orteils: { structure: "ouvert", densite: 6, hauteur: 0, stimulation: false },
    },
    confectionPatch: {
      nicheMorton: { active: true, espace: 3, profondeur: 3 },
      barreRetroMeta: { active: true, hauteur: 4, rigidite: "neutre", angle: 0, longueur: 0, largeur: 0 },
      peloteMeta: { active: true, hauteur: 3, rigidite: "souple", angle: 0, longueur: 0, largeur: 0 },
    },
    bilanPreset: { morton: true, morton_espace: 3, metatarsalgie: true },
  },
];

/**
 * Applique un template à la config/confection/bilan courants.
 */
export function applyTemplate(
  tpl: ClinicalTemplate,
  baseConfig: NLConfig,
  baseConf: ConfectionParams,
  baseBilan: BilanClinique
): { config: NLConfig; conf: ConfectionParams; bilan: BilanClinique } {
  const newZones = { ...baseConfig.zones };
  Object.entries(tpl.zones).forEach(([id, patch]) => {
    if (newZones[id]) {
      newZones[id] = { ...newZones[id], ...patch } as NLZone;
    }
  });
  return {
    config: { ...baseConfig, zones: newZones },
    conf: { ...baseConf, ...tpl.confectionPatch } as ConfectionParams,
    bilan: { ...baseBilan, ...tpl.bilanPreset },
  };
}
