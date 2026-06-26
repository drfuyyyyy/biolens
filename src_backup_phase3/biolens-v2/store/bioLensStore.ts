// ════════════════════════════════════════════════════════════════
// BIOLENS v2 — Store Zustand avec persistance localStorage
// ════════════════════════════════════════════════════════════════

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  Patient, Consultation, EtapeWorkflow,
  createEmptyPatient, createEmptyConsultation,
} from "../types";

// ── Ordre des étapes du workflow ────────────────────────────────
export const ETAPES_ORDRE: EtapeWorkflow[] = [
  "patient",
  "bilan",
  "validation",
  "conception",
  "export",
];

export const ETAPES_LABELS: Record<EtapeWorkflow, string> = {
  patient: "Patient",
  bilan: "Bilan",
  validation: "Validation",
  conception: "Conception",
  export: "Export",
};

// ── Interface du store ──────────────────────────────────────────
interface BioLensState {
  // Archives
  patients: Patient[];
  consultations: Consultation[];

  // Session en cours
  currentPatientId: string | null;
  currentConsultationId: string | null;

  // ─── Actions ───
  // Patient
  createNewPatient: () => string;
  selectPatient: (patientId: string) => void;
  updateCurrentPatient: (patch: Partial<Patient>) => void;
  deletePatient: (patientId: string) => void;

  // Consultation
  createNewConsultation: (patientId: string) => string;
  updateCurrentConsultation: (patch: Partial<Consultation>) => void;

  // Workflow (navigation entre étapes)
  goToEtape: (etape: EtapeWorkflow) => void;
  validateEtape: (etape: EtapeWorkflow) => void;
  nextEtape: () => void;
  previousEtape: () => void;

  // Utilitaires
  reset: () => void;
  getCurrentPatient: () => Patient | null;
  getCurrentConsultation: () => Consultation | null;
}

// ── Store principal ─────────────────────────────────────────────
export const useBioLensStore = create<BioLensState>()(
  persist(
    (set, get) => ({
      patients: [],
      consultations: [],
      currentPatientId: null,
      currentConsultationId: null,

      // ─ Actions Patient ─
      createNewPatient: () => {
        const newPatient = createEmptyPatient();
        set((state) => ({
          patients: [...state.patients, newPatient],
          currentPatientId: newPatient.id,
        }));
        return newPatient.id;
      },

      selectPatient: (patientId) => {
        set({ currentPatientId: patientId });
      },

      updateCurrentPatient: (patch) => {
        const { currentPatientId, patients } = get();
        if (!currentPatientId) return;
        set({
          patients: patients.map((p) =>
            p.id === currentPatientId ? { ...p, ...patch } : p
          ),
        });
      },

      deletePatient: (patientId) => {
        set((state) => ({
          patients: state.patients.filter((p) => p.id !== patientId),
          consultations: state.consultations.filter((c) => c.patientId !== patientId),
          currentPatientId:
            state.currentPatientId === patientId ? null : state.currentPatientId,
        }));
      },

      // ─ Actions Consultation ─
      createNewConsultation: (patientId) => {
        const patient = get().patients.find((p) => p.id === patientId);
        const pointure = patient?.pointure || 42;
        const newConsultation = createEmptyConsultation(patientId, pointure);
        set((state) => ({
          consultations: [...state.consultations, newConsultation],
          currentConsultationId: newConsultation.id,
        }));
        return newConsultation.id;
      },

      updateCurrentConsultation: (patch) => {
        const { currentConsultationId, consultations } = get();
        if (!currentConsultationId) return;
        set({
          consultations: consultations.map((c) =>
            c.id === currentConsultationId ? { ...c, ...patch } : c
          ),
        });
      },

      // ─ Actions Workflow ─
      goToEtape: (etape) => {
        get().updateCurrentConsultation({ etapeCourante: etape });
      },

      validateEtape: (etape) => {
        const current = get().getCurrentConsultation();
        if (!current) return;
        if (!current.etapesValidees.includes(etape)) {
          get().updateCurrentConsultation({
            etapesValidees: [...current.etapesValidees, etape],
          });
        }
      },

      nextEtape: () => {
        const current = get().getCurrentConsultation();
        if (!current) return;
        const idx = ETAPES_ORDRE.indexOf(current.etapeCourante);
        if (idx < ETAPES_ORDRE.length - 1) {
          get().validateEtape(current.etapeCourante);
          get().goToEtape(ETAPES_ORDRE[idx + 1]);
        }
      },

      previousEtape: () => {
        const current = get().getCurrentConsultation();
        if (!current) return;
        const idx = ETAPES_ORDRE.indexOf(current.etapeCourante);
        if (idx > 0) {
          get().goToEtape(ETAPES_ORDRE[idx - 1]);
        }
      },

      // ─ Utilitaires ─
      reset: () => {
        set({
          patients: [],
          consultations: [],
          currentPatientId: null,
          currentConsultationId: null,
        });
      },

      getCurrentPatient: () => {
        const { currentPatientId, patients } = get();
        return patients.find((p) => p.id === currentPatientId) || null;
      },

      getCurrentConsultation: () => {
        const { currentConsultationId, consultations } = get();
        return consultations.find((c) => c.id === currentConsultationId) || null;
      },
    }),
    {
      name: "biolens-v2-store",
      storage: createJSONStorage(() => localStorage),
    }
  )
);
