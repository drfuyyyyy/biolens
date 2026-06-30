// ================================================================
// MOTEUR ANALYSE EMPREINTE PLANTAIRE
// Pipeline : image -> canvas -> pixels -> variables cliniques
// ================================================================
import { AnalyseEmpreinte, TypeVoute, ZoneAppuiData } from "../types";

// ================================================================
// UTILITAIRES CANVAS
// ================================================================
async function imageToCanvas(base64: string): Promise<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      resolve({ canvas, ctx, width: img.width, height: img.height });
    };
    img.src = base64;
  });
}

function getPixels(ctx: CanvasRenderingContext2D, width: number, height: number): Uint8ClampedArray {
  return ctx.getImageData(0, 0, width, height).data;
}

// Seuillage : pixel appartient a l empreinte si suffisamment sombre
function isEmpreinte(r: number, g: number, b: number, threshold = 128): boolean {
  const luminosite = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminosite < threshold;
}

// ================================================================
// DETECTION BOUNDING BOX DE L EMPREINTE
// ================================================================
function detectBoundingBox(pixels: Uint8ClampedArray, width: number, height: number): { xMin: number; xMax: number; yMin: number; yMax: number } {
  let xMin = width, xMax = 0, yMin = height, yMax = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (isEmpreinte(pixels[idx], pixels[idx + 1], pixels[idx + 2])) {
        if (x < xMin) xMin = x;
        if (x > xMax) xMax = x;
        if (y < yMin) yMin = y;
        if (y > yMax) yMax = y;
      }
    }
  }
  return { xMin, xMax, yMin, yMax };
}

// ================================================================
// ANALYSE PAR TRANCHES HORIZONTALES
// ================================================================
interface TrancheData {
  largeur: number;
  pixels: number;
  ratio: number; // pixels empreinte / largeur totale zone
}

function analyserTranches(pixels: Uint8ClampedArray, width: number, height: number, bbox: { xMin: number; xMax: number; yMin: number; yMax: number }, nbTranches = 10): TrancheData[] {
  const tranches: TrancheData[] = [];
  const zoneWidth = bbox.xMax - bbox.xMin;
  const zoneHeight = bbox.yMax - bbox.yMin;
  const hauteurTranche = Math.floor(zoneHeight / nbTranches);

  for (let t = 0; t < nbTranches; t++) {
    const yStart = bbox.yMin + t * hauteurTranche;
    const yEnd = yStart + hauteurTranche;
    let pixelsEmpreinte = 0;
    let largeurMax = 0;

    for (let y = yStart; y < yEnd && y < height; y++) {
      let ligneMin = width, ligneMax = 0;
      let pixelsLigne = 0;
      for (let x = bbox.xMin; x <= bbox.xMax; x++) {
        const idx = (y * width + x) * 4;
        if (isEmpreinte(pixels[idx], pixels[idx + 1], pixels[idx + 2])) {
          pixelsLigne++;
          if (x < ligneMin) ligneMin = x;
          if (x > ligneMax) ligneMax = x;
        }
      }
      pixelsEmpreinte += pixelsLigne;
      const largeurLigne = ligneMax - ligneMin;
      if (largeurLigne > largeurMax) largeurMax = largeurLigne;
    }

    tranches.push({
      largeur: largeurMax,
      pixels: pixelsEmpreinte,
      ratio: zoneWidth > 0 ? pixelsEmpreinte / (hauteurTranche * zoneWidth) : 0,
    });
  }
  return tranches;
}

// ================================================================
// DETECTION TYPE DE VOUTE
// ================================================================
function detecterTypeVoute(tranches: TrancheData[]): TypeVoute {
  // Tranches 3-6 = zone medio-pied (milieu du pied)
  const medioRatios = tranches.slice(3, 7).map(t => t.ratio);
  const medioMoyen = medioRatios.reduce((a, b) => a + b, 0) / medioRatios.length;

  if (medioMoyen > 0.65) return "plate";
  if (medioMoyen > 0.40) return "normale";
  if (medioMoyen > 0.20) return "creuse";
  return "tres-creuse";
}

// ================================================================
// CALCUL SURFACE MEDIO-PIED
// ================================================================
function calculerSurfaceMedio(tranches: TrancheData[]): number {
  const medioPixels = tranches.slice(3, 7).reduce((a, t) => a + t.pixels, 0);
  const totalPixels = tranches.reduce((a, t) => a + t.pixels, 0);
  return totalPixels > 0 ? Math.round((medioPixels / totalPixels) * 100) : 0;
}

