// ════════════════════════════════════════════════════════════════
// CONFECTION — Paramètres de confection clinique
// 49 éléments professionnels (42 classiques + 7 nouveaux v11)
// ════════════════════════════════════════════════════════════════

import { ConfElement, ConfectionParams } from "../types";

export const defaultConfElement = (h = 0): ConfElement => ({
  active: false, hauteur: h, angle: 0, longueur: 0, rigidite: "neutre", largeur: 0,
});

export const defaultConfection = (): ConfectionParams => ({
  materiau: "tpu95a",
  shore: 95,

  // Voûtes
  sdvM: defaultConfElement(8),
  sdvA: defaultConfElement(5),
  sdvL: defaultConfElement(4),
  scaphoide: defaultConfElement(5),

  // Coins
  csp: defaultConfElement(3),
  cpp: defaultConfElement(3),
  cap: defaultConfElement(2),
  ctp: defaultConfElement(4),
  basculeLelievre: defaultConfElement(3),
  basculeThomas: defaultConfElement(3),

  // Métatarses
  barreRetroMeta: defaultConfElement(5),
  peloteMeta: defaultConfElement(4),
  nicheMorton: { active: false, espace: 3, profondeur: 2 },
  barreMorton: defaultConfElement(3),
  pincementRetroCapital: defaultConfElement(3),
  creteSousPhalangienne: defaultConfElement(2),
  sousCapitaux: {
    m1: defaultConfElement(2),
    m2: defaultConfElement(2),
    m3: defaultConfElement(2),
    m4: defaultConfElement(2),
    m5: defaultConfElement(2),
  },

  // Talon
  talonnette: { active: false, type: "flex-petite", hauteur: 1.5, angle: 0, base: 0, evidement: 1 },
  coupoleTalon: defaultConfElement(3),
  hemicouleInterne: defaultConfElement(3),
  hemicouleExterne: defaultConfElement(3),

  // Anatomiques
  apophyseScaphoide: defaultConfElement(2),

  // Torsions
  torsionAvantPied: 0,
  torsionLisfranc: 0,
  torsionChopart: 0,
  rotationCalcaneen: 0,
  anglemarche: 0,

  // Spéciaux
  releveurOrteils: defaultConfElement(4),
  coinPayr: defaultConfElement(3),
  creteInterOrteil: defaultConfElement(3),
  peloteDigitale: defaultConfElement(3),
  microPerforations: false,
  semelleSi: false,
  siHauteur: 2,

  // Décharges sélectives (NOUVEAU v11)
  dechargesSelectives: [],
  ilotsUlcere: [],

  // Mesures
  mesures: {
    hauteurTalon: 21,
    hauteurVoute: 17.8,
    hauteurArrierePied: 9.2,
    largeurArrierePied: 51.9,
    largeurAvantPied: 70.3,
    longueur: 151,
  },
});
