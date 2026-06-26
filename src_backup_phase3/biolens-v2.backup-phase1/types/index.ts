// ════════════════════════════════════════════════════════════════
// BIOLENS v2 — TYPES TypeScript
// Structure de données conforme au document Phase 0
// ════════════════════════════════════════════════════════════════

// ── Types de base ───────────────────────────────────────────────

export type RigiditeLevel = "decharge" | "confort" | "soutien";
export type Cote = "gauche" | "droit" | "bilateral";
export type TypePied = "normal" | "plat-1" | "plat-2" | "plat-3" | "creux-1" | "creux-2";
export type Activite = "ville" | "sport" | "travail-debout" | "diabetique" | "senior";
export type ZoneDouleur = "talon" | "voute" | "avant-pied" | "orteils" | "externe" | "interne";
export type MomentDouleur = "matinal" | "fin-journee" | "marche" | "repos";
export type AttaqueMarche = "talon" | "medio" | "avant-pied";
export type AppuiMarche = "interne" | "externe" | "equilibre";
export type Propulsion = "normale" | "reduite" | "compensatoire";
export type EtapeWorkflow = "patient" | "bilan" | "validation" | "conception" | "export";

// ── Douleur ──────────────────────────────────────────────────────
export interface Douleur {
  zone: ZoneDouleur;
  cote: Cote;
  intensite: number;   // EVA 0-10
  moment: MomentDouleur;
}

// ── Patient ──────────────────────────────────────────────────────
export interface Patient {
  id: string;
  // Identité
  nom: string;
  prenom: string;
  age: number | null;
  telephone: string;
  dateCreation: string;   // ISO date
  // Morphologie (statique)
  pointure: number | null;
  poids: number | null;
  taille: number | null;
  activite: Activite | null;
}

// ── Bilan clinique ───────────────────────────────────────────────
export interface Bilan {
  // Douleurs (liste)
  douleurs: Douleur[];

  // Morphologie du pied
  typePiedGauche: TypePied | null;
  typePiedDroit: TypePied | null;
  hauteurVouteGauche: number | null;  // mm ou score 0-100
  hauteurVouteDroit: number | null;

  // Troubles posturaux
  valgusGauche: number;  // degrés 0-15
  valgusDroit: number;
  varusGauche: number;
  varusDroit: number;
  asymetriePieds: boolean;

  // Mesures
  ilmiMm: number;             // positif = jambe G plus courte
  angleMarcheGauche: number;  // -10 à +20 degrés
  angleMarcheDroit: number;

  // Pathologies diagnostiquées
  fasciitePlantaire: Cote | "non";
  epineCalcaneenne: Cote | "non";
  halluxValgus: Cote | "non";
  metatarsalgie: Cote | "non";
  morton: {
    cote: Cote | "non";
    espace: "M2-M3" | "M3-M4" | "M4-M5" | null;
  };
  tendiniteAchille: Cote | "non";
  autrePathologie: string;

  // Antécédents
  chirurgiePied: boolean;
  chirurgiePiedDetail: string;
  blessures: boolean;
  blessuresDetail: string;
  autreAntecedent: string;

  // Déroulé de la marche
  attaqueGauche: AttaqueMarche | null;
  attaqueDroit: AttaqueMarche | null;
  appuiGauche: AppuiMarche | null;
  appuiDroit: AppuiMarche | null;
  propulsion: Propulsion | null;

  // Hypothèses du podologue (texte libre)
  hypotheses: string;

  // Entrée brute (mode brouillon / photo)
  brouillon: string;
  photoUrl: string | null;
}

// ── Éléments cliniques placés sur la semelle ────────────────────
export type TypeElement =
  | "support-voute"
  | "coin-supi-post"
  | "coin-pro-post"
  | "coin-supi-ant"
  | "coin-pro-ant"
  | "talonnette"
  | "decharge-epine"
  | "decharge-mt"
  | "decharge-morton"
  | "brc"
  | "pelote-mt"
  | "barre-morton"
  | "compensation-ilmi"
  | "semelle-compensee"
  | "voute-dynamique";

