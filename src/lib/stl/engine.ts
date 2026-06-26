// ════════════════════════════════════════════════════════════════
// ENGINE — Orchestrateur principal de génération STL NeuroLattice
//
// Architecture ouverte v10 + serpentins continus v11 :
//   1. Plaque TOP (topographie clinique)
//   2. Plaque BOTTOM (plane)
//   3. Bord périmètre avec cup talon automatique
//   4. Lattice par zone (13 structures disponibles)
//   5. Décharges sélectives localisées (nouveaux îlots creux)
// ════════════════════════════════════════════════════════════════

import { NLConfig, ConfectionParams } from "../types";
import { NL_POINTURE_MM } from "../../theme/tokens";
import { FOOT_NORM, FOOT_TRIS } from "./foot";
import { triSTL, genWallSeg, genPlate, pointInPoly } from "./geometry";
import { PATTERN_MAP } from "./patterns";

// Constantes du moteur
const WALL_T = 0.80;   // épaisseur mur lattice (1 ligne buse 0.4mm + overlap)
const SKIN_T = 0.60;   // épaisseur skins top/bottom
const PERIM_T = 1.00;  // épaisseur bord périmètre
const HEEL_CUP_BONUS = 3.0;  // +mm sur le périmètre talon (stabilisation)

/**
 * Génère le lattice d'une zone clinique en sélectionnant le bon pattern.
 */
function genZoneLattice(
  zxMin: number, zxMax: number,
  zyMin: number, zyMax: number,
  zBot: number, zTop: number,
  z: { structure: string; densite: number },
  poly: [number, number][],
  acc: string[]
): void {
  if (zTop - zBot < 0.4) return;
  // Taille cellule : 44%→3.5mm | 5%→12mm (grandes cellules pour zones souples)
  const cs = Math.max(3.5, 12.0 - (z.densite / 44) * 8.5);
  const wt = Math.min(1.4, Math.max(0.7, WALL_T + (z.densite - 15) / 60));

  const pattern = PATTERN_MAP[z.structure] ?? PATTERN_MAP.hexagonale;
  pattern(zxMin, zxMax, zyMin, zyMax, zBot, zTop, cs, wt, poly, acc);
}

/**
 * Fonction principale — génère le STL complet pour un pied donné.
 */
