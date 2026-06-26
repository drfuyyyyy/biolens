import { Landmark, Measurement } from "@/types/posture";

/**
 * Mesures biomécaniques avancées avec normes cliniques réelles
 * Sources :
 *   - Smekens J.F. — Biomécanique Podologique (VUB, 1988)
 *   - Goldcher A. — Podologie 6e éd. (Elsevier Masson, 2012)
 *   - Perrier A. — Thèse biomécanique du pied (Grenoble, 2016)
 *   - Avagnina/Schmidt/Benguerbi — Diagnostic sur plate-forme de pression
 *   - Mesquida S. — De la posturologie à la posturoception
 */

// ─── NORMES CLINIQUES DE RÉFÉRENCE ───────────────────────────────────────────

const N = {
  // Angle Q — Femmes : normal < 18°, Hommes : normal < 15° (Perrier)
  // On utilise 15° comme seuil conservateur
  angle_q: { normal: 15, modere: 18, severe: 22 },

  // Inégalité MI — Avagnina : différence fonctionnelle pathologique si > 3%
  inegalite_mi: { normal: 1, modere: 3, severe: 5 },

  // Angle tibio-fémoral — Perrier : valgus normal 0-5°, pathologique > 8°
  tibiofemoral: { normal: 5, modere: 8, severe: 12 },

  // Déviation latérale rachis — Mesquida : < 1% = normal, < 3% = modéré
  deviation_rachis: { normal: 1, modere: 3 },

  // Cobb approximatif — < 5° = pas de scoliose, 5-10° = attitude scoliotique
  cobb: { normal: 5, attitude: 10, modere: 20 },

  // Inclinaison tête — Mesquida : normal < 2°, modéré < 5°
  inclinaison_tete: { normal: 2, modere: 5 },

  // Torsion pelvienne — < 1% = normal, < 3% = légère
  torsion_pelvienne: { normal: 1, modere: 3 },

  // Angle cheville — Avagnina : équin si dorsiflexion < 10°
  // En angle genou-cheville-talon : neutre = 85°-95°
  cheville_neutre_min: 85,
  cheville_neutre_max: 95,
  equin_seuil: 80, // dorsiflexion réduite

  // Valgus calcanéen — Smekens : normal 0-6°, pathologique > 8°
  valgus_calcaneen: { normal: 6, pathologique: 8, severe: 12 },

  // Divergence pieds — Avagnina : normal 5°-15°, pathologique > 20°
  divergence_pieds: { normal_min: 5, normal_max: 15, pathologique: 20 },

  // Symétrie longueur pieds : > 95% = symétrique, 90-95% = légère
  symetrie_pieds: { normal: 95, modere: 90 },

  // Déviation genou-cheville — normal < 2%, valgus/varus si > 5%
  deviation_genou_cheville: { normal: 2, modere: 5, severe: 8 },
};

// ─── FONCTIONS UTILITAIRES ────────────────────────────────────────────────────

const find = (landmarks: Landmark[], name: string) =>
  landmarks.find((l) => l.name.toLowerCase().includes(name.toLowerCase()) && l.visible);

const angle2D = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.atan2(a.y - b.y, a.x - b.x) * (180 / Math.PI);

const angleBetween3 = (
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number }
): number => {
  const ab = { x: a.x - b.x, y: a.y - b.y };
  const cb = { x: c.x - b.x, y: c.y - b.y };
  const dot = ab.x * cb.x + ab.y * cb.y;
  const mag = Math.sqrt(ab.x ** 2 + ab.y ** 2) * Math.sqrt(cb.x ** 2 + cb.y ** 2);
  if (mag === 0) return 0;
  return Math.acos(Math.max(-1, Math.min(1, dot / mag))) * (180 / Math.PI);
};

const distance = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

// ─── MESURES AVANCÉES ─────────────────────────────────────────────────────────

