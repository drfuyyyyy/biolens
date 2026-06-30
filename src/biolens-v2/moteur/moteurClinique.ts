// ════════════════════════════════════════════════════════════════
// BIOLENS v3 — Moteur Clinique (52 règles)
// Conforme au document Phase 0 — Section 4 & 5
// ════════════════════════════════════════════════════════════════

import { Bilan, Patient } from "../types";
import { enrichirElementConception, ElementConception } from "./structuresConception";

// ── Types du moteur ─────────────────────────────────────────────

export type Priorite = "CRITIQUE" | "IMPORTANT" | "STANDARD" | "OPTIONNEL" | "PREFERENCE";
export type CoteSemelle = "gauche" | "droit" | "bilateral";

export interface ElementPropose {
  elementId: string;           // ex: "support_voute", "talonnette"
  nom: string;
  cote: CoteSemelle;
  parametres: Record<string, number | string | boolean>;
  justification: string;
  regleSource: string;         // ex: "R2"
  conception?: ElementConception;
}

export interface ResultatRegle {
  id: string;               // "R1" ... "R52"
  nom: string;
  famille: string;
  priorite: Priorite;
  declenchee: boolean;
  elements: ElementPropose[];
}

export interface Conflit {
  elementId: string;
  nom: string;
  cote: CoteSemelle;
  nature: "conflit" | "ajustement";
  libelle: string;
  propositions: {
    regle: string;
    parametres: Record<string, number | string | boolean>;
    justification: string;
  }[];
}

export interface ResultatMoteur {
  reglesDeeclenchees: ResultatRegle[];
  elementsFusion: ElementPropose[];   // éléments non-conflictuels fusionnés
  conflits: Conflit[];
  alertes: string[];
}

// ── Helpers ─────────────────────────────────────────────────────

function pathoSide(val: string, cote: "gauche" | "droit"): boolean {
  return val === cote || val === "bilateral";
}

function hasFasciite(b: Bilan, c: "gauche" | "droit") { return pathoSide(b.fasciitePlantaire, c); }
function hasEpine(b: Bilan, c: "gauche" | "droit") { return pathoSide(b.epineCalcaneenne, c); }
function hasHallux(b: Bilan, c: "gauche" | "droit") { return pathoSide(b.halluxValgus, c); }
function hasMetat(b: Bilan, c: "gauche" | "droit") { return pathoSide(b.metatarsalgie, c); }
function hasMorton(b: Bilan, c: "gauche" | "droit") { return pathoSide(b.morton.cote, c); }
function hasTendinite(b: Bilan, c: "gauche" | "droit") { return pathoSide(b.tendiniteAchille, c); }

// ── Moteur principal ────────────────────────────────────────────

