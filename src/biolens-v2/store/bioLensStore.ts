// ════════════════════════════════════════════════════════════════
// BIOLENS v2 — Store Zustand
// Identité patient UNIFIÉE avec l'onglet « Dossiers » : la source de vérité
// des patients est `localPatients` (localDb), partagée par toute l'app.
// Les consultations ortho (bilan/semelles/lattice) restent persistées en
// backend (SQLite), reliées à l'id du patient partagé.
// ════════════════════════════════════════════════════════════════

import { create } from "zustand";
import {
  Patient, Consultation, EtapeWorkflow, Activite,
  createEmptyPatient, createEmptyConsultation,
} from "../types";
import { orthoApi } from "../api";
import { soinsApi } from "@/lib/api";
import { localPatients, LocalPatient } from "@/lib/localDb";

// ── Ordre des étapes du workflow ────────────────────────────────
// Réordonné pour suivre les 3 phases : toute la saisie clinique
// (patient + bilan + empreinte) AVANT la prescription, puis la fabrication.
export const ETAPES_ORDRE: EtapeWorkflow[] = [
  "patient",
  "bilan",
  "empreinte",
  "validation",
  "conception",
  "export",
];

export const ETAPES_LABELS: Record<EtapeWorkflow, string> = {
  patient: "Patient",
  bilan: "Bilan",
  empreinte: "Empreinte",
  validation: "Prescription IA",
  conception: "Conception",
  export: "Devis & fabrication",
};

// ── Phases : regroupement lisible des étapes ─────────────────────
export interface PhaseDef {
  id: string;
  label: string;
  description: string;
  etapes: EtapeWorkflow[];
}

export const PHASES: PhaseDef[] = [
  { id: "evaluer",   label: "Évaluer",              description: "Saisie clinique",      etapes: ["patient", "bilan", "empreinte"] },
  { id: "prescrire", label: "Prescrire",            description: "Analyse IA",           etapes: ["validation"] },
  { id: "fabriquer", label: "Concevoir & fabriquer", description: "Semelle, devis, STL", etapes: ["conception", "export"] },
];

// ── Pont identité : LocalPatient (Dossiers) ⇆ Patient (ortho) ─────
function _ageFromDob(dob: string | null): number | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (isNaN(d.getTime())) return null;
  return new Date().getFullYear() - d.getFullYear();
}

function localToV2(lp: LocalPatient): Patient {
  return {
    id: lp.id,
    nom: lp.last_name || "",
    prenom: lp.first_name || "",
    age: lp.age ?? _ageFromDob(lp.date_of_birth),
    telephone: lp.phone ?? "",
    dateCreation: lp.created_at,
    pointure: lp.shoe_size ? parseInt(lp.shoe_size, 10) || null : null,
    poids: lp.weight_kg ?? null,
    taille: lp.height_cm ?? null,
    activite: (lp.activity_type as Activite) ?? null,
  };
}

// Persiste un patient ortho dans localDb en préservant les champs propres
// à l'onglet Dossiers (DDN, sexe, antécédents, notes…).
function _persistPatient(p: Patient): void {
  if (!_isMeaningful(p)) return;
  const existing = localPatients.get(p.id);
  localPatients.upsert({
    id: p.id,
    first_name: p.prenom,
    last_name: p.nom,
    date_of_birth: existing?.date_of_birth ?? null,
    gender: existing?.gender ?? "non_specifie",
    height_cm: p.taille ?? null,
    weight_kg: p.poids ?? null,
    shoe_size: p.pointure != null ? String(p.pointure) : null,
    sport_activity: existing?.sport_activity ?? "",
    medical_history: existing?.medical_history ?? "",
    notes: existing?.notes ?? "",
    created_at: existing?.created_at ?? p.dateCreation,
    analysis_count: existing?.analysis_count,
    last_analysis: existing?.last_analysis,
    phone: p.telephone || undefined,
    age: p.age ?? undefined,
    activity_type: p.activite ?? undefined,
  });
}

// ── Synchro consultations backend (best-effort + debounce) ───────
const _timers = new Map<string, ReturnType<typeof setTimeout>>();