export function computeAdvancedMeasurements(landmarks: Landmark[]): Measurement[] {
  const measurements: Measurement[] = [];

  const lHip = find(landmarks, "EIAS gauche");
  const rHip = find(landmarks, "EIAS droite");
  const lKnee = find(landmarks, "genou gauche");
  const rKnee = find(landmarks, "genou droit");
  const lAnkle = find(landmarks, "cheville gauche");
  const rAnkle = find(landmarks, "cheville droite");
  const lHeel = find(landmarks, "talon gauche");
  const rHeel = find(landmarks, "talon droit");
  const lFore = find(landmarks, "avant-pied gauche");
  const rFore = find(landmarks, "avant-pied droit");
  const lShoulder = find(landmarks, "acromion gauche");
  const rShoulder = find(landmarks, "acromion droit");
  const lEar = find(landmarks, "oreille gauche");
  const rEar = find(landmarks, "oreille droite");
  const sternum = find(landmarks, "sternum");
  const centreBassin = find(landmarks, "centre bassin");

  // ── ANGLE Q (approximation) ──────────────────────────────────────────────
  // Perrier : normal femme < 18°, homme < 15°. Seuil conservateur : < 15°
  if (lHip && lKnee && lAnkle) {
    const hipAnkleMidX = (lHip.x + lAnkle.x) / 2;
    const kneeDeviation = (lKnee.x - hipAnkleMidX) * 100;
    const qAngle = Math.abs(kneeDeviation) * 1.8;
    const conf = Math.min(lHip.confidence, lKnee.confidence, lAnkle.confidence) * 0.7;
    measurements.push({
      name: "Angle Q approx. gauche",
      value: parseFloat(qAngle.toFixed(1)),
      unit: "°", plane: "frontal", confidence: conf,
      interpretation: qAngle <= N.angle_q.normal
        ? `Angle Q normal — ${qAngle.toFixed(1)}° (norme < ${N.angle_q.normal}°, Perrier)`
        : qAngle <= N.angle_q.modere
        ? `Angle Q modérément augmenté — ${qAngle.toFixed(1)}° — Tendance valgus du genou (norme < ${N.angle_q.normal}°)`
        : `Angle Q excessif — ${qAngle.toFixed(1)}° — Risque fémoro-patellaire (Perrier)`,
      landmarks_used: ["EIAS gauche", "genou gauche", "cheville gauche"],
      available: true,
    });
  }

  if (rHip && rKnee && rAnkle) {
    const hipAnkleMidX = (rHip.x + rAnkle.x) / 2;
    const kneeDeviation = (rKnee.x - hipAnkleMidX) * 100;
    const qAngle = Math.abs(kneeDeviation) * 1.8;
    const conf = Math.min(rHip.confidence, rKnee.confidence, rAnkle.confidence) * 0.7;
    measurements.push({
      name: "Angle Q approx. droit",
      value: parseFloat(qAngle.toFixed(1)),
      unit: "°", plane: "frontal", confidence: conf,
      interpretation: qAngle <= N.angle_q.normal
        ? `Angle Q normal — ${qAngle.toFixed(1)}° (norme < ${N.angle_q.normal}°, Perrier)`
        : qAngle <= N.angle_q.modere
        ? `Angle Q modérément augmenté — ${qAngle.toFixed(1)}° — Tendance valgus (norme < ${N.angle_q.normal}°)`
        : `Angle Q excessif — ${qAngle.toFixed(1)}° — Risque fémoro-patellaire (Perrier)`,
      landmarks_used: ["EIAS droite", "genou droit", "cheville droite"],
      available: true,
    });
  }

  // ── INÉGALITÉ LONGUEUR MI ────────────────────────────────────────────────
  // Avagnina : différence fonctionnelle si > 3% — compensation par bascule bassin
  if (lHip && lAnkle && rHip && rAnkle) {
    const leftLen = distance(lHip, lAnkle);
    const rightLen = distance(rHip, rAnkle);
    const diffPct = (Math.abs(leftLen - rightLen) / Math.max(leftLen, rightLen)) * 100;
    const longer = leftLen > rightLen ? "gauche" : "droit";
    const conf = Math.min(lHip.confidence, lAnkle.confidence, rHip.confidence, rAnkle.confidence) * 0.8;
    measurements.push({
      name: "Inégalité longueur MI",
      value: parseFloat(diffPct.toFixed(1)),
      unit: "%", plane: "frontal", confidence: conf,
      interpretation: diffPct <= N.inegalite_mi.normal
        ? `Longueurs symétriques — Normal (< ${N.inegalite_mi.normal}%, Avagnina)`
        : diffPct <= N.inegalite_mi.modere
        ? `Légère inégalité — MI ${longer} plus long de ${diffPct.toFixed(1)}% — Compensation pelvienne possible`
        : `Inégalité significative — MI ${longer} plus long de ${diffPct.toFixed(1)}% — Bascule bassin attendue (Avagnina)`,
      landmarks_used: ["EIAS gauche", "cheville gauche", "EIAS droite", "cheville droite"],
      available: true,
    });
  }

  // ── ANGLE TIBIO-FÉMORAL ──────────────────────────────────────────────────
  // Perrier : valgus physiologique 0-5°, modéré 5-8°, significatif > 8°
  if (lHip && lKnee && lAnkle) {
    const femurAngle = angle2D(lHip, lKnee);
    const tibiaAngle = angle2D(lKnee, lAnkle);
    const tibiofemoral = Math.abs(femurAngle - tibiaAngle);
    const conf = Math.min(lHip.confidence, lKnee.confidence, lAnkle.confidence);
    measurements.push({
      name: "Angle tibio-fémoral gauche",
      value: parseFloat(tibiofemoral.toFixed(1)),
      unit: "°", plane: "frontal", confidence: conf,
      interpretation: tibiofemoral <= N.tibiofemoral.normal
        ? `Alignement physiologique — ${tibiofemoral.toFixed(1)}° (norme < ${N.tibiofemoral.normal}°, Perrier)`
        : tibiofemoral <= N.tibiofemoral.modere
        ? `Déviation modérée — ${tibiofemoral.toFixed(1)}° (norme < ${N.tibiofemoral.normal}°) — Valgus/varus genou`
        : `Déviation importante — ${tibiofemoral.toFixed(1)}° — Valgus/varus significatif (Perrier)`,
      landmarks_used: ["EIAS gauche", "genou gauche", "cheville gauche"],
      available: true,
    });
  }

  if (rHip && rKnee && rAnkle) {
    const femurAngle = angle2D(rHip, rKnee);
    const tibiaAngle = angle2D(rKnee, rAnkle);
    const tibiofemoral = Math.abs(femurAngle - tibiaAngle);
    const conf = Math.min(rHip.confidence, rKnee.confidence, rAnkle.confidence);
    measurements.push({
      name: "Angle tibio-fémoral droit",
      value: parseFloat(tibiofemoral.toFixed(1)),
      unit: "°", plane: "frontal", confidence: conf,
      interpretation: tibiofemoral <= N.tibiofemoral.normal
        ? `Alignement physiologique — ${tibiofemoral.toFixed(1)}° (norme < ${N.tibiofemoral.normal}°, Perrier)`
        : tibiofemoral <= N.tibiofemoral.modere
        ? `Déviation modérée — ${tibiofemoral.toFixed(1)}° — Valgus/varus genou`
        : `Déviation importante — ${tibiofemoral.toFixed(1)}° — Valgus/varus significatif`,
      landmarks_used: ["EIAS droite", "genou droit", "cheville droite"],
      available: true,
    });
  }

  // ── DÉVIATION LATÉRALE RACHIS ────────────────────────────────────────────
  // Mesquida : normal < 1%, attitude scoliotique > 3%
  const sommet = find(landmarks, "sommet du crâne");
  if (sommet && sternum && centreBassin) {
    const expectedX = (sommet.x + centreBassin.x) / 2;
    const latDev = (sternum.x - expectedX) * 100;
    const conf = Math.min(sommet.confidence, sternum.confidence, centreBassin.confidence) * 0.6;
    const absVal = Math.abs(latDev);
    const side = latDev > 0 ? "droite" : "gauche";
    measurements.push({
      name: "Déviation latérale rachis",
      value: parseFloat(absVal.toFixed(1)),
      unit: "%", plane: "frontal", confidence: conf,
      interpretation: absVal <= N.deviation_rachis.normal
        ? `Rachis bien aligné — Normal (< ${N.deviation_rachis.normal}%, Mesquida)`
        : absVal <= N.deviation_rachis.modere
        ? `Légère déviation ${side} — ${absVal.toFixed(1)}% (norme < ${N.deviation_rachis.normal}%)`
        : `Déviation significative ${side} — ${absVal.toFixed(1)}% — Attitude scoliotique possible (Mesquida)`,
      landmarks_used: ["sommet du crâne", "sternum", "centre bassin"],
      available: true,
    });

    // Angle de Cobb approximatif
    const cobbApprox = angleBetween3(sommet, sternum, centreBassin);
    const cobbDev = Math.abs(180 - cobbApprox);
    measurements.push({
      name: "Angle de Cobb approx.",
      value: parseFloat(cobbDev.toFixed(1)),
      unit: "°", plane: "frontal", confidence: conf * 0.5,
      interpretation: cobbDev <= N.cobb.normal
        ? `Pas de scoliose apparente — ${cobbDev.toFixed(1)}° (seuil Cobb < ${N.cobb.normal}°)`
        : cobbDev <= N.cobb.attitude
        ? `Attitude scoliotique légère — ${cobbDev.toFixed(1)}° — Surveillance recommandée`
        : cobbDev <= N.cobb.modere
        ? `Scoliose modérée possible — ${cobbDev.toFixed(1)}° — Radiographie recommandée`
        : `Scoliose significative possible — ${cobbDev.toFixed(1)}° — Bilan radiologique urgent`,
      landmarks_used: ["sommet du crâne", "sternum", "centre bassin"],
      available: true,
    });
  }

  // ── RATIO ÉPAULES/BASSIN ─────────────────────────────────────────────────
  // Morphotype : ratio > 1.3 = V, 1.1-1.3 = normal, < 1.1 = A
  if (lShoulder && rShoulder && lHip && rHip) {
    const shoulderW = Math.abs(lShoulder.x - rShoulder.x);
    const hipW = Math.abs(lHip.x - rHip.x);
    const ratio = shoulderW / hipW;
    const conf = Math.min(lShoulder.confidence, rShoulder.confidence, lHip.confidence, rHip.confidence);
    measurements.push({
      name: "Ratio épaules/bassin",
      value: parseFloat(ratio.toFixed(2)),
      unit: "ratio", plane: "frontal", confidence: conf,
      interpretation: ratio > 1.3
        ? `Morphotype en V (épaules larges) — Ratio ${ratio.toFixed(2)}`
        : ratio > 1.1
        ? `Proportions harmonieuses — Ratio ${ratio.toFixed(2)}`
        : `Morphotype en A (bassin large) — Ratio ${ratio.toFixed(2)} — Bassin plus large que les épaules`,
      landmarks_used: ["acromion gauche", "acromion droit", "EIAS gauche", "EIAS droite"],
      available: true,
    });
  }

  // ── ANGLE CHEVILLE (dorsiflexion) ────────────────────────────────────────
  // Avagnina : équin si dorsiflexion < 10° au décollement talonnier
  // En approximation photo : angle genou-cheville-talon
  // Neutre = 85°-95°, Équin si < 80°
  if (lKnee && lAnkle && lHeel) {
    const ankleAngle = angleBetween3(lKnee, lAnkle, lHeel);
    const conf = Math.min(lKnee.confidence, lAnkle.confidence, lHeel.confidence);
    measurements.push({
      name: "Angle cheville gauche",
      value: parseFloat(ankleAngle.toFixed(1)),
      unit: "°", plane: "sagittal", confidence: conf,
      interpretation: ankleAngle >= N.cheville_neutre_min && ankleAngle <= N.cheville_neutre_max
        ? `Angle cheville neutre — ${ankleAngle.toFixed(1)}° (norme ${N.cheville_neutre_min}°-${N.cheville_neutre_max}°)`
        : ankleAngle < N.equin_seuil
        ? `Signe d'équin possible — ${ankleAngle.toFixed(1)}° — Restriction de dorsiflexion < 10° (Avagnina)`
        : ankleAngle < N.cheville_neutre_min
        ? `Légère restriction dorsiflexion — ${ankleAngle.toFixed(1)}°`
        : `Flexion plantaire — ${ankleAngle.toFixed(1)}°`,
      landmarks_used: ["genou gauche", "cheville gauche", "talon gauche"],
      available: true,
    });
  }

  if (rKnee && rAnkle && rHeel) {
    const ankleAngle = angleBetween3(rKnee, rAnkle, rHeel);
    const conf = Math.min(rKnee.confidence, rAnkle.confidence, rHeel.confidence);
    measurements.push({
      name: "Angle cheville droite",
      value: parseFloat(ankleAngle.toFixed(1)),
      unit: "°", plane: "sagittal", confidence: conf,
      interpretation: ankleAngle >= N.cheville_neutre_min && ankleAngle <= N.cheville_neutre_max
        ? `Angle cheville neutre — ${ankleAngle.toFixed(1)}° (norme ${N.cheville_neutre_min}°-${N.cheville_neutre_max}°)`
        : ankleAngle < N.equin_seuil
        ? `Signe d'équin possible — ${ankleAngle.toFixed(1)}° — Restriction de dorsiflexion (Avagnina)`
        : ankleAngle < N.cheville_neutre_min
        ? `Légère restriction dorsiflexion — ${ankleAngle.toFixed(1)}°`
        : `Flexion plantaire — ${ankleAngle.toFixed(1)}°`,
      landmarks_used: ["genou droit", "cheville droite", "talon droit"],
      available: true,
    });
  }

  // ── INDEX VOÛTE PLANTAIRE ────────────────────────────────────────────────
  // Goldcher : voûte normale si isthme présent — approximation photo
  if (lHeel && lAnkle && lFore) {
    const heelToFore = distance(lHeel, lFore);
    const ankleH = Math.abs(lAnkle.y - Math.max(lHeel.y, lFore.y));
    const archIndex = (ankleH / heelToFore) * 100;
    const conf = Math.min(lHeel.confidence, lAnkle.confidence, lFore.confidence) * 0.6;
    measurements.push({
      name: "Index voûte plantaire gauche",
      value: parseFloat(archIndex.toFixed(1)),
      unit: "%", plane: "sagittal", confidence: conf,
      interpretation: archIndex > 30
        ? `Pied creux possible — Index ${archIndex.toFixed(1)}% (Goldcher)`
        : archIndex > 15
        ? `Voûte normale — Index ${archIndex.toFixed(1)}%`
        : `Pied plat possible — Index ${archIndex.toFixed(1)}% — Affaissement de la voûte (Goldcher)`,
      landmarks_used: ["talon gauche", "cheville gauche", "avant-pied gauche"],
      available: true,
    });
  }

  if (rHeel && rAnkle && rFore) {
    const heelToFore = distance(rHeel, rFore);
    const ankleH = Math.abs(rAnkle.y - Math.max(rHeel.y, rFore.y));
    const archIndex = (ankleH / heelToFore) * 100;
    const conf = Math.min(rHeel.confidence, rAnkle.confidence, rFore.confidence) * 0.6;
    measurements.push({
      name: "Index voûte plantaire droite",
      value: parseFloat(archIndex.toFixed(1)),
      unit: "%", plane: "sagittal", confidence: conf,
      interpretation: archIndex > 30
        ? `Pied creux possible — Index ${archIndex.toFixed(1)}% (Goldcher)`
        : archIndex > 15
        ? `Voûte normale — Index ${archIndex.toFixed(1)}%`
        : `Pied plat possible — Index ${archIndex.toFixed(1)}% (Goldcher)`,
      landmarks_used: ["talon droit", "cheville droite", "avant-pied droit"],
      available: true,
    });
  }

  // ── INCLINAISON LATÉRALE TÊTE ────────────────────────────────────────────
  // Mesquida : normal < 2°, significatif > 5°
  if (lEar && rEar) {
    const headTilt = angle2D(rEar, lEar);
    const absVal = Math.abs(headTilt);
    const side = headTilt > 0 ? "droite" : "gauche";
    const conf = Math.min(lEar.confidence, rEar.confidence);
    measurements.push({
      name: "Inclinaison latérale tête",
      value: parseFloat(absVal.toFixed(1)),
      unit: "°", plane: "frontal", confidence: conf,
      interpretation: absVal <= N.inclinaison_tete.normal
        ? `Tête droite — Normal (< ${N.inclinaison_tete.normal}°, Mesquida)`
        : absVal <= N.inclinaison_tete.modere
        ? `Légère inclinaison ${side} — ${absVal.toFixed(1)}° (norme < ${N.inclinaison_tete.normal}°)`
        : `Inclinaison significative ${side} — ${absVal.toFixed(1)}° — Compression sous-occipitale possible`,
      landmarks_used: ["oreille gauche", "oreille droite"],
      available: true,
    });
  }

  // ── INDEX DE TORSION PELVIENNE ───────────────────────────────────────────
  // Mesquida : torsion pathologique si décalage épaules/bassin > 3%
  if (lHip && rHip && lShoulder && rShoulder) {
    const shoulderMidX = (lShoulder.x + rShoulder.x) / 2;
    const hipMidX = (lHip.x + rHip.x) / 2;
    const torsionIdx = Math.abs(shoulderMidX - hipMidX) * 100;
    const conf = Math.min(lHip.confidence, rHip.confidence, lShoulder.confidence, rShoulder.confidence) * 0.7;
    measurements.push({
      name: "Index de torsion pelvienne",
      value: parseFloat(torsionIdx.toFixed(1)),
      unit: "%", plane: "transversal", confidence: conf,
      interpretation: torsionIdx <= N.torsion_pelvienne.normal
        ? `Pas de torsion significative — Normal (< ${N.torsion_pelvienne.normal}%, Mesquida)`
        : torsionIdx <= N.torsion_pelvienne.modere
        ? `Légère torsion tronc-bassin — ${torsionIdx.toFixed(1)}%`
        : `Torsion significative — ${torsionIdx.toFixed(1)}% — Composante rotatoire rachidienne (Mesquida)`,
      landmarks_used: ["acromion gauche", "acromion droit", "EIAS gauche", "EIAS droite"],
      available: true,
    });
  }

  return measurements;
}