export function runMoteurClinique(bilan: Bilan, patient: Patient | null): ResultatMoteur {
  const regles: ResultatRegle[] = [];
  const alertes: string[] = [];
  const age = patient?.age ?? null;
  const poids = patient?.poids ?? null;
  const activite = patient?.activite ?? null;

  // ══════════════════════════════════════
  // FAMILLE 1 — Pied plat (R1-R5)
  // ══════════════════════════════════════

  const cotes: ("gauche" | "droit")[] = ["gauche", "droit"];

  for (const c of cotes) {
    const typePied = c === "gauche" ? bilan.typePiedGauche : bilan.typePiedDroit;
    const valgus = c === "gauche" ? bilan.valgusGauche : bilan.valgusDroit;
    const fasciite = hasFasciite(bilan, c);

    // R1 — Pied plat grade 1
    if (typePied === "plat-1") {
      regles.push({
        id: `R1-${c}`, nom: "Pied plat grade 1 (léger)", famille: "Pied plat",
        priorite: "IMPORTANT", declenchee: true,
        elements: [{
          elementId: "support_voute", nom: "Support voûte plantaire", cote: c,
          parametres: { hauteur: 4, rigidite: "Confort", longueur: 70 },
          justification: "Léger soutien de la voûte pour éviter l'effondrement sans forcer la structure.",
          regleSource: "R1",
        }],
      });
    }

    // R2 — Pied plat grade 2
    if (typePied === "plat-2") {
      regles.push({
        id: `R2-${c}`, nom: "Pied plat grade 2 (modéré)", famille: "Pied plat",
        priorite: "CRITIQUE", declenchee: true,
        elements: [
          {
            elementId: "support_voute", nom: "Support voûte plantaire", cote: c,
            parametres: { hauteur: 6, rigidite: "Soutien", longueur: 80 },
            justification: "Effondrement modéré nécessite un soutien actif.",
            regleSource: "R2",
          },
          {
            elementId: "coin_supi_post", nom: "Coin supinateur postérieur", cote: c,
            parametres: { angle: 3 },
            justification: "Correction de l'axe du talon (R2).",
            regleSource: "R2",
          },
        ],
      });
    }

    // R3 — Pied plat grade 3
    if (typePied === "plat-3") {
      regles.push({
        id: `R3-${c}`, nom: "Pied plat grade 3 (sévère)", famille: "Pied plat",
        priorite: "CRITIQUE", declenchee: true,
        elements: [
          {
            elementId: "support_voute", nom: "Support voûte plantaire", cote: c,
            parametres: { hauteur: 9, rigidite: "Soutien", longueur: 90 },
            justification: "Effondrement sévère : correction complète.",
            regleSource: "R3",
          },
          {
            elementId: "coin_supi_post", nom: "Coin supinateur postérieur", cote: c,
            parametres: { angle: 5 },
            justification: "Stabilisation axe talon (R3).",
            regleSource: "R3",
          },
          {
            elementId: "talonnette", nom: "Talonnette (cup talon)", cote: c,
            parametres: { hauteur: 6, profondeur: 4, rigidite: "Soutien" },
            justification: "Cup talon profond pour stabiliser (R3).",
            regleSource: "R3",
          },
        ],
      });
    }

    // R5 — Pied plat + fasciite
    if ((typePied === "plat-1" || typePied === "plat-2" || typePied === "plat-3") && fasciite) {
      regles.push({
        id: `R5-${c}`, nom: "Pied plat + fasciite plantaire", famille: "Pied plat",
        priorite: "CRITIQUE", declenchee: true,
        elements: [
          {
            elementId: "support_voute", nom: "Support voûte plantaire", cote: c,
            parametres: { hauteur: 7, rigidite: "Soutien", longueur: 80 },
            justification: "Soutien obligatoire pour éviter l'étirement du fascia.",
            regleSource: "R5",
          },
          {
            elementId: "talonnette", nom: "Talonnette (cup talon)", cote: c,
            parametres: { hauteur: 5, profondeur: 3, rigidite: "Décharge" },
            justification: "Décharge talon où le fascia s'insère (R5).",
            regleSource: "R5",
          },
          {
            elementId: "topsheet", nom: "Top sheet renforcé", cote: c,
            parametres: { epaisseur: 2.5 },
            justification: "Top sheet plus épais (R5).",
            regleSource: "R5",
          },
        ],
      });
    }
  }

  // R4 — Pied plat asymétrique
  if (
    bilan.typePiedGauche !== bilan.typePiedDroit &&
    (bilan.typePiedGauche?.startsWith("plat") || bilan.typePiedDroit?.startsWith("plat"))
  ) {
    regles.push({
      id: "R4", nom: "Pied plat asymétrique", famille: "Pied plat",
      priorite: "CRITIQUE", declenchee: true, elements: [],
    });
    alertes.push("⚠ R4 — Pieds asymétriques : semelles différentes appliquées automatiquement.");
  }

  // ══════════════════════════════════════
  // FAMILLE 2 — Pied creux (R6-R8)
  // ══════════════════════════════════════

  for (const c of cotes) {
    const typePied = c === "gauche" ? bilan.typePiedGauche : bilan.typePiedDroit;
    const metat = hasMetat(bilan, c);

    if (typePied === "creux-1") {
      regles.push({
        id: `R6-${c}`, nom: "Pied creux grade 1", famille: "Pied creux",
        priorite: "IMPORTANT", declenchee: true,
        elements: [{
          elementId: "support_voute", nom: "Support voûte plantaire", cote: c,
          parametres: { hauteur: 3, rigidite: "Confort", longueur: 60 },
          justification: "Arche déjà haute : remplir le vide sans la soulever davantage (R6).",
          regleSource: "R6",
        }],
      });
    }

    if (typePied === "creux-2") {
      regles.push({
        id: `R7-${c}`, nom: "Pied creux grade 2", famille: "Pied creux",
        priorite: "CRITIQUE", declenchee: true,
        elements: [
          {
            elementId: "support_voute", nom: "Support voûte plantaire", cote: c,
            parametres: { hauteur: 5, rigidite: "Confort" },
            justification: "Pied creux grade 2 : remplissage voûte (R7).",
            regleSource: "R7",
          },
          {
            elementId: "pelote_mt", nom: "Pelote métatarsienne", cote: c,
            parametres: { hauteur: 5, diametre: 40 },
            justification: "Pied creux = hyperpression avant-pied : répartir la charge (R7).",
            regleSource: "R7",
          },
        ],
      });
    }

    if ((typePied === "creux-1" || typePied === "creux-2") && metat) {
      regles.push({
        id: `R8-${c}`, nom: "Pied creux + métatarsalgie", famille: "Pied creux",
        priorite: "CRITIQUE", declenchee: true,
        elements: [
          {
            elementId: "support_voute", nom: "Support voûte plantaire", cote: c,
            parametres: { hauteur: 4, rigidite: "Confort" },
            justification: "Pied creux surcharge l'avant-pied (R8).",
            regleSource: "R8",
          },
          {
            elementId: "pelote_mt", nom: "Pelote métatarsienne", cote: c,
            parametres: { hauteur: 5, diametre: 42 },
            justification: "Décharger l'avant-pied (R8).",
            regleSource: "R8",
          },
          {
            elementId: "brc", nom: "Barre rétro-capitale (BRC)", cote: c,
            parametres: { hauteur: 4, largeur: 15 },
            justification: "Répartition de charge avant-pied (R8).",
            regleSource: "R8",
          },
          {
            elementId: "topsheet", nom: "Top sheet souple", cote: c,
            parametres: { epaisseur: 2.0 },
            justification: "Top sheet souple (R8).",
            regleSource: "R8",
          },
        ],
      });
    }
  }

  // ══════════════════════════════════════
  // FAMILLE 3 — Valgus / Varus (R9-R14)
  // ══════════════════════════════════════

  for (const c of cotes) {
    const valgus = c === "gauche" ? bilan.valgusGauche : bilan.valgusDroit;
    const varus = c === "gauche" ? bilan.varusGauche : bilan.varusDroit;

    if (valgus >= 2 && valgus < 5) {
      regles.push({
        id: `R9-${c}`, nom: "Valgus léger (2-4°)", famille: "Valgus/Varus",
        priorite: "IMPORTANT", declenchee: true,
        elements: [{
          elementId: "coin_supi_post", nom: "Coin supinateur postérieur", cote: c,
          parametres: { angle: 2 },
          justification: "Léger valgus : correction douce pour recentrer l'axe (R9).",
          regleSource: "R9",
        }],
      });
    }

    if (valgus >= 5 && valgus <= 8) {
      regles.push({
        id: `R10-${c}`, nom: "Valgus modéré (5-8°)", famille: "Valgus/Varus",
        priorite: "CRITIQUE", declenchee: true,
        elements: [
          {
            elementId: "coin_supi_post", nom: "Coin supinateur postérieur", cote: c,
            parametres: { angle: 4 },
            justification: "Valgus modéré : correction marquée (R10).",
            regleSource: "R10",
          },
          {
            elementId: "talonnette", nom: "Talonnette (cup talon)", cote: c,
            parametres: { hauteur: 5, profondeur: 3, rigidite: "Soutien" },
            justification: "Stabilisation talon pour éviter la bascule (R10).",
            regleSource: "R10",
          },
        ],
      });
    }

    if (valgus > 8) {
      regles.push({
        id: `R11-${c}`, nom: "Valgus sévère (>8°)", famille: "Valgus/Varus",
        priorite: "CRITIQUE", declenchee: true,
        elements: [
          {
            elementId: "coin_supi_post", nom: "Coin supinateur postérieur", cote: c,
            parametres: { angle: 6 },
            justification: "Valgus sévère : correction maximale (R11).",
            regleSource: "R11",
          },
          {
            elementId: "coin_supi_ant", nom: "Coin supinateur antérieur", cote: c,
            parametres: { angle: 3 },
            justification: "Correction sur toute la longueur (R11).",
            regleSource: "R11",
          },
          {
            elementId: "talonnette", nom: "Talonnette (cup talon)", cote: c,
            parametres: { hauteur: 6, profondeur: 5, rigidite: "Soutien" },
            justification: "Cup talon profond (R11).",
            regleSource: "R11",
          },
        ],
      });
    }

    if (varus >= 2 && varus < 5) {
      regles.push({
        id: `R12-${c}`, nom: "Varus léger (2-4°)", famille: "Valgus/Varus",
        priorite: "IMPORTANT", declenchee: true,
        elements: [{
          elementId: "coin_pron_post", nom: "Coin pronateur postérieur", cote: c,
          parametres: { angle: 2 },
          justification: "Compense la supination excessive (R12).",
          regleSource: "R12",
        }],
      });
    }

    if (varus >= 5) {
      regles.push({
        id: `R13-${c}`, nom: "Varus modéré à sévère (>5°)", famille: "Valgus/Varus",
        priorite: "CRITIQUE", declenchee: true,
        elements: [{
          elementId: "coin_pron_post", nom: "Coin pronateur postérieur", cote: c,
          parametres: { angle: 5 },
          justification: "Pied en varus = appui externe excessif, à rééquilibrer (R13).",
          regleSource: "R13",
        }],
      });
    }
  }

  // R14 — Asymétrie valgus/varus inverse G/D
  if (
    (bilan.valgusGauche > 2 && bilan.varusDroit > 2) ||
    (bilan.varusGauche > 2 && bilan.valgusDroit > 2)
  ) {
    regles.push({
      id: "R14", nom: "Asymétrie valgus/varus (inverse G/D)", famille: "Valgus/Varus",
      priorite: "CRITIQUE", declenchee: true, elements: [],
    });
    alertes.push("⚠ R14 — Cas complexe : valgus d'un côté / varus de l'autre. Vérifier la chaîne posturale globale.");
  }

  // ══════════════════════════════════════
  // FAMILLE 4 — Fasciite et épine (R15-R18)
  // ══════════════════════════════════════

  for (const c of cotes) {
    const fasciite = hasFasciite(bilan, c);
    const epine = hasEpine(bilan, c);

    if (fasciite && !epine) {
      regles.push({
        id: `R15-${c}`, nom: "Fasciite plantaire isolée", famille: "Fasciite/Épine",
        priorite: "CRITIQUE", declenchee: true,
        elements: [
          {
            elementId: "talonnette", nom: "Talonnette (cup talon)", cote: c,
            parametres: { hauteur: 5, profondeur: 3, rigidite: "Décharge" },
            justification: "Soulager l'insertion du fascia (R15).",
            regleSource: "R15",
          },
          {
            elementId: "support_voute", nom: "Support voûte plantaire", cote: c,
            parametres: { hauteur: 5, rigidite: "Confort" },
            justification: "Soutenir l'arche évite l'étirement répété du fascia (R15).",
            regleSource: "R15",
          },
        ],
      });
    }

    if (epine && !fasciite) {
      regles.push({
        id: `R16-${c}`, nom: "Épine calcanéenne", famille: "Fasciite/Épine",
        priorite: "CRITIQUE", declenchee: true,
        elements: [
          {
            elementId: "decharge_epine", nom: "Décharge épine calcanéenne", cote: c,
            parametres: { diametre: 20, profondeur: 4 },
            justification: "Suppression de la pression directe sur l'épine (R16).",
            regleSource: "R16",
          },
          {
            elementId: "talonnette", nom: "Talonnette autour décharge", cote: c,
            parametres: { hauteur: 5, profondeur: 2, rigidite: "Confort" },
            justification: "Talonnette périphérique pour amortir (R16).",
            regleSource: "R16",
          },
        ],
      });
    }

    if (fasciite && epine) {
      regles.push({
        id: `R17-${c}`, nom: "Fasciite + épine (combo)", famille: "Fasciite/Épine",
        priorite: "CRITIQUE", declenchee: true,
        elements: [
          {
            elementId: "decharge_epine", nom: "Décharge épine calcanéenne", cote: c,
            parametres: { diametre: 20, profondeur: 4 },
            justification: "Décharge point épine (R17).",
            regleSource: "R17",
          },
          {
            elementId: "talonnette", nom: "Talonnette (cup talon)", cote: c,
            parametres: { hauteur: 5, profondeur: 3, rigidite: "Décharge" },
            justification: "Soutien fascia + décharge talon (R17).",
            regleSource: "R17",
          },
          {
            elementId: "support_voute", nom: "Support voûte plantaire", cote: c,
            parametres: { hauteur: 6, rigidite: "Soutien" },
            justification: "Soutien fascia (R17).",
            regleSource: "R17",
          },
          {
            elementId: "topsheet", nom: "Top sheet épais", cote: c,
            parametres: { epaisseur: 2.5 },
            justification: "Plus souple en surface (R17).",
            regleSource: "R17",
          },
        ],
      });
    }
  }

  // R18 — Douleur talon matinale (signe fasciite)
  const hasDouleursMatinTalon = bilan.douleurs.some(d => d.zone === "talon" && d.moment === "matinal");
  if (hasDouleursMatinTalon && bilan.fasciitePlantaire === "non" && bilan.epineCalcaneenne === "non") {
    regles.push({
      id: "R18", nom: "Douleur talon matinale (fasciite suspectée)", famille: "Fasciite/Épine",
      priorite: "IMPORTANT", declenchee: true,
      elements: [
        {
          elementId: "talonnette", nom: "Talonnette (cup talon)", cote: "bilateral",
          parametres: { hauteur: 5, profondeur: 3, rigidite: "Décharge" },
          justification: "Douleur matinale au talon = signe pathognomonique de fasciite (R18).",
          regleSource: "R18",
        },
        {
          elementId: "support_voute", nom: "Support voûte plantaire", cote: "bilateral",
          parametres: { hauteur: 5, rigidite: "Confort" },
          justification: "Soutien préventif fascia (R18).",
          regleSource: "R18",
        },
      ],
    });
  }

  // ══════════════════════════════════════
  // FAMILLE 5 — Hallux valgus (R19-R21)
  // ══════════════════════════════════════

  for (const c of cotes) {
    const hallux = hasHallux(bilan, c);
    const chirurgie = bilan.chirurgiePied;

    if (hallux && !chirurgie) {
      regles.push({
        id: `R19-${c}`, nom: "Hallux valgus léger", famille: "Hallux valgus",
        priorite: "IMPORTANT", declenchee: true,
        elements: [
          {
            elementId: "decharge_mt1", nom: "Décharge tête M1", cote: c,
            parametres: { tete: 1, diametre: 15, profondeur: 2 },
            justification: "Décharger M1 en surpression (R19).",
            regleSource: "R19",
          },
          {
            elementId: "brc", nom: "Barre rétro-capitale (BRC)", cote: c,
            parametres: { hauteur: 4, largeur: 14, position: "derriere_M1" },
            justification: "Répartir le choc sur la BRC (R19).",
            regleSource: "R19",
          },
        ],
      });
    }

    if (hallux && chirurgie) {
      regles.push({
        id: `R20-${c}`, nom: "Hallux valgus post-chirurgie", famille: "Hallux valgus",
        priorite: "CRITIQUE", declenchee: true,
        elements: [
          {
            elementId: "decharge_mt1", nom: "Décharge tête M1 (profonde)", cote: c,
            parametres: { tete: 1, diametre: 18, profondeur: 4 },
            justification: "Zone opérée fragile : protection maximale (R20).",
            regleSource: "R20",
          },
          {
            elementId: "brc", nom: "Barre rétro-capitale (BRC)", cote: c,
            parametres: { hauteur: 4, largeur: 14 },
            justification: "Répartition de charge (R20).",
            regleSource: "R20",
          },
          {
            elementId: "topsheet", nom: "Top sheet épais", cote: c,
            parametres: { epaisseur: 2.5 },
            justification: "Tissu cicatriciel fragile (R20).",
            regleSource: "R20",
          },
        ],
      });
    }
  }

  // R21 — Hallux rigidus (texte libre)
  const halluxRigidus = bilan.autrePathologie.toLowerCase().includes("rigidus");
  if (halluxRigidus) {
    regles.push({
      id: "R21", nom: "Hallux rigidus", famille: "Hallux valgus",
      priorite: "CRITIQUE", declenchee: true,
      elements: [
        {
          elementId: "barre_morton", nom: "Barre de Morton (Mayer)", cote: "bilateral",
          parametres: { hauteur: 3 },
          justification: "Limiter la flexion douloureuse du gros orteil (R21).",
          regleSource: "R21",
        },
        {
          elementId: "decharge_mt1", nom: "Décharge tête M1", cote: "bilateral",
          parametres: { tete: 1, diametre: 16, profondeur: 2 },
          justification: "Décharger M1 (R21).",
          regleSource: "R21",
        },
      ],
    });
  }

  // ══════════════════════════════════════
  // FAMILLE 6 — Morton (R22-R24)
  // ══════════════════════════════════════

  if (bilan.morton.cote !== "non" && bilan.morton.espace) {
    const mortonCote = bilan.morton.cote as CoteSemelle;
    const esp = bilan.morton.espace;

    const mortonEl: ElementPropose[] = [
      {
        elementId: "decharge_intermt", nom: `Décharge inter-métatarsienne ${esp}`, cote: mortonCote,
        parametres: { espace: esp, profondeur: 3 },
        justification: `Écarter les têtes MT pour soulager le nerf (${esp}).`,
        regleSource: esp === "M2-M3" ? "R22" : esp === "M3-M4" ? "R23" : "R24",
      },
    ];

    if (esp === "M3-M4") {
      mortonEl.push({
        elementId: "brc", nom: "BRC large (M2-M4)", cote: mortonCote,
        parametres: { hauteur: 4, largeur: 20 },
        justification: "Espace le plus sollicité : décharge prioritaire (R23).",
        regleSource: "R23",
      });
    } else if (esp === "M4-M5") {
      mortonEl.push({
        elementId: "coin_pron_ant", nom: "Coin pronateur antérieur", cote: mortonCote,
        parametres: { angle: 2 },
        justification: "Redistribuer la charge vers le centre de l'avant-pied (R24).",
        regleSource: "R24",
      });
    } else {
      mortonEl.push({
        elementId: "brc", nom: "BRC", cote: mortonCote,
        parametres: { hauteur: 3, largeur: 14 },
        justification: "Support avant-pied (R22).",
        regleSource: "R22",
      });
    }

    const rId = esp === "M2-M3" ? "R22" : esp === "M3-M4" ? "R23" : "R24";
    regles.push({
      id: rId, nom: `Morton ${esp}`, famille: "Morton",
      priorite: "CRITIQUE", declenchee: true, elements: mortonEl,
    });
  }

  // ══════════════════════════════════════
  // FAMILLE 7 — Métatarsalgie (R25-R27)
  // ══════════════════════════════════════

  for (const c of cotes) {
    const metat = hasMetat(bilan, c);
    if (!metat) continue;

    const sportOuDebout = activite === "sport" || activite === "travail-debout";

    regles.push({
      id: `R25-${c}`, nom: "Métatarsalgie diffuse", famille: "Métatarsalgie",
      priorite: "CRITIQUE", declenchee: true,
      elements: [
        {
          elementId: "pelote_mt", nom: "Pelote métatarsienne", cote: c,
          parametres: { hauteur: 5, diametre: 40 },
          justification: "Répartir la charge sur toute la surface de l'avant-pied (R25).",
          regleSource: "R25",
        },
        {
          elementId: "brc", nom: "BRC large", cote: c,
          parametres: { hauteur: 4, largeur: 18 },
          justification: "BRC large pour l'amortissement avant-pied (R25).",
          regleSource: "R25",
        },
        ...(sportOuDebout ? [{
          elementId: "topsheet", nom: "Top sheet renforcé", cote: c,
          parametres: { epaisseur: 2.5 },
          justification: "Haute sollicitation : amortissement renforcé (R27).",
          regleSource: "R27",
        }] : []),
      ],
    });
  }

  // ══════════════════════════════════════
  // FAMILLE 8 — ILMI et asymétries (R28-R31)
  // ══════════════════════════════════════

  const ilmi = Math.abs(bilan.ilmiMm);
  const coteCourt = bilan.ilmiMm > 0 ? "gauche" : "droit";

  if (ilmi >= 1 && ilmi <= 5) {
    regles.push({
      id: "R28", nom: "ILMI léger (1-5mm)", famille: "ILMI",
      priorite: "IMPORTANT", declenchee: true,
      elements: [{
        elementId: "compensation_ilmi", nom: "Compensation ILMI", cote: coteCourt,
        parametres: { hauteur: 3, progressivite: "progressive" },
        justification: "Compensation douce pour rééquilibrer le bassin (R28).",
        regleSource: "R28",
      }],
    });
  }

  if (ilmi >= 5 && ilmi <= 10) {
    regles.push({
      id: "R29", nom: "ILMI modéré (5-10mm)", famille: "ILMI",
      priorite: "CRITIQUE", declenchee: true,
      elements: [{
        elementId: "compensation_ilmi", nom: "Compensation ILMI", cote: coteCourt,
        parametres: { hauteur: 6, progressivite: "degressive" },
        justification: "Compensation notable, dégressive pour conserver la propulsion (R29).",
        regleSource: "R29",
      }],
    });
  }

  if (ilmi > 10) {
    regles.push({
      id: "R30", nom: "ILMI sévère (>10mm)", famille: "ILMI",
      priorite: "CRITIQUE", declenchee: true,
      elements: [{
        elementId: "compensation_ilmi", nom: "Compensation ILMI partielle", cote: coteCourt,
        parametres: { hauteur: 10, progressivite: "degressive" },
        justification: "Compensation partielle uniquement (R30).",
        regleSource: "R30",
      }],
    });
    alertes.push("⚠ R30 — ILMI > 10mm : orienter vers un orthoprothésiste pour une compensation complète.");
  }

  // R31 — Asymétrie déroulé
  if (bilan.attaqueGauche && bilan.attaqueDroit && bilan.attaqueGauche !== bilan.attaqueDroit) {
    regles.push({
      id: "R31", nom: "Asymétrie de déroulé (attaque différente)", famille: "ILMI",
      priorite: "IMPORTANT", declenchee: true, elements: [],
    });
    alertes.push("⚠ R31 — Attaque du pas différente G/D : semelles personnalisées appliquées pour chaque pied.");
  }

  // ══════════════════════════════════════
  // FAMILLE 9 — Activités / profils (R32-R36)
  // ══════════════════════════════════════

  if (activite === "sport") {
    regles.push({
      id: "R32", nom: "Activité sport / running", famille: "Activité",
      priorite: "IMPORTANT", declenchee: true,
      elements: [{
        elementId: "topsheet", nom: "Top sheet renforcé", cote: "bilateral",
        parametres: { epaisseur: 2.0 },
        justification: "Retour d'énergie + stabilité pour l'impact répété (R32).",
        regleSource: "R32",
      }],
    });
  }

  if (activite === "travail-debout") {
    regles.push({
      id: "R33", nom: "Activité travail debout", famille: "Activité",
      priorite: "IMPORTANT", declenchee: true,
      elements: [
        {
          elementId: "talonnette", nom: "Talonnette amortissante", cote: "bilateral",
          parametres: { hauteur: 5, profondeur: 2, rigidite: "Confort" },
          justification: "Confort prolongé pour station debout >6h/jour (R33).",
          regleSource: "R33",
        },
        {
          elementId: "topsheet", nom: "Top sheet épais", cote: "bilateral",
          parametres: { epaisseur: 2.0 },
          justification: "Confort surface de contact (R33).",
          regleSource: "R33",
        },
      ],
    });
  }

  if (activite === "diabetique") {
    regles.push({
      id: "R34", nom: "Profil diabétique (sensible)", famille: "Activité",
      priorite: "CRITIQUE", declenchee: true,
      elements: [{
        elementId: "topsheet", nom: "Top sheet épais diabétique", cote: "bilateral",
        parametres: { epaisseur: 2.5, densiteReduite: true },
        justification: "Neuropathie diabétique : éviter absolument les points de pression (R34).",
        regleSource: "R34",
      }],
    });
    alertes.push("⚠ R34 — Patient diabétique : TOUTE la semelle en rigidité Décharge. PAS d'éléments rigides.");
  }

  if (age !== null && age >= 70) {
    regles.push({
      id: "R35", nom: "Senior (>70 ans)", famille: "Activité",
      priorite: "IMPORTANT", declenchee: true,
      elements: [
        {
          elementId: "talonnette", nom: "Cup talon large senior", cote: "bilateral",
          parametres: { hauteur: 5, profondeur: 2, rigidite: "Confort" },
          justification: "Population à risque de chute : stabilité maximale (R35).",
          regleSource: "R35",
        },
        {
          elementId: "topsheet", nom: "Top sheet souple", cote: "bilateral",
          parametres: { epaisseur: 2.0 },
          justification: "Confort surface senior (R35).",
          regleSource: "R35",
        },
      ],
    });
  }

  if (poids !== null && poids > 90) {
    regles.push({
      id: "R36", nom: "Surpoids (>90kg)", famille: "Activité",
      priorite: "IMPORTANT", declenchee: true,
      elements: [{
        elementId: "base", nom: "Base épaisse renforcée", cote: "bilateral",
        parametres: { epaisseurGlobale: 4, rigidite: "Soutien" },
        justification: "Charge élevée : lattice doit résister sans s'écraser (R36).",
        regleSource: "R36",
      }],
    });
  }

  // ══════════════════════════════════════
  // FAMILLE 10 — Antécédents / cas complexes (R37-R44)
  // ══════════════════════════════════════

  if (bilan.chirurgiePied) {
    regles.push({
      id: "R37", nom: "Antécédent chirurgie du pied", famille: "Antécédents",
      priorite: "CRITIQUE", declenchee: true,
      elements: [{
        elementId: "topsheet", nom: "Top sheet épais post-chirurgie", cote: "bilateral",
        parametres: { epaisseur: 2.5 },
        justification: "Tissu cicatriciel fragile, éviter toute pression (R37).",
        regleSource: "R37",
      }],
    });
  }

  for (const c of cotes) {
    if (hasTendinite(bilan, c)) {
      regles.push({
        id: `R38-${c}`, nom: "Tendinite d'Achille", famille: "Antécédents",
        priorite: "CRITIQUE", declenchee: true,
        elements: [{
          elementId: "talonnette", nom: "Talonnette rehausse Achille", cote: c,
          parametres: { hauteur: 7, profondeur: 4, rigidite: "Soutien" },
          justification: "Rehausser le talon détend le tendon d'Achille (R38).",
          regleSource: "R38",
        }],
      });
    }
  }

  if (bilan.douleurs.length > 3) {
    regles.push({
      id: "R39", nom: "Plusieurs douleurs cumulées (>3)", famille: "Antécédents",
      priorite: "CRITIQUE", declenchee: true,
      elements: [{
        elementId: "topsheet", nom: "Top sheet généralisé épais", cote: "bilateral",
        parametres: { epaisseur: 2.5 },
        justification: "Multi-douleurs = possible trouble postural global (R39).",
        regleSource: "R39",
      }],
    });
    alertes.push("⚠ R39 — Plus de 3 zones douloureuses : bilan complet recommandé.");
  }

  for (const c of cotes) {
    const angle = c === "gauche" ? bilan.angleMarcheGauche : bilan.angleMarcheDroit;
    if (angle < -5) {
      regles.push({
        id: `R40-${c}`, nom: "Angle marche anormal (in-toeing)", famille: "Antécédents",
        priorite: "STANDARD", declenchee: true,
        elements: [{
          elementId: "coin_pron_ant", nom: "Coin pronateur antérieur", cote: c,
          parametres: { angle: 3 },
          justification: "Corriger légèrement le pattern de marche (pieds qui rentrent) (R40).",
          regleSource: "R40",
        }],
      });
    }
    if (angle > 15) {
      regles.push({
        id: `R41-${c}`, nom: "Angle marche anormal (out-toeing)", famille: "Antécédents",
        priorite: "STANDARD", declenchee: true,
        elements: [{
          elementId: "coin_supi_ant", nom: "Coin supinateur antérieur", cote: c,
          parametres: { angle: 3 },
          justification: "Ramener l'axe de marche (pieds qui sortent) (R41).",
          regleSource: "R41",
        }],
      });
    }
  }

  for (const c of cotes) {
    const typePied = c === "gauche" ? bilan.typePiedGauche : bilan.typePiedDroit;
    const varus = c === "gauche" ? bilan.varusGauche : bilan.varusDroit;
    const valgus = c === "gauche" ? bilan.valgusGauche : bilan.valgusDroit;

    if ((typePied === "creux-1" || typePied === "creux-2") && varus >= 3) {
      regles.push({
        id: `R42-${c}`, nom: "Pied creux + varus", famille: "Antécédents",
        priorite: "CRITIQUE", declenchee: true,
        elements: [
          {
            elementId: "support_voute", nom: "Support voûte doux", cote: c,
            parametres: { hauteur: 4, rigidite: "Confort" },
            justification: "Pied creux + varus : correction spécifique (R42).",
            regleSource: "R42",
          },
          {
            elementId: "coin_pron_post", nom: "Coin pronateur postérieur", cote: c,
            parametres: { angle: 3 },
            justification: "Corriger le varus associé (R42).",
            regleSource: "R42",
          },
        ],
      });
    }

    if ((typePied === "plat-1" || typePied === "plat-2" || typePied === "plat-3") && valgus >= 3) {
      regles.push({
        id: `R43-${c}`, nom: "Pied plat + valgus (combo typique)", famille: "Antécédents",
        priorite: "CRITIQUE", declenchee: true,
        elements: [
          {
            elementId: "support_voute", nom: "Support voûte Soutien", cote: c,
            parametres: { hauteur: 7, rigidite: "Soutien" },
            justification: "Combinaison très fréquente : correction double (R43).",
            regleSource: "R43",
          },
          {
            elementId: "coin_supi_post", nom: "Coin supinateur postérieur", cote: c,
            parametres: { angle: Math.min(Math.round(valgus / 2), 5) },
            justification: "Proportionnel au degré de valgus (R43).",
            regleSource: "R43",
          },
        ],
      });
    }

    const appui = c === "gauche" ? bilan.appuiGauche : bilan.appuiDroit;
    if (appui === "interne") {
      regles.push({
        id: `R44-${c}`, nom: "Appui interne excessif", famille: "Antécédents",
        priorite: "IMPORTANT", declenchee: true,
        elements: [{
          elementId: "coin_supi_post", nom: "Coin supinateur postérieur", cote: c,
          parametres: { angle: 3 },
          justification: "Le pied charge trop vers l'intérieur, rééquilibrer (R44).",
          regleSource: "R44",
        }],
      });
    }
  }

  // ══════════════════════════════════════
  // FAMILLE 11 — Règles génériques (R45-R52)
  // ══════════════════════════════════════

  // R45 — Pas de pathologie
  const aucunePathologie =
    bilan.fasciitePlantaire === "non" &&
    bilan.epineCalcaneenne === "non" &&
    bilan.halluxValgus === "non" &&
    bilan.metatarsalgie === "non" &&
    bilan.morton.cote === "non" &&
    bilan.tendiniteAchille === "non" &&
    !bilan.typePiedGauche &&
    !bilan.typePiedDroit &&
    bilan.valgusGauche < 2 && bilan.valgusDroit < 2 &&
    bilan.varusGauche < 2 && bilan.varusDroit < 2;

  if (aucunePathologie) {
    regles.push({
      id: "R45", nom: "Pas de pathologie : marche normale", famille: "Génériques",
      priorite: "PREFERENCE", declenchee: true, elements: [],
    });
  }

  // R46 — Douleur voûte sans pied plat/creux
  const douleurVoute = bilan.douleurs.some(d => d.zone === "voute");
  if (douleurVoute && !bilan.typePiedGauche && !bilan.typePiedDroit) {
    regles.push({
      id: "R46", nom: "Douleur voûte sans pied plat/creux", famille: "Génériques",
      priorite: "STANDARD", declenchee: true,
      elements: [{
        elementId: "support_voute", nom: "Support voûte doux", cote: "bilateral",
        parametres: { hauteur: 4, rigidite: "Confort" },
        justification: "Soutien préventif pour éviter aggravation (R46).",
        regleSource: "R46",
      }],
    });
  }

  // R47 — Douleur avant-pied sans pathologie précise
  const douleurAvant = bilan.douleurs.some(d => d.zone === "avant-pied");
  const hasAvantPatho = bilan.metatarsalgie !== "non" || bilan.morton.cote !== "non" || bilan.halluxValgus !== "non";
  if (douleurAvant && !hasAvantPatho) {
    regles.push({
      id: "R47", nom: "Douleur avant-pied sans pathologie précise", famille: "Génériques",
      priorite: "STANDARD", declenchee: true,
      elements: [
        {
          elementId: "pelote_mt", nom: "Pelote métatarsienne", cote: "bilateral",
          parametres: { hauteur: 4, diametre: 36 },
          justification: "Amortir la zone sensible avant-pied (R47).",
          regleSource: "R47",
        },
        {
          elementId: "topsheet", nom: "Top sheet renforcé", cote: "bilateral",
          parametres: { epaisseur: 2.0 },
          justification: "Amortissement surface (R47).",
          regleSource: "R47",
        },
      ],
    });
  }

  // R48 — Enfant/ado
  if (age !== null && age < 18) {
    regles.push({
      id: "R48", nom: "Enfant / adolescent (<18 ans)", famille: "Génériques",
      priorite: "CRITIQUE", declenchee: true, elements: [],
    });
    alertes.push("⚠ R48 — Patient mineur : pied en croissance, pas de correction trop rigide. Renouvellement fréquent recommandé.");
  }

  // R49 — Profil neutre mais douleurs générales
  const douleursSansPathologie = bilan.douleurs.length >= 2 && aucunePathologie;
  if (douleursSansPathologie) {
    regles.push({
      id: "R49", nom: "Profil neutre mais douleurs générales", famille: "Génériques",
      priorite: "IMPORTANT", declenchee: true,
      elements: [{
        elementId: "topsheet", nom: "Top sheet épais", cote: "bilateral",
        parametres: { epaisseur: 2.5 },
        justification: "Douleur sans cause identifiée : amortir au maximum (R49).",
        regleSource: "R49",
      }],
    });
    alertes.push("ℹ R49 — Douleurs sans pathologie claire : envisager une orientation complémentaire.");
  }

  // R50 — Top sheet par défaut
  regles.push({
    id: "R50", nom: "Top sheet par défaut", famille: "Génériques",
    priorite: "OPTIONNEL", declenchee: true,
    elements: [{
      elementId: "topsheet", nom: "Top sheet", cote: "bilateral",
      parametres: { epaisseur: 1.5 },
      justification: "Surface de contact confortable par défaut (R50).",
      regleSource: "R50",
    }],
  });

  // R51 — Asymétrie importante entre pieds
  const gradeNum = (t: string | null): number => {
    if (!t) return 0;
    if (t === "normal") return 0;
    if (t.startsWith("plat")) return parseInt(t.split("-")[1]);
    if (t.startsWith("creux")) return -(parseInt(t.split("-")[1]));
    return 0;
  };
  const diff = Math.abs(gradeNum(bilan.typePiedGauche) - gradeNum(bilan.typePiedDroit));
  if (diff >= 2) {
    regles.push({
      id: "R51", nom: "Alerte asymétrie importante (≥2 grades)", famille: "Génériques",
      priorite: "CRITIQUE", declenchee: true, elements: [],
    });
    alertes.push("⚠ R51 — Asymétrie importante entre les deux pieds (≥2 grades) : vérifier le bilan, peut cacher une pathologie systémique.");
  }

  // ── Détection des conflits ──────────────────────────────────────

  const conflits: Conflit[] = detecterConflits(regles);

  // ── Fusion des éléments non-conflictuels ────────────────────────

  const elementsFusion = fusionnerElements(regles, conflits);

  return {
    reglesDeeclenchees: regles.filter(r => r.declenchee),
    elementsFusion,
    conflits,
    alertes,
  };
}

