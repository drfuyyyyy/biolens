import { PoseLandmarker, FilesetResolver, PoseLandmarkerResult } from "@mediapipe/tasks-vision";
import { Landmark, ViewType } from "@/types/posture";

let poseLandmarker: PoseLandmarker | null = null;
let videoLandmarker: PoseLandmarker | null = null;

// ─── NORMES CLINIQUES RÉELLES ────────────────────────────────────────────────
// Sources : Smekens (1988), Goldcher (2012), Perrier (2016), Avagnina, Mesquida

const NORMES_CLINIQUES = {
  // Épaules — Mesquida : normal < 3°, modéré < 5°, significatif ≥ 5°
  epaules: { normal: 3, modere: 5 },
  // Bassin — Perrier/Mesquida : normal < 3°, modéré < 6°, significatif ≥ 6°
  bassin: { normal: 3, modere: 6 },
  // Tronc — Mesquida : normal < 2°, modéré < 5°
  tronc: { normal: 2, modere: 5 },
  // Axe mécanique MI — Perrier : normal 175-180° (valgus physiologique ~5°)
  // Déviation par rapport à 180° : normal < 5°, modéré < 8°, significatif ≥ 8°
  axe_mecanique: { normal: 5, modere: 8 },
  // Angle de marche — Avagnina : normal 5°-15°, pathologique > 20°
  angle_marche: { normal_min: 5, normal_max: 15, pathologique: 20 },
  // Genou sagittal — flessum : normal > 175°, léger > 165°
  genou_sagittal: { normal: 175, modere: 165 },
  // Translation antérieure tête — Mesquida : normal < 2%, modéré < 5%
  tete_anterieure: { normal: 2, modere: 5 },
  // Valgus calcanéen — Smekens : normal 0-6°, pathologique > 8°
  valgus_calcaneen: { normal_max: 6, pathologique: 8 },
};

// ─── INTERPRÉTATION CLINIQUE ─────────────────────────────────────────────────

function interpreterEcart(valeur: number, normal: number, modere: number, unite = "°"): string {
  if (valeur <= normal) return `Normal (${valeur.toFixed(1)}${unite})`;
  if (valeur <= modere) return `Modéré (${valeur.toFixed(1)}${unite})`;
  return `Significatif (${valeur.toFixed(1)}${unite})`;
}

// ─── MEDIAPIPE LANDMARK INDICES ───────────────────────────────────────────────

const LANDMARK_NAMES: Record<number, string> = {
  0: "nez", 1: "oeil interne gauche", 2: "oeil gauche", 3: "oeil externe gauche",
  4: "oeil interne droit", 5: "oeil droit", 6: "oeil externe droit",
  7: "oreille gauche", 8: "oreille droite", 9: "bouche gauche", 10: "bouche droite",
  11: "épaule gauche", 12: "épaule droite", 13: "coude gauche", 14: "coude droit",
  15: "poignet gauche", 16: "poignet droit", 17: "petit doigt gauche", 18: "petit doigt droit",
  19: "index gauche", 20: "index droit", 21: "pouce gauche", 22: "pouce droit",
  23: "hanche gauche", 24: "hanche droite", 25: "genou gauche", 26: "genou droit",
  27: "cheville gauche", 28: "cheville droite", 29: "talon gauche", 30: "talon droit",
  31: "avant-pied gauche", 32: "avant-pied droit",
};

const PODOLOGY_NAMES: Record<number, string> = {
  0: "noz (approximation menton)", 7: "oreille gauche", 8: "oreille droite",
  11: "acromion gauche", 12: "acromion droit",
  23: "EIAS gauche / bassin gauche", 24: "EIAS droite / bassin droit",
  25: "genou gauche", 26: "genou droit",
  27: "cheville gauche / malléole gauche", 28: "cheville droite / malléole droite",
  29: "talon gauche", 30: "talon droit",
  31: "avant-pied gauche / hallux approximatif", 32: "avant-pied droit / 5e rayon approximatif",
};

// ─── INIT MEDIAPIPE ───────────────────────────────────────────────────────────

export async function initPoseLandmarker() {
  if (poseLandmarker) return;
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
  );
  poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task",
      delegate: "GPU",
    },
    runningMode: "IMAGE",
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