// ─── MESURES PODOLOGIQUES ─────────────────────────────────────────────────────

export function computePodologyMeasurements(landmarks: Landmark[]): Measurement[] {
  const measurements: Measurement[] = [];

  const lHeel = find(landmarks, "talon gauche");
  const rHeel = find(landmarks, "talon droit");
  const lFore = find(landmarks, "avant-pied gauche");
  const rFore = find(landmarks, "avant-pied droit");
  const lAnkle = find(landmarks, "cheville gauche");
  const rAnkle = find(landmarks, "cheville droite");
  const lKnee = find(landmarks, "genou gauche");
  const rKnee = find(landmarks, "genou droit");

  // ── ANGLE DE DIVERGENCE DES PIEDS ───────────────────────────────────────
  // Avagnina : divergence physiologique 5°-15°, excessive > 20°
  if (lHeel && lFore && rHeel && rFore) {
    const lAngleF = angle2D(lFore, lHeel);
    const rAngleF = angle2D(rFore, rHeel);
    const divergence = Math.abs(lAngleF - rAngleF);
    const conf = Math.min(lHeel.confidence, lFore.confidence, rHeel.confidence, rFore.confidence) * 0.7;
    const { normal_min, normal_max, pathologique } = N.divergence_pieds;
    measurements.push({
      name: "Angle de divergence des pieds",
      value: parseFloat(divergence.toFixed(1)),
      unit: "°", plane: "transversal", confidence: conf,
      interpretation: divergence <= normal_max
        ? divergence >= normal_min
          ? `Divergence physiologique — ${divergence.toFixed(1)}° (norme ${normal_min}°-${normal_max}°, Avagnina)`
          : `Pieds quasi-parallèles — ${divergence.toFixed(1)}° — Rotation interne MI possible`
        : divergence < pathologique
        ? `Divergence légèrement augmentée — ${divergence.toFixed(1)}°`
        : `Divergence excessive — ${divergence.toFixed(1)}° — Rotation externe MI, compensation équin possible (Avagnina)`,
      landmarks_used: ["talon gauche", "avant-pied gauche", "talon droit", "avant-pied droit"],
      available: true,
    });
  }

  // ── VALGUS CALCANÉEN ─────────────────────────────────────────────────────
  // Smekens : normal 0°-6°, pathologique > 8°
  if (lHeel && lAnkle) {
    const calcanealAngle = Math.abs(angle2D(lAnkle, lHeel) + 90);
    const conf = Math.min(lHeel.confidence, lAnkle.confidence) * 0.6;
    const { normal, pathologique, severe } = N.valgus_calcaneen;
    measurements.push({
      name: "Valgus calcanéen gauche (approx.)",
      value: parseFloat(calcanealAngle.toFixed(1)),
      unit: "°", plane: "frontal", confidence: conf,
      interpretation: calcanealAngle <= normal
        ? `Calcanéum dans les normes — ${calcanealAngle.toFixed(1)}° (norme 0°-${normal}°, Smekens)`
        : calcanealAngle <= pathologique
        ? `Valgus calcanéen limite — ${calcanealAngle.toFixed(1)}° (norme 0°-${normal}°, Smekens)`
        : calcanealAngle <= severe
        ? `Valgus calcanéen pathologique — ${calcanealAngle.toFixed(1)}° — Orthèse sous-astragalienne recommandée`
        : `Valgus calcanéen sévère — ${calcanealAngle.toFixed(1)}° — Prise en charge urgente (Smekens)`,
      landmarks_used: ["talon gauche", "cheville gauche"],
      available: true,
    });
  }

  if (rHeel && rAnkle) {
    const calcanealAngle = Math.abs(angle2D(rAnkle, rHeel) + 90);
    const conf = Math.min(rHeel.confidence, rAnkle.confidence) * 0.6;
    const { normal, pathologique, severe } = N.valgus_calcaneen;
    measurements.push({
      name: "Valgus calcanéen droit (approx.)",
      value: parseFloat(calcanealAngle.toFixed(1)),
      unit: "°", plane: "frontal", confidence: conf,
      interpretation: calcanealAngle <= normal
        ? `Calcanéum dans les normes — ${calcanealAngle.toFixed(1)}° (norme 0°-${normal}°, Smekens)`
        : calcanealAngle <= pathologique
        ? `Valgus calcanéen limite — ${calcanealAngle.toFixed(1)}° (norme 0°-${normal}°, Smekens)`
        : calcanealAngle <= severe
        ? `Valgus calcanéen pathologique — ${calcanealAngle.toFixed(1)}° — Orthèse sous-astragalienne recommandée`
        : `Valgus calcanéen sévère — ${calcanealAngle.toFixed(1)}° (Smekens)`,
      landmarks_used: ["talon droit", "cheville droite"],
      available: true,
    });
  }

  // ── SYMÉTRIE LONGUEUR PIEDS ──────────────────────────────────────────────
  if (lHeel && lFore && rHeel && rFore) {
    const lLen = distance(lHeel, lFore);
    const rLen = distance(rHeel, rFore);
    const ratio = (Math.min(lLen, rLen) / Math.max(lLen, rLen)) * 100;
    const conf = Math.min(lHeel.confidence, lFore.confidence, rHeel.confidence, rFore.confidence) * 0.7;
    const { normal, modere } = N.symetrie_pieds;
    measurements.push({
      name: "Symétrie longueur pieds",
      value: parseFloat(ratio.toFixed(1)),
      unit: "%", plane: "frontal", confidence: conf,
      interpretation: ratio >= normal
        ? `Pieds symétriques — ${ratio.toFixed(1)}% (norme > ${normal}%)`
        : ratio >= modere
        ? `Légère asymétrie de longueur — ${ratio.toFixed(1)}%`
        : `Asymétrie significative — ${ratio.toFixed(1)}% — Différence de longueur à vérifier`,
      landmarks_used: ["talon gauche", "avant-pied gauche", "talon droit", "avant-pied droit"],
      available: true,
    });
  }

  // ── DÉVIATION GENOU-CHEVILLE ─────────────────────────────────────────────
  // Perrier/Smekens : déviation > 5% = valgus/varus pathologique
  if (lAnkle && lKnee) {
    const devX = (lKnee.x - lAnkle.x) * 100;
    const absVal = Math.abs(devX);
    const direction = devX > 0 ? "valgus (genu valgum)" : "varus (genu varum)";
    const conf = Math.min(lAnkle.confidence, lKnee.confidence);
    const { normal, modere, severe } = N.deviation_genou_cheville;
    measurements.push({
      name: "Déviation genou-cheville gauche",
      value: parseFloat(absVal.toFixed(1)),
      unit: "%", plane: "frontal", confidence: conf,
      interpretation: absVal <= normal
        ? `Alignement genou-cheville correct — Normal (< ${normal}%)`
        : absVal <= modere
        ? `Légère tendance ${direction} — ${absVal.toFixed(1)}% (Perrier)`
        : absVal <= severe
        ? `${direction.charAt(0).toUpperCase() + direction.slice(1)} modéré — ${absVal.toFixed(1)}% — Bilan orthopédique recommandé`
        : `${direction.charAt(0).toUpperCase() + direction.slice(1)} significatif — ${absVal.toFixed(1)}% (Perrier/Smekens)`,
      landmarks_used: ["cheville gauche", "genou gauche"],
      available: true,
    });
  }

  if (rAnkle && rKnee) {
    const devX = (rKnee.x - rAnkle.x) * 100;
    const absVal = Math.abs(devX);
    const direction = devX > 0 ? "valgus (genu valgum)" : "varus (genu varum)";
    const conf = Math.min(rAnkle.confidence, rKnee.confidence);
    const { normal, modere, severe } = N.deviation_genou_cheville;
    measurements.push({
      name: "Déviation genou-cheville droite",
      value: parseFloat(absVal.toFixed(1)),
      unit: "%", plane: "frontal", confidence: conf,
      interpretation: absVal <= normal
        ? `Alignement genou-cheville correct — Normal (< ${normal}%)`
        : absVal <= modere
        ? `Légère tendance ${direction} — ${absVal.toFixed(1)}%`
        : absVal <= severe
        ? `${direction.charAt(0).toUpperCase() + direction.slice(1)} modéré — ${absVal.toFixed(1)}%`
        : `${direction.charAt(0).toUpperCase() + direction.slice(1)} significatif — ${absVal.toFixed(1)}% (Perrier)`,
      landmarks_used: ["cheville droite", "genou droit"],
      available: true,
    });
  }

  return measurements;
}