// ================================================================
// ZONES D APPUI
// ================================================================
function calculerZonesAppui(tranches: TrancheData[]): ZoneAppuiData[] {
  const zones: ZoneAppuiData[] = [];
  const totalPixels = tranches.reduce((a, t) => a + t.pixels, 0);

  const groupes = [
    { zone: "talon" as const, indices: [0, 1, 2] },
    { zone: "medio" as const, indices: [3, 4, 5, 6] },
    { zone: "avant-pied" as const, indices: [7, 8] },
    { zone: "orteils" as const, indices: [9] },
  ];

  for (const groupe of groupes) {
    const pixels = groupe.indices.reduce((a, i) => a + (tranches[i]?.pixels || 0), 0);
    const pourcentage = totalPixels > 0 ? Math.round((pixels / totalPixels) * 100) : 0;
    const intensite = Math.round(groupe.indices.reduce((a, i) => a + (tranches[i]?.ratio || 0), 0) / groupe.indices.length * 255);
    zones.push({ zone: groupe.zone, pourcentage, intensite });
  }
  return zones;
}

// ================================================================
// SCORE PRONATION
// ================================================================
function calculerScorePronation(tranches: TrancheData[], bbox: { xMin: number; xMax: number }, pixels: Uint8ClampedArray, width: number, height: number): number {
  // Analyse asymetrie mediale/laterale dans la zone talon
  const zoneWidth = bbox.xMax - bbox.xMin;
  const centreX = bbox.xMin + zoneWidth / 2;
  let pixelsMedial = 0, pixelsLateral = 0;

  const yTalon = Math.floor(height * 0.1);
  for (let y = 0; y < yTalon; y++) {
    for (let x = bbox.xMin; x <= bbox.xMax; x++) {
      const idx = (y * width + x) * 4;
      if (isEmpreinte(pixels[idx], pixels[idx + 1], pixels[idx + 2])) {
        if (x < centreX) pixelsMedial++;
        else pixelsLateral++;
      }
    }
  }

  const total = pixelsMedial + pixelsLateral;
  if (total === 0) return 0;
  const ratio = (pixelsMedial - pixelsLateral) / total;
  return Math.round(ratio * 10);
}

// ================================================================
// PIPELINE PRINCIPAL
// ================================================================

// ================================================================
// ANALYSE VIA GROQ VISION (fallback si confiance faible)
// ================================================================
async function analyserEmpreinteGroq(base64: string, cote: "gauche" | "droit"): Promise<Partial<AnalyseEmpreinte>> {
  try {
    const response = await fetch("http://localhost:8000/api/analyser-empreinte", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_base64: base64, cote }),
    });
    if (!response.ok) throw new Error("Erreur backend");
    const data = await response.json();

    if (cote === "gauche") {
      return {
        typeVouteGauche: data.typeVoute,
        surfaceMedioGauche: data.surfaceMedio,
        scorePronationGauche: data.scorePronation,
        largeurAvantPiedGauche: data.largeurAvantPied,
        zonesGauche: data.zonesAppui,
        imageGauche: base64,
        confiance: data.confiance,
      };
    } else {
      return {
        typeVouteDroit: data.typeVoute,
        surfaceMedioDroit: data.surfaceMedio,
        scorePronationDroit: data.scorePronation,
        largeurAvantPiedDroit: data.largeurAvantPied,
        zonesDroit: data.zonesAppui,
        imageDroit: base64,
        confiance: data.confiance,
      };
    }
  } catch {
    return { confiance: "faible" };
  }
}
export async function analyserEmpreinte(base64: string, cote: "gauche" | "droit"): Promise<Partial<AnalyseEmpreinte>> {
  try {
    const { ctx, width, height } = await imageToCanvas(base64);
    const pixels = getPixels(ctx, width, height);
    const bbox = detectBoundingBox(pixels, width, height);

    if (bbox.xMax <= bbox.xMin || bbox.yMax <= bbox.yMin) {
      return { confiance: "faible" };
    }

    const tranches = analyserTranches(pixels, width, height, bbox);
    const typeVoute = detecterTypeVoute(tranches);
    const surfaceMedio = calculerSurfaceMedio(tranches);
    const zones = calculerZonesAppui(tranches);
    const scorePronation = calculerScorePronation(tranches, bbox, pixels, width, height);
    const largeurAvantPied = tranches[8]?.largeur / (bbox.xMax - bbox.xMin) || 0;

    const confiance = bbox.xMax - bbox.xMin > 50 && bbox.yMax - bbox.yMin > 100 ? "haute" : "moyenne";

    if ((confiance as string) === "faible") {
      const groqResult = await analyserEmpreinteGroq(base64, cote);
      return groqResult;
    }

    if (cote === "gauche") {
      return {
        typeVouteGauche: typeVoute,
        surfaceMedioGauche: surfaceMedio,
        largeurAvantPiedGauche: largeurAvantPied,
        zonesGauche: zones,
        scorePronationGauche: scorePronation,
        imageGauche: base64,
        confiance,
      };
    } else {
      return {
        typeVouteDroit: typeVoute,
        surfaceMedioDroit: surfaceMedio,
        largeurAvantPiedDroit: largeurAvantPied,
        zonesDroit: zones,
        scorePronationDroit: scorePronation,
        imageDroit: base64,
        confiance,
      };
    }
  } catch {
    return { confiance: "faible" };
  }
}

