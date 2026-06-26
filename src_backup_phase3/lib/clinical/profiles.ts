// ════════════════════════════════════════════════════════════════
// PROFILS PATIENTS — Presets simples et efficaces
// 1 profil = 1 configuration complète pré-réglée pour toutes les zones
// ════════════════════════════════════════════════════════════════

import { NLConfig, NLZone } from "../types";

export interface PatientProfile {
  id: string;
  label: string;
  emoji: string;
  color: string;
  shortDesc: string;
  // Pour chaque zone, la config optimale
  zones: Record<string, Partial<NLZone>>;
  topSheet: { active: boolean; thickness: number; material: "tpu87a" | "tpu80a" | "tpu95a" };
}

export const PATIENT_PROFILES: PatientProfile[] = [
  {
    id: "marche_normale",
    label: "Marche normale",
    emoji: "🚶",
    color: "#10b981",
    shortDesc: "Usage quotidien, pas de pathologie particulière",
    zones: {
      talon:   { structure: "gyroide", densite: 28, hauteur: 2, correction: "neutre", stimulation: false },
      arriere: { structure: "gyroide", densite: 22, hauteur: 1, correction: "neutre", stimulation: false },
      voute:   { structure: "voronoi", densite: 25, hauteur: 4, correction: "neutre", stimulation: false },
      medio:   { structure: "voronoi", densite: 16, hauteur: 1, correction: "neutre", stimulation: false },
      avant:   { structure: "hexagonale", densite: 14, hauteur: 1, correction: "neutre", stimulation: false },
      orteils: { structure: "micro_gyroide", densite: 9, hauteur: 0, correction: "neutre", stimulation: false },
    },
    topSheet: { active: true, thickness: 1.5, material: "tpu87a" },
  },
  {
    id: "pied_plat",
    label: "Pied plat / Valgus",
    emoji: "🦶",
    color: "#0ea5e9",
    shortDesc: "Effondrement arche, hyperpronation, valgus calcanéen",
    zones: {
      talon:   { structure: "gyroide", densite: 32, hauteur: 3, correction: "supination", stimulation: false },
      arriere: { structure: "gyroide", densite: 28, hauteur: 2, correction: "supination", stimulation: false },
      voute:   { structure: "voronoi", densite: 35, hauteur: 7, correction: "supination", stimulation: true },
      medio:   { structure: "voronoi", densite: 22, hauteur: 2, correction: "supination", stimulation: false },
      avant:   { structure: "hexagonale", densite: 14, hauteur: 1, correction: "neutre", stimulation: false },
      orteils: { structure: "micro_gyroide", densite: 9, hauteur: 0, correction: "neutre", stimulation: true },
    },
    topSheet: { active: true, thickness: 2, material: "tpu87a" },
  },
  {
    id: "pied_creux",
    label: "Pied creux / Varus",
    emoji: "👣",
    color: "#f59e0b",
    shortDesc: "Arche trop haute, varus, avant-pied creux",
    zones: {
      talon:   { structure: "gyroide", densite: 30, hauteur: 3, correction: "pronation", stimulation: false },
      arriere: { structure: "gyroide", densite: 24, hauteur: 2, correction: "pronation", stimulation: false },
      voute:   { structure: "random_foam", densite: 15, hauteur: 2, correction: "neutre", stimulation: false },
      medio:   { structure: "voronoi", densite: 14, hauteur: 1, correction: "neutre", stimulation: false },
      avant:   { structure: "hexagonale", densite: 10, hauteur: 1, correction: "neutre", stimulation: false },
      orteils: { structure: "micro_gyroide", densite: 9, hauteur: 0, correction: "neutre", stimulation: false },
    },
    topSheet: { active: true, thickness: 2, material: "tpu87a" },
  },
  {
    id: "fasciite",
    label: "Fasciite / Épine",
    emoji: "🔥",
    color: "#ef4444",
    shortDesc: "Fasciite plantaire, épine calcanéenne, douleur talon",
    zones: {
      talon:   { structure: "ouvert", densite: 10, hauteur: 0, correction: "neutre", stimulation: false },
      arriere: { structure: "gyroide", densite: 22, hauteur: 1, correction: "neutre", stimulation: true },
      voute:   { structure: "schwarz_p", densite: 28, hauteur: 5, correction: "neutre", stimulation: true },
      medio:   { structure: "voronoi", densite: 18, hauteur: 1, correction: "neutre", stimulation: false },
      avant:   { structure: "hexagonale", densite: 12, hauteur: 1, correction: "neutre", stimulation: false },
      orteils: { structure: "micro_gyroide", densite: 8, hauteur: 0, correction: "neutre", stimulation: true },
    },
    topSheet: { active: true, thickness: 2, material: "tpu80a" },
  },
  {
    id: "sport",
    label: "Sport / Course",
    emoji: "🏃",
    color: "#8b5cf6",
    shortDesc: "Running, sport intensif, besoin de retour d'énergie",
    zones: {
      talon:   { structure: "octet_truss", densite: 35, hauteur: 3, correction: "neutre", stimulation: false },
      arriere: { structure: "diamant", densite: 28, hauteur: 2, correction: "neutre", stimulation: false },
      voute:   { structure: "spirale", densite: 28, hauteur: 4, correction: "neutre", stimulation: false },
      medio:   { structure: "hexagonale", densite: 20, hauteur: 1, correction: "neutre", stimulation: false },
      avant:   { structure: "octet_truss", densite: 18, hauteur: 2, correction: "neutre", stimulation: false },
      orteils: { structure: "micro_gyroide", densite: 12, hauteur: 1, correction: "neutre", stimulation: true },
    },
    topSheet: { active: true, thickness: 1, material: "tpu95a" },
  },
  {
    id: "diabetique",
    label: "Diabétique / Ulcère",
    emoji: "⚠",
    color: "#eab308",
    shortDesc: "Neuropathie, risque d'ulcère, protection maximale",
    zones: {
      talon:   { structure: "auxetique", densite: 20, hauteur: 2, correction: "neutre", stimulation: true },
      arriere: { structure: "ouvert", densite: 10, hauteur: 1, correction: "neutre", stimulation: true },
      voute:   { structure: "voronoi", densite: 25, hauteur: 4, correction: "neutre", stimulation: true },
      medio:   { structure: "auxetique", densite: 12, hauteur: 1, correction: "neutre", stimulation: true },
      avant:   { structure: "ouvert", densite: 6, hauteur: 0, correction: "neutre", stimulation: true },
      orteils: { structure: "ouvert", densite: 5, hauteur: 0, correction: "neutre", stimulation: false },
    },
    topSheet: { active: true, thickness: 3, material: "tpu80a" },
  },
  {
    id: "hallux",
    label: "Hallux valgus",
    emoji: "👶",
    color: "#94a3b8",
    shortDesc: "Hallux valgus, bunion, douleur 1er rayon",
    zones: {
      talon:   { structure: "gyroide", densite: 28, hauteur: 2, correction: "neutre", stimulation: false },
      arriere: { structure: "gyroide", densite: 22, hauteur: 1, correction: "neutre", stimulation: false },
      voute:   { structure: "voronoi", densite: 25, hauteur: 4, correction: "neutre", stimulation: false },
      medio:   { structure: "voronoi", densite: 16, hauteur: 1, correction: "neutre", stimulation: false },
      avant:   { structure: "hexagonale", densite: 8, hauteur: 0, correction: "neutre", stimulation: true },
      orteils: { structure: "ouvert", densite: 5, hauteur: 0, correction: "neutre", stimulation: true },
    },
    topSheet: { active: true, thickness: 2, material: "tpu87a" },
  },
  {
    id: "morton",
    label: "Métatarsalgie / Morton",
    emoji: "⚡",
    color: "#06b6d4",
    shortDesc: "Névrome Morton, métatarsalgie, pression avant-pied",
    zones: {
      talon:   { structure: "gyroide", densite: 28, hauteur: 2, correction: "neutre", stimulation: false },
      arriere: { structure: "gyroide", densite: 20, hauteur: 1, correction: "neutre", stimulation: false },
      voute:   { structure: "voronoi", densite: 25, hauteur: 4, correction: "neutre", stimulation: false },
      medio:   { structure: "voronoi", densite: 16, hauteur: 1, correction: "neutre", stimulation: false },
      avant:   { structure: "kagome", densite: 10, hauteur: 1, correction: "neutre", stimulation: false },
      orteils: { structure: "ouvert", densite: 6, hauteur: 0, correction: "neutre", stimulation: true },
    },
    topSheet: { active: true, thickness: 2, material: "tpu87a" },
  },
];

/**
 * Applique un profil complet (toutes les zones + top sheet).
 */
export function applyProfile(
  profile: PatientProfile,
  config: NLConfig
): NLConfig {
  const newZones = { ...config.zones };
  Object.entries(profile.zones).forEach(([id, patch]) => {
    if (newZones[id]) {
      newZones[id] = { ...newZones[id], ...patch } as NLZone;
    }
  });
  return { ...config, zones: newZones };
}
