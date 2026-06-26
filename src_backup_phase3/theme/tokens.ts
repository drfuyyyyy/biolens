// ════════════════════════════════════════════════════════════════
// DESIGN TOKENS — Système de design unifié pour BioLens
// Tous les composants importent depuis ici → cohérence garantie
// ════════════════════════════════════════════════════════════════

export const TOKENS = {
  // Couleurs de base
  bg:      "#050514",
  card:    "#0e0e24",
  card2:   "#1a1a2e",
  border:  "#2a2a44",
  text:    "#e2e8f0",
  muted:   "#64748b",
  white:   "#ffffff",

  // Couleurs d'accent
  accent:  "#6366f1",     // violet — identité BioLens
  accent2: "#0ea5e9",     // cyan
  green:   "#10b981",
  orange:  "#f59e0b",
  red:     "#ef4444",
  purple:  "#8b5cf6",
  pink:    "#ec4899",

  // Couleurs sémantiques
  success: "#10b981",
  warning: "#f59e0b",
  error:   "#ef4444",
  info:    "#0ea5e9",

  // Couleurs Cura (preview impression)
  curaWall:  "#00d4e8",
  curaSkin:  "#ffb347",
  curaInfill:"#d97706",
} as const;

// ── Couleurs structures lattice ───────────────────────────────
export const STRUCTURE_COLORS = {
  gyroide:       "#6366f1",
  voronoi:       "#0ea5e9",
  hexagonale:    "#10b981",
  micro_gyroide: "#f59e0b",
  ouvert:        "#ef4444",
  diamant:       "#8b5cf6",
  spirale:       "#ec4899",
  auxetique:     "#f97316",
  octet_truss:   "#06b6d4",
  biomimetic:    "#84cc16",
  schwarz_p:     "#a855f7",
  kagome:        "#14b8a6",
  random_foam:   "#eab308",
} as const;

// ── Métadonnées structures ────────────────────────────────────
export const STRUCTURES_META: Record<string, {
  label: string;
  desc: string;
  color: string;
  category: "classique" | "avancée" | "innovante";
}> = {
  gyroide:       { label:"Gyroïde",          desc:"Surface triplement périodique — amorti omnidirectionnel",     color:"#6366f1", category:"classique" },
  voronoi:       { label:"Voronoï",          desc:"Cellules organiques anisotropes — soutien adaptatif",         color:"#0ea5e9", category:"classique" },
  hexagonale:    { label:"Hexagonale",       desc:"Honeycomb orienté — restitution élastique",                   color:"#10b981", category:"classique" },
  micro_gyroide: { label:"Micro-Gyroïde",    desc:"Gyroïde fine — stimulation proprioceptive",                   color:"#f59e0b", category:"classique" },
  ouvert:        { label:"Lattice ouvert",   desc:"Cellules très espacées — contact doux",                       color:"#ef4444", category:"classique" },
  diamant:       { label:"Diamant",          desc:"Pyramidale 3D — rigide latéral, élastique vertical",          color:"#8b5cf6", category:"classique" },
  spirale:       { label:"Spirale",          desc:"Ressorts hélicoïdaux — retour d'énergie max",                 color:"#ec4899", category:"classique" },
  auxetique:     { label:"Auxétique",        desc:"S'ÉPAISSIT sous compression — coefficient Poisson négatif",    color:"#f97316", category:"innovante" },
  octet_truss:   { label:"Octet Truss",      desc:"Treillis aérospatial — ratio résistance/poids max",            color:"#06b6d4", category:"avancée" },
  biomimetic:    { label:"Bio-mimétique",    desc:"Trabéculaire, mime la structure de l'os humain",              color:"#84cc16", category:"innovante" },
  schwarz_p:     { label:"TPMS Schwarz P",   desc:"Surface minimale triplement périodique — lisse et fluide",    color:"#a855f7", category:"avancée" },
  kagome:        { label:"Kagome",           desc:"Triangles+hexagones — amortissement directionnel",            color:"#14b8a6", category:"avancée" },
  random_foam:   { label:"Random Foam",      desc:"Mousse aléatoire — aspect organique naturel",                 color:"#eab308", category:"innovante" },
};

// ── Couleurs zones anatomiques ────────────────────────────────
export const ZONE_COLORS = {
  talon:   "#6366f1",
  arriere: "#8b5cf6",
  voute:   "#0ea5e9",
  medio:   "#06b6d4",
  avant:   "#f59e0b",
  orteils: "#ef4444",
} as const;

// ── Espacements ───────────────────────────────────────────────
export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

// ── Bordures arrondies ────────────────────────────────────────
export const RADIUS = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 18,
  full: 999,
} as const;

// ── Typographie ───────────────────────────────────────────────
export const FONT = {
  mono: "monospace",
  size: {
    xs: 9,
    sm: 10,
    base: 11,
    md: 12,
    lg: 14,
    xl: 18,
    xxl: 22,
  },
  weight: {
    regular: 400,
    medium: 600,
    bold: 700,
    heavy: 900,
  },
} as const;

// ── Table pointure → dimensions (mm) ──────────────────────────
export const NL_POINTURE_MM: Record<number, [number, number]> = {
  34:[220,72], 35:[227,74], 36:[233,76], 37:[240,78], 38:[247,80],
  39:[253,82], 40:[260,84], 41:[267,86], 42:[273,88], 43:[280,91],
  44:[287,93], 45:[293,95], 46:[300,97], 47:[307,99], 48:[313,101],
};

// ── Matériaux (pour calcul coût + impression) ─────────────────
export const MATERIAUX = {
  tpu95a: { label:"TPU 95A",  shore:95, densite:1.21, prixKg:28, temp:225, color:"#6366f1", desc:"Standard ferme élastique" },
  tpu87a: { label:"TPU 87A",  shore:87, densite:1.18, prixKg:32, temp:220, color:"#0ea5e9", desc:"Souple, diabétique" },
  tpu80a: { label:"TPU 80A",  shore:80, densite:1.15, prixKg:38, temp:210, color:"#10b981", desc:"Ultra-souple, ulcère" },
  pa11:   { label:"PA11",     shore:85, densite:1.03, prixKg:95, temp:240, color:"#f59e0b", desc:"MJF haute précision" },
  eva:    { label:"EVA",      shore:55, densite:0.95, prixKg:12, temp:200, color:"#ef4444", desc:"Fraisé, économique" },
  peba:   { label:"PEBA",     shore:75, densite:1.05, prixKg:85, temp:220, color:"#ec4899", desc:"Retour d'énergie sport" },
} as const;
