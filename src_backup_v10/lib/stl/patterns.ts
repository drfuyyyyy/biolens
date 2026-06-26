// ════════════════════════════════════════════════════════════════
// PATTERNS LATTICE — 13 structures paramétrables
//
// Toutes génèrent des murs verticaux extrudés (2.5D).
// Principe : boustrophédon continu pour minimiser les retracts.
// Entrée : bbox zone + zBot/zTop + taille cellule + épaisseur mur
// Sortie : pousse les triangles STL dans `acc`
// ════════════════════════════════════════════════════════════════

import { genWallSeg, pointInPoly, noise, smoothNoise } from "./geometry";

type Poly = [number, number][];

// ── Type commun ───────────────────────────────────────────────
export type PatternFn = (
  xMin: number, xMax: number, yMin: number, yMax: number,
  zBot: number, zTop: number,
  cs: number, wt: number,
  poly: Poly, acc: string[]
) => void;

// ════════════════════════════════════════════════════════════════
// STRUCTURES CLASSIQUES
// ════════════════════════════════════════════════════════════════

/** GYROÏDE — ondes sinusoïdales croisées */
export const genGyroide: PatternFn = (xMin, xMax, yMin, yMax, zBot, zTop, cs, wt, poly, acc) => {
  const lam = cs * 2.2, amp = cs * 0.42, res = Math.max(1.5, cs / 3);

  // Famille X
  for (let r = 0; r <= (yMax - yMin) / cs + 1; r++) {
    const by = yMin + r * cs;
    let px = xMin, py = by + amp * Math.sin(2 * Math.PI * xMin / lam);
    for (let x = xMin + res; x <= xMax + res / 2; x += res) {
      const cx = Math.min(x, xMax);
      const cy = by + amp * Math.sin(2 * Math.PI * cx / lam);
      if (pointInPoly((px + cx) / 2, (py + cy) / 2, poly))
        genWallSeg(px, py, cx, cy, zBot, zTop, wt, acc);
      px = cx; py = cy;
    }
  }

  // Famille Y (croisée, décalage λ/2)
  const resY = Math.max(1.5, cs / 3);
  const nRowsY = Math.ceil((xMax - xMin) / (cs * 1.1)) + 1;
  for (let r = 0; r <= nRowsY; r++) {
    const bx = xMin + r * cs * 1.1;
    if (bx > xMax + cs) break;
    const dir = r % 2 === 0 ? 1 : -1;
    const yStart = dir > 0 ? yMin : yMax;
    const yEnd = dir > 0 ? yMax : yMin;
    const raw = yEnd - yStart;
    if (Math.abs(raw) < 0.1) continue;
    const step = (raw / Math.abs(raw)) * resY;
    let prevX: number | null = null, prevY: number | null = null;
    for (let y = yStart; dir > 0 ? y <= yEnd + 0.001 : y >= yEnd - 0.001; y += step) {
      const cy = dir > 0 ? Math.min(y, yMax) : Math.max(y, yMin);
      const modX = bx + amp * 0.8 * Math.sin(2 * Math.PI * cy / lam + Math.PI / 2 + (r % 2) * Math.PI);
      const cx = Math.max(xMin, Math.min(xMax, modX));
      if (prevX !== null && prevY !== null) {
        if (pointInPoly((prevX + cx) / 2, (prevY + cy) / 2, poly))
          genWallSeg(prevX, prevY, cx, cy, zBot, zTop, wt * 0.85, acc);
      }
      prevX = cx; prevY = cy;
    }
  }
};

/** MICRO-GYROÏDE — gyroïde 2× plus dense */
export const genMicroGyroide: PatternFn = (xMin, xMax, yMin, yMax, zBot, zTop, cs, wt, poly, acc) => {
  genGyroide(xMin, xMax, yMin, yMax, zBot, zTop, cs * 0.5, wt * 0.75, poly, acc);
};