// ── Détection des conflits ───────────────────────────────────────

function detecterConflits(regles: ResultatRegle[]): Conflit[] {
  const conflits: Conflit[] = [];
  const elementsByKey = new Map<string, { regle: string; element: ElementPropose }[]>();
  const byCote = new Map<CoteSemelle, Set<string>>();

  for (const regle of regles) {
    for (const el of regle.elements) {
      const key = `${el.elementId}:${el.cote}`;
      if (!elementsByKey.has(key)) elementsByKey.set(key, []);
      elementsByKey.get(key)!.push({ regle: regle.id, element: el });
      if (!byCote.has(el.cote)) byCote.set(el.cote, new Set());
      byCote.get(el.cote)!.add(el.elementId);
    }
  }

  for (const [cote, ids] of byCote) {
    const oppositions: [string, string, string][] = [
      ["coin_supi_post", "coin_pron_post", "Correction arrière-pied opposée"],
      ["coin_supi_ant", "coin_pron_ant", "Correction avant-pied opposée"],
    ];
    for (const [a, b, libelle] of oppositions) {
      if (ids.has(a) && ids.has(b)) {
        const items = [...(elementsByKey.get(`${a}:${cote}`) || []), ...(elementsByKey.get(`${b}:${cote}`) || [])];
        conflits.push({
          elementId: `${a}_vs_${b}`,
          nom: libelle,
          cote,
          nature: "conflit",
          libelle: "Conflit clinique",
          propositions: items.map(i => ({
            regle: i.regle,
            parametres: { element: i.element.nom, ...i.element.parametres },
            justification: i.element.justification,
          })),
        });
      }
    }
  }

  for (const [key, items] of elementsByKey) {
    if (items.length > 1) {
      // Vérifier si les paramètres diffèrent réellement
      const firstParams = JSON.stringify(items[0].element.parametres);
      const allSame = items.every(i => JSON.stringify(i.element.parametres) === firstParams);
      if (!allSame) {
        const [elementId, cote] = key.split(":");
        conflits.push({
          elementId,
          nom: items[0].element.nom,
          cote: cote as CoteSemelle,
          nature: "ajustement",
          libelle: "Paramètres à arbitrer",
          propositions: items.map(i => ({
            regle: i.regle,
            parametres: i.element.parametres,
            justification: i.element.justification,
          })),
        });
      }
    }
  }

  return conflits;
}

// ── Fusion des éléments non-conflictuels ────────────────────────

function fusionnerElements(regles: ResultatRegle[], conflits: Conflit[]): ElementPropose[] {
  const conflitKeys = new Set(conflits.filter(c => c.nature === "ajustement").map(c => `${c.elementId}:${c.cote}`));
  const seen = new Set<string>();
  const fusion: ElementPropose[] = [];

  // Trier par priorité (CRITIQUE en premier)
  const prioriteOrdre: Priorite[] = ["CRITIQUE", "IMPORTANT", "STANDARD", "OPTIONNEL", "PREFERENCE"];
  const reglesSorted = [...regles].sort((a, b) =>
    prioriteOrdre.indexOf(a.priorite) - prioriteOrdre.indexOf(b.priorite)
  );

  for (const regle of reglesSorted) {
    for (const el of regle.elements) {
      const key = `${el.elementId}:${el.cote}`;
      if (conflitKeys.has(key)) continue; // Géré séparément
      if (!seen.has(key)) {
        seen.add(key);
        fusion.push(enrichirElementConception(el));
      }
    }
  }

  return fusion;
}