export async function initVideoLandmarker() {
  if (videoLandmarker) return;
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
  );
  videoLandmarker = await PoseLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task",
      delegate: "GPU",
    },
    runningMode: "VIDEO",
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

export async function detectPose(image: HTMLImageElement): Promise<PoseLandmarkerResult | null> {
  if (!poseLandmarker) return null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth || image.width;
    canvas.height = image.naturalHeight || image.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0);
    const result = poseLandmarker.detect(canvas);
    return result;
  } catch {
    return null;
  }
}

export function detectPoseFromVideo(video: HTMLVideoElement, timestamp: number): PoseLandmarkerResult | null {
  if (!videoLandmarker) return null;
  try {
    return videoLandmarker.detectForVideo(video, timestamp);
  } catch {
    return null;
  }
}

// ─── MAPPING ANATOMIQUE ───────────────────────────────────────────────────────

export function mapToAnatomicalLandmarks(result: PoseLandmarkerResult, view: ViewType): Landmark[] {
  if (!result.landmarks || result.landmarks.length === 0) return [];
  const rawLandmarks = result.landmarks[0];
  const worldLandmarks = result.worldLandmarks?.[0] || [];

  const landmarks: Landmark[] = rawLandmarks.map((lm, idx) => ({
    name: PODOLOGY_NAMES[idx] || LANDMARK_NAMES[idx] || `landmark_${idx}`,
    x: lm.x,
    y: lm.y,
    confidence: lm.visibility ?? 0,
    visible: (lm.visibility ?? 0) > 0.5,
  }));

  // Points anatomiques dérivés
  const lShoulder = rawLandmarks[11];
  const rShoulder = rawLandmarks[12];
  const lHip = rawLandmarks[23];
  const rHip = rawLandmarks[24];

  if (lShoulder && rShoulder) {
    landmarks.push({
      name: "sternum",
      x: (lShoulder.x + rShoulder.x) / 2,
      y: (lShoulder.y + rShoulder.y) / 2 + 0.05,
      confidence: Math.min(lShoulder.visibility ?? 0, rShoulder.visibility ?? 0),
      visible: true,
    });
    landmarks.push({
      name: "acromion gauche",
      x: lShoulder.x, y: lShoulder.y,
      confidence: lShoulder.visibility ?? 0,
      visible: (lShoulder.visibility ?? 0) > 0.5,
    });
    landmarks.push({
      name: "acromion droit",
      x: rShoulder.x, y: rShoulder.y,
      confidence: rShoulder.visibility ?? 0,
      visible: (rShoulder.visibility ?? 0) > 0.5,
    });
  }

  if (lHip && rHip) {
    landmarks.push({
      name: "centre bassin",
      x: (lHip.x + rHip.x) / 2,
      y: (lHip.y + rHip.y) / 2,
      confidence: Math.min(lHip.visibility ?? 0, rHip.visibility ?? 0),
      visible: true,
    });
    landmarks.push({
      name: "EIAS gauche",
      x: lHip.x, y: lHip.y,
      confidence: lHip.visibility ?? 0,
      visible: (lHip.visibility ?? 0) > 0.5,
    });
    landmarks.push({
      name: "EIAS droite",
      x: rHip.x, y: rHip.y,
      confidence: rHip.visibility ?? 0,
      visible: (rHip.visibility ?? 0) > 0.5,
    });
  }

  // Oreille (vue profil)
  const lEar = rawLandmarks[7];
  const rEar = rawLandmarks[8];
  if (view === "side") {
    const ear = lEar && (lEar.visibility ?? 0) > 0.5 ? lEar : rEar;
    const shoulder = lShoulder && (lShoulder.visibility ?? 0) > 0.5 ? lShoulder : rShoulder;
    if (ear) landmarks.push({ name: "oreille", x: ear.x, y: ear.y, confidence: ear.visibility ?? 0, visible: true });
    if (shoulder) landmarks.push({ name: "acromion", x: shoulder.x, y: shoulder.y, confidence: shoulder.visibility ?? 0, visible: true });
  }

  return landmarks;
}

// ─── FONCTIONS GÉOMÉTRIQUES ────────────────────────────────────────────────────

function angle(a: Landmark, b: Landmark): number {
  return Math.atan2(b.y - a.y, b.x - a.x) * (180 / Math.PI);
}