/** HEXAGONALE — honeycomb régulier (ou irrégulier si voronoi=true) */
export function genHexLattice(
  xMin: number, xMax: number, yMin: number, yMax: number,
  zBot: number, zTop: number, cs: number, wt: number,
  poly: Poly, acc: string[], irregular: boolean
): void {
  const R = cs, rX = R * Math.sqrt(3) / 2, rY = R;
  const nCx = Math.ceil((xMax - xMin) / (rX * 2)) + 3;
  const nCy = Math.ceil((yMax - yMin) / (rY * 1.5)) + 3;

  for (let col = 0; col < nCx; col++) {
    for (let row = 0; row < nCy; row++) {
      const cx = xMin - rX + col * rX * 2 + (row % 2) * rX + (irregular ? noise(col, row, cs * 0.22) : 0);
      const cy = yMin - rY + row * rY * 1.5 + (irregular ? noise(row, col, cs * 0.22) : 0);
      const rotOff = irregular ? Math.PI / 6 : 0;
      const pts: [number, number][] = Array.from({ length: 6 }, (_, k) => {
        const a = rotOff + k * Math.PI / 3;
        return [
          cx + R * 0.93 * Math.cos(a) + (irregular ? noise(k, row + col, cs * 0.1) : 0),
          cy + R * 0.93 * Math.sin(a) + (irregular ? noise(k * 2, row * 3, cs * 0.1) : 0),
        ];
      });
      const edges = irregular ? [0, 1, 2, 3, 4, 5] : [0, 1, 2];
      for (const k of edges) {
        const [ax, ay] = pts[k], [bx, by] = pts[(k + 1) % 6];
        const mx = (ax + bx) / 2, my = (ay + by) / 2;
        if (!pointInPoly(mx, my, poly)) continue;
        if (!irregular && Math.atan2(by - ay, bx - ax) < -0.1) continue;
        genWallSeg(ax, ay, bx, by, zBot, zTop, wt, acc);
      }
    }
  }
}

export const genHexagonale: PatternFn = (xMin, xMax, yMin, yMax, zBot, zTop, cs, wt, poly, acc) =>
  genHexLattice(xMin, xMax, yMin, yMax, zBot, zTop, cs, wt, poly, acc, false);

export const genVoronoi: PatternFn = (xMin, xMax, yMin, yMax, zBot, zTop, cs, wt, poly, acc) =>
  genHexLattice(xMin, xMax, yMin, yMax, zBot, zTop, cs * 1.1, wt, poly, acc, true);

/** OUVERT — lignes droites très espacées (décharge maximale) */
export const genOuvert: PatternFn = (xMin, xMax, yMin, yMax, zBot, zTop, cs, wt, poly, acc) => {
  const spacing = cs * 1.8;
  for (let r = 0; r <= (yMax - yMin) / spacing + 1; r++) {
    const y = yMin + r * spacing;
    let startX: number | null = null;
    for (let x = xMin; x <= xMax + 1; x += 1) {
      const inside = x <= xMax && pointInPoly(x, y, poly);
      if (inside && startX === null) startX = x;
      if (!inside && startX !== null) {
        genWallSeg(startX, y, x - 1, y, zBot, zTop, wt * 1.3, acc);
        startX = null;
      }
    }
    if (startX !== null) genWallSeg(startX, y, xMax, y, zBot, zTop, wt * 1.3, acc);
  }
  for (let c = 0; c <= (xMax - xMin) / spacing + 1; c++) {
    const x = xMin + c * spacing;
    let startY: number | null = null;
    for (let y = yMin; y <= yMax + 1; y += 1) {
      const inside = y <= yMax && pointInPoly(x, y, poly);
      if (inside && startY === null) startY = y;
      if (!inside && startY !== null) {
        genWallSeg(x, startY, x, y - 1, zBot, zTop, wt * 1.3, acc);
        startY = null;
      }
    }
    if (startY !== null) genWallSeg(x, startY, x, yMax, zBot, zTop, wt * 1.3, acc);
  }
};

/** DIAMANT — serpentins diagonaux croisés */
export const genDiamant: PatternFn = (xMin, xMax, yMin, yMax, zBot, zTop, cs, wt, poly, acc) => {
  const res = Math.max(1.5, cs / 3);
  // Diagonale positive
  for (let r = 0; r <= (yMax - yMin) / cs + 1; r++) {
    const by = yMin + r * cs;
    let px = xMin, py = by;
    for (let x = xMin + res; x <= xMax + res / 2; x += res) {
      const cx = Math.min(x, xMax);
      const cy = by + (cx - xMin) * 0.5;
      if (pointInPoly((px + cx) / 2, (py + cy) / 2, poly))
        genWallSeg(px, py, cx, cy, zBot, zTop, wt, acc);
      px = cx; py = cy;
    }
  }
  // Diagonale négative (croisée)
  for (let r = 0; r <= (yMax - yMin) / cs + 1; r++) {
    const by = yMin + r * cs;
    let px = xMin, py = by;
    for (let x = xMin + res; x <= xMax + res / 2; x += res) {
      const cx = Math.min(x, xMax);
      const cy = by - (cx - xMin) * 0.5;
      if (pointInPoly((px + cx) / 2, (py + cy) / 2, poly))
        genWallSeg(px, py, cx, cy, zBot, zTop, wt * 0.8, acc);
      px = cx; py = cy;
    }
  }
};

