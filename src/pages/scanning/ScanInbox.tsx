import { useState, useRef, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createWorker } from "tesseract.js";
import { motion, AnimatePresence } from "framer-motion";
import {
  ScanLine,
  Upload,
  User,
  Loader2,
  Check,
  X,
  AlertCircle,
  FileText,
  Smartphone,
  UserPlus,
  Maximize2,
} from "lucide-react";
import QRCode from "react-qr-code";
import AppHeader from "@/components/AppHeader";
import { API_BASE } from "@/lib/api";
import { notifyBiolEarned } from "@/lib/biol";
import { localPatients, localScans } from "@/lib/localDb";

const BACKEND = API_BASE;

const MONTHS_FR: Record<string, number> = {
  janvier: 1, février: 2, mars: 3, avril: 4, mai: 5, juin: 6,
  juillet: 7, août: 8, septembre: 9, octobre: 10, novembre: 11, décembre: 12,
};

// ─── OCR simple (heuristiques regex) ─────────────────────────────────────────

// Extrait LA date de prescription : on récupère toutes les dates du texte et on
// garde la plus récente parmi celles plausibles (≤ aujourd'hui, < 2 ans).
// → on ne confond jamais avec la date de naissance (ancienne) ni une date future.
function extractPrescriptionDate(text: string): string {
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  const oldest = new Date(today);
  oldest.setFullYear(today.getFullYear() - 2);

  const candidates: Date[] = [];
  const push = (y: number, m: number, d: number) => {
    if (m < 1 || m > 12 || d < 1 || d > 31) return;
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d) candidates.push(dt);
  };

  // Format numérique : 12/03/2026, 12-03-26…
  for (const m of text.matchAll(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/g)) {
    const y = m[3].length === 2 ? 2000 + parseInt(m[3]) : parseInt(m[3]);
    push(y, parseInt(m[2]), parseInt(m[1]));
  }
  // Format littéral : 12 mars 2026
  for (const m of text.matchAll(/\b(\d{1,2})\s+(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\s+(\d{4})\b/gi)) {
    push(parseInt(m[3]), MONTHS_FR[m[2].toLowerCase()], parseInt(m[1]));
  }

  const plausible = candidates.filter((d) => d <= today && d >= oldest);
  if (plausible.length === 0) return "";
  const best = plausible.reduce((a, b) => (b > a ? b : a)); // la plus récente
  return `${best.getFullYear()}-${String(best.getMonth() + 1).padStart(2, "0")}-${String(best.getDate()).padStart(2, "0")}`;
}

function parsePrescription(text: string) {
  // L'OCR sépare souvent les chiffres par des espaces/points : on les recolle
  // (uniquement entre chiffres) pour fiabiliser la détection RPPS / ADELI.
  const compact = text.replace(/(?<=\d)[\s.](?=\d)/g, "");
  const rppsMatch = compact.match(/\b(\d{11})\b/);            // RPPS = 11 chiffres
  const adeliMatch = compact.match(/\b((?:59|62)\d{7})\b/);   // ADELI = 9 chiffres (59/62…)
  const drMatch = text.match(/Dr\.?\s+([A-ZÀ-Ü][a-zà-ü]+(?:\s+[A-ZÀ-Ü][a-zà-ü]+)?)/i) ||
    text.match(/Docteur\.?\s+([A-ZÀ-Ü][a-zà-ü]+(?:\s+[A-ZÀ-Ü][a-zà-ü]+)?)/i);
  const seancesMatch = text.match(/(\d+)\s+séances?/i);
  const careMatch = text.match(/(pédicurie|podologie|orthoplastie|semelles?\s+orthopédiques?|soin\s+podologique)/i);

  const prescribedAt = extractPrescriptionDate(text);

  return {
    prescribedAt,
    prescriberName: drMatch ? `Dr ${drMatch[1]}` : "",
    prescriberRpps: rppsMatch ? rppsMatch[1] : "",
    prescriberAdeli: adeliMatch ? adeliMatch[1] : "",
    careType: careMatch ? careMatch[1].toLowerCase() : "",
    sessionsPrescribed: seancesMatch ? parseInt(seancesMatch[1]) : 0,
  };
}

// ─── API ─────────────────────────────────────────────────────────────────────

// Les patients du dossier sont stockés en local (localPatients). On s'y rattache
// pour que l'ordonnance atterrisse dans le bon dossier (bloc Ordo).
async function fetchAllPatients(): Promise<Patient[]> {
  return localPatients.list().map((p) => ({ id: p.id, prenom: p.first_name, nom: p.last_name }));
}

// Découpe un nom saisi en prénom / nom (1er mot = prénom, le reste = nom).
function splitName(full: string): { prenom: string; nom: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { prenom: "", nom: "" };
  if (parts.length === 1) return { prenom: "", nom: parts[0] };
  return { prenom: parts[0], nom: parts.slice(1).join(" ") };
}

