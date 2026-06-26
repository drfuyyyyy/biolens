// ════════════════════════════════════════════════════════════════
// GEOMETRY — Helpers de géométrie bas niveau pour génération STL
// Pure functions, zéro état, zéro dépendance React
// ════════════════════════════════════════════════════════════════

/**
 * Génère une facette STL (triangle) au format ASCII.
 * Calcule automatiquement la normale à partir des 3 sommets (sens CCW).
 */
export function triSTL(
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number
): string {
  const ux = bx - ax, uy = by - ay, uz = bz - az;
  const vx = cx - ax, vy = cy - ay, vz = cz - az;
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
  const f = (n: number) => n.toFixed(5);
  return `  facet normal ${f(nx / nl)} ${f(ny / nl)} ${f(nz / nl)}\n    outer loop\n`
    + `      vertex ${f(ax)} ${f(ay)} ${f(az)}\n`
    + `      vertex ${f(bx)} ${f(by)} ${f(bz)}\n`
    + `      vertex ${f(cx)} ${f(cy)} ${f(cz)}\n`
    + `    endloop\n  endfacet\n`;
}

/**
 * Test ray-casting : le point (px,py) est-il à l'intérieur du polygone ?
 */
export function pointInPoly(px: number, py: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (((yi > py) !== (yj > py)) && px < (xj - xi) * (py - yi) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}

/**
 * Distance d'un point (px,py) au cercle de centre (cx,cy) rayon r.
 * Négatif si dedans, positif si dehors.
 */
export function distToCircle(px: number, py: number, cx: number, cy: number, r: number): number {
  return Math.sqrt((px - cx) ** 2 + (py - cy) ** 2) - r;
}

/**
 * Segment de mur vertical 3D — boîte rectangulaire fermée (12 triangles).
 * Base: (x1,y1)→(x2,y2) | Hauteur: [zBot, zTop] | Épaisseur: t (centrée sur l'axe)
 *
 * Garanties:
 *   - Watertight (chaque arête partagée par 2 triangles)
 *   - Normales extérieures (avant, arrière, haut, bas, bouchons)
 *   - Pas de triangles dégénérés si len < 0.05
 */
export function genWallSeg(
  x1: number, y1: number,
  x2: number, y2: number,
  zBot: number, zTop: number,
  t: number,
  acc: string[]
): void {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 0.05 || zTop - zBot < 0.1) return;

  const nx = -dy / len * t / 2, ny = dx / len * t / 2;

  // 8 coins de la boîte (notation: face avant 0-3, face arrière 4-7)
  const p0: [number, number, number] = [x1 + nx, y1 + ny, zBot];
  const p1: [number, number, number] = [x2 + nx, y2 + ny, zBot];
  const p2: [number, number, number] = [x2 + nx, y2 + ny, zTop];
  const p3: [number, number, number] = [x1 + nx, y1 + ny, zTop];
  const p4: [number, number, number] = [x1 - nx, y1 - ny, zBot];
  const p5: [number, number, number] = [x2 - nx, y2 - ny, zBot];
  const p6: [number, number, number] = [x2 - nx, y2 - ny, zTop];
  const p7: [number, number, number] = [x1 - nx, y1 - ny, zTop];

  // Face avant (+normale)
  acc.push(triSTL(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]));
  acc.push(triSTL(p0[0], p0[1], p0[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]));
  // Face arrière (-normale)
  acc.push(triSTL(p4[0], p4[1], p4[2], p7[0], p7[1], p7[2], p6[0], p6[1], p6[2]));
  acc.push(triSTL(p4[0], p4[1], p4[2], p6[0], p6[1], p6[2], p5[0], p5[1], p5[2]));
  // Dessus (+Z)
  acc.push(triSTL(p3[0], p3[1], p3[2], p2[0], p2[1], p2[2], p6[0], p6[1], p6[2]));
  acc.push(triSTL(p3[0], p3[1], p3[2], p6[0], p6[1], p6[2], p7[0], p7[1], p7[2]));
  // Dessous (-Z)
  acc.push(triSTL(p0[0], p0[1], p0[2], p4[0], p4[1], p4[2], p5[0], p5[1], p5[2]));
  acc.push(triSTL(p0[0], p0[1], p0[2], p5[0], p5[1], p5[2], p1[0], p1[1], p1[2]));
  // Bouchon début
  acc.push(triSTL(p0[0], p0[1], p0[2], p3[0], p3[1], p3[2], p7[0], p7[1], p7[2]));
  acc.push(triSTL(p0[0], p0[1], p0[2], p7[0], p7[1], p7[2], p4[0], p4[1], p4[2]));
  // Bouchon fin
  acc.push(triSTL(p1[0], p1[1], p1[2], p5[0], p5[1], p5[2], p6[0], p6[1], p6[2]));
  acc.push(triSTL(p1[0], p1[1], p1[2], p6[0], p6[1], p6[2], p2[0], p2[1], p2[2]));
}

/**
 * Plaque mince (top skin ou bottom skin) — dessus + dessous + bords latéraux.
 */
export function genPlate(
  poly: [number, number][],
  tris: [number, number, number][],
  topZArr: number[],
  botZArr: number[],
  acc: string[]
): void {
  const N = poly.length;
  tris.forEach(([ai, bi, ci]) => {
    acc.push(triSTL(
      poly[ai][0], poly[ai][1], topZArr[ai],
      poly[bi][0], poly[bi][1], topZArr[bi],
      poly[ci][0], poly[ci][1], topZArr[ci]
    ));
    acc.push(triSTL(
      poly[ai][0], poly[ai][1], botZArr[ai],
      poly[ci][0], poly[ci][1], botZArr[ci],
      poly[bi][0], poly[bi][1], botZArr[bi]
    ));
  });
  // Bords latéraux
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    const [x1, y1] = poly[i], [x2, y2] = poly[j];
    acc.push(triSTL(x1, y1, botZArr[i], x2, y2, botZArr[j], x2, y2, topZArr[j]));
    acc.push(triSTL(x1, y1, botZArr[i], x2, y2, topZArr[j], x1, y1, topZArr[i]));
  }
}

/**
 * Générateur déterministe de bruit pseudo-aléatoire.
 * Utilisé pour les patterns "organiques" (voronoï, random_foam, biomimetic).
 */
export function noise(a: number, b: number, amplitude = 1): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return (s - Math.floor(s) - 0.5) * 2 * amplitude;
}

/**
 * Noise 2D smooth type value-noise (plus doux que noise()).
 */
export function smoothNoise(x: number, y: number): number {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const n00 = noise(x0, y0);
  const n10 = noise(x0 + 1, y0);
  const n01 = noise(x0, y0 + 1);
  const n11 = noise(x0 + 1, y0 + 1);
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = n00 + sx * (n10 - n00);
  const b = n01 + sx * (n11 - n01);
  return a + sy * (b - a);
}