function _debounce(key: string, fn: () => void, delay = 700) {
  const existing = _timers.get(key);
  if (existing) clearTimeout(existing);
  _timers.set(key, setTimeout(() => {
    _timers.delete(key);
    fn();
  }, delay));
}

// On ne persiste un dossier qu'une fois renseigné (nom ou prénom), pour éviter
// d'accumuler des patients vides à chaque ouverture de l'atelier.
function _isMeaningful(p?: Patient | null): boolean {
  return !!p && (p.nom.trim() !== "" || p.prenom.trim() !== "");
}

function _saveConsultation(c: Consultation, patient?: Patient | null) {
  if (!_isMeaningful(patient)) return;
  orthoApi.saveConsultation(c).catch((e) => console.error("[ortho] save consultation", e));
}

// ── Interface du store ──────────────────────────────────────────
interface BioLensState {
  patients: Patient[];
  consultations: Consultation[];

  currentPatientId: string | null;
  currentConsultationId: string | null;

  hydrated: boolean;
  hydrate: () => Promise<void>;

  // Patient (identité partagée avec Dossiers / localDb)
  createNewPatient: () => string;
  selectPatient: (patientId: string) => void;
  updateCurrentPatient: (patch: Partial<Patient>) => void;
  supprimerDossierOrtho: (patientId: string) => void;

  // Consultation
  createNewConsultation: (patientId: string) => string;
  updateCurrentConsultation: (patch: Partial<Consultation>) => void;
  selectConsultation: (consultationId: string) => void;

  // Accueil
  nouveauDossier: () => void;
  ouvrirDossier: (patientId: string) => Promise<void>;

  // Monétisation (verrou par paire)
  deverrouillerPaire: () => void;
  simulerClient: boolean;            // l'hôte teste le paywall comme un client
  setSimulerClient: (v: boolean) => void;

  // Workflow
  goToEtape: (etape: EtapeWorkflow) => void;
  validateEtape: (etape: EtapeWorkflow) => void;
  nextEtape: () => void;
  previousEtape: () => void;

  // Utilitaires
  reset: () => void;
  getCurrentPatient: () => Patient | null;
  getCurrentConsultation: () => Consultation | null;
}

