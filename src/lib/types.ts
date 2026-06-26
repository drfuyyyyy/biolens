// ════════════════════════════════════════════════════════════════
// TYPES CENTRAUX — Source unique de vérité pour BioLens NeuroLattice
// ════════════════════════════════════════════════════════════════

// ── STRUCTURES LATTICE (13 au total) ──────────────────────────
export type LatticeType =
  // Structures originales
  | "gyroide"
  | "voronoi"
  | "hexagonale"
  | "micro_gyroide"
  | "ouvert"
  | "diamant"
  | "spirale"
  // Nouvelles structures v11
  | "auxetique"       // s'épaissit sous compression
  | "octet_truss"     // ratio résistance/poids aérospatial
  | "biomimetic"      // trabéculaire, comme l'os humain
  | "schwarz_p"       // TPMS surface minimale
  | "kagome"          // amortissement directionnel
  | "random_foam";    // mousse organique aléatoire

export type CorrectionType = "neutre" | "supination" | "pronation";
export type RigiditeType = "souple" | "neutre" | "rigide";
export type TalonnetteType = "flex-petite" | "flex-grande" | "rigide" | "amortissante" | "anneau";
export type MateriauType = "tpu95a" | "tpu87a" | "tpu80a" | "pa11" | "eva" | "peba";

// ── Zone clinique (6 zones standard) ──────────────────────────
export interface NLZone {
  id: string;
  label: string;
  structure: LatticeType;
  densite: number;        // 0-100 %
  hauteur: number;        // surépaisseur mm
  stimulation: boolean;   // micro-reliefs proprioceptifs
  correction: CorrectionType;
  color: string;
  normX: number;          // 0-1 (position relative X dans le pied)
  normY: number;
  normW: number;          // largeur normalisée
  normH: number;
  descClinique: string;
}

export interface NLConfig {
  poids: number;          // kg
  activite: "ville" | "sport" | "running" | "travail" | "diabetique";
  pointure: number;       // EU
  longueur: number;       // mm
  largeur: number;        // mm
  epaisseur: number;      // mm — épaisseur de base
  zones: Record<string, NLZone>;
  // NOUVEAU v14 : Top sheet (couche de protection amovible imprimée par-dessus)
  topSheet?: {
    active: boolean;
    thickness: number;   // 0.5 à 3mm
    material: MateriauType;
  };
}

// ── Bilan clinique ────────────────────────────────────────────
export interface BilanClinique {
  valgus_g: number;
  valgus_d: number;
  varus_g: number;
  varus_d: number;
  instabilite_arriere: boolean;
  pied_plat_g: 0 | 1 | 2 | 3;
  pied_plat_d: 0 | 1 | 2 | 3;
  pied_creux_g: boolean;
  pied_creux_d: boolean;
  effondrement_plantaire: boolean;
  avp_plat: boolean;
  avp_creux: boolean;
  fascite_g: boolean;
  fascite_d: boolean;
  epine_g: boolean;
  epine_d: boolean;
  morton: boolean;
  morton_espace: 2 | 3 | 4;
  metatarsalgie: boolean;
  hallux_valgus_g: boolean;
  hallux_valgus_d: boolean;
  ilmi_mm: number;
  ilmi_cote: "gauche" | "droit" | "aucun";
  genu_valgum: boolean;
  genu_varum: boolean;
}

// ── Élément de confection ─────────────────────────────────────
export interface ConfElement {
  active: boolean;
  hauteur: number;        // mm
  angle?: number;         // degrés
  longueur?: number;      // -1 à +1 relatif
  rigidite?: RigiditeType;
  largeur?: number;
}

// ── Décharge sélective localisée ──────────────────────────────
export interface DechargeSelective {
  id: string;
  x: number;              // 0-1 normalisé
  y: number;              // 0-1 normalisé
  rayon: number;          // mm
  profondeur: number;     // mm
}

// ── Paramètres de confection complets (49 éléments) ───────────
export interface ConfectionParams {
  // Matériau
  materiau: MateriauType;
  shore: number;

  // Soutiens de voûte
  sdvM: ConfElement;
  sdvA: ConfElement;
  sdvL: ConfElement;
  scaphoide: ConfElement;

  // Coins & Corrections
  csp: ConfElement;
  cpp: ConfElement;
  cap: ConfElement;
  ctp: ConfElement;
  basculeLelievre: ConfElement;
  basculeThomas: ConfElement;         // NOUVEAU

  // Métatarses
  barreRetroMeta: ConfElement;
  peloteMeta: ConfElement;
  nicheMorton: { active: boolean; espace: 2 | 3 | 4; profondeur: number };
  barreMorton: ConfElement;
  pincementRetroCapital: ConfElement; // NOUVEAU
  creteSousPhalangienne: ConfElement; // NOUVEAU
  sousCapitaux: {
    m1: ConfElement;
    m2: ConfElement;
    m3: ConfElement;
    m4: ConfElement;
    m5: ConfElement;
  };

  // Talon
  talonnette: {
    active: boolean;
    type: TalonnetteType;
    hauteur: number;
    angle: number;
    base: number;
    evidement: number;
  };
  coupoleTalon: ConfElement;          // NOUVEAU — cup paramétrable
  hemicouleInterne: ConfElement;
  hemicouleExterne: ConfElement;

  // Anatomiques
  apophyseScaphoide: ConfElement;     // NOUVEAU

  // Torsions biomécaniques
  torsionAvantPied: number;
  torsionLisfranc: number;
  torsionChopart: number;
  rotationCalcaneen: number;
  anglemarche: number;

  // Spéciaux
  releveurOrteils: ConfElement;
  coinPayr: ConfElement;
  creteInterOrteil: ConfElement;
  peloteDigitale: ConfElement;
  microPerforations: boolean;
  semelleSi: boolean;
  siHauteur: number;

  // NOUVEAUX : Décharges sélectives + îlots ulcère
  dechargesSelectives: DechargeSelective[]; // îlots creux localisés
  ilotsUlcere: DechargeSelective[];         // évidements anatomiques

  // Mesures
  mesures: {
    hauteurTalon: number;
    hauteurVoute: number;
    hauteurArrierePied: number;
    largeurArrierePied: number;
    largeurAvantPied: number;
    longueur: number;
  };
}

// ── Patient persisté ─────────────────────────────────────────
export interface PatientFile {
  id: string;
  nom: string;
  prenom: string;
  dateNaissance: string;
  dateCreation: string;
  dateModification: string;
  pointure: number;
  poids: number;
  template: string | null;
  config: NLConfig;
  configD: NLConfig;
  bilan: BilanClinique;
  confG: ConfectionParams;
  confD: ConfectionParams;
  notes?: string;
}

// ── Estimation d'impression ──────────────────────────────────
export interface PrintEstimate {
  triangles: number;
  volumeCm3: number;
  poidsG: number;
  longueurFilamentM: number;
  tempsImpressionMin: number;
  coutMatiereEur: number;
}

// ── Template clinique ────────────────────────────────────────
export interface ClinicalTemplate {
  id: string;
  label: string;
  emoji: string;
  color: string;
  shortDesc: string;
  indication: string;
  zones: Partial<Record<string, Partial<NLZone>>>;
  confectionPatch: Partial<ConfectionParams>;
  bilanPreset: Partial<BilanClinique>;
}
