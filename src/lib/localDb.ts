// Stockage local complet — remplace Supabase quand il est hors ligne

// ── Config planning ────────────────────────────────────────────────────────────

const PLANNING_KEY = "biolens_planning_config";

export interface PlanningConfig {
  lundi: string; mardi: string; mercredi: string;
  jeudi: string; vendredi: string; samedi: string;
}

const DEFAULT_PLANNING: PlanningConfig = {
  lundi: "", mardi: "", mercredi: "",
  jeudi: "Courchelettes", vendredi: "Libercourt", samedi: "",
};

export const planningConfig = {
  get(): PlanningConfig {
    try {
      const stored = localStorage.getItem(PLANNING_KEY);
      return stored ? { ...DEFAULT_PLANNING, ...JSON.parse(stored) } : { ...DEFAULT_PLANNING };
    } catch { return { ...DEFAULT_PLANNING }; }
  },
  set(config: Partial<PlanningConfig>): void {
    localStorage.setItem(PLANNING_KEY, JSON.stringify({ ...planningConfig.get(), ...config }));
  },
};

export interface LocalPatient {
  id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  gender: string;
  height_cm: number | null;
  weight_kg: number | null;
  shoe_size: string | null;
  sport_activity: string;
  medical_history: string;
  notes: string;
  created_at: string;
  analysis_count?: number;
  last_analysis?: string | null;
  // Champs partagés avec l'atelier Orthèses (identité patient unifiée).
  phone?: string;
  age?: number | null;
  activity_type?: string; // type d'activité normalisé (ville|sport|…) pour le moteur clinique
}

const KEY = "biolens_patients";

function load(): LocalPatient[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); }
  catch { return []; }
}

function save(patients: LocalPatient[]) {
  localStorage.setItem(KEY, JSON.stringify(patients));
}

