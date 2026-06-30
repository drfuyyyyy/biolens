import { describe, it, expect } from "vitest";
import { runMoteurClinique } from "./moteurClinique";
import { createEmptyBilan, Patient } from "../types";

const patient = (p: Partial<Patient> = {}): Patient => ({
  id: "t", nom: "Test", prenom: "", age: null, telephone: "",
  dateCreation: "", pointure: 42, poids: null, taille: null, activite: null, ...p,
});

function elementIds(res: ReturnType<typeof runMoteurClinique>, cote?: string) {
  return res.elementsFusion
    .filter((e) => !cote || e.cote === cote)
    .map((e) => e.elementId);
}

describe("moteur clinique — direction des coins (correction critique)", () => {
  it("VALGUS → coin SUPINATEUR (jamais pronateur)", () => {
    const b = createEmptyBilan();
    b.valgusGauche = 6;
    const res = runMoteurClinique(b, patient());
    const ids = elementIds(res, "gauche");
    expect(ids).toContain("coin_supi_post");
    expect(ids).not.toContain("coin_pron_post");
  });

  it("VARUS → coin PRONATEUR (jamais supinateur)", () => {
    const b = createEmptyBilan();
    b.varusDroit = 6;
    const res = runMoteurClinique(b, patient());
    const ids = elementIds(res, "droit");
    expect(ids).toContain("coin_pron_post");
    expect(ids).not.toContain("coin_supi_post");
  });
});

describe("moteur clinique — règles principales", () => {
  it("pied plat grade 2 → support de voûte côté concerné", () => {
    const b = createEmptyBilan();
    b.typePiedGauche = "plat-2";
    const res = runMoteurClinique(b, patient());
    expect(elementIds(res, "gauche")).toContain("support_voute");
  });

  it("fasciite plantaire → talonnette en décharge", () => {
    const b = createEmptyBilan();
    b.fasciitePlantaire = "gauche";
    const res = runMoteurClinique(b, patient());
    const tal = res.elementsFusion.find((e) => e.elementId === "talonnette" && e.cote === "gauche");
    expect(tal).toBeTruthy();
    expect(String(tal!.parametres.rigidite)).toBe("Décharge");
  });

  it("métatarsalgie → pelote métatarsienne + BRC", () => {
    const b = createEmptyBilan();
    b.metatarsalgie = "droit";
    const ids = elementIds(runMoteurClinique(b, patient()), "droit");
    expect(ids).toContain("pelote_mt");
    expect(ids).toContain("brc");
  });

  it("ILMI modéré → compensation côté court", () => {
    const b = createEmptyBilan();
    b.ilmiMm = 7; // jambe gauche plus courte
    const res = runMoteurClinique(b, patient());
    const comp = res.elementsFusion.find((e) => e.elementId === "compensation_ilmi");
    expect(comp).toBeTruthy();
    expect(comp!.cote).toBe("gauche");
  });

  it("profil diabétique → alerte de sécurité (R34)", () => {
    const res = runMoteurClinique(createEmptyBilan(), patient({ activite: "diabetique" }));
    expect(res.alertes.some((a) => /R34|diab/i.test(a))).toBe(true);
  });

  it("bilan vierge → aucun élément correctif (hors top sheet par défaut)", () => {
    const res = runMoteurClinique(createEmptyBilan(), patient());
    const correctifs = res.elementsFusion.filter((e) => e.elementId !== "topsheet");
    expect(correctifs.length).toBe(0);
  });
});

describe("moteur clinique — conflits & fusion", () => {
  it("valgus ET varus du même côté → conflit détecté (coins opposés)", () => {
    const b = createEmptyBilan();
    b.valgusGauche = 6;
    b.varusGauche = 6;
    const res = runMoteurClinique(b, patient());
    expect(res.conflits.length).toBeGreaterThan(0);
    expect(res.conflits.some((c) => c.cote === "gauche")).toBe(true);
  });

  it("fusion : pas de doublon (même élément + même côté)", () => {
    const b = createEmptyBilan();
    b.typePiedGauche = "plat-2";
    b.fasciitePlantaire = "gauche"; // plusieurs règles proposent un support de voûte gauche
    const res = runMoteurClinique(b, patient());
    const keys = res.elementsFusion.map((e) => `${e.elementId}:${e.cote}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