// ================================================================
// INTEGRATION MOTEUR CLINIQUE
// ================================================================
export function empreinteVersBilan(analyse: AnalyseEmpreinte): Record<string, any> {
  const patch: Record<string, any> = {};

  // Type de pied depuis voute
  const vouteToTypePied = (v: TypeVoute | null) => {
    if (!v) return null;
    if (v === "plate") return "plat-2";
    if (v === "tres-creuse") return "creux-2";
    if (v === "creuse") return "creux-1";
    return "normal";
  };

  patch.typePiedGauche = vouteToTypePied(analyse.typeVouteGauche);
  patch.typePiedDroit = vouteToTypePied(analyse.typeVouteDroit);

  // Valgus depuis score pronation
  if (analyse.scorePronationGauche > 2) patch.valgusGauche = Math.min(analyse.scorePronationGauche * 1.5, 15);
  if (analyse.scorePronationDroit > 2) patch.valgusDroit = Math.min(analyse.scorePronationDroit * 1.5, 15);
  if (analyse.scorePronationGauche < -2) patch.varusGauche = Math.min(Math.abs(analyse.scorePronationGauche) * 1.5, 15);
  if (analyse.scorePronationDroit < -2) patch.varusDroit = Math.min(Math.abs(analyse.scorePronationDroit) * 1.5, 15);

  return patch;
}



// ================================================================
// EXTRACTION DU CONTOUR REEL DU PIED (photo silhouette / tracé)
// Renvoie un contour normalisé [nx, ny] (nx = largeur 0-1, ny = longueur
// 0-1 avec talon ~0 et orteils ~1), même convention que CONTOUR_PIED.
// L'image doit être une silhouette / un contour tracé du pied (pas
// seulement l'encre de contact, qui creuserait la voûte).
// ================================================================
export async function extraireContourPied(base64: string): Promise<[number, number][] | null> {
  const { ctx, width, height } = await imageToCanvas(base64);
  const pixels = getPixels(ctx, width, height);
  const bbox = detectBoundingBox(pixels, width, height);
  const bw = bbox.xMax - bbox.xMin;
  const bh = bbox.yMax - bbox.yMin;
  if (bw < 20 || bh < 40) return null; // pas de forme exploitable

  const N = 40;
  const left: number[] = [];
  const right: number[] = [];
  for (let i = 0; i < N; i++) {
    const y = Math.round(bbox.yMin + (i / (N - 1)) * bh);
    let lx = -1, rx = -1;
    for (let x = bbox.xMin; x <= bbox.xMax; x++) {
      const idx = (y * width + x) * 4;
      if (isEmpreinte(pixels[idx], pixels[idx + 1], pixels[idx + 2])) {
        if (lx < 0) lx = x;
        rx = x;
      }
    }
    if (lx < 0) { lx = bbox.xMin + bw / 2; rx = lx; } // ligne vide → centre
    left.push(lx);
    right.push(rx);
  }

  // lissage (moyenne mobile) pour un bord net
  const smooth = (arr: number[]) => arr.map((_, i) => {
    let s = 0, c = 0;
    for (let d = -2; d <= 2; d++) { const j = i + d; if (j >= 0 && j < arr.length) { s += arr[j]; c++; } }
    return s / c;
  });
  const L = smooth(left);
  const R = smooth(right);

  // orientation : l'avant-pied (plus large) doit finir en ny = 1
  const wAt = (i: number) => R[i] - L[i];
  const topW = wAt(2) + wAt(5);
  const botW = wAt(N - 3) + wAt(N - 6);
  const toesEnHaut = topW > botW;
  const ny = (i: number) => { const t = i / (N - 1); return toesEnHaut ? 1 - t : t; };
  const nx = (x: number) => (x - bbox.xMin) / bw;

  const pts: [number, number][] = [];
  for (let i = 0; i < N; i++) pts.push([nx(L[i]), ny(i)]);        // bord gauche, talon→orteils
  for (let i = N - 1; i >= 0; i--) pts.push([nx(R[i]), ny(i)]);   // bord droit, retour
  return pts;
}