// ─── FUSION MULTI-VUES ────────────────────────────────────────────────────────

export interface FusionResult {
  crossPlaneCompensations: Array<{
    description: string; planes: string[];
    severity: "mild" | "moderate" | "significant"; confidence: number;
  }>;
  globalDiagnosis: {
    posturalType: string;
    dominantChain: "ascending" | "descending" | "mixed";
    keyFindings: string[];
    riskFactors: string[];
  };
  consistencyScore: number;
}

export function computeMultiViewFusion(
  allResults: Array<{ view: string; landmarks: Landmark[]; measurements: Measurement[] }>
): FusionResult {
  const crossPlaneCompensations: FusionResult["crossPlaneCompensations"] = [];
  const keyFindings: string[] = [];
  const riskFactors: string[] = [];

  const frontData = allResults.find((r) => r.view === "front");
  const backData = allResults.find((r) => r.view === "back");
  const sideData = allResults.find((r) => r.view === "side");

  // Discordance épaules face/dos — composante rotatoire
  if (frontData && backData) {
    const fS = frontData.measurements.find((m) => m.name.includes("épaules"));
    const bS = backData.measurements.find((m) => m.name.includes("épaules"));
    if (fS && bS && Math.abs(fS.value - bS.value) > 2) {
      const diff = Math.abs(fS.value - bS.value);
      crossPlaneCompensations.push({
        description: `Discordance épaules face/dos — ${fS.value.toFixed(1)}° vs ${bS.value.toFixed(1)}° — Composante rotatoire (Mesquida)`,
        planes: ["frontal", "postérieur"],
        severity: diff > 5 ? "significant" : "moderate",
        confidence: Math.min(fS.confidence, bS.confidence),
      });
      keyFindings.push("Rotation des épaules détectée par fusion face/dos");
    }

    // Torsion pelvienne face/dos
    const fP = frontData.measurements.find((m) => m.name.includes("bassin"));
    const bP = backData.measurements.find((m) => m.name.includes("bassin"));
    if (fP && bP && Math.abs(fP.value - bP.value) > 2) {
      crossPlaneCompensations.push({
        description: `Torsion pelvienne probable — Bassin face: ${fP.value.toFixed(1)}° / dos: ${bP.value.toFixed(1)}° (Mesquida)`,
        planes: ["frontal", "postérieur"],
        severity: Math.abs(fP.value - bP.value) > 5 ? "significant" : "moderate",
        confidence: Math.min(fP.confidence, bP.confidence),
      });
      riskFactors.push("Torsion pelvienne — risque de blocage sacro-iliaque (Avagnina)");
    }
  }

  // Combinaison valgus frontal + flessum sagittal = risque articulaire
  if (frontData && sideData) {
    const kneeAxis = frontData.measurements.find((m) => m.name.includes("Axe mécanique"));
    const kneeAngle = sideData.measurements.find((m) => m.name.includes("Angle du genou"));
    if (kneeAxis && kneeAngle) {
      const valgus = Math.abs(180 - kneeAxis.value);
      const flexum = 180 - kneeAngle.value;
      if (valgus > 5 && flexum > 5) {
        crossPlaneCompensations.push({
          description: `Valgus frontal ${valgus.toFixed(1)}° + flessum sagittal ${flexum.toFixed(1)}° — Risque fémoro-patellaire élevé (Perrier)`,
          planes: ["frontal", "sagittal"],
          severity: "significant",
          confidence: Math.min(kneeAxis.confidence, kneeAngle.confidence),
        });
        riskFactors.push("Combinaison valgus + flessum = surcharge méniscale externe (Perrier)");
      }
    }

    // Antépulsion tête + inclinaison tronc = compensation cervicale
    const trunkM = frontData.measurements.find((m) => m.name.includes("Inclinaison du tronc"));
    const headM = sideData.measurements.find((m) => m.name.includes("Translation antérieure"));
    if (trunkM && trunkM.value > 3 && headM && headM.value > 3) {
      crossPlaneCompensations.push({
        description: `Inclinaison tronc ${trunkM.value.toFixed(1)}° + antépulsion cervicale ${headM.value.toFixed(1)}% — Compensation multi-planaire (Mesquida)`,
        planes: ["frontal", "sagittal"],
        severity: "significant",
        confidence: Math.min(trunkM.confidence, headM.confidence),
      });
      riskFactors.push("Surcharge cervicale par compensation croisée (Mesquida)");
    }
  }

  // Équin détecté = chaîne ascendante presque certaine (Avagnina)
  const allMeasurements = allResults.flatMap((r) => r.measurements);
  const equinSigns = allMeasurements.filter((m) =>
    m.name.includes("cheville") && m.interpretation.includes("équin")
  );
  if (equinSigns.length > 0) {
    keyFindings.push("Signe d'équin détecté — chaîne de compensation ascendante probable (Avagnina)");
    riskFactors.push("Équin → pronation avant-pied → valgus calcanéen → bascule pelvienne");
  }

  // Déterminer chaîne dominante
  let dominantChain: "ascending" | "descending" | "mixed" = "mixed";
  const pelvisTotal = allMeasurements.filter((m) => m.name.includes("bassin")).reduce((a, m) => a + m.value, 0);
  const shoulderTotal = allMeasurements.filter((m) => m.name.includes("épaules")).reduce((a, m) => a + m.value, 0);
  const calcanealTotal = allMeasurements.filter((m) => m.name.includes("calcanéen")).reduce((a, m) => a + m.value, 0);

  if (calcanealTotal + pelvisTotal > shoulderTotal * 1.5) {
    dominantChain = "ascending";
    keyFindings.push("Chaîne ascendante dominante — déséquilibre partant du pied/bassin vers le rachis (Mesquida)");
  } else if (shoulderTotal > (pelvisTotal + calcanealTotal) * 1.5) {
    dominantChain = "descending";
    keyFindings.push("Chaîne descendante dominante — déséquilibre partant des épaules/tête vers le bas (Mesquida)");
  }

  // Type postural
  let posturalType = "Mixte";
  if (sideData) {
    const headFwd = sideData.measurements.find((m) => m.name.includes("Translation antérieure"));
    const kneeAng = sideData.measurements.find((m) => m.name.includes("Angle du genou"));
    if (headFwd && headFwd.value > 5) posturalType = "Antériorisé";
    else if (kneeAng && kneeAng.value < 170) posturalType = "Postériorisé (flessum)";
  }
  if (frontData) {
    const trunk = frontData.measurements.find((m) => m.name.includes("Inclinaison du tronc"));
    if (trunk && trunk.value > 5) {
      posturalType = posturalType === "Mixte" ? "Latéralisé" : `${posturalType} + Latéralisé`;
    }
  }

  const consistencyScore = Math.max(0, Math.min(100, 100 - crossPlaneCompensations.length * 15));

  return {
    crossPlaneCompensations,
    globalDiagnosis: { posturalType, dominantChain, keyFindings, riskFactors },
    consistencyScore,
  };
}