function uuid() {
  return crypto.randomUUID ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// ── Scans ──────────────────────────────────────────────────────────────────────

export interface LocalScan {
  id: string;
  patient_id: string;
  type: "ordonnance" | "prescription" | "so" | "facture";
  image: string; // data:image/jpeg;base64
  note: string;
  created_at: string;
}

const SCANS_KEY = "biolens_scans";

function loadScans(): LocalScan[] {
  try { return JSON.parse(localStorage.getItem(SCANS_KEY) || "[]"); }
  catch { return []; }
}

function saveScans(scans: LocalScan[]) {
  localStorage.setItem(SCANS_KEY, JSON.stringify(scans));
}

export const localScans = {
  list(patientId: string, type: LocalScan["type"]): LocalScan[] {
    return loadScans()
      .filter((s) => s.patient_id === patientId && s.type === type)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },
  add(patientId: string, type: LocalScan["type"], image: string, note = ""): LocalScan {
    const scan: LocalScan = { id: uuid(), patient_id: patientId, type, image, note, created_at: new Date().toISOString() };
    const all = loadScans();
    all.push(scan);
    saveScans(all);
    return scan;
  },
  delete(id: string): void {
    saveScans(loadScans().filter((s) => s.id !== id));
  },
};

// ── Config cabinets ────────────────────────────────────────────────────────────

export interface CabinetInfo {
  id: string;
  nom: string;
  adresse: string;
  cp: string;
  ville: string;
  tel: string;
}

export interface PraticienConfig {
  nom: string;
  prenom: string;
  rpps: string;
  adeli: string;
  cabinets: CabinetInfo[];
}

const PRATICIEN_KEY = "biolens_praticien_config";

const DEFAULT_PRATICIEN: PraticienConfig = {
  nom: "MURGIA",
  prenom: "Alessio",
  rpps: "99700218896",
  adeli: "",
  cabinets: [
    { id: "courchelettes", nom: "Cabinet Courchelettes", adresse: "1 rue de l'Église", cp: "62110", ville: "Courchelettes", tel: "" },
    { id: "libercourt",    nom: "Cabinet Libercourt",    adresse: "1 rue Principale",  cp: "62820", ville: "Libercourt",    tel: "" },
  ],
};

export const localPraticienConfig = {
  get(): PraticienConfig {
    try {
      const s = localStorage.getItem(PRATICIEN_KEY);
      return s ? { ...DEFAULT_PRATICIEN, ...JSON.parse(s) } : { ...DEFAULT_PRATICIEN };
    } catch { return { ...DEFAULT_PRATICIEN }; }
  },
  set(data: Partial<PraticienConfig>): void {
    localStorage.setItem(PRATICIEN_KEY, JSON.stringify({ ...localPraticienConfig.get(), ...data }));
  },
};

// ── Factures ───────────────────────────────────────────────────────────────────

export interface InvoiceLine {
  designation: string;
  qty: number;
  prix: number;
}

export interface LocalInvoice {
  id: string;
  numero: string;
  patient_id: string;
  cabinet_id: string;
  date: string;
  lignes: InvoiceLine[];
  mode_paiement: string;
  signature: string | null;
  created_at: string;
}

const INVOICES_KEY = "biolens_invoices";
const INVOICE_COUNTER_KEY = "biolens_invoice_counter";

function loadInvoices(): LocalInvoice[] {
  try { return JSON.parse(localStorage.getItem(INVOICES_KEY) || "[]"); }
  catch { return []; }
}

function nextInvoiceNumber(): string {
  const year = new Date().getFullYear();
  const count = parseInt(localStorage.getItem(INVOICE_COUNTER_KEY) || "0", 10) + 1;
  localStorage.setItem(INVOICE_COUNTER_KEY, String(count));
  return `${year}-${String(count).padStart(3, "0")}`;
}

export const localInvoices = {
  list(patientId: string): LocalInvoice[] {
    return loadInvoices().filter((i) => i.patient_id === patientId)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  },
  add(data: Omit<LocalInvoice, "id" | "numero" | "created_at">): LocalInvoice {
    const inv: LocalInvoice = { ...data, id: uuid(), numero: nextInvoiceNumber(), created_at: new Date().toISOString() };
    const all = loadInvoices(); all.push(inv);
    localStorage.setItem(INVOICES_KEY, JSON.stringify(all));
    return inv;
  },
  update(id: string, data: Partial<LocalInvoice>): void {
    const all = loadInvoices();
    const idx = all.findIndex((i) => i.id === id);
    if (idx !== -1) { all[idx] = { ...all[idx], ...data }; localStorage.setItem(INVOICES_KEY, JSON.stringify(all)); }
  },
  delete(id: string): void {
    localStorage.setItem(INVOICES_KEY, JSON.stringify(loadInvoices().filter((i) => i.id !== id)));
  },
};

// ── Bilans diabétiques ─────────────────────────────────────────────────────────

export interface LocalBilanDiabete {
  id: string;
  patient_id: string;
  date: string;
  wagner_g: number; // 0-5, -1 = non évalué
  wagner_d: number;
  mono_g: Record<string, boolean | null>; // true=sensible false=insensible null=non testé
  mono_d: Record<string, boolean | null>;
  ips_g: number | null;
  ips_d: number | null;
  photos: string[];
  notes: string;
  created_at: string;
}

const DIABETE_KEY = "biolens_diabete";
function loadBilans(): LocalBilanDiabete[] {
  try { return JSON.parse(localStorage.getItem(DIABETE_KEY) || "[]"); }
  catch { return []; }
}
export const localDiabete = {
  list(patientId: string): LocalBilanDiabete[] {
    return loadBilans().filter((b) => b.patient_id === patientId)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  },
  add(data: Omit<LocalBilanDiabete, "id" | "created_at">): LocalBilanDiabete {
    const bilan: LocalBilanDiabete = { ...data, id: uuid(), created_at: new Date().toISOString() };
    const all = loadBilans(); all.push(bilan);
    localStorage.setItem(DIABETE_KEY, JSON.stringify(all));
    return bilan;
  },
  update(id: string, data: Partial<LocalBilanDiabete>): void {
    const all = loadBilans();
    const idx = all.findIndex((b) => b.id === id);
    if (idx !== -1) { all[idx] = { ...all[idx], ...data }; localStorage.setItem(DIABETE_KEY, JSON.stringify(all)); }
  },
  delete(id: string): void {
    localStorage.setItem(DIABETE_KEY, JSON.stringify(loadBilans().filter((b) => b.id !== id)));
  },
};

// ── Comptes-rendus ─────────────────────────────────────────────────────────────

export interface LocalCompteRendu {
  id: string;
  patient_id: string;
  date: string;
  destinataire: string;
  motif: string;
  examen: string;
  bilan: string;
  traitement: string;
  recommandations: string;
  created_at: string;
}

const CR_KEY = "biolens_cr";
function loadCRs(): LocalCompteRendu[] {
  try { return JSON.parse(localStorage.getItem(CR_KEY) || "[]"); }
  catch { return []; }
}
export const localCR = {
  list(patientId: string): LocalCompteRendu[] {
    return loadCRs().filter((c) => c.patient_id === patientId)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  },
  add(data: Omit<LocalCompteRendu, "id" | "created_at">): LocalCompteRendu {
    const cr: LocalCompteRendu = { ...data, id: uuid(), created_at: new Date().toISOString() };
    const all = loadCRs(); all.push(cr);
    localStorage.setItem(CR_KEY, JSON.stringify(all));
    return cr;
  },
  update(id: string, data: Partial<LocalCompteRendu>): void {
    const all = loadCRs();
    const idx = all.findIndex((c) => c.id === id);
    if (idx !== -1) { all[idx] = { ...all[idx], ...data }; localStorage.setItem(CR_KEY, JSON.stringify(all)); }
  },
  delete(id: string): void {
    localStorage.setItem(CR_KEY, JSON.stringify(loadCRs().filter((c) => c.id !== id)));
  },
};

// ── Soins cliniques (description + cartographie douleurs) ───────────────────────

export type PiedSide = "gauche" | "droit";

export interface PainZone {
  side: PiedSide;
  zone: string;       // orteils | avant | medio | voute | arriere | talon
  intensity: number;  // 1 légère · 2 modérée · 3 forte
}

export interface LocalSoinClinique {
  id: string;
  patient_id: string;
  date: string;          // yyyy-mm-dd
  actes: string[];       // soins réalisés (libellés cochés)
  description: string;   // observations / soin détaillé
  douleurs: PainZone[];  // zones de douleur localisées sur les pieds
  created_at: string;
}

const SOIN_CLINIQUE_KEY = "biolens_soins_cliniques";
function loadSoinsCliniques(): LocalSoinClinique[] {
  try { return JSON.parse(localStorage.getItem(SOIN_CLINIQUE_KEY) || "[]"); }
  catch { return []; }
}
export const localSoinsCliniques = {
  list(patientId: string): LocalSoinClinique[] {
    return loadSoinsCliniques().filter((s) => s.patient_id === patientId)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  },
  add(data: Omit<LocalSoinClinique, "id" | "created_at">): LocalSoinClinique {
    const rec: LocalSoinClinique = { ...data, id: uuid(), created_at: new Date().toISOString() };
    const all = loadSoinsCliniques(); all.push(rec);
    localStorage.setItem(SOIN_CLINIQUE_KEY, JSON.stringify(all));
    return rec;
  },
  update(id: string, data: Partial<LocalSoinClinique>): void {
    const all = loadSoinsCliniques();
    const idx = all.findIndex((s) => s.id === id);
    if (idx !== -1) { all[idx] = { ...all[idx], ...data }; localStorage.setItem(SOIN_CLINIQUE_KEY, JSON.stringify(all)); }
  },
  delete(id: string): void {
    localStorage.setItem(SOIN_CLINIQUE_KEY, JSON.stringify(loadSoinsCliniques().filter((s) => s.id !== id)));
  },
};

// ── Dépôts banque ──────────────────────────────────────────────────────────────

export interface LocalDepot {
  id: string;
  periode: string;   // "2026-05"
  note: string;
  created_at: string;
}

const DEPOTS_KEY = "biolens_depots";

function loadDepots(): LocalDepot[] {
  try { return JSON.parse(localStorage.getItem(DEPOTS_KEY) || "[]"); }
  catch { return []; }
}

export const localDepots = {
  list(periode: string): LocalDepot[] {
    return loadDepots()
      .filter((d) => d.periode === periode)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },
  add(periode: string, note: string): LocalDepot {
    const depot: LocalDepot = { id: uuid(), periode, note, created_at: new Date().toISOString() };
    const all = loadDepots();
    all.push(depot);
    localStorage.setItem(DEPOTS_KEY, JSON.stringify(all));
    return depot;
  },
  delete(id: string): void {
    localStorage.setItem(DEPOTS_KEY, JSON.stringify(loadDepots().filter((d) => d.id !== id)));
  },
};

// ── Patients ───────────────────────────────────────────────────────────────────

export const localPatients = {
  list(): LocalPatient[] {
    return load().sort((a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  },

  get(id: string): LocalPatient | undefined {
    return load().find((p) => p.id === id);
  },

  create(data: Omit<LocalPatient, "id" | "created_at">): LocalPatient {
    const patient: LocalPatient = {
      ...data,
      id: uuid(),
      created_at: new Date().toISOString(),
    };
    const all = load();
    all.push(patient);
    save(all);
    return patient;
  },

  update(id: string, data: Partial<LocalPatient>): LocalPatient | null {
    const all = load();
    const idx = all.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    all[idx] = { ...all[idx], ...data };
    save(all);
    return all[idx];
  },

  // Crée ou met à jour en conservant l'id fourni (identité unifiée Orthèses).
  upsert(patient: LocalPatient): LocalPatient {
    const all = load();
    const idx = all.findIndex((p) => p.id === patient.id);
    if (idx === -1) all.push(patient);
    else all[idx] = { ...all[idx], ...patient };
    save(all);
    return patient;
  },

  delete(id: string): void {
    save(load().filter((p) => p.id !== id));
  },

  upsertFromSoins(nom: string, prenom: string): void {
    const all = load();
    const key = `${nom.toLowerCase()}|${prenom.toLowerCase()}`;
    const exists = all.some(
      (p) => `${p.last_name.toLowerCase()}|${p.first_name.toLowerCase()}` === key
    );
    if (exists) return;
    all.push({
      id: uuid(),
      first_name: prenom.trim(),
      last_name: nom.trim(),
      date_of_birth: null,
      gender: "non_specifie",
      height_cm: null,
      weight_kg: null,
      shoe_size: null,
      sport_activity: "",
      medical_history: "",
      notes: "",
      created_at: new Date().toISOString(),
    });
    save(all);
  },
};