export function genNLStl(
  config: NLConfig,
  side: string,
  confection?: ConfectionParams
): string {
  const [L, W] = NL_POINTURE_MM[config.pointure] ?? [config.longueur, config.largeur];
  const H = config.epaisseur;
  const mirror = side.toLowerCase().includes("droit");

  // Projection du polygone anatomique en mm
  const poly: [number, number][] = FOOT_NORM.map(([fx, fy]) => [
    (mirror ? 1 - fx : fx) * W,
    fy * L,
  ]);
  const N = FOOT_NORM.length;

  // ── Topographie Z (lissage gaussien inter-zones) ──────────────
  const topZ: number[] = FOOT_NORM.map(([fxOrig, fy]) => {
    const fxReal = mirror ? 1 - fxOrig : fxOrig;
    let tw = 0, wh = 0;
    Object.values(config.zones).forEach(z => {
      if (z.hauteur <= 0) return;
      const zxMin = mirror ? 1 - z.normX - z.normW : z.normX;
      const dx = Math.abs(fxReal - (zxMin + z.normW / 2)) / (z.normW / 2 + 0.1);
      const dy = Math.abs(fy - (z.normY + z.normH / 2)) / (z.normH / 2 + 0.1);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 1.8) return;
      const w = Math.exp(-dist * dist * 0.8);
      let dz = z.hauteur;
      if (z.correction === "supination")
        dz += Math.max(0, (0.5 - fxOrig) * 2) * Math.min(z.hauteur * 0.4, 3);
      else if (z.correction === "pronation")
        dz += Math.max(0, (fxOrig - 0.5) * 2) * Math.min(z.hauteur * 0.4, 3);
      dz += (z.densite - 10) / 35 * 0.6;
      wh += w * dz;
      tw += w;
    });
    return tw > 0 ? H + Math.max(0.3, wh / tw) : H;
  });

  const sn = `NL_${side.replace(/[^a-zA-Z0-9]/g, "_")}_P${config.pointure}`;
  const acc: string[] = [`solid ${sn}\n`];

  // ── 1. PLAQUE TOP (suit la topographie) ───────────────────────
  genPlate(poly, FOOT_TRIS, topZ, topZ.map(z => z - SKIN_T), acc);

  // ── 2. PLAQUE BOTTOM (plane Z=0 à SKIN_T) ─────────────────────
  genPlate(poly, FOOT_TRIS, FOOT_NORM.map(() => SKIN_T), FOOT_NORM.map(() => 0), acc);

  // ── 3. BORD PÉRIMÈTRE + CUP TALON ─────────────────────────────
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    const [x1, y1] = poly[i], [x2, y2] = poly[j];
    const zb = SKIN_T;
    const baseZt = Math.max(SKIN_T + 0.5, (topZ[i] + topZ[j]) / 2 - SKIN_T);
    const fy1 = y1 / L, fy2 = y2 / L;
    const isHeel = (fy1 + fy2) / 2 > 0.72;
    const heelBonus = isHeel ? HEEL_CUP_BONUS : 0;
    const zt = baseZt + heelBonus;
    genWallSeg(x1, y1, x2, y2, zb, zt, PERIM_T + (isHeel ? 0.3 : 0), acc);
  }

  // ── 4. LATTICE PAR ZONE (13 structures) ───────────────────────
  Object.values(config.zones).forEach(z => {
    const zxMin = (mirror ? 1 - z.normX - z.normW : z.normX) * W;
    const zxMax = zxMin + z.normW * W;
    const zyMin = z.normY * L;
    const zyMax = (z.normY + z.normH) * L;
    const zoneTopZ = H + Math.max(0.5, z.hauteur) + (z.densite - 10) / 35 * 0.6;
    const mBot = SKIN_T;
    const mTop = Math.max(mBot + 0.5, zoneTopZ - SKIN_T);
    genZoneLattice(zxMin, zxMax, zyMin, zyMax, mBot, mTop, z, poly, acc);
  });

  // ── 5. DÉCHARGES SÉLECTIVES (îlots creux localisés, nouveau) ──
  // Les îlots sont des ZONES SANS LATTICE dans la semelle.
  // On les implémente par des murs "cage" circulaires qui créent
  // une frontière physique percevable sous le pied (aucune rigidité
  // au centre, mais un anneau marqué autour).
  if (confection?.dechargesSelectives) {
    for (const d of confection.dechargesSelectives) {
      const cx = d.x * W * (mirror ? -1 : 1) + (mirror ? W : 0);
      const cy = d.y * L;
      if (!pointInPoly(cx, cy, poly)) continue;
      const steps = 24;
      let prev: [number, number] | null = null;
      for (let s = 0; s <= steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        const px = cx + d.rayon * Math.cos(a);
        const py = cy + d.rayon * Math.sin(a);
        if (prev)
          genWallSeg(prev[0], prev[1], px, py, SKIN_T, SKIN_T + d.profondeur, WALL_T * 1.4, acc);
        prev = [px, py];
      }
    }
  }

  // ── 6. TOP SHEET (couche protectrice amovible, nouveau v14) ──
  // Une fine couche lisse imprimée PAR-DESSUS tous les éléments
  // pour que le pied marche sur une surface plane et uniforme.
  // Positionnée au-dessus de la hauteur max des zones.
  if (config.topSheet?.active && config.topSheet.thickness > 0) {
    const ts = config.topSheet.thickness;
    // Calculer le Z max de toutes les zones pour se placer dessus
    const maxTopZ = Math.max(...topZ);
    const sheetBot = maxTopZ + 0.3;  // 0.3mm d'espace (couche détachable)
    const sheetTop = sheetBot + ts;

    // Plaque lisse sur toute la surface du pied
    const sheetBotArr = FOOT_NORM.map(() => sheetBot);
    const sheetTopArr = FOOT_NORM.map(() => sheetTop);
    genPlate(poly, FOOT_TRIS, sheetTopArr, sheetBotArr, acc);

    // Bord périmètre du top sheet
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      const [x1, y1] = poly[i], [x2, y2] = poly[j];
      genWallSeg(x1, y1, x2, y2, sheetBot, sheetTop, SKIN_T, acc);
    }
  }

  acc.push(`endsolid ${sn}\n`);
  return acc.join("");
}

/**
 * Télécharger un contenu texte sous forme de fichier.
 */
export function downloadSTL(content: string, filename: string): void {
  const blob = new Blob([content], { type: "application/sla" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 1500);
}