async function createPatient(full: string): Promise<Patient> {
  const { prenom, nom } = splitName(full);
  const p = localPatients.create({
    first_name: prenom,
    last_name: nom || full.trim(),
    date_of_birth: null,
    gender: "non_specifie",
    height_cm: null,
    weight_kg: null,
    shoe_size: null,
    sport_activity: "",
    medical_history: "",
    notes: "",
  });
  return { id: p.id, prenom: p.first_name, nom: p.last_name };
}

// Convertit le fichier scanné en data URL persistable (pour l'archivage dans le dossier).
function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

// OCR client (tesseract.js) — fonctionne hors-ligne avec les assets locaux, FR.
const OCR_OPTIONS = {
  workerPath: "/tesseract/worker.min.js",
  corePath: "/tesseract/tesseract-core-simd-lstm.wasm.js",
  langPath: "/tessdata",
  gzip: true,
};

async function runOcr(file: File, onProgress?: (pct: number) => void): Promise<string> {
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  try {
    worker = await createWorker("fra", undefined, {
      ...OCR_OPTIONS,
      logger: (m: { status?: string; progress?: number }) => {
        if (m.status === "recognizing text" && typeof m.progress === "number") {
          onProgress?.(Math.round(m.progress * 100));
        }
      },
    });
    const { data } = await worker.recognize(file);
    return data.text || "";
  } finally {
    if (worker) await worker.terminate();
  }
}

