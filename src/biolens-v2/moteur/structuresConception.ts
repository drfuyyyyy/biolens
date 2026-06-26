import type { CoteSemelle, ElementPropose } from "./moteurClinique";

export type ModeFabrication = "impression_3d" | "fraisage" | "hybride";
export type CompatibiliteFabrication = "oui" | "partiel" | "limite" | "excellent" | "non_recommande";

export interface StructureFabrication {
  id: string;
  nom: string;
  usage: string;
  zone: string;
  principe: string;
  impression3d: CompatibiliteFabrication;
  fraisage: CompatibiliteFabrication;
}

export interface ElementConception {
  clinique: {
    regle: string;
    objectif: string;
  };
  geometrie: {
    element: string;
    zone: string;
    parametres: Record<string, number | string | boolean>;
    transition: string;
  };
  fabrication: {
    structure: StructureFabrication;
    mode: ModeFabrication;
    rigidite: string;
    centre: string;
    peripherie: string;
    coquePeripherique: boolean;
    parametresFabricables: Record<string, number | string | boolean>;
  };
}

export const STRUCTURES_FABRICATION: StructureFabrication[] = [
  { id: "heelcloud", nom: "BioLens HeelCloud", usage: "Amorti talonnier", zone: "talon central", principe: "Cellules plus souples au centre, contour plus ferme", impression3d: "oui", fraisage: "oui" },
  { id: "medialguard", nom: "BioLens MedialGuard", usage: "Controle de l'appui interne / pronation", zone: "talon medial + arche mediale", principe: "Renfort progressif cote medial", impression3d: "oui", fraisage: "oui" },
  { id: "lateralguard", nom: "BioLens LateralGuard", usage: "Controle de l'appui externe / supination", zone: "bord lateral + arriere-pied lateral", principe: "Renfort progressif cote lateral", impression3d: "oui", fraisage: "oui" },
  { id: "painhalo", nom: "BioLens PainHalo", usage: "Douleur localisee", zone: "selon douleur declaree", principe: "Centre assoupli ou evide, halo progressif autour", impression3d: "oui", fraisage: "oui" },
  { id: "metaflow", nom: "BioLens MetaFlow", usage: "Metatarsalgie / surcharge avant-pied", zone: "M2-M4", principe: "Poches de decharge + vague de redistribution + transition retrocapitale", impression3d: "oui", fraisage: "oui" },
  { id: "archwave", nom: "BioLens ArchWave", usage: "Soutien progressif de la voute", zone: "arche mediale", principe: "Nervures ondulees ou support progressif suivant la voute", impression3d: "oui", fraisage: "oui" },
  { id: "propulserail", nom: "BioLens PropulseRail", usage: "Aide au deroule / propulsion", zone: "medio-pied vers avant-pied", principe: "Rails longitudinaux progressifs", impression3d: "oui", fraisage: "oui" },
  { id: "flexline", nom: "BioLens FlexLine", usage: "Flexion controlee de l'avant-pied", zone: "avant-pied", principe: "Rainures ou lignes de flexion", impression3d: "oui", fraisage: "oui" },
  { id: "balancegrid", nom: "BioLens BalanceGrid", usage: "Equilibrage global gauche/droite", zone: "semelle globale", principe: "Densite adaptee selon asymetrie", impression3d: "oui", fraisage: "partiel" },
  { id: "ilmi-liftcore", nom: "BioLens ILMI LiftCore", usage: "Compensation ILMI", zone: "talon ou pleine longueur", principe: "Volume progressif, stable, avec transition longue", impression3d: "oui", fraisage: "oui" },
  { id: "safeshell", nom: "BioLens SafeShell", usage: "Stabilite structurelle globale", zone: "peripherie de la semelle", principe: "Coque peripherique solide avec interieur modulable", impression3d: "oui", fraisage: "oui" },
  { id: "solid-gradient-rib", nom: "Solid Gradient Rib", usage: "Correction stable, arriere-pied ou arche", zone: "arriere-pied / arche", principe: "Nervures pleines progressives", impression3d: "oui", fraisage: "excellent" },
  { id: "milled-relief-basin", nom: "Milled Relief Basin", usage: "Decharge fraisee localisee", zone: "zone douloureuse", principe: "Cuvette de decharge progressive", impression3d: "oui", fraisage: "excellent" },
  { id: "wave-milled-cushion", nom: "Wave Milled Cushion", usage: "Amorti progressif fraisable", zone: "talon / zones de confort", principe: "Ondulations usinees", impression3d: "oui", fraisage: "excellent" },
  { id: "density-gradient-hex", nom: "Density Gradient Hex", usage: "Rigidite variable", zone: "zones modulees", principe: "Honeycomb avec densite differente selon les zones", impression3d: "excellent", fraisage: "limite" },
  { id: "gyroid", nom: "Gyroid", usage: "Amorti et legerete en impression 3D", zone: "zones d'amorti", principe: "Structure gyroid ajouree", impression3d: "excellent", fraisage: "non_recommande" },
  { id: "voronoi-comfort", nom: "Voronoi Comfort", usage: "Confort, ventilation, esthetique", zone: "top layer / zones de confort", principe: "Motif Voronoi adouci", impression3d: "oui", fraisage: "limite" },
  { id: "flex-groove-system", nom: "Flex Groove System", usage: "Flexion avant-pied", zone: "avant-pied", principe: "Rainures de flexion", impression3d: "oui", fraisage: "excellent" },
];

