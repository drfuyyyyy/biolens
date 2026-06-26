// Adresse du backend Python.
// Surchargeable via la variable d'env Vite `VITE_API_URL` (build / déploiement).
export const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ||
  "http://127.0.0.1:8000";

const BACKEND_URL = API_BASE;

async function requestJson<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${BACKEND_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let detail = `Erreur backend : ${response.status}`;
    try {
      const data = await response.json();
      if (typeof data?.detail === "string") detail = data.detail;
    } catch {
      // Keep generic message when backend does not return JSON.
    }
    throw new Error(detail);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

export type PatientSoin = {
  id: number;
  nir?: string | null;
  nir_certifie?: boolean;
  nom: string;
  prenom: string;
  tel: string;
  adresse: string;
  code_acces: string;
  ville: string;
  lieu: "cabinet" | "domicile";
  lieu_soin?: "cabinet" | "domicile";
  acte: "soin" | "pod" | "siad" | "semelle" | "avsemelle" | "examen_postural";
  diabetique: boolean;
  is_confrere: boolean;
  prescripteur: "certif" | "lib" | null;
  actif: boolean;
};

export type Soin = {
  id: number;
  session_id: number;
  patient_id: number;
  statut: "todo" | "fait" | "absent" | "annule";
  certif: boolean;
  paye: boolean;
  mode_paiement: "esp" | "cb" | "chq" | "vir" | "teletransmission" | null;
  montant: number;
  code_acte: "SP" | "SP2" | "SPD" | "OP" | "OP2";
  quantite: number;
  tiers_payant_am: boolean;
  tiers_payant_mutuelle: boolean;
  montant_total: number;
  montant_am: number | null;
  montant_mutuelle: number | null;
  montant_patient: number | null;
  fse_generee: boolean;
  fse_transmise: boolean;
  fse_acceptee: boolean | null;
  roc_statut: string | null;
  note: string;
  ordre: number;
  heure: string;
  periode: "matin" | "apres_midi" | "";
  created_at: string;
  updated_at: string;
  patient: PatientSoin;
};

export type SessionSummary = {
  id: number;
  date: string;
  notes: string;
  total_encaisse: number;
  total_impaye: number;
  total_retrocession: number;
  retrocession_par_site: Record<string, number>;
  encaisse_par_mode: Record<string, number>;
  nb_soins: number;
  nb_soins_faits: number;
  nb_absents: number;
  nb_annules: number;
  cloturee: boolean;
  cloturee_le: string | null;
  recap: string;
};

export type SessionPrepareResult = {
  created: number;
  skipped: number;
  soins: Soin[];
};

export type ComptaJour = {
  date: string;
  encaisse: number;
  impaye: number;
  retrocession: number;
  soins: number;
  absents: number;
  annules: number;
};

export type ComptaResume = {
  periode: { from: string; to: string };
  total_encaisse: number;
  total_impaye: number;
  total_retrocession: number;
  retrocession_par_site: Record<string, number>;
  nb_soins_faits: number;
  nb_absents: number;
  nb_annules: number;
  par_mode: Record<string, number>;
  par_lieu: Record<string, number>;
  par_jour: ComptaJour[];
};

export type QrVirement = {
  qr_code: string;
  reference: string;
  montant: number;
};

export type OcrCarteVitaleResult = {
  nir: string | null;
  nom: string | null;
  prenom: string | null;
  confiance: "haute" | "faible";
  nir_valide: boolean;
  texte_brut: string;
  message?: string;
};

export type MobileCaptureSession = {
  token: string;
  url: string;
  qr_code: string;
  expires_in: number;
};

export type MobileCaptureStatus = {
  status: "waiting" | "done";
  result: OcrCarteVitaleResult | null;
  photo: string | null;
};

export type PscStatus = {
  configured: boolean;
  connected: boolean;
  token_expiry: string | null;
  redirect_uri: string;
  praticien: {
    id: number;
    nom: string;
    prenom: string;
    numero_adeli: string;
    numero_rpps: string | null;
  };
};

export type SmsStatus = {
  ready: boolean;
  dry_run: boolean;
  is_macos: boolean;
  osascript_available: boolean;
  requires_user_setup: string[];
};

export type SmsSendResult = {
  success: boolean;
  dry_run: boolean;
  patient_id: number;
  phone_last4: string;
  history_id: string;
};

export type SmsCustomSendResult = {
  total: number;
  success: number;
  failed: number;
  dry_run: boolean;
  details: Array<{ phone_last4?: string; phone?: string; success: boolean; error?: string; history_id?: string }>;
};

export type SmsHistoryEntry = {
  id: string;
  patient_id: number;
  patient_nom: string;
  message: string;
  phone_last4: string;
  dry_run: boolean;
  date: string;
};

export type PatientHistoryItem = {
  date: string;
  statut: Soin["statut"];
  montant: number;
  mode_paiement: Soin["mode_paiement"];
  certif: boolean;
  note: string;
  lieu: PatientSoin["lieu"];
  acte: PatientSoin["acte"];
};

export type PatientLookupLocalResult = {
  found: boolean;
  score: number;
  reason: string;
  patient: PatientSoin | null;
  historique: PatientHistoryItem[];
  suggested_lieu: "cabinet" | "domicile";
};

export type FacturationConnecteurs = {
  psc: { mode: string; status: string; label: string };
  insi: { mode: string; status: string; label: string };
  adri: { mode: string; status: string; label: string };
  santeos: { mode: string; status: string; label: string };
};

export type FacturationWorkflowLocalPayload = {
  nir: string;
  nom: string;
  prenom: string;
  lieu_soin: "cabinet" | "domicile";
  date_soin?: string;
  patient_id?: number;
};

export type FacturationWorkflowLocalResult = {
  patient: PatientSoin;
  soin: Soin;
  praticien: {
    id: string;
    nom: string;
    prenom: string;
    rpps: string | null;
    adeli: string | null;
  };
  fse: Record<string, unknown>;
  patient_created: boolean;
  soin_created: boolean;
  workflow: {
    psc: string;
    insi: string;
    adri: string;
    fse: string;
  };
};

export type PatientSoinCreate = Omit<PatientSoin, "id" | "actif">;
export type PatientSoinUpdate = Partial<PatientSoinCreate>;
export type SoinCreate = Partial<
  Pick<
    Soin,
    | "statut"
    | "certif"
    | "paye"
    | "mode_paiement"
    | "montant"
    | "montant_total"
    | "montant_patient"
    | "code_acte"
    | "quantite"
    | "tiers_payant_am"
    | "tiers_payant_mutuelle"
    | "note"
    | "ordre"
    | "heure"
    | "periode"
  >
> & Pick<Soin, "patient_id">;
export type SoinUpdate = Partial<Omit<SoinCreate, "ordre"> & Pick<Soin, "ordre">> & {
  motif_correction?: string;
};
export type SoinFacturationUpdate = Partial<
  Pick<Soin, "statut" | "paye" | "mode_paiement" | "montant_total" | "montant_patient" | "note">
> & {
  lieu_soin?: "cabinet" | "domicile";
  motif_correction?: string;
};

export const soinsApi = {
  listPatients: () => requestJson<PatientSoin[]>("/patients"),
  createPatient: (payload: PatientSoinCreate) =>
    requestJson<PatientSoin>("/patients", { method: "POST", body: JSON.stringify(payload) }),
  updatePatient: (id: number, payload: PatientSoinUpdate) =>
    requestJson<PatientSoin>(`/patients/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deletePatient: (id: number) =>
    requestJson<void>(`/patients/${id}`, { method: "DELETE" }),
  getPatientHistory: (id: number) => requestJson<PatientHistoryItem[]>(`/patients/${id}/historique`),
  lookupPatientLocal: (payload: { nir?: string; nom?: string; prenom?: string }) =>
    requestJson<PatientLookupLocalResult>("/api/v1/patients/lookup-local", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listSessions: () => requestJson<SessionSummary[]>("/sessions"),
  getSession: (date: string) => requestJson<SessionSummary>(`/sessions/${date}`),
  clotureSession: (date: string, recap: string) =>
    requestJson<SessionSummary>(`/sessions/${date}/cloture`, { method: "POST", body: JSON.stringify({ recap }) }),
  resetSession: (date: string) =>
    requestJson<SessionSummary>(`/sessions/${date}/reset`, { method: "POST", body: JSON.stringify({}) }),
  prepareSession: (date: string, ville: string) =>
    requestJson<SessionPrepareResult>(`/sessions/${date}/prepare?ville=${encodeURIComponent(ville)}`, { method: "POST" }),
  listSoins: (date: string) => requestJson<Soin[]>(`/sessions/${date}/soins`),
  createSoin: (date: string, payload: SoinCreate) =>
    requestJson<Soin>(`/sessions/${date}/soins`, { method: "POST", body: JSON.stringify(payload) }),
  updateSoin: (id: number, payload: SoinUpdate) =>
    requestJson<Soin>(`/soins/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  updateSoinFacturation: (id: number, payload: SoinFacturationUpdate) =>
    requestJson<Soin>(`/api/v1/soins/${id}/facturation`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteSoin: (id: number) => requestJson<void>(`/soins/${id}`, { method: "DELETE" }),
  annulerSoin: (id: number, motif: string) =>
    requestJson<Soin>(`/api/v1/soins/${id}/annuler`, { method: "POST", body: JSON.stringify({ motif }) }),
  noemieMock: (id: number, accepte: boolean, motif = "") =>
    requestJson<Soin>(`/api/v1/soins/${id}/noemie-mock`, {
      method: "POST",
      body: JSON.stringify({ accepte, motif }),
    }),
  transmettreFse: (id: number) =>
    requestJson<{ status: string; soin_id: number }>(`/api/v1/soins/${id}/transmettre`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  genererFse: (id: number) =>
    requestJson<Record<string, unknown>>(`/api/v1/soins/${id}/generer-fse`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  getQrVirement: (id: number) => requestJson<QrVirement>(`/api/v1/soins/${id}/qr-virement`),
  scanCarteVitale: async (blob: Blob) => {
    const formData = new FormData();
    formData.append("file", blob, "carte-vitale.jpg");
    const response = await fetch(`${BACKEND_URL}/api/v1/patients/ocr`, {
      method: "POST",
      body: formData,
    });
    if (!response.ok) throw new Error(`Erreur OCR : ${response.status}`);
    return response.json() as Promise<OcrCarteVitaleResult>;
  },
  createMobileCapture: () =>
    requestJson<MobileCaptureSession>("/api/v1/mobile-captures", {
      method: "POST",
      body: JSON.stringify({}),
    }),
  getMobileCaptureStatus: (token: string) =>
    requestJson<MobileCaptureStatus>(`/api/v1/mobile-captures/${encodeURIComponent(token)}`),
  getPscStatus: () => requestJson<PscStatus>("/api/v1/auth/psc/status"),
  getPscLoginUrl: () => `${BACKEND_URL}/api/v1/auth/psc/login`,
  refreshPsc: () =>
    requestJson<PscStatus>("/api/v1/auth/psc/refresh", {
      method: "POST",
      body: JSON.stringify({}),
    }),
  certifierIns: (patientId: number) =>
    requestJson<{ status: string; patient_id: number }>(`/api/v1/patients/${patientId}/certifier-ins`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  verifierDroits: (patientId: number) =>
    requestJson<Record<string, unknown>>(`/api/v1/patients/${patientId}/verifier-droits`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  getFacturationConnecteurs: () => requestJson<FacturationConnecteurs>("/api/v1/facturation/connecteurs"),
  getSmsStatus: () => requestJson<SmsStatus>("/api/v1/sms/status"),
  sendSms: (patientId: number, message: string) =>
    requestJson<SmsSendResult>("/api/v1/sms/send", {
      method: "POST",
      body: JSON.stringify({ patient_id: patientId, message }),
    }),
  sendCustomSms: (phoneNumbers: string[], message: string) =>
    requestJson<SmsCustomSendResult>("/api/v1/sms/send-custom", {
      method: "POST",
      body: JSON.stringify({ phone_numbers: phoneNumbers, message }),
    }),
  getSmsHistory: (patientId: number) => requestJson<SmsHistoryEntry[]>(`/api/v1/sms/patients/${patientId}/history`),
  runFacturationWorkflowLocal: (payload: FacturationWorkflowLocalPayload, token: string) =>
    requestJson<FacturationWorkflowLocalResult>("/api/v1/facturation/workflow-local", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    }),
  getS3110Url: (id: number) => `${BACKEND_URL}/api/v1/soins/${id}/s3110`,
  getComptaResume: (from: string, to: string) =>
    requestJson<ComptaResume>(`/api/v1/compta/resume?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  getComptaCsvUrl: (from: string, to: string) =>
    `${BACKEND_URL}/api/v1/compta/export/csv?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
};

// ── Analyser une vue (face/dos/profil) ──────────────────────────────────────
export async function analyserVue(
  mesures: Record<string, number>,
  vue: "front" | "back" | "side",
  options?: {
    taille_patient?: number;
    age_patient?: number;
    sport?: string;
  }
) {
  const response = await fetch(`${BACKEND_URL}/api/analyse`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mesures,
      vue,
      ...options,
    }),
  });

  if (!response.ok) {
    throw new Error(`Erreur backend : ${response.status}`);
  }

  return response.json();
}

// ── Rapport complet multi-vues ───────────────────────────────────────────────
export async function genererRapportComplet(data: {
  mesures_front?: Record<string, number>;
  mesures_back?: Record<string, number>;
  mesures_side?: Record<string, number>;
  taille_patient?: number;
  age_patient?: number;
  sport?: string;
  plainte_principale?: string;
}) {
  const response = await fetch(`${BACKEND_URL}/api/rapport_complet`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error(`Erreur backend : ${response.status}`);
  }

  return response.json();
}

// ── Récupérer les normes cliniques ───────────────────────────────────────────
export async function getNormes() {
  const response = await fetch(`${BACKEND_URL}/normes`);
  if (!response.ok) throw new Error("Impossible de charger les normes");
  return response.json();
}

// ── Vérifier que le backend est actif ───────────────────────────────────────
export async function verifierBackend(): Promise<boolean> {
  try {
    const response = await fetch(`${BACKEND_URL}/`);
    return response.ok;
  } catch {
    return false;
  }
}