/** SPIRALE — concentrique depuis le centre de la zone */
export const genSpirale: PatternFn = (xMin, xMax, yMin, yMax, zBot, zTop, cs, wt, poly, acc) => {
  const cx = (xMin + xMax) / 2, cy = (yMin + yMax) / 2;
  const rMax = Math.sqrt(((xMax - xMin) / 2) ** 2 + ((yMax - yMin) / 2) ** 2);
  const nTurns = Math.ceil(rMax / cs);
  const steps = 24;
  for (let t = 0; t < nTurns; t++) {
    const r0 = t * cs + cs * 0.3, r1 = r0 + cs * 0.5;
    let prev: [number, number] | null = null;
    for (let s = 0; s <= steps; s++) {
      const tt = s / steps, a = tt * Math.PI * 2;
      const r = r0 + tt * (r1 - r0);
      const px = cx + r * Math.cos(a), py = cy + r * Math.sin(a);
      if (px < xMin || px > xMax || py < yMin || py > yMax || !pointInPoly(px, py, poly)) {
        prev = null;
        continue;
      }
      if (prev) genWallSeg(prev[0], prev[1], px, py, zBot, zTop, wt, acc);
      prev = [px, py];
    }
  }
};

// ════════════════════════════════════════════════════════════════
// NOUVELLES STRUCTURES v11 — Innovation BioLens
// ════════════════════════════════════════════════════════════════

/**
 * AUXÉTIQUE — s'épaissit sous compression (coefficient de Poisson négatif).
 * Structure : "re-entrant honeycomb" = chevrons pointés vers l'intérieur.
 */
export const genAuxetique: PatternFn = (xMin, xMax, yMin, yMax, zBot, zTop, cs, wt, poly, acc) => {
  const w = cs, h = cs * 1.2;
  const nCx = Math.ceil((xMax - xMin) / w) + 2;
  const nCy = Math.ceil((yMax - yMin) / h) + 2;
  for (let col = 0; col < nCx; col++) {
    for (let row = 0; row < nCy; row++) {
      const cx = xMin + col * w, cy = yMin + row * h;
      // Bowtie (re-entrant) — 4 chevrons pointant vers le centre
      const inset = w * 0.25;
      const top: [number, number]    = [cx + w / 2, cy];
      const bot: [number, number]    = [cx + w / 2, cy + h];
      const center: [number, number] = [cx + w / 2, cy + h / 2];
      const left1: [number, number]  = [cx + inset, cy + h * 0.25];
      const left2: [number, number]  = [cx + inset, cy + h * 0.75];
      const right1: [number, number] = [cx + w - inset, cy + h * 0.25];
      const right2: [number, number] = [cx + w - inset, cy + h * 0.75];

      const segments: [[number, number], [number, number]][] = [
        [top, left1], [top, right1],
        [left1, center], [right1, center],
        [center, left2], [center, right2],
        [left2, bot], [right2, bot],
      ];
      for (const [a, b] of segments) {
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        if (pointInPoly(mx, my, poly))
          genWallSeg(a[0], a[1], b[0], b[1], zBot, zTop, wt, acc);
      }
    }
  }
};

/**
 * OCTET TRUSS — treillis 3D aérospatial (projection 2D).
 * Combine triangulations + colonnes verticales → ratio résistance/poids max.
 */
export const genOctetTruss: PatternFn = (xMin, xMax, yMin, yMax, zBot, zTop, cs, wt, poly, acc) => {
  const w = cs * 1.1, h = cs * 1.1;
  const nCx = Math.ceil((xMax - xMin) / w) + 2;
  const nCy = Math.ceil((yMax - yMin) / h) + 2;
  for (let col = 0; col < nCx; col++) {
    for (let row = 0; row < nCy; row++) {
      const x0 = xMin + col * w, y0 = yMin + row * h;
      const x1 = x0 + w, y1 = y0 + h;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;

      // 4 côtés (seulement droit et haut pour éviter doublons)
      const edges: [[number, number], [number, number]][] = [
        [[x0, y0], [x1, y0]],       // haut
        [[x0, y0], [x0, y1]],       // gauche
        // Diagonales depuis le centre vers les 4 coins
        [[cx, cy], [x0, y0]],
        [[cx, cy], [x1, y0]],
        [[cx, cy], [x0, y1]],
        [[cx, cy], [x1, y1]],
      ];
      for (const [a, b] of edges) {
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        if (pointInPoly(mx, my, poly))
          genWallSeg(a[0], a[1], b[0], b[1], zBot, zTop, wt, acc);
      }
    }
  }
};