const STRUCTURES_BY_ID = Object.fromEntries(STRUCTURES_FABRICATION.map(s => [s.id, s]));

type MappingConception = {
  structureId: string;
  objectif: string;
  zone: string;
  mode: ModeFabrication;
  rigidite: string;
  centre: string;
  peripherie: string;
  transition: string;
  coquePeripherique: boolean;
};

const DEFAULT_MAPPING: MappingConception = {
  structureId: "safeshell",
  objectif: "Stabiliser la semelle et conserver une base fabricable.",
  zone: "semelle globale",
  mode: "hybride",
  rigidite: "moyenne",
  centre: "module selon prescription",
  peripherie: "stable",
  transition: "progressive",
  coquePeripherique: true,
};

const MAPPING_ELEMENT_STRUCTURE: Record<string, MappingConception> = {
  talonnette: { structureId: "heelcloud", objectif: "Stabilisation de l'arriere-pied et amorti talonnier.", zone: "talon", mode: "hybride", rigidite: "moyenne", centre: "amortissant", peripherie: "plus ferme", transition: "progressive", coquePeripherique: true },
  decharge_epine: { structureId: "painhalo", objectif: "Supprimer la pression directe sur la zone douloureuse.", zone: "talon central", mode: "hybride", rigidite: "souple au centre", centre: "assoupli ou evide", peripherie: "halo progressif", transition: "longue", coquePeripherique: true },
  decharge_mt1: { structureId: "milled-relief-basin", objectif: "Decharger une tete metatarsienne sensible.", zone: "avant-pied", mode: "hybride", rigidite: "decharge locale", centre: "cuvette soulagee", peripherie: "transition portante", transition: "progressive", coquePeripherique: true },
  decharge_intermt: { structureId: "painhalo", objectif: "Reduire la compression inter-metatarsienne.", zone: "inter-metatarsien", mode: "hybride", rigidite: "souple localise", centre: "evidement controle", peripherie: "halo de redistribution", transition: "progressive", coquePeripherique: true },
  pelote_mt: { structureId: "metaflow", objectif: "Redistribuer la surcharge de l'avant-pied.", zone: "M2-M4", mode: "hybride", rigidite: "moyenne", centre: "decharge controlee", peripherie: "vague retrocapitale", transition: "retrocapitale progressive", coquePeripherique: true },
  brc: { structureId: "metaflow", objectif: "Repartir les pressions sous les tetes metatarsiennes.", zone: "retrocapitale", mode: "hybride", rigidite: "moyenne a ferme", centre: "redistribution", peripherie: "portance progressive", transition: "progressive", coquePeripherique: true },
  barre_morton: { structureId: "flex-groove-system", objectif: "Limiter ou guider la flexion douloureuse du premier rayon.", zone: "avant-pied", mode: "hybride", rigidite: "ferme", centre: "guidage", peripherie: "stable", transition: "controlee", coquePeripherique: true },
  support_voute: { structureId: "archwave", objectif: "Soutenir progressivement la voute sans point dur.", zone: "arche mediale", mode: "hybride", rigidite: "progressive", centre: "support module", peripherie: "liaison douce", transition: "progressive suivant la voute", coquePeripherique: true },
  voute_dynamique: { structureId: "archwave", objectif: "Accompagner la voute avec un retour dynamique controle.", zone: "arche mediale", mode: "impression_3d", rigidite: "variable", centre: "nervures dynamiques", peripherie: "stable", transition: "ondulatoire", coquePeripherique: true },
  coin_supi_post: { structureId: "medialguard", objectif: "Recentrer l'axe et reduire la surcharge interne.", zone: "arriere-pied medial", mode: "hybride", rigidite: "ferme progressive", centre: "correction pleine", peripherie: "renfort medial", transition: "longue et progressive", coquePeripherique: true },
  coin_supi_ant: { structureId: "medialguard", objectif: "Controler l'appui interne sur l'avant-pied.", zone: "avant-pied medial", mode: "hybride", rigidite: "ferme progressive", centre: "correction pleine", peripherie: "renfort medial", transition: "progressive", coquePeripherique: true },
  coin_pron_post: { structureId: "lateralguard", objectif: "Recentrer l'axe et reduire la surcharge externe.", zone: "arriere-pied lateral", mode: "hybride", rigidite: "ferme progressive", centre: "correction pleine", peripherie: "renfort lateral", transition: "longue et progressive", coquePeripherique: true },
  coin_pron_ant: { structureId: "lateralguard", objectif: "Controler l'appui externe sur l'avant-pied.", zone: "avant-pied lateral", mode: "hybride", rigidite: "ferme progressive", centre: "correction pleine", peripherie: "renfort lateral", transition: "progressive", coquePeripherique: true },
  compensation_ilmi: { structureId: "ilmi-liftcore", objectif: "Compenser l'inegalite de longueur avec un volume stable.", zone: "talon ou pleine longueur", mode: "hybride", rigidite: "ferme", centre: "volume stable", peripherie: "transition longue", transition: "degressive longue", coquePeripherique: true },
  topsheet: { structureId: "voronoi-comfort", objectif: "Ameliorer le confort de contact et la tolerance cutanee.", zone: "surface de contact", mode: "impression_3d", rigidite: "souple", centre: "confort", peripherie: "fine stabilisation", transition: "douce", coquePeripherique: false },
  base: { structureId: "safeshell", objectif: "Assurer la stabilite structurelle globale.", zone: "semelle globale", mode: "hybride", rigidite: "soutien", centre: "interieur modulable", peripherie: "coque solide", transition: "progressive", coquePeripherique: true },
};

