// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// BIOLENS v2 â€” TYPES TypeScript
// Structure de donnÃ©es conforme au document Phase 0
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

// â”€â”€ Types de base â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export type RigiditeLevel = "decharge" | "confort" | "soutien";
export type Cote = "gauche" | "droit" | "bilateral";
export type TypePied = "normal" | "plat-1" | "plat-2" | "plat-3" | "creux-1" | "creux-2";
export type Activite = "ville" | "sport" | "travail-debout" | "diabetique" | "senior";
export type ZoneDouleur = "talon" | "voute" | "avant-pied" | "orteils" | "externe" | "interne";
export type MomentDouleur = "matinal" | "fin-journee" | "marche" | "repos";
export type AttaqueMarche = "talon" | "medio" | "avant-pied";
export type AppuiMarche = "interne" | "externe" | "equilibre";
export type Propulsion = "normale" | "reduite" | "compensatoire";
export type TypeVoute = "plate" | "normale" | "creuse" | "tres-creuse";

export interface ZoneAppuiData {
  zone: "talon" | "medio" | "avant-pied" | "orteils";
  pourcentage: number;
  intensite: number;
}

export interface AnalyseEmpreinte {
  typeVouteGauche: TypeVoute | null;
  typeVouteDroit: TypeVoute | null;
  surfaceMedioGauche: number;
  surfaceMedioDroit: number;
  largeurAvantPiedGauche: number;
  largeurAvantPiedDroit: number;
  zonesGauche: ZoneAppuiData[];
  zonesDroit: ZoneAppuiData[];
  asymetrieDetectee: boolean;
  asymetrieDescription: string;
  scorePronationGauche: number;
  scorePronationDroit: number;
  confiance: "faible" | "moyenne" | "haute";
  imageGauche: string | null;
  imageDroit: string | null;
}
export type EtapeWorkflow = "patient" | "bilan" | "validation" | "empreinte" | "conception" | "export";

// â”€â”€ Douleur â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export interface Douleur {
  zone: ZoneDouleur;
  cote: Cote;
  intensite: number;   // EVA 0-10
  moment: MomentDouleur;
}

// â”€â”€ Patient â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export interface Patient {
  id: string;
  // IdentitÃ©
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

// â”€â”€ Bilan clinique â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export interface Bilan {
  // Douleurs (liste)
  douleurs: Douleur[];

  // Morphologie du pied
  typePiedGauche: TypePied | null;
  typePiedDroit: TypePied | null;
  hauteurVouteGauche: number | null;  // mm ou score 0-100
  hauteurVouteDroit: number | null;

  // Troubles posturaux
  valgusGauche: number;  // degrÃ©s 0-15
  valgusDroit: number;
  varusGauche: number;
  varusDroit: number;
  asymetriePieds: boolean;
  asymetrieNotable?: boolean;

  // Mesures
  ilmiMm: number;             // positif = jambe G plus courte
  angleMarcheGauche: number;  // -10 Ã  +20 degrÃ©s
  angleMarcheDroit: number;

  // Pathologies diagnostiquÃ©es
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

  // AntÃ©cÃ©dents
  chirurgiePied: boolean;
  chirurgiePiedDetail: string;
  blessures: boolean;
  blessuresDetail: string;
  autreAntecedent: string;

  // DÃ©roulÃ© de la marche
  attaqueGauche: AttaqueMarche | null;
  attaqueDroit: AttaqueMarche | null;
  appuiGauche: AppuiMarche | null;
  appuiDroit: AppuiMarche | null;
  propulsion: Propulsion | null;
  propulsionGlobale?: Propulsion | "";

  // HypothÃ¨ses du podologue (texte libre)
  hypotheses: string;

  // EntrÃ©e brute (mode brouillon / photo)
  brouillon: string;
  photoUrl: string | null;
}

// â”€â”€ Ã‰lÃ©ments cliniques placÃ©s sur la semelle â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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
  // Position (coordonnÃ©es normalisÃ©es 0-1 sur la semelle)
  x: number;
  y: number;
  // ParamÃ¨tres communs
  hauteur: number;       // mm
  rigidite: RigiditeLevel;
  // ParamÃ¨tres spÃ©cifiques (dÃ©pendent du type)
  longueur?: number;
  largeur?: number;
  angle?: number;
  diametre?: number;
  profondeur?: number;
  teteMt?: 1 | 2 | 3 | 4 | 5;
  espaceMorton?: "M2-M3" | "M3-M4" | "M4-M5";
}

// â”€â”€ Semelle â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export interface Semelle {
  cote: "gauche" | "droit";
  pointure: number;
  // Base
  epaisseurGlobale: number;   // mm (dÃ©faut 3)
  // Zones de densitÃ© (lattice de base)
  zones: {
    talon: RigiditeLevel;
    arriere: RigiditeLevel;
    voute: RigiditeLevel;
    medio: RigiditeLevel;
    avant: RigiditeLevel;
    orteils: RigiditeLevel;
  };
  // Ã‰lÃ©ments posÃ©s
  elements: ElementSemelle[];
  // Top sheet
  topSheet: {
    actif: boolean;
    epaisseur: number;   // mm (dÃ©faut 1.5)
    // MatÃ©riau = toujours TPU 95A en v1.0
  };
}

// â”€â”€ Consultation (une session de travail) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export interface Consultation {
  id: string;
  patientId: string;
  date: string;             // ISO date
  bilan: Bilan;
  semelleGauche: Semelle;
  semelleDroit: Semelle;
  notesLibres: string;
  analyseEmpreinte: AnalyseEmpreinte | null;
  // Ã‰tat du workflow
  etapeCourante: EtapeWorkflow;
  etapesValidees: EtapeWorkflow[];
  // Monétisation : paire débloquée (export STL/spec + commande autorisés).
  deverrouille?: boolean;
  // Contour réel du pied extrait d'une photo (sinon contour générique).
  contourGauche?: [number, number][];
  contourDroit?: [number, number][];
}

// â”€â”€ Factory : consultation vierge â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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
    analyseEmpreinte: null,
    etapeCourante: "patient",
    etapesValidees: [],
    deverrouille: false,
  };
}


export function createEmptyAnalyseEmpreinte(): AnalyseEmpreinte {
  return {
    typeVouteGauche: null,
    typeVouteDroit: null,
    surfaceMedioGauche: 0,
    surfaceMedioDroit: 0,
    largeurAvantPiedGauche: 0,
    largeurAvantPiedDroit: 0,
    zonesGauche: [],
    zonesDroit: [],
    asymetrieDetectee: false,
    asymetrieDescription: "",
    scorePronationGauche: 0,
    scorePronationDroit: 0,
    confiance: "moyenne",
    imageGauche: null,
    imageDroit: null,
  };
}