async function createPrescription(data: Record<string, unknown>, file: File | null) {
  const res = await fetch(`${BACKEND}/api/prescriptions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    let detail = "Erreur lors de l'enregistrement de l'ordonnance";
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") detail = body.detail;
    } catch {
      /* réponse non-JSON : on garde le message générique */
    }
    throw new Error(detail);
  }
  const created = await res.json();

  // Archivage de l'image scannée (best-effort : ne bloque pas la création).
  if (file && created?.id) {
    try {
      const fd = new FormData();
      fd.append("file", file);
      await fetch(`${BACKEND}/api/prescriptions/${created.id}/image`, { method: "POST", body: fd });
    } catch {
      /* l'ordonnance reste enregistrée même si l'image échoue */
    }
  }
  return created;
}

async function dataUrlToFile(dataUrl: string, name: string): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], name, { type: blob.type || "image/jpeg" });
}

async function fetchPendingPrescriptions(): Promise<PrescriptionItem[]> {
  const res = await fetch(`${BACKEND}/api/prescriptions?status=pending_sort`);
  if (!res.ok) return [];
  return res.json();
}

async function fetchAllPrescriptions(): Promise<PrescriptionItem[]> {
  const res = await fetch(`${BACKEND}/api/prescriptions`);
  if (!res.ok) return [];
  return res.json();
}

// ─── Types ───────────────────────────────────────────────────────────────────

type Patient = { id: string; prenom: string; nom: string };
type PrescriptionItem = {
  id: string;
  patientName?: string | null;
  prescriberName?: string | null;
  status?: string;
  scannedAt?: string | null;
};
type DraftKey = "prescribedAt" | "prescriberName" | "prescriberRpps" | "prescriberAdeli" | "careType" | "sessionsPrescribed";
type Draft = Record<DraftKey, string>;

const EMPTY_DRAFT: Draft = {
  prescribedAt: "",
  prescriberName: "",
  prescriberRpps: "",
  prescriberAdeli: "",
  careType: "",
  sessionsPrescribed: "",
};

const FIELDS: { label: string; key: DraftKey; placeholder?: string }[] = [
  { label: "Date", key: "prescribedAt", placeholder: "AAAA-MM-JJ" },
  { label: "Prescripteur", key: "prescriberName", placeholder: "Dr …" },
  { label: "RPPS", key: "prescriberRpps", placeholder: "11 chiffres" },
  { label: "ADELI", key: "prescriberAdeli", placeholder: "9 chiffres (59/62…)" },
  { label: "Type de soin", key: "careType" },
  { label: "Séances", key: "sessionsPrescribed", placeholder: "0" },
];

// ─── Composant principal ───────────────────────────────────────────────────────

export default function ScanInboxPage() {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [scanning, setScanning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [scannedFile, setScannedFile] = useState<File | null>(null);
  const [ocrText, setOcrText] = useState("");
  const [ocrDone, setOcrDone] = useState(false);
  // Champs réellement détectés par l'OCR (pour afficher le badge "✓ détecté").
  const [detected, setDetected] = useState<Partial<Record<DraftKey, boolean>>>({});
  const [patientSearch, setPatientSearch] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [editing, setEditing] = useState(false);
  const [savedOk, setSavedOk] = useState<string | null>(null);
  const [listTab, setListTab] = useState<"pending" | "all">("pending");
  // `draft` est l'unique source de vérité du formulaire (OCR + corrections manuelles).
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);

  // ── Scan depuis le téléphone (QR + scan-sessions) ──
  const [phoneMode, setPhoneMode] = useState(false);
  const [scanUrl, setScanUrl] = useState<string | null>(null);
  const [phoneStarting, setPhoneStarting] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function stopPolling() {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }

  async function startPhoneScan() {
    setPhoneMode(true);
    setPhoneStarting(true);
    setScanUrl(null);
    try {
      const sessionRes = await fetch(`${BACKEND}/scan-sessions`, { method: "POST" });
      if (!sessionRes.ok) throw new Error();
      const { token } = await sessionRes.json();

      // IP locale du Mac pour que le téléphone (même Wi-Fi) puisse joindre Vite.
      let ip = "";
      try {
        const ipRes = await fetch(`${BACKEND}/local-ip`);
        const d = await ipRes.json();
        if (d.ip && d.ip !== "127.0.0.1") ip = d.ip;
      } catch { /* pas d'IP : on retombera sur le hint manuel */ }

      if (ip) {
        const params = new URLSearchParams({ token, type: "ordonnance", label: "Ordonnance" });
        setScanUrl(`http://${ip}:5173/scan?${params}`);
      }

      // Polling : dès que le téléphone a envoyé la photo, on la récupère.
      stopPolling();
      pollRef.current = setInterval(async () => {
        try {
          const res = await fetch(`${BACKEND}/scan-sessions/${token}`);
          if (!res.ok) return;
          const data = await res.json();
          if (data.ready && data.image) {
            stopPolling();
            const file = await dataUrlToFile(data.image, "ordonnance-mobile.jpg");
            setPhoneMode(false);
            setScanUrl(null);
            handleFile(file);
          }
        } catch { /* on continue de poller */ }
      }, 1500);
    } catch {
      setScanUrl(null);
    } finally {
      setPhoneStarting(false);
    }
  }

  function cancelPhoneScan() {
    stopPolling();
    setPhoneMode(false);
    setScanUrl(null);
  }

  // Nettoyage du polling au démontage.
  useEffect(() => stopPolling, []);

  const { data: pending, isLoading: pendingLoading } = useQuery({
    queryKey: ["prescriptions-pending"],
    queryFn: fetchPendingPrescriptions,
    staleTime: 30_000,
  });

  const { data: allPrescriptions, isLoading: allLoading } = useQuery({
    queryKey: ["prescriptions-all"],
    queryFn: fetchAllPrescriptions,
    staleTime: 30_000,
  });

  const { data: patients } = useQuery({
    queryKey: ["patients-all"],
    queryFn: fetchAllPatients,
    staleTime: 60_000,
  });

  const saveMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => createPrescription(payload, scannedFile),
    onSuccess: (data: { biolEarned?: number }) => {
      qc.invalidateQueries({ queryKey: ["prescriptions-pending"] });
      qc.invalidateQueries({ queryKey: ["prescriptions-all"] });
      const patientName = selectedPatient ? `${selectedPatient.prenom} ${selectedPatient.nom}` : null;
      setSavedOk(patientName ? `Ordonnance ajoutée au dossier de ${patientName}` : "Ordonnance enregistrée (à trier)");
      setTimeout(() => setSavedOk(null), 4000);
      notifyBiolEarned(data?.biolEarned, "Ordonnance scannée");
      reset();
    },
  });

  function reset() {
    stopPolling();
    setPhoneMode(false);
    setScanUrl(null);
    if (imageDataUrl) URL.revokeObjectURL(imageDataUrl);
    setImageDataUrl(null);
    setScannedFile(null);
    setOcrText("");
    setOcrDone(false);
    setDetected({});
    setDraft(EMPTY_DRAFT);
    setSelectedPatient(null);
    setPatientSearch("");
    setEditing(false);
    saveMutation.reset();
    createPatientMutation.reset();
  }

  async function handleFile(file: File) {
    setScanning(true);
    setOcrProgress(0);
    setScannedFile(file);
    const url = URL.createObjectURL(file);
    setImageDataUrl(url);

    let extractedText = "";
    try {
      // OCR dans le navigateur (tesseract.js, français, hors-ligne).
      extractedText = await runOcr(file, setOcrProgress);
    } catch {
      // OCR indisponible : on présente quand même un formulaire vide à remplir à la main.
    } finally {
      setOcrText(extractedText);
      const p = parsePrescription(extractedText);
      setDraft({
        prescribedAt: p.prescribedAt,
        prescriberName: p.prescriberName,
        prescriberRpps: p.prescriberRpps,
        prescriberAdeli: p.prescriberAdeli,
        careType: p.careType,
        sessionsPrescribed: String(p.sessionsPrescribed || ""),
      });
      setDetected({
        prescribedAt: !!p.prescribedAt,
        prescriberName: !!p.prescriberName,
        prescriberRpps: !!p.prescriberRpps,
        prescriberAdeli: !!p.prescriberAdeli,
        careType: !!p.careType,
        sessionsPrescribed: !!p.sessionsPrescribed,
      });
      setOcrDone(true);
      setScanning(false);
    }
  }

  // Recherche patient : filtrage client de la liste complète (chargée une fois).
  const q = patientSearch.trim().toLowerCase();
  const patientResults = useMemo(() => {
    if (selectedPatient || q.length < 2 || !patients) return [];
    return patients
      .filter((p) => `${p.prenom} ${p.nom}`.toLowerCase().includes(q))
      .slice(0, 6);
  }, [q, selectedPatient, patients]);

  // Un patient identique existe-t-il déjà (pour ne pas proposer un doublon) ?
  const exactExists = useMemo(
    () => !!patients?.some((p) => `${p.prenom} ${p.nom}`.trim().toLowerCase() === q),
    [q, patients],
  );

  const createPatientMutation = useMutation({
    mutationFn: (name: string) => createPatient(name),
    onSuccess: (newPatient) => {
      qc.invalidateQueries({ queryKey: ["patients-all"] });
      setSelectedPatient(newPatient);
      setPatientSearch("");
    },
  });

  const hasContent =
    !!draft.prescribedAt || !!draft.prescriberName || !!draft.careType ||
    !!draft.sessionsPrescribed || !!selectedPatient;

  const detectedCount = Object.values(detected).filter(Boolean).length;
  const detectedTotal = FIELDS.length;

  // Résumé lisible archivé avec l'ordonnance dans le dossier.
  function buildNote(): string {
    const dateFr = draft.prescribedAt
      ? draft.prescribedAt.split("-").reverse().join("/")
      : "";
    const parts = [
      dateFr ? `Ordo ${dateFr}` : "Ordonnance",
      draft.prescriberName,
      draft.sessionsPrescribed ? `${draft.sessionsPrescribed} séances` : "",
    ].filter(Boolean);
    return parts.join(" · ");
  }

  async function handleSave() {
    if (!hasContent || saveMutation.isPending) return;

    // 1) Archivage dans le DOSSIER du patient (bloc Ordo) si un patient est rattaché.
    if (selectedPatient && scannedFile) {
      try {
        const dataUrl = await fileToDataUrl(scannedFile);
        localScans.add(selectedPatient.id, "ordonnance", dataUrl, buildNote());
      } catch {
        /* l'enregistrement backend ci-dessous reste tenté */
      }
    }

    // 2) Enregistrement backend (BIOL + boîte de réception). patientId reste null
    //    car les dossiers sont locaux ; on transmet le nom pour l'affichage.
    saveMutation.mutate({
      patientId: null,
      patientName: selectedPatient ? `${selectedPatient.prenom} ${selectedPatient.nom}`.trim() : null,
      prescribedAt: draft.prescribedAt || null,
      prescriberName: draft.prescriberName || null,
      prescriberRpps: draft.prescriberRpps || null,
      prescriberAdeli: draft.prescriberAdeli || null,
      careType: draft.careType || null,
      sessionsPrescribed: parseInt(draft.sessionsPrescribed) || 0,
      ocrRawText: ocrText,
      ocrConfidence: detectedTotal ? detectedCount / detectedTotal : 0,
      status: selectedPatient ? "active" : "pending_sort",
    });
  }

  // Coller une image (Cmd/Ctrl+V) directement pour la scanner.
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      if (imageDataUrl || scanning) return;
      const item = Array.from(e.clipboardData?.items || []).find((i) => i.type.startsWith("image/"));
      const file = item?.getAsFile();
      if (file) {
        e.preventDefault();
        handleFile(file);
      }
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageDataUrl, scanning]);

  // Raccourcis : Cmd/Ctrl+Entrée = confirmer, Échap = annuler (quand un résultat est affiché).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && zoomOpen) { e.preventDefault(); setZoomOpen(false); return; }
      if (!ocrDone) return;
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); handleSave(); }
      else if (e.key === "Escape") { e.preventDefault(); reset(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ocrDone, zoomOpen, draft, selectedPatient, saveMutation.isPending]);

  const list = listTab === "pending" ? pending : allPrescriptions;
  const listLoading = listTab === "pending" ? pendingLoading : allLoading;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <AppHeader />
      <main className="flex-1 w-full max-w-5xl mx-auto px-5 py-6">
        <div className="flex flex-col-reverse gap-5 lg:flex-row lg:items-start">
          {/* Colonne gauche — scanner */}
          <div className="flex-1 min-w-0">
            <header className="mb-5">
              <h1 className="font-['Space_Grotesk'] text-lg font-bold text-[hsl(240,10%,10%)]">
                Scanner une ordonnance
              </h1>
              <p className="font-['IBM_Plex_Mono'] text-[10px] text-[hsl(240,5%,55%)] mt-1">
                Glissez une image ou utilisez Continuity Camera (iPhone ↔ Mac)
              </p>
            </header>

            {/* Zone d'entrée : dépôt fichier OU scan téléphone */}
            {!imageDataUrl && !scanning && !phoneMode && (
              <>
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="Déposer ou choisir une image d'ordonnance"
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    const f = e.dataTransfer.files[0];
                    if (f) handleFile(f);
                  }}
                  className={`rounded-xl border-2 border-dashed px-6 py-12 text-center cursor-pointer transition-colors outline-none
                    focus-visible:ring-2 focus-visible:ring-[hsl(245,58%,51%,0.4)]
                    ${dragActive
                      ? "border-[hsl(245,58%,51%)] bg-[hsl(245,58%,51%,0.05)]"
                      : "border-[hsl(240,6%,80%)] bg-[hsl(240,5%,98%)] hover:border-[hsl(245,58%,60%)]"}`}
                >
                  <ScanLine className="mx-auto mb-3 text-[hsl(245,58%,60%)]" width={32} height={32} />
                  <div className="font-['Space_Grotesk'] text-sm font-semibold text-[hsl(240,10%,20%)] mb-1.5">
                    Déposer l'image ici
                  </div>
                  <div className="font-['IBM_Plex_Mono'] text-[11px] text-[hsl(240,5%,55%)] mb-4">
                    ou cliquer pour sélectionner un fichier
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[hsl(245,58%,51%)] text-white text-xs font-['IBM_Plex_Mono']">
                    <Upload width={12} height={12} />
                    Choisir un fichier
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFile(f);
                    }}
                  />
                </div>

                {/* Séparateur + scan téléphone */}
                <div className="flex items-center gap-3 my-4">
                  <span className="flex-1 h-px bg-[hsl(240,6%,90%)]" />
                  <span className="font-['IBM_Plex_Mono'] text-[10px] text-[hsl(240,5%,60%)]">ou</span>
                  <span className="flex-1 h-px bg-[hsl(240,6%,90%)]" />
                </div>
                <button
                  onClick={startPhoneScan}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[hsl(270,58%,52%,0.3)] bg-[hsl(270,58%,52%,0.05)] text-[hsl(270,58%,45%)] font-['Space_Grotesk'] text-[13px] font-semibold hover:bg-[hsl(270,58%,52%,0.1)] transition-colors"
                >
                  <Smartphone width={15} height={15} />
                  Scanner depuis le téléphone
                </button>
              </>
            )}

            {/* Mode scan téléphone : QR code */}
            {phoneMode && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-[hsl(270,58%,52%,0.25)] bg-[hsl(270,58%,52%,0.04)] p-6 text-center"
              >
                <div className="font-['Space_Grotesk'] text-sm font-semibold text-[hsl(240,10%,15%)] mb-1">
                  Scanner avec le téléphone
                </div>
                <p className="font-['IBM_Plex_Mono'] text-[10px] text-[hsl(240,5%,55%)] mb-4">
                  Téléphone et Mac sur le même Wi-Fi · flashez le QR code
                </p>

                {phoneStarting ? (
                  <div className="flex items-center justify-center gap-2 py-10 font-['IBM_Plex_Mono'] text-[11px] text-[hsl(240,5%,55%)]">
                    <Loader2 className="animate-spin" width={16} height={16} /> Préparation…
                  </div>
                ) : scanUrl ? (
                  <>
                    <div className="inline-block bg-white p-3 rounded-lg border border-[hsl(240,6%,88%)]">
                      <QRCode value={scanUrl} size={156} fgColor="hsl(240 5% 8%)" bgColor="#fff" />
                    </div>
                    <div className="flex items-center justify-center gap-2 mt-4 font-['IBM_Plex_Mono'] text-[11px] text-[hsl(270,58%,45%)]">
                      <Loader2 className="animate-spin" width={12} height={12} /> En attente de la photo…
                    </div>
                  </>
                ) : (
                  <div className="py-6 px-2 font-['IBM_Plex_Mono'] text-[11px] text-[hsl(0,72%,42%)]">
                    Impossible de détecter l'adresse réseau du Mac.
                    <br />Vérifiez que le backend tourne et que vous êtes sur un Wi-Fi.
                  </div>
                )}

                <button
                  onClick={cancelPhoneScan}
                  className="mt-5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[hsl(240,6%,88%)] bg-white font-['IBM_Plex_Mono'] text-[11px] text-[hsl(240,5%,45%)] hover:bg-[hsl(240,5%,98%)]"
                >
                  <X width={12} height={12} /> Annuler
                </button>
              </motion.div>
            )}

            {/* Analyse en cours */}
            {scanning && (
              <div className="text-center py-10">
                <Loader2 className="animate-spin mx-auto mb-3 text-[hsl(245,58%,51%)]" width={24} height={24} />
                <div className="font-['IBM_Plex_Mono'] text-[11px] text-[hsl(240,5%,55%)] mb-2.5">
                  {ocrProgress > 0 ? `Lecture du texte… ${ocrProgress}%` : "Analyse OCR en cours…"}
                </div>
                <div className="mx-auto w-48 h-1.5 rounded-full bg-[hsl(240,6%,90%)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[hsl(245,58%,51%)] transition-[width] duration-200"
                    style={{ width: `${Math.max(6, ocrProgress)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Résultat OCR */}
            {imageDataUrl && !scanning && ocrDone && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                {/* Prévisualisation (clic = zoom) */}
                <button
                  onClick={() => setZoomOpen(true)}
                  className="group relative w-full rounded-[10px] overflow-hidden border border-[hsl(240,6%,88%)] max-h-52 flex items-center justify-center bg-[hsl(240,5%,10%)] cursor-zoom-in"
                  title="Agrandir l'image"
                >
                  <img
                    src={imageDataUrl}
                    alt="Ordonnance scannée"
                    className="max-w-full max-h-52 object-contain"
                  />
                  <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/55 text-white text-[9px] font-['IBM_Plex_Mono'] opacity-0 group-hover:opacity-100 transition-opacity">
                    <Maximize2 width={9} height={9} /> Agrandir
                  </span>
                </button>

                {/* Champs détectés */}
                <div className="rounded-[10px] border border-[hsl(240,6%,88%)] bg-white p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-['Space_Grotesk'] text-[13px] font-semibold text-[hsl(240,10%,10%)]">
                        Informations détectées
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[9px] font-['IBM_Plex_Mono'] font-semibold ${
                          detectedCount === 0
                            ? "bg-[hsl(0,72%,50%,0.1)] text-[hsl(0,72%,40%)]"
                            : detectedCount >= 3
                            ? "bg-[hsl(142,72%,30%,0.1)] text-[hsl(142,72%,25%)]"
                            : "bg-[hsl(38,92%,40%,0.12)] text-[hsl(38,92%,30%)]"
                        }`}
                      >
                        {detectedCount}/{detectedTotal} détectés
                      </span>
                    </div>
                    <button
                      onClick={() => setEditing(!editing)}
                      className="flex items-center gap-1 font-['IBM_Plex_Mono'] text-[10px] text-[hsl(245,58%,51%)] hover:underline"
                    >
                      {editing ? <Check width={10} height={10} /> : <FileText width={10} height={10} />}
                      {editing ? "Appliquer" : "Modifier"}
                    </button>
                  </div>

                  {FIELDS.map(({ label, key, placeholder }) => {
                    const val = draft[key];
                    // Validation longueur : RPPS = 11 chiffres, ADELI = 9 chiffres.
                    const expectedLen = key === "prescriberRpps" ? 11 : key === "prescriberAdeli" ? 9 : 0;
                    const invalid = !!expectedLen && !!val && val.replace(/\D/g, "").length !== expectedLen;
                    return (
                      <div key={key} className="flex items-start gap-2.5 mb-2 last:mb-0">
                        <span className="font-['IBM_Plex_Mono'] text-[10px] text-[hsl(240,5%,50%)] min-w-[110px] pt-1.5">
                          {label}
                        </span>
                        {editing ? (
                          <div className="flex-1">
                            <input
                              value={val}
                              placeholder={placeholder}
                              onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                              className={`w-full font-['IBM_Plex_Mono'] text-[11px] px-2 py-1 rounded-md border outline-none focus:ring-1 ${
                                invalid
                                  ? "border-[hsl(0,72%,50%)] focus:ring-[hsl(0,72%,50%,0.3)]"
                                  : "border-[hsl(240,6%,88%)] focus:border-[hsl(245,58%,51%)] focus:ring-[hsl(245,58%,51%,0.3)]"
                              }`}
                            />
                            {invalid && (
                              <span className="font-['IBM_Plex_Mono'] text-[9px] text-[hsl(0,72%,42%)]">
                                Attendu : {expectedLen} chiffres
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className={`font-['IBM_Plex_Mono'] text-[11px] pt-1.5 ${val ? (invalid ? "text-[hsl(0,72%,42%)]" : "text-[hsl(240,10%,15%)]") : "text-[hsl(240,5%,65%)]"}`}>
                            {val || "Non détecté"}
                            {val && invalid && <span className="ml-1 text-[9px]">⚠ {expectedLen} chiffres attendus</span>}
                            {val && !invalid && detected[key] && <span className="ml-1 text-[10px] text-[hsl(142,72%,30%)]">✓</span>}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Rattachement patient */}
                <div className="rounded-[10px] border border-[hsl(240,6%,88%)] bg-white p-4">
                  <div className="font-['Space_Grotesk'] text-[13px] font-semibold text-[hsl(240,10%,10%)] mb-2.5">
                    Rattacher à un patient
                  </div>
                  {selectedPatient ? (
                    <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[hsl(142,72%,30%,0.08)] border border-[hsl(142,72%,30%,0.2)]">
                      <span className="font-['Space_Grotesk'] text-[13px] font-medium text-[hsl(142,72%,20%)]">
                        {selectedPatient.prenom} {selectedPatient.nom}
                      </span>
                      <button onClick={() => setSelectedPatient(null)} aria-label="Détacher le patient" className="text-[hsl(240,5%,50%)] hover:text-[hsl(240,10%,20%)]">
                        <X width={12} height={12} />
                      </button>
                    </div>
                  ) : (
                    <div className="relative">
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[hsl(240,6%,88%)] bg-[hsl(240,5%,98%)] focus-within:border-[hsl(245,58%,51%)]">
                        <User width={12} height={12} className="text-[hsl(240,5%,55%)]" />
                        <input
                          value={patientSearch}
                          onChange={(e) => setPatientSearch(e.target.value)}
                          placeholder="Rechercher un patient…"
                          className="flex-1 bg-transparent border-none outline-none font-['IBM_Plex_Mono'] text-[11px] text-[hsl(240,10%,10%)]"
                        />
                      </div>
                      {q.length >= 2 && (patientResults.length > 0 || !exactExists) && (
                        <div className="absolute top-full left-0 right-0 mt-1 z-10 bg-white border border-[hsl(240,6%,88%)] rounded-lg shadow-lg overflow-hidden">
                          {patientResults.map((p) => (
                            <button
                              key={p.id}
                              onClick={() => { setSelectedPatient(p); setPatientSearch(""); }}
                              className="w-full text-left px-3 py-2 font-['Space_Grotesk'] text-xs text-[hsl(240,10%,10%)] hover:bg-[hsl(240,5%,96%)]"
                            >
                              {p.prenom} {p.nom}
                            </button>
                          ))}
                          {/* Créer un nouveau dossier si le nom saisi n'existe pas */}
                          {!exactExists && (
                            <button
                              onClick={() => createPatientMutation.mutate(patientSearch)}
                              disabled={createPatientMutation.isPending}
                              className="w-full flex items-center gap-2 px-3 py-2 border-t border-[hsl(240,6%,92%)] bg-[hsl(245,58%,51%,0.04)] text-left font-['Space_Grotesk'] text-xs font-medium text-[hsl(245,58%,45%)] hover:bg-[hsl(245,58%,51%,0.1)] disabled:opacity-60"
                            >
                              {createPatientMutation.isPending
                                ? <Loader2 className="animate-spin" width={12} height={12} />
                                : <UserPlus width={12} height={12} />}
                              Créer le patient « {patientSearch.trim()} »
                            </button>
                          )}
                        </div>
                      )}
                      {createPatientMutation.isError && (
                        <p className="font-['IBM_Plex_Mono'] text-[10px] text-[hsl(0,72%,42%)] mt-1.5">
                          {(createPatientMutation.error as Error)?.message || "Erreur création patient"}
                        </p>
                      )}
                      <p className="font-['IBM_Plex_Mono'] text-[10px] text-[hsl(240,5%,60%)] mt-1.5">
                        Laissez vide pour trier plus tard depuis la boîte de réception
                      </p>
                    </div>
                  )}
                </div>

                {/* Erreur de sauvegarde */}
                {saveMutation.isError && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[hsl(0,72%,50%,0.08)] border border-[hsl(0,72%,50%,0.2)]">
                    <AlertCircle width={14} height={14} className="shrink-0 text-[hsl(0,72%,45%)]" />
                    <span className="font-['IBM_Plex_Mono'] text-[11px] text-[hsl(0,72%,38%)]">
                      {(saveMutation.error as Error)?.message || "Échec de l'enregistrement"}
                    </span>
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-2">
                  <button
                    onClick={handleSave}
                    disabled={saveMutation.isPending || !hasContent}
                    title={!hasContent ? "Renseignez au moins un champ ou rattachez un patient" : undefined}
                    className="flex-1 flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-[9px] bg-[hsl(245,58%,51%)] text-white font-['Space_Grotesk'] text-[13px] font-semibold transition-opacity hover:bg-[hsl(245,58%,46%)] disabled:opacity-55 disabled:cursor-not-allowed"
                  >
                    {saveMutation.isPending ? <Loader2 className="animate-spin" width={14} height={14} /> : <Check width={14} height={14} />}
                    Confirmer
                  </button>
                  <button
                    onClick={reset}
                    className="px-4 py-2.5 rounded-[9px] border border-[hsl(240,6%,88%)] bg-white font-['IBM_Plex_Mono'] text-xs text-[hsl(240,5%,40%)] hover:bg-[hsl(240,5%,98%)]"
                  >
                    Annuler
                  </button>
                </div>
                <p className="text-center font-['IBM_Plex_Mono'] text-[9px] text-[hsl(240,5%,62%)]">
                  ⌘↵ pour confirmer · Échap pour annuler
                </p>
              </motion.div>
            )}
          </div>

          {/* Colonne droite — ordonnances */}
          <div className="w-full lg:w-[260px] lg:shrink-0 flex flex-col gap-2.5">
            {/* Message succès */}
            <AnimatePresence>
              {savedOk && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.97 }}
                  className="flex items-center gap-2 px-3.5 py-2.5 rounded-[10px] bg-[hsl(142,72%,30%,0.1)] border border-[hsl(142,72%,30%,0.25)]"
                >
                  <Check width={14} height={14} className="shrink-0 text-[hsl(142,72%,30%)]" />
                  <span className="font-['Space_Grotesk'] text-xs font-medium text-[hsl(142,72%,20%)]">
                    {savedOk}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="rounded-xl border border-[hsl(240,6%,88%)] bg-white overflow-hidden">
              {/* Tabs */}
              <div className="flex border-b border-[hsl(240,6%,92%)]">
                {([["pending", "À trier", pending?.length], ["all", "Toutes", allPrescriptions?.length]] as const).map(([tab, label, count]) => {
                  const active = listTab === tab;
                  return (
                    <button
                      key={tab}
                      onClick={() => setListTab(tab)}
                      className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2.5 font-['Space_Grotesk'] text-[11px] font-semibold border-b-2 transition-colors
                        ${active
                          ? "bg-white border-[hsl(245,58%,51%)] text-[hsl(245,58%,40%)]"
                          : "bg-[hsl(240,5%,98%)] border-transparent text-[hsl(240,5%,55%)] hover:text-[hsl(240,10%,30%)]"}`}
                    >
                      {label}
                      {(count || 0) > 0 && (
                        <span className={`px-1.5 rounded-full text-[9px] ${active ? "bg-[hsl(245,58%,51%,0.12)] text-[hsl(245,58%,40%)]" : "bg-[hsl(240,5%,88%)] text-[hsl(240,5%,50%)]"}`}>
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Liste */}
              <div className="max-h-[400px] overflow-y-auto">
                {listLoading ? (
                  <div className="flex items-center justify-center gap-2 py-6 font-['IBM_Plex_Mono'] text-[11px] text-[hsl(240,5%,65%)]">
                    <Loader2 className="animate-spin" width={13} height={13} /> Chargement…
                  </div>
                ) : !list || list.length === 0 ? (
                  <div className="px-3.5 py-4 text-center font-['IBM_Plex_Mono'] text-[11px] text-[hsl(240,5%,65%)]">
                    {listTab === "pending" ? "Aucun scan à trier" : "Aucune ordonnance"}
                  </div>
                ) : (
                  list.map((p) => (
                    <div key={p.id} className="px-3.5 py-2.5 border-b border-[hsl(240,6%,93%)] last:border-b-0 hover:bg-[hsl(240,5%,98%)]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-['Space_Grotesk'] text-xs font-medium text-[hsl(240,10%,10%)] truncate">
                          {p.patientName || "Non rattaché"}
                        </div>
                        <StatusBadge status={p.status} />
                      </div>
                      <div className="font-['IBM_Plex_Mono'] text-[10px] text-[hsl(240,5%,55%)] mt-0.5 truncate">
                        {p.prescriberName || "Prescripteur inconnu"} · {p.scannedAt ? new Date(p.scannedAt).toLocaleDateString("fr-FR") : "—"}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Lightbox : aperçu plein écran */}
      <AnimatePresence>
        {zoomOpen && imageDataUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6 cursor-zoom-out"
          >
            <button
              onClick={() => setZoomOpen(false)}
              aria-label="Fermer"
              className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <X width={18} height={18} />
            </button>
            <motion.img
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              src={imageDataUrl}
              alt="Ordonnance scannée — plein écran"
              className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatusBadge({ status }: { status?: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    active: { label: "✓ actif", cls: "bg-[hsl(142,72%,30%,0.1)] text-[hsl(142,72%,25%)]" },
    expired: { label: "expiré", cls: "bg-[hsl(0,72%,50%,0.1)] text-[hsl(0,72%,40%)]" },
  };
  const s = (status && map[status]) || { label: "à trier", cls: "bg-[hsl(38,92%,40%,0.1)] text-[hsl(38,92%,30%)]" };
  return (
    <span className={`shrink-0 px-1.5 rounded-full text-[9px] font-['IBM_Plex_Mono'] font-semibold ${s.cls}`}>
      {s.label}
    </span>
  );
}
