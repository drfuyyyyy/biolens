import { describe, it, expect } from "vitest";
import { polygonizeScalarField, prescrireZonesLattice, densiteToIso } from "./moteurLattice";
import { createEmptyBilan } from "../types";

describe("marching cubes (polygonizeScalarField)", () => {
  it("polygonise une sphère dont les sommets sont sur le rayon", () => {
    const N = 24;
    const R = 0.7;
    const coord = (i: number, j: number, k: number): [number, number, number] => [i / N - 0.5, j / N - 0.5, k / N - 0.5];
    const value = new Float32Array((N + 1) ** 3);
    for (let i = 0; i <= N; i++)
      for (let j = 0; j <= N; j++)
        for (let k = 0; k <= N; k++) {
          const [x, y, z] = coord(i, j, k);
          value[(i * (N + 1) + j) * (N + 1) + k] = R * R - (x * x + y * y + z * z); // positif à l'intérieur
        }

    const pos = polygonizeScalarField(N, N, N, value, coord, () => true);

    expect(pos.length % 9).toBe(0);              // triangles complets
    expect(pos.length / 9).toBeGreaterThan(200); // surface bien maillée
    expect(pos.every(Number.isFinite)).toBe(true);

    let maxR = 0, minR = Infinity;
    for (let t = 0; t < pos.length; t += 3) {
      const r = Math.hypot(pos[t], pos[t + 1], pos[t + 2]);
      maxR = Math.max(maxR, r);
      minR = Math.min(minR, r);
    }
    // Tous les sommets doivent tomber près de la sphère théorique (tables MC correctes).
    expect(maxR).toBeLessThan(R + 0.08);
    expect(minR).toBeGreaterThan(R - 0.12);
  });

  it("ne produit aucun triangle pour un champ entièrement plein ou vide", () => {
    const N = 6;
    const coord = (i: number, j: number, k: number): [number, number, number] => [i, j, k];
    const plein = new Float32Array((N + 1) ** 3).fill(1);
    const vide = new Float32Array((N + 1) ** 3).fill(-1);
    expect(polygonizeScalarField(N, N, N, plein, coord, () => true).length).toBe(0);
    expect(polygonizeScalarField(N, N, N, vide, coord, () => true).length).toBe(0);
  });
});

describe("prescription lattice", () => {
  it("met la voûte en soutien pour un pied plat", () => {
    const b = createEmptyBilan();
    b.typePiedGauche = "plat-2";
    const p = prescrireZonesLattice(b, null);
    const voute = p.find((z) => z.zone === "voute")!;
    expect(voute.rigidite).toBe("soutien");
    expect(voute.densite).toBeGreaterThan(0.4);
  });

  it("décharge tout le pied pour un profil diabétique", () => {
    const b = createEmptyBilan();
    const p = prescrireZonesLattice(b, { activite: "diabetique" } as never);
    expect(p.every((z) => z.rigidite === "decharge")).toBe(true);
  });

  it("densiteToIso est décroissante (plus dense => iso plus bas)", () => {
    expect(densiteToIso(0.45)).toBeLessThan(densiteToIso(0.14));
  });
});