/**
 * BIOMIMETIC — trabéculaire, mime la structure de l'os humain.
 * Courbes orientées selon un champ de "contraintes" simulé.
 */
export const genBiomimetic: PatternFn = (xMin, xMax, yMin, yMax, zBot, zTop, cs, wt, poly, acc) => {
  const res = Math.max(1.5, cs / 3);
  // Axes principaux : longitudinal (Y) + radial depuis le centre
  const cx = (xMin + xMax) / 2, cy = (yMin + yMax) / 2;

  // Familles de courbes alignées sur les "lignes de force"
  const nLines = Math.ceil((xMax - xMin) / (cs * 0.9)) + 1;
  for (let l = 0; l < nLines; l++) {
    const baseX = xMin + l * cs * 0.9;
    let prev: [number, number] | null = null;
    for (let y = yMin; y <= yMax; y += res) {
      // Courbe : base X modulée par un noise + attraction vers le centre
      const dx = (cx - baseX) * 0.1;
      const perturbation = smoothNoise(baseX * 0.3, y * 0.3) * cs * 0.4;
      const px = baseX + dx * ((y - yMin) / (yMax - yMin)) + perturbation;
      if (!pointInPoly(px, y, poly)) {
        prev = null;
        continue;
      }
      if (prev) genWallSeg(prev[0], prev[1], px, y, zBot, zTop, wt, acc);
      prev = [px, y];
    }
  }

  // Connexions transversales (trabécules)
  for (let r = 0; r < (yMax - yMin) / (cs * 1.8); r++) {
    const y = yMin + r * cs * 1.8 + cs * 0.9;
    let prev: [number, number] | null = null;
    for (let x = xMin; x <= xMax; x += res) {
      const perturbation = smoothNoise(x * 0.2, y * 0.5) * cs * 0.3;
      const py = y + perturbation;
      if (!pointInPoly(x, py, poly)) {
        prev = null;
        continue;
      }
      if (prev) genWallSeg(prev[0], prev[1], x, py, zBot, zTop, wt * 0.75, acc);
      prev = [x, py];
    }
  }
};

/**
 * TPMS SCHWARZ P — Surface périodique triplement minimale.
 * En projection 2D : cos(x) + cos(y) = 0 → motif "bulles" arrondies.
 */
export const genSchwarzP: PatternFn = (xMin, xMax, yMin, yMax, zBot, zTop, cs, wt, poly, acc) => {
  const lam = cs * 2.5;
  const res = Math.max(1.0, cs / 5);
  // Iso-ligne : cos(2πx/λ) + cos(2πy/λ) = 0
  // On scan en lignes et on trace les croisements avec l'iso
  for (let y = yMin; y <= yMax; y += res) {
    let prev: [number, number] | null = null;
    for (let x = xMin; x <= xMax; x += res * 0.5) {
      const val = Math.cos(2 * Math.PI * x / lam) + Math.cos(2 * Math.PI * y / lam);
      if (Math.abs(val) < 0.15) {
        if (!pointInPoly(x, y, poly)) {
          prev = null;
          continue;
        }
        if (prev) {
          const dx = x - prev[0], dy = y - prev[1];
          if (Math.sqrt(dx * dx + dy * dy) < cs * 0.8)
            genWallSeg(prev[0], prev[1], x, y, zBot, zTop, wt, acc);
        }
        prev = [x, y];
      } else {
        prev = null;
      }
    }
  }
  // Passe perpendiculaire pour fermer les motifs
  for (let x = xMin; x <= xMax; x += res) {
    let prev: [number, number] | null = null;
    for (let y = yMin; y <= yMax; y += res * 0.5) {
      const val = Math.cos(2 * Math.PI * x / lam) + Math.cos(2 * Math.PI * y / lam);
      if (Math.abs(val) < 0.15) {
        if (!pointInPoly(x, y, poly)) {
          prev = null;
          continue;
        }
        if (prev) {
          const dx = x - prev[0], dy = y - prev[1];
          if (Math.sqrt(dx * dx + dy * dy) < cs * 0.8)
            genWallSeg(prev[0], prev[1], x, y, zBot, zTop, wt * 0.85, acc);
        }
        prev = [x, y];
      } else {
        prev = null;
      }
    }
  }
};

