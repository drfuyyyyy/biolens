// ════════════════════════════════════════════════════════════════
// STORE v2 — State global enrichi
// Zones semelle + Inputs cliniques + Top sheet
// ════════════════════════════════════════════════════════════════

import { create } from "zustand";

export type LatticePattern = "gyroide" | "voronoi" | "hexagonale" | "ouvert" | "diamant" | "gradient";
export type Rigidite = "souple" | "medium" | "rigide";
export type ZoneId = "talon" | "arriere" | "voute" | "medio" | "avant" | "orteils";

export interface ZoneData {
  id: ZoneId;
  label: string;
  color: string;
  epaisseur: number;     // mm (relatif à la base)
  rigidite: Rigidite;
  pattern: LatticePattern;
  densite: number;       // 5-50 %
  // Gradient optionnel (densité qui varie sur la zone)
  gradient?: { start: number; end: number; direction: "mediale_laterale" | "ant_post" };
}

export interface ClinicalInput {
  // Morphologie
  typePied: "normal" | "plat" | "creux";
  hauteurVoute: number;      // 0-100 (score)
  // Alignement
  valgus: number;             // degrés (0-15, positif = valgus)
  varus: number;              // degrés (0-15)
  // Dynamique
  repartitionAvant: number;   // % de poids sur l'avant-pied (30-70)
  // Pathologies
  fasciitePlantaire: boolean;
  epineCalcaneenne: boolean;
  halluxValgus: boolean;
  metatarsalgie: boolean;
  morton: boolean;
  // Patient
  poids: number;              // kg
  pointure: number;           // EU
  activite: "ville" | "sport" | "travail" | "diabetique";
}

export interface TopSheetConfig {
  active: boolean;
  thickness: number;         // 1-3 mm
  material: "tpu80a" | "tpu87a" | "tpu95a";
}

// ── Defaults ────────────────────────────────────────────────
const defaultZones: Record<ZoneId, ZoneData> = {
  talon:   { id: "talon",   label: "Talon",        color: "#6366f1", epaisseur: 2, rigidite: "medium", pattern: "gyroide",    densite: 28 },
  arriere: { id: "arriere", label: "Arrière-pied", color: "#8b5cf6", epaisseur: 1, rigidite: "medium", pattern: "gyroide",    densite: 22 },
  voute:   { id: "voute",   label: "Voûte",        color: "#0ea5e9", epaisseur: 5, rigidite: "medium", pattern: "voronoi",    densite: 30 },
  medio:   { id: "medio",   label: "Médio-pied",   color: "#06b6d4", epaisseur: 1, rigidite: "souple", pattern: "voronoi",    densite: 16 },
  avant:   { id: "avant",   label: "Avant-pied",   color: "#f59e0b", epaisseur: 1, rigidite: "souple", pattern: "hexagonale", densite: 14 },
  orteils: { id: "orteils", label: "Orteils",      color: "#ef4444", epaisseur: 0, rigidite: "souple", pattern: "hexagonale", densite: 9 },
};

const defaultClinical: ClinicalInput = {
  typePied: "normal",
  hauteurVoute: 50,
  valgus: 0,
  varus: 0,
  repartitionAvant: 45,
  fasciitePlantaire: false,
  epineCalcaneenne: false,
  halluxValgus: false,
  metatarsalgie: false,
  morton: false,
  poids: 70,
  pointure: 42,
  activite: "ville",
};

const defaultTopSheet: TopSheetConfig = {
  active: true,
  thickness: 1.5,
  material: "tpu87a",
};

interface EditorState {
  zones: Record<ZoneId, ZoneData>;
  selectedZone: ZoneId | null;
  side: "gauche" | "droit";
  clinical: ClinicalInput;
  topSheet: TopSheetConfig;

  selectZone: (id: ZoneId | null) => void;
  updateZone: (id: ZoneId, patch: Partial<ZoneData>) => void;
  setSide: (side: "gauche" | "droit") => void;
  resetZones: () => void;
  applyZones: (zones: Record<ZoneId, Partial<ZoneData>>) => void;
  updateClinical: (patch: Partial<ClinicalInput>) => void;
  updateTopSheet: (patch: Partial<TopSheetConfig>) => void;
}

export const useEditorStore = create<EditorState>((set) => ({
  zones: defaultZones,
  selectedZone: null,
  side: "gauche",
  clinical: defaultClinical,
  topSheet: defaultTopSheet,

  selectZone: (id) => set({ selectedZone: id }),

  updateZone: (id, patch) => set((state) => ({
    zones: { ...state.zones, [id]: { ...state.zones[id], ...patch } },
  })),

  setSide: (side) => set({ side }),

  resetZones: () => set({ zones: defaultZones }),

  applyZones: (newZones) => set((state) => {
    const merged = { ...state.zones };
    (Object.keys(newZones) as ZoneId[]).forEach((id) => {
      if (merged[id] && newZones[id]) {
        merged[id] = { ...merged[id], ...newZones[id]! };
      }
    });
    return { zones: merged };
  }),

  updateClinical: (patch) => set((state) => ({
    clinical: { ...state.clinical, ...patch },
  })),

  updateTopSheet: (patch) => set((state) => ({
    topSheet: { ...state.topSheet, ...patch },
  })),
}));

export const useSelectedZone = () =>
  useEditorStore((s) => (s.selectedZone ? s.zones[s.selectedZone] : null));