export function enrichirElementConception<T extends Pick<ElementPropose, "elementId" | "nom" | "cote" | "parametres" | "justification" | "regleSource">>(element: T): T & { conception: ElementConception } {
  const mapping = MAPPING_ELEMENT_STRUCTURE[element.elementId] || DEFAULT_MAPPING;
  const structure = STRUCTURES_BY_ID[mapping.structureId] || STRUCTURES_BY_ID.safeshell;
  const angle = typeof element.parametres.angle === "number" ? element.parametres.angle : undefined;
  const correctionImportante = typeof angle === "number" && angle >= 5;
  const fabricationStructure = correctionImportante && structure.id.includes("guard")
    ? STRUCTURES_BY_ID["solid-gradient-rib"]
    : structure;

  return {
    ...element,
    conception: {
      clinique: {
        regle: element.regleSource,
        objectif: mapping.objectif || element.justification,
      },
      geometrie: {
        element: element.nom,
        zone: zoneAvecCote(mapping.zone, element.cote),
        parametres: { ...element.parametres },
        transition: correctionImportante ? "pleine et progressive" : mapping.transition,
      },
      fabrication: {
        structure: fabricationStructure,
        mode: correctionImportante ? "hybride" : mapping.mode,
        rigidite: correctionImportante ? "ferme progressive" : mapping.rigidite,
        centre: mapping.centre,
        peripherie: mapping.peripherie,
        coquePeripherique: mapping.coquePeripherique || fabricationStructure.id.includes("hex") || fabricationStructure.id === "gyroid",
        parametresFabricables: {
          compatibleImpression3d: fabricationStructure.impression3d,
          compatibleFraisage: fabricationStructure.fraisage,
          zone: zoneAvecCote(mapping.zone, element.cote),
          transition: correctionImportante ? "progressive pleine" : mapping.transition,
          coquePeripherique: mapping.coquePeripherique,
        },
      },
    },
  };
}

function zoneAvecCote(zone: string, cote: CoteSemelle): string {
  if (cote === "bilateral") return `${zone} bilateral`;
  return `${zone} ${cote}`;
}