export const useBioLensStore = create<BioLensState>()((set, get) => ({
  patients: [],
  consultations: [],
  currentPatientId: null,
  currentConsultationId: null,
  hydrated: false,
  simulerClient: false,

  // ── Chargement initial : patients depuis localDb (base partagée) ──
  // Même logique que l'onglet Dossiers : on enrichit localDb depuis le backend
  // de facturation (best-effort) pour que les deux onglets voient les mêmes
  // patients sans avoir à visiter Dossiers d'abord.
  hydrate: async () => {
    try {
      try {
        const soinsPatients = await soinsApi.listPatients();
        for (const p of soinsPatients) {
          if (p.nom?.trim()) localPatients.upsertFromSoins(p.nom.trim(), p.prenom?.trim() || "");
        }
      } catch {
        // Backend de facturation indisponible : on garde les patients locaux.
      }
      set({ patients: localPatients.list().map(localToV2), hydrated: true });
    } catch (e) {
      console.error("[ortho] hydrate", e);
      set({ hydrated: true });
    }
  },

  // ── Patient ──
  createNewPatient: () => {
    const newPatient = createEmptyPatient();
    set((state) => ({
      patients: [...state.patients, newPatient],
      currentPatientId: newPatient.id,
    }));
    // Pas de persistance tant que le dossier est vide (voir _persistPatient).
    return newPatient.id;
  },

  selectPatient: (patientId) => {
    set({ currentPatientId: patientId });
    const known = get().consultations.some((c) => c.patientId === patientId);
    if (!known) {
      orthoApi.listConsultations(patientId)
        .then((loaded) => {
          if (!loaded.length) return;
          set((state) => {
            const ids = new Set(state.consultations.map((c) => c.id));
            return { consultations: [...state.consultations, ...loaded.filter((c) => !ids.has(c.id))] };
          });
        })
        .catch((e) => console.error("[ortho] load consultations", e));
    }
  },

  updateCurrentPatient: (patch) => {
    const { currentPatientId, patients } = get();
    if (!currentPatientId) return;
    const updated = patients.map((p) =>
      p.id === currentPatientId ? { ...p, ...patch } : p
    );
    set({ patients: updated });
    const p = updated.find((x) => x.id === currentPatientId);
    if (p) {
      _debounce(`patient:${p.id}`, () => {
        _persistPatient(p); // écrit dans localDb (visible aussi dans Dossiers)
        const c = get().getCurrentConsultation();
        if (c && c.patientId === p.id) _saveConsultation(c, p);
      });
    }
  },

  // Supprime le DOSSIER semelle (consultations), en conservant le patient
  // dans la base partagée (il reste dans l'onglet Dossiers).
  supprimerDossierOrtho: (patientId) => {
    set((state) => ({
      consultations: state.consultations.filter((c) => c.patientId !== patientId),
      currentConsultationId:
        state.consultations.find((c) => c.id === state.currentConsultationId)?.patientId === patientId
          ? null : state.currentConsultationId,
    }));
    orthoApi.deletePatient(patientId).catch((e) => console.error("[ortho] delete dossier", e));
  },

  // ── Consultation ──
  createNewConsultation: (patientId) => {
    const patient = get().patients.find((p) => p.id === patientId);
    const pointure = patient?.pointure || 42;
    const newConsultation = createEmptyConsultation(patientId, pointure);
    set((state) => ({
      consultations: [...state.consultations, newConsultation],
      currentConsultationId: newConsultation.id,
    }));
    _saveConsultation(newConsultation, patient);
    return newConsultation.id;
  },

  updateCurrentConsultation: (patch) => {
    const { currentConsultationId, consultations } = get();
    if (!currentConsultationId) return;
    const updated = consultations.map((c) =>
      c.id === currentConsultationId ? { ...c, ...patch } : c
    );
    set({ consultations: updated });
    const c = updated.find((x) => x.id === currentConsultationId);
    if (c) {
      const patient = get().patients.find((p) => p.id === c.patientId);
      _debounce(`consult:${c.id}`, () => _saveConsultation(c, patient));
    }
  },

  selectConsultation: (consultationId) => {
    set({ currentConsultationId: consultationId });
  },

  // ── Monétisation ──
  // Déverrouille la paire courante (paiement validé). Persiste via la consultation.
  deverrouillerPaire: () => {
    get().updateCurrentConsultation({ deverrouille: true });
  },
  setSimulerClient: (v) => set({ simulerClient: v }),

  // ── Accueil ──
  nouveauDossier: () => {
    const id = get().createNewPatient();
    get().createNewConsultation(id);
  },

  ouvrirDossier: async (patientId) => {
    set({ currentPatientId: patientId });
    let cons = get().consultations.filter((c) => c.patientId === patientId);
    if (!cons.length) {
      try {
        const loaded = await orthoApi.listConsultations(patientId);
        if (loaded.length) {
          set((state) => {
            const ids = new Set(state.consultations.map((c) => c.id));
            return { consultations: [...state.consultations, ...loaded.filter((c) => !ids.has(c.id))] };
          });
          cons = loaded;
        }
      } catch (e) {
        console.error("[ortho] ouvrirDossier", e);
      }
    }
    if (cons.length) {
      const latest = [...cons].sort((a, b) => (a.date < b.date ? 1 : -1))[0];
      set({ currentConsultationId: latest.id });
    } else {
      get().createNewConsultation(patientId);
    }
  },

  // ── Workflow ──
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

  // ── Utilitaires ──
  reset: () => {
    set({ patients: [], consultations: [], currentPatientId: null, currentConsultationId: null });
  },

  getCurrentPatient: () => {
    const { currentPatientId, patients } = get();
    return patients.find((p) => p.id === currentPatientId) || null;
  },

  getCurrentConsultation: () => {
    const { currentConsultationId, consultations } = get();
    return consultations.find((c) => c.id === currentConsultationId) || null;
  },
}));
