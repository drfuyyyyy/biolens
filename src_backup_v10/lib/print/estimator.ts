// ════════════════════════════════════════════════════════════════
// ESTIMATOR — Calcul temps d'impression + coût matière
// Analyse le STL pour en déduire les métriques d'impression
// ════════════════════════════════════════════════════════════════

import { MateriauType, PrintEstimate } from "../types";
import { MATERIAUX } from "../../theme/tokens";

// Paramètres d'impression typiques Sidewinder X1 TPU 95A
const PRINT_PARAMS = {
  layerHeight: 0.28,      // mm
  nozzleDiameter: 0.4,    // mm
  speedWalls: 25,         // mm/s
  speedInfill: 30,        // mm/s
  filamentDiameter: 1.75, // mm (diamètre fil)
  retractTime: 0.8,       // s par retract
};

/**
 * Analyse un STL ASCII pour compter les triangles et estimer le volume.
 */
export function analyzeSTL(stlContent: string): { triangles: number; volumeMm3: number } {
  const triangles = (stlContent.match(/facet normal/g) || []).length;

  // Parser les vertices pour calcul volume par méthode divergence
  const vertexRegex = /vertex\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)/g;
  const vertices: number[][] = [];
  let m;
  while ((m = vertexRegex.exec(stlContent)) !== null) {
    vertices.push([parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])]);
  }

  // Volume signé par tétraèdres depuis l'origine (formule divergence)
  let volume = 0;
  for (let i = 0; i < vertices.length; i += 3) {
    const [x1, y1, z1] = vertices[i];
    const [x2, y2, z2] = vertices[i + 1];
    const [x3, y3, z3] = vertices[i + 2];
    volume += (
      x1 * (y2 * z3 - y3 * z2) +
      x2 * (y3 * z1 - y1 * z3) +
      x3 * (y1 * z2 - y2 * z1)
    ) / 6;
  }
  // On prend la valeur absolue (le signe dépend du sens des normales)
  // Mais attention: cette méthode surestime fortement pour un STL en murs.
  // Pour un STL en murs fins, on utilise plutôt l'approximation par triangles.

  // Approximation alternative pour STL en murs fins :
  // Volume ≈ surface latérale totale × épaisseur mur / 2
  // Le nombre de murs × leur longueur moyenne nous donne une estimation plus juste.
  return {
    triangles,
    volumeMm3: Math.abs(volume),
  };
}

/**
 * Estime le temps d'impression et le coût matière pour un STL donné.
 */
export function estimatePrint(
  stlContent: string,
  materiau: MateriauType = "tpu95a"
): PrintEstimate {
  const { triangles, volumeMm3 } = analyzeSTL(stlContent);

  // Correction pour STL en murs : volume réel = volume_raw × 0.15 (approximation empirique)
  // Car le STL en serpentins a beaucoup de "vide" dans le bbox
  const volumeReelMm3 = volumeMm3 * 0.15;
  const volumeCm3 = volumeReelMm3 / 1000;

  // Masse à partir de la densité
  const mat = MATERIAUX[materiau];
  const poidsG = volumeCm3 * mat.densite;

  // Longueur de filament consommée
  const sectionFilament = Math.PI * (PRINT_PARAMS.filamentDiameter / 2) ** 2; // mm²
  const longueurFilamentMm = volumeReelMm3 / sectionFilament;
  const longueurFilamentM = longueurFilamentMm / 1000;

  // Estimation temps d'impression
  // 60% sur murs périmètre + 40% sur lattice interne
  const longueurExtrusionMm = longueurFilamentMm * 2.5; // facteur empirique (compression fil→extrudé)
  const tempsBase = longueurExtrusionMm / ((PRINT_PARAMS.speedWalls + PRINT_PARAMS.speedInfill) / 2);
  // + temps retracts : 1 retract estimé tous les 30 triangles murs
  const nbRetracts = Math.floor(triangles / 60);
  const tempsRetracts = nbRetracts * PRINT_PARAMS.retractTime;
  const tempsTotalS = tempsBase + tempsRetracts;
  const tempsImpressionMin = tempsTotalS / 60;

  // Coût matière
  const coutMatiereEur = (poidsG / 1000) * mat.prixKg;

  return {
    triangles,
    volumeCm3: +volumeCm3.toFixed(2),
    poidsG: +poidsG.toFixed(1),
    longueurFilamentM: +longueurFilamentM.toFixed(1),
    tempsImpressionMin: Math.round(tempsImpressionMin),
    coutMatiereEur: +coutMatiereEur.toFixed(2),
  };
}

/**
 * Formate le temps d'impression en texte lisible.
 */
export function formatPrintTime(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}min`;
}