function angleBetween3(a: Landmark, b: Landmark, c: Landmark): number {
  const v1 = { x: a.x - b.x, y: a.y - b.y };
  const v2 = { x: c.x - b.x, y: c.y - b.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const mag = Math.sqrt(v1.x * v1.x + v1.y * v1.y) * Math.sqrt(v2.x * v2.x + v2.y * v2.y);
  if (mag === 0) return 180;
  return Math.acos(Math.max(-1, Math.min(1, dot / mag))) * (180 / Math.PI);
}

// ─── CALCUL DES MESURES BIOMÉCANIQUES ────────────────────────────────────────
// Toutes les interprétations sont basées sur les normes cliniques réelles

export function computeBiomechanicalMeasurements(landmarks: Landmark[], view: ViewType) {
  const find = (name: string) => landmarks.find((l) => l.name.toLowerCase().includes(name.toLowerCase()) && l.visible);

  const measurements: Array<{
    name: string; value: number; unit: string; plane: string;
    confidence: number; interpretation: string; landmarks_used: string[]; available: boolean;
  }> = [];

  // ── PLAN FRONTAL ─────────────────────────────────────────────────────────

  // Horizontalité des épaules — Mesquida : normal < 3°, modéré < 5°, significatif ≥ 5°
  const lShoulder = find("acromion gauche");
  const rShoulder = find("acromion droit");
  if (lShoulder && rShoulder) {
    const deviation = Math.abs(angle(rShoulder, lShoulder));
    const conf = Math.min(lShoulder.confidence, rShoulder.confidence);
    measurements.push({
      name: "Horizontalité des épaules",
      value: parseFloat(deviation.toFixed(1)),
      unit: "°", plane: "frontal", confidence: conf,
      interpretation: deviation <= NORMES_CLINIQUES.epaules.normal
        ? `Épaules symétriques — Normal (< ${NORMES_CLINIQUES.epaules.normal}°)`
        : deviation <= NORMES_CLINIQUES.epaules.modere
        ? `Légère asymétrie — ${deviation.toFixed(1)}° (norme < ${NORMES_CLINIQUES.epaules.normal}°, Mesquida)`
        : `Asymétrie significative — ${deviation.toFixed(1)}° (norme < ${NORMES_CLINIQUES.epaules.normal}°, Mesquida)`,
      landmarks_used: ["acromion gauche", "acromion droit"], available: true,
    });
  }

  // Horizontalité du bassin — Perrier/Mesquida : normal < 3°, modéré < 6°
  const lHip = find("EIAS gauche");
  const rHip = find("EIAS droite");
  if (lHip && rHip) {
    const deviation = Math.abs(angle(rHip, lHip));
    const conf = Math.min(lHip.confidence, rHip.confidence);
    measurements.push({
      name: "Horizontalité du bassin",
      value: parseFloat(deviation.toFixed(1)),
      unit: "°", plane: "frontal", confidence: conf,
      interpretation: deviation <= NORMES_CLINIQUES.bassin.normal
        ? `Bassin horizontal — Normal (< ${NORMES_CLINIQUES.bassin.normal}°)`
        : deviation <= NORMES_CLINIQUES.bassin.modere
        ? `Bascule pelvienne modérée — ${deviation.toFixed(1)}° (norme < ${NORMES_CLINIQUES.bassin.normal}°, Perrier)`
        : `Bascule pelvienne significative — ${deviation.toFixed(1)}° (norme < ${NORMES_CLINIQUES.bassin.normal}°, Perrier)`,
      landmarks_used: ["EIAS gauche", "EIAS droite"], available: true,
    });
  }

  // Inclinaison du tronc — Mesquida : normal < 2°, modéré < 5°
  const sternum = find("sternum");
  const centreBassin = find("centre bassin");
  if (sternum && centreBassin) {
    const a = Math.abs(90 - Math.abs(angle(sternum, centreBassin)));
    const conf = Math.min(sternum.confidence, centreBassin.confidence);
    measurements.push({
      name: "Inclinaison du tronc",
      value: parseFloat(a.toFixed(1)),
      unit: "°", plane: "frontal", confidence: conf,
      interpretation: a <= NORMES_CLINIQUES.tronc.normal
        ? `Tronc bien aligné — Normal (< ${NORMES_CLINIQUES.tronc.normal}°)`
        : a <= NORMES_CLINIQUES.tronc.modere
        ? `Légère inclinaison — ${a.toFixed(1)}° (norme < ${NORMES_CLINIQUES.tronc.normal}°, Mesquida)`
        : `Inclinaison significative — ${a.toFixed(1)}° — Scoliose fonctionnelle possible`,
      landmarks_used: ["sternum", "centre bassin"], available: true,
    });
  }

  // Axe mécanique MI — Perrier : déviation normale < 5° par rapport à 180°
  const lKnee = find("genou gauche");
  const rKnee = find("genou droit");
  const lAnkle = find("cheville gauche");
  const rAnkle = find("cheville droite");

  if (lHip && lKnee && lAnkle) {
    const a = angleBetween3(lHip, lKnee, lAnkle);
    const deviation = Math.abs(180 - a);
    const conf = Math.min(lHip.confidence, lKnee.confidence, lAnkle.confidence);
    measurements.push({
      name: "Axe mécanique MI gauche",
      value: parseFloat(a.toFixed(1)),
      unit: "°", plane: "frontal", confidence: conf,
      interpretation: deviation <= NORMES_CLINIQUES.axe_mecanique.normal
        ? `Alignement physiologique — Déviation ${deviation.toFixed(1)}° (normal < ${NORMES_CLINIQUES.axe_mecanique.normal}°, Perrier)`
        : deviation <= NORMES_CLINIQUES.axe_mecanique.modere
        ? `Valgus/varus modéré — Déviation ${deviation.toFixed(1)}° (norme < ${NORMES_CLINIQUES.axe_mecanique.normal}°, Perrier)`
        : `Valgus/varus significatif — Déviation ${deviation.toFixed(1)}° — Examen radiologique recommandé`,
      landmarks_used: ["EIAS gauche", "genou gauche", "cheville gauche"], available: true,
    });
  }

  if (rHip && rKnee && rAnkle) {
    const a = angleBetween3(rHip, rKnee, rAnkle);
    const deviation = Math.abs(180 - a);
    const conf = Math.min(rHip.confidence, rKnee.confidence, rAnkle.confidence);
    measurements.push({
      name: "Axe mécanique MI droit",
      value: parseFloat(a.toFixed(1)),
      unit: "°", plane: "frontal", confidence: conf,
      interpretation: deviation <= NORMES_CLINIQUES.axe_mecanique.normal
        ? `Alignement physiologique — Déviation ${deviation.toFixed(1)}° (normal < ${NORMES_CLINIQUES.axe_mecanique.normal}°, Perrier)`
        : deviation <= NORMES_CLINIQUES.axe_mecanique.modere
        ? `Valgus/varus modéré — Déviation ${deviation.toFixed(1)}° (norme < ${NORMES_CLINIQUES.axe_mecanique.normal}°, Perrier)`
        : `Valgus/varus significatif — Déviation ${deviation.toFixed(1)}° — Examen radiologique recommandé`,
      landmarks_used: ["EIAS droite", "genou droit", "cheville droite"], available: true,
    });
  }

  // Orientation des pieds — Avagnina : angle de marche normal 5°-15°
  const lHeel = find("talon gauche");
  const rHeel = find("talon droit");
  const lFore = find("avant-pied gauche");
  const rFore = find("avant-pied droit");

  if (lHeel && lFore) {
    const a = Math.abs(angle(lFore, lHeel));
    const conf = Math.min(lHeel.confidence, lFore.confidence);
    const { normal_min, normal_max, pathologique } = NORMES_CLINIQUES.angle_marche;
    measurements.push({
      name: "Angle de marche pied gauche",
      value: parseFloat(a.toFixed(1)),
      unit: "°", plane: "transversal", confidence: conf,
      interpretation: a >= normal_min && a <= normal_max
        ? `Angle de marche normal — ${a.toFixed(1)}° (norme ${normal_min}°-${normal_max}°, Avagnina)`
        : a > normal_max && a < pathologique
        ? `Angle de marche légèrement ouvert — ${a.toFixed(1)}° (norme ${normal_min}°-${normal_max}°)`
        : a >= pathologique
        ? `Angle de marche excessif — ${a.toFixed(1)}° — Rotation externe MI, compensation possible`
        : `Angle de marche fermé — ${a.toFixed(1)}° — Rotation interne MI`,
      landmarks_used: ["talon gauche", "avant-pied gauche"], available: true,
    });
  }

  if (rHeel && rFore) {
    const a = Math.abs(angle(rFore, rHeel));
    const conf = Math.min(rHeel.confidence, rFore.confidence);
    const { normal_min, normal_max, pathologique } = NORMES_CLINIQUES.angle_marche;
    measurements.push({
      name: "Angle de marche pied droit",
      value: parseFloat(a.toFixed(1)),
      unit: "°", plane: "transversal", confidence: conf,
      interpretation: a >= normal_min && a <= normal_max
        ? `Angle de marche normal — ${a.toFixed(1)}° (norme ${normal_min}°-${normal_max}°, Avagnina)`
        : a > normal_max && a < pathologique
        ? `Angle de marche légèrement ouvert — ${a.toFixed(1)}°`
        : a >= pathologique
        ? `Angle de marche excessif — ${a.toFixed(1)}° — Rotation externe MI`
        : `Angle de marche fermé — ${a.toFixed(1)}° — Rotation interne MI`,
      landmarks_used: ["talon droit", "avant-pied droit"], available: true,
    });
  }

  // ── PLAN SAGITTAL ────────────────────────────────────────────────────────

  // Translation antérieure de la tête — Mesquida : normal < 2%, modéré < 5%
  const ear = find("oreille");
  const shoulder = find("acromion");
  if (ear && shoulder) {
    const dx = Math.abs(ear.x - shoulder.x) * 100;
    const conf = Math.min(ear.confidence, shoulder.confidence);
    measurements.push({
      name: "Translation antérieure de tête",
      value: parseFloat(dx.toFixed(1)),
      unit: "%", plane: "sagittal", confidence: conf,
      interpretation: dx <= NORMES_CLINIQUES.tete_anterieure.normal
        ? `Tête bien alignée — Normal (< ${NORMES_CLINIQUES.tete_anterieure.normal}%, Mesquida)`
        : dx <= NORMES_CLINIQUES.tete_anterieure.modere
        ? `Légère antépulsion cervicale — ${dx.toFixed(1)}% (norme < ${NORMES_CLINIQUES.tete_anterieure.normal}%)`
        : `Antépulsion cervicale significative — ${dx.toFixed(1)}% — Risque cervicalgie`,
      landmarks_used: ["oreille", "acromion"], available: true,
    });
  }

  // Angle du genou — flessum : Perrier : normal > 175°
  const hip = find("hanche") || find("EIAS");
  const knee = find("genou");
  const ankle = find("cheville");
  if (hip && knee && ankle) {
    const a = angleBetween3(hip, knee, ankle);
    const conf = Math.min(hip.confidence, knee.confidence, ankle.confidence);
    measurements.push({
      name: "Angle du genou",
      value: parseFloat(a.toFixed(1)),
      unit: "°", plane: "sagittal", confidence: conf,
      interpretation: a >= NORMES_CLINIQUES.genou_sagittal.normal
        ? `Extension complète — Normal (≥ ${NORMES_CLINIQUES.genou_sagittal.normal}°)`
        : a >= NORMES_CLINIQUES.genou_sagittal.modere
        ? `Flessum léger — ${a.toFixed(1)}° (norme ≥ ${NORMES_CLINIQUES.genou_sagittal.normal}°, Perrier)`
        : `Flessum significatif — ${a.toFixed(1)}° — Examen clinique recommandé`,
      landmarks_used: ["hanche", "genou", "cheville"], available: true,
    });
  }

  return measurements;
}

// ─── CALCUL DES SCORES ────────────────────────────────────────────────────────
// Scores basés sur les vraies normes cliniques

export function computeScores(landmarks: Landmark[], measurements: ReturnType<typeof computeBiomechanicalMeasurements>) {
  const avail = measurements.filter((m) => m.available);
  if (avail.length === 0) return { symmetry: 50, alignment: 50, stability: 50, compensation: 50, confidence: 0, global: 50 };

  const avgConf = avail.reduce((a, m) => a + m.confidence, 0) / avail.length;

  // Symétrie — basé sur épaules et bassin (normes Mesquida/Perrier)
  const shoulderH = measurements.find((m) => m.name.includes("épaules"));
  const pelvisH = measurements.find((m) => m.name.includes("bassin"));
  const shoulderDev = shoulderH?.value ?? 0;
  const pelvisDev = pelvisH?.value ?? 0;
  // Pénalité progressive : 0° = 100, 3° = 88, 5° = 75, 8° = 50
  const symetrie = Math.max(0, Math.min(100,
    100 - (shoulderDev > NORMES_CLINIQUES.epaules.normal ? (shoulderDev - NORMES_CLINIQUES.epaules.normal) * 6 : 0)
        - (pelvisDev > NORMES_CLINIQUES.bassin.normal ? (pelvisDev - NORMES_CLINIQUES.bassin.normal) * 5 : 0)
  ));

  // Alignement — basé sur axes mécaniques MI (norme Perrier : déviation < 5°)
  const axesMs = measurements.filter((m) => m.name.includes("Axe mécanique"));
  const axeDevMoy = axesMs.length > 0
    ? axesMs.reduce((a, m) => a + Math.abs(180 - m.value), 0) / axesMs.length : 0;
  const alignement = Math.max(0, Math.min(100,
    100 - (axeDevMoy > NORMES_CLINIQUES.axe_mecanique.normal
      ? (axeDevMoy - NORMES_CLINIQUES.axe_mecanique.normal) * 5 : 0)
  ));

  // Stabilité — tronc + tête
  const trunkM = measurements.find((m) => m.name.includes("Inclinaison du tronc"));
  const headM = measurements.find((m) => m.name.includes("Translation antérieure"));
  const trunkDev = trunkM?.value ?? 0;
  const headDev = headM?.value ?? 0;
  const stabilite = Math.max(0, Math.min(100,
    100 - (trunkDev > NORMES_CLINIQUES.tronc.normal ? (trunkDev - NORMES_CLINIQUES.tronc.normal) * 6 : 0)
        - (headDev > NORMES_CLINIQUES.tete_anterieure.normal ? (headDev - NORMES_CLINIQUES.tete_anterieure.normal) * 4 : 0)
  ));

  // Compensation — nombre de mesures hors normes
  let nbHorsNorme = 0;
  if (shoulderDev > NORMES_CLINIQUES.epaules.modere) nbHorsNorme++;
  if (pelvisDev > NORMES_CLINIQUES.bassin.modere) nbHorsNorme++;
  if (axeDevMoy > NORMES_CLINIQUES.axe_mecanique.modere) nbHorsNorme++;
  if (trunkDev > NORMES_CLINIQUES.tronc.modere) nbHorsNorme++;
  const compensation = Math.min(100, nbHorsNorme * 22);

  const confidence = Math.round(avgConf * 100);
  const global = Math.round((symetrie + alignement + stabilite + (100 - compensation)) / 4);

  return {
    symmetry: Math.round(symetrie),
    alignment: Math.round(alignement),
    stability: Math.round(stabilite),
    compensation: Math.round(compensation),
    confidence,
    global,
  };
}

// ─── DÉTECTION DES ASYMÉTRIES ─────────────────────────────────────────────────
// Seuils basés sur les normes réelles des documents

export function detectAsymmetries(landmarks: Landmark[], measurements: ReturnType<typeof computeBiomechanicalMeasurements>) {
  const asymmetries: Array<{
    zone: string; description: string;
    severity: "mild" | "moderate" | "significant"; confidence: number;
  }> = [];

  // Épaules — Mesquida : normal < 3°, modéré 3-5°, significatif > 5°
  const shoulderH = measurements.find((m) => m.name.includes("épaules") && m.available);
  if (shoulderH && shoulderH.value > NORMES_CLINIQUES.epaules.normal) {
    asymmetries.push({
      zone: "Épaules",
      description: `Dénivellation de ${shoulderH.value.toFixed(1)}° (norme < ${NORMES_CLINIQUES.epaules.normal}°, Mesquida)`,
      severity: shoulderH.value > NORMES_CLINIQUES.epaules.modere ? "significant"
              : shoulderH.value > NORMES_CLINIQUES.epaules.normal ? "moderate" : "mild",
      confidence: shoulderH.confidence,
    });
  }

  // Bassin — Perrier/Mesquida : normal < 3°, modéré 3-6°, significatif > 6°
  const pelvisH = measurements.find((m) => m.name.includes("bassin") && m.available);
  if (pelvisH && pelvisH.value > NORMES_CLINIQUES.bassin.normal) {
    asymmetries.push({
      zone: "Bassin",
      description: `Bascule pelvienne de ${pelvisH.value.toFixed(1)}° (norme < ${NORMES_CLINIQUES.bassin.normal}°, Perrier)`,
      severity: pelvisH.value > NORMES_CLINIQUES.bassin.modere ? "significant"
              : pelvisH.value > NORMES_CLINIQUES.bassin.normal ? "moderate" : "mild",
      confidence: pelvisH.confidence,
    });
  }

  // Axes mécaniques — Perrier : déviation normale < 5°
  const lAxis = measurements.find((m) => m.name.includes("MI gauche") && m.available);
  const rAxis = measurements.find((m) => m.name.includes("MI droit") && m.available);
  if (lAxis && rAxis) {
    const lDev = Math.abs(180 - lAxis.value);
    const rDev = Math.abs(180 - rAxis.value);
    const diff = Math.abs(lDev - rDev);
    if (lDev > NORMES_CLINIQUES.axe_mecanique.normal || rDev > NORMES_CLINIQUES.axe_mecanique.normal) {
      asymmetries.push({
        zone: "Membres inférieurs",
        description: `Axe mécanique G: déviation ${lDev.toFixed(1)}° / D: déviation ${rDev.toFixed(1)}° (norme < ${NORMES_CLINIQUES.axe_mecanique.normal}°, Perrier)`,
        severity: Math.max(lDev, rDev) > NORMES_CLINIQUES.axe_mecanique.modere ? "significant"
                : diff > 3 ? "moderate" : "mild",
        confidence: Math.min(lAxis.confidence, rAxis.confidence),
      });
    }
  }

  // Angles de marche — Avagnina : normal 5°-15°
  const lFoot = measurements.find((m) => m.name.includes("pied gauche") && m.available);
  const rFoot = measurements.find((m) => m.name.includes("pied droit") && m.available);
  if (lFoot && rFoot) {
    const diff = Math.abs(lFoot.value - rFoot.value);
    const { normal_min, normal_max } = NORMES_CLINIQUES.angle_marche;
    const lHorsNorme = lFoot.value < normal_min || lFoot.value > normal_max;
    const rHorsNorme = rFoot.value < normal_min || rFoot.value > normal_max;
    if (diff > 5 || lHorsNorme || rHorsNorme) {
      asymmetries.push({
        zone: "Pieds",
        description: `Asymétrie d'angle de marche — G: ${lFoot.value.toFixed(1)}° / D: ${rFoot.value.toFixed(1)}° (norme ${normal_min}°-${normal_max}°, Avagnina)`,
        severity: diff > 10 ? "significant" : diff > 5 ? "moderate" : "mild",
        confidence: Math.min(lFoot.confidence, rFoot.confidence),
      });
    }
  }

  return asymmetries;
}

// ─── CENTRE DE MASSE ──────────────────────────────────────────────────────────

export function estimateCenterOfMass(landmarks: Landmark[]) {
  const find = (name: string) => landmarks.find((l) => l.name.toLowerCase().includes(name.toLowerCase()) && l.visible);

  const sternum = find("sternum");
  const centreBassin = find("centre bassin");
  const lAnkle = find("cheville gauche");
  const rAnkle = find("cheville droite");

  const points = [sternum, centreBassin, lAnkle, rAnkle].filter(Boolean) as Landmark[];
  if (points.length < 2) return { x: 0.5, y: 0.6, displacement: "centered" as const, confidence: 0 };

  const weights = [0.35, 0.35, 0.15, 0.15];
  let wx = 0, wy = 0, wTotal = 0;
  points.forEach((p, i) => {
    const w = weights[i] || 0.25;
    wx += p.x * w;
    wy += p.y * w;
    wTotal += w;
  });

  const cx = wx / wTotal;
  const cy = wy / wTotal;
  const confidence = points.reduce((a, p) => a + p.confidence, 0) / points.length;

  // Déplacement basé sur la position par rapport au centre de l'image
  let displacement: "centered" | "left" | "right" | "anterior" | "posterior" = "centered";
  const xDev = cx - 0.5;
  const yDev = cy - 0.5;

  if (Math.abs(xDev) > 0.05) {
    displacement = xDev > 0 ? "right" : "left";
  } else if (Math.abs(yDev) > 0.05) {
    displacement = yDev > 0 ? "anterior" : "posterior";
  }

  return { x: cx, y: cy, displacement, confidence };
}
