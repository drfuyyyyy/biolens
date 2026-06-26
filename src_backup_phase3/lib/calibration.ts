import { Landmark, Measurement } from "@/types/posture";

/**
 * Calibrate measurements from pixel/normalized units to real-world cm/mm
 * Uses patient height to compute a scale factor
 */

const find = (landmarks: Landmark[], name: string) =>
  landmarks.find((l) => l.name.toLowerCase().includes(name.toLowerCase()) && l.visible);

export function computeScaleFactor(landmarks: Landmark[], patientHeightCm: number): number {
  // Find head top and foot bottom to estimate pixel height
  const head = find(landmarks, "sommet du crâne");
  const lHeel = find(landmarks, "talon gauche");
  const rHeel = find(landmarks, "talon droit");

  if (!head || (!lHeel && !rHeel)) return 0;

  const heelY = lHeel && rHeel ? Math.max(lHeel.y, rHeel.y) : (lHeel?.y ?? rHeel!.y);
  const pixelHeight = Math.abs(heelY - head.y);

  if (pixelHeight < 0.05) return 0; // Too small to be reliable

  return patientHeightCm / pixelHeight;
}

export function calibrateMeasurements(
  measurements: Measurement[],
  landmarks: Landmark[],
  patientHeightCm: number
): Measurement[] {
  const scaleFactor = computeScaleFactor(landmarks, patientHeightCm);
  if (scaleFactor <= 0) return measurements;

  return measurements.map((m) => {
    // Only calibrate percentage-based distance measurements
    if (m.unit === "%" && m.name.includes("Distance")) {
      const valueCm = (m.value / 100) * patientHeightCm;
      return {
        ...m,
        value: parseFloat(valueCm.toFixed(1)),
        unit: "cm",
        interpretation: `${m.interpretation} (calibré: ${valueCm.toFixed(1)} cm)`,
      };
    }

    // Calibrate leg length discrepancy
    if (m.unit === "%" && m.name.includes("Inégalité longueur")) {
      const valueCm = (m.value / 100) * patientHeightCm * 0.5; // Leg is ~50% of height
      return {
        ...m,
        value: parseFloat(valueCm.toFixed(1)),
        unit: "mm",
        interpretation: `${m.interpretation} (≈ ${valueCm.toFixed(1)} mm)`,
      };
    }

    return m;
  });
}
