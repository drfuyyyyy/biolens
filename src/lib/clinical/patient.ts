// ════════════════════════════════════════════════════════════════
// PATIENT — Persistance localStorage (50 derniers patients)
// ════════════════════════════════════════════════════════════════

import { PatientFile } from "../types";

const STORAGE_KEY = "biolens_patients_v2";
const MAX_PATIENTS = 50;

export function savePatient(p: PatientFile): void {
  const all = loadAllPatients();
  const idx = all.findIndex(x => x.id === p.id);
  const updated = { ...p, dateModification: new Date().toISOString() };
  if (idx >= 0) all[idx] = updated;
  else all.unshift(updated);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all.slice(0, MAX_PATIENTS)));
  } catch (e) {
    console.error("Erreur sauvegarde patient:", e);
  }
}

export function loadAllPatients(): PatientFile[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

export function loadPatient(id: string): PatientFile | null {
  return loadAllPatients().find(p => p.id === id) ?? null;
}

export function deletePatient(id: string): void {
  const all = loadAllPatients().filter(p => p.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

export function genPatientId(): string {
  return "BL-" + Date.now().toString(36).toUpperCase().slice(-6);
}

/**
 * Export tous les patients en JSON (backup manuel).
 */
export function exportPatientsJSON(): string {
  return JSON.stringify(loadAllPatients(), null, 2);
}

/**
 * Import patients depuis un fichier JSON.
 */
export function importPatientsJSON(json: string): number {
  try {
    const imported = JSON.parse(json) as PatientFile[];
    if (!Array.isArray(imported)) return 0;
    const existing = loadAllPatients();
    const merged = [...existing];
    for (const p of imported) {
      if (!merged.find(e => e.id === p.id)) merged.push(p);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged.slice(0, MAX_PATIENTS)));
    return imported.length;
  } catch {
    return 0;
  }
}