/**
 * KAGOME — triangles + hexagones alternés, amortissement directionnel.
 */
export const genKagome: PatternFn = (xMin, xMax, yMin, yMax, zBot, zTop, cs, wt, poly, acc) => {
  const R = cs * 0.9, rX = R * Math.sqrt(3) / 2, rY = R;
  const nCx = Math.ceil((xMax - xMin) / (rX * 2)) + 2;
  const nCy = Math.ceil((yMax - yMin) / (rY * 1.5)) + 2;
  for (let col = 0; col < nCx; col++) {
    for (let row = 0; row < nCy; row++) {
      const cx = xMin + col * rX * 2 + (row % 2) * rX;
      const cy = yMin + row * rY * 1.5;
      // Triangle "up" + triangle "down" alternés
      const up = row % 2 === 0;
      const r = R * 0.7;
      const a1 = up ? -Math.PI / 2 : Math.PI / 2;
      const vertices: [number, number][] = [
        [cx + r * Math.cos(a1), cy + r * Math.sin(a1)],
        [cx + r * Math.cos(a1 + 2 * Math.PI / 3), cy + r * Math.sin(a1 + 2 * Math.PI / 3)],
        [cx + r * Math.cos(a1 + 4 * Math.PI / 3), cy + r * Math.sin(a1 + 4 * Math.PI / 3)],
      ];
      for (let k = 0; k < 3; k++) {
        const [ax, ay] = vertices[k], [bx, by] = vertices[(k + 1) % 3];
        const mx = (ax + bx) / 2, my = (ay + by) / 2;
        if (pointInPoly(mx, my, poly))
          genWallSeg(ax, ay, bx, by, zBot, zTop, wt, acc);
      }
    }
  }
};

/**
 * RANDOM FOAM — mousse organique aléatoire (cellules de Voronoï perturbées).
 */
export const genRandomFoam: PatternFn = (xMin, xMax, yMin, yMax, zBot, zTop, cs, wt, poly, acc) => {
  // Génération de germes quasi-aléatoires sur une grille jitterée
  const nCx = Math.ceil((xMax - xMin) / cs) + 2;
  const nCy = Math.ceil((yMax - yMin) / cs) + 2;
  const seeds: [number, number][] = [];
  for (let col = 0; col < nCx; col++) {
    for (let row = 0; row < nCy; row++) {
      const jx = noise(col, row, cs * 0.4);
      const jy = noise(row, col, cs * 0.4);
      seeds.push([xMin + col * cs + jx, yMin + row * cs + jy]);
    }
  }
  // Pour chaque cellule, trouver les voisins par distance et tracer les bords
  // (approximation Voronoï par simple connection aux k plus proches voisins)
  const K = 5;
  const connectionsSet = new Set<string>();
  for (let i = 0; i < seeds.length; i++) {
    const [ax, ay] = seeds[i];
    const distances = seeds
      .map((s, j) => ({ j, d: (s[0] - ax) ** 2 + (s[1] - ay) ** 2 }))
      .filter(x => x.j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, K);
    for (const { j } of distances) {
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (connectionsSet.has(key)) continue;
      connectionsSet.add(key);
      const [bx, by] = seeds[j];
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      const dist = Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2);
      if (dist > cs * 2) continue;
      if (!pointInPoly(mx, my, poly)) continue;
      genWallSeg(ax, ay, bx, by, zBot, zTop, wt * 0.9, acc);
    }
  }
};

// ── Dispatcher principal ───────────────────────────────────────
export const PATTERN_MAP: Record<string, PatternFn> = {
  gyroide: genGyroide,
  voronoi: genVoronoi,
  hexagonale: genHexagonale,
  micro_gyroide: genMicroGyroide,
  ouvert: genOuvert,
  diamant: genDiamant,
  spirale: genSpirale,
  auxetique: genAuxetique,
  octet_truss: genOctetTruss,
  biomimetic: genBiomimetic,
  schwarz_p: genSchwarzP,
  kagome: genKagome,
  random_foam: genRandomFoam,
};