export interface ElementSemelle {
  id: string;
  type: TypeElement;
  // Position (coordonnées normalisées 0-1 sur la semelle)
  x: number;
  y: number;
  // Paramètres communs
  hauteur: number;       // mm
  rigidite: RigiditeLevel;
  // Paramètres spécifiques (dépendent du type)
  longueur?: number;
  largeur?: number;
  angle?: number;
  diametre?: number;
  profondeur?: number;
  teteMt?: 1 | 2 | 3 | 4 | 5;
  espaceMorton?: "M2-M3" | "M3-M4" | "M4-M5";
}

// ── Semelle ──────────────────────────────────────────────────────
export interface Semelle {
  cote: "gauche" | "droit";
  pointure: number;
  // Base
  epaisseurGlobale: number;   // mm (défaut 3)
  // Zones de densité (lattice de base)
  zones: {
    talon: RigiditeLevel;
    arriere: RigiditeLevel;
    voute: RigiditeLevel;
    medio: RigiditeLevel;
    avant: RigiditeLevel;
    orteils: RigiditeLevel;
  };
  // Éléments posés
  elements: ElementSemelle[];
  // Top sheet
  topSheet: {
    actif: boolean;
    epaisseur: number;   // mm (défaut 1.5)
    // Matériau = toujours TPU 95A en v1.0
  };
}

// ── Consultation (une session de travail) ───────────────────────
export interface Consultation {
  id: string;
  patientId: string;
  date: string;             // ISO date
  bilan: Bilan;
  semelleGauche: Semelle;
  semelleDroit: Semelle;
  notesLibres: string;
  // État du workflow
  etapeCourante: EtapeWorkflow;
  etapesValidees: EtapeWorkflow[];
}

// ── Factory : consultation vierge ────────────────────────────────
export function createEmptyBilan(): Bilan {
  return {
    douleurs: [],
    typePiedGauche: null,
    typePiedDroit: null,
    hauteurVouteGauche: null,
    hauteurVouteDroit: null,
    valgusGauche: 0,
    valgusDroit: 0,
    varusGauche: 0,
    varusDroit: 0,
    asymetriePieds: false,
    ilmiMm: 0,
    angleMarcheGauche: 0,
    angleMarcheDroit: 0,
    fasciitePlantaire: "non",
    epineCalcaneenne: "non",
    halluxValgus: "non",
    metatarsalgie: "non",
    morton: { cote: "non", espace: null },
    tendiniteAchille: "non",
    autrePathologie: "",
    chirurgiePied: false,
    chirurgiePiedDetail: "",
    blessures: false,
    blessuresDetail: "",
    autreAntecedent: "",
    attaqueGauche: null,
    attaqueDroit: null,
    appuiGauche: null,
    appuiDroit: null,
    propulsion: null,
    hypotheses: "",
    brouillon: "",
    photoUrl: null,
  };
}

export function createEmptySemelle(cote: "gauche" | "droit", pointure: number = 42): Semelle {
  return {
    cote,
    pointure,
    epaisseurGlobale: 3,
    zones: {
      talon: "confort",
      arriere: "confort",
      voute: "confort",
      medio: "confort",
      avant: "confort",
      orteils: "confort",
    },
    elements: [],
    topSheet: {
      actif: true,
      epaisseur: 1.5,
    },
  };
}

export function createEmptyPatient(): Patient {
  return {
    id: crypto.randomUUID(),
    nom: "",
    prenom: "",
    age: null,
    telephone: "",
    dateCreation: new Date().toISOString(),
    pointure: null,
    poids: null,
    taille: null,
    activite: null,
  };
}

export function createEmptyConsultation(patientId: string, pointure: number = 42): Consultation {
  return {
    id: crypto.randomUUID(),
    patientId,
    date: new Date().toISOString(),
    bilan: createEmptyBilan(),
    semelleGauche: createEmptySemelle("gauche", pointure),
    semelleDroit: createEmptySemelle("droit", pointure),
    notesLibres: "",
    etapeCourante: "patient",
    etapesValidees: [],
  };
}
