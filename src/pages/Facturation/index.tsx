import { useEffect, useMemo, useRef, useState } from "react";
import { createWorker, PSM, recognize } from "tesseract.js";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Download,
  FileText,
  Landmark,
  Loader2,
  QrCode,
  ReceiptText,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import AppHeader from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { usePSCSession } from "@/hooks/usePSCSession";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  soinsApi,
  type ComptaResume,
  type FacturationConnecteurs,
  type MobileCaptureSession,
  type OcrCarteVitaleResult,
  type PatientHistoryItem,
  type PatientLookupLocalResult,
  type QrVirement,
  type SessionSummary,
  type Soin,
  type SoinFacturationUpdate,
} from "@/lib/api";

const today = new Date();
const currentMonthValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;

const monthBounds = (month: string) => {
  const [year, monthIndex] = month.split("-").map(Number);
  const from = new Date(year, monthIndex - 1, 1, 12);
  const to = new Date(year, monthIndex, 0, 12);
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
};

const formatEuro = (value: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(value);

const formatDate = (value: string) =>
  new Date(`${value}T12:00:00`).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
  });

const modePaiementLabel = (mode: string) => {
  if (mode === "teletransmission") return "Télétrans.";
  return mode.toUpperCase();
};

const todayIso = () => new Date().toISOString().slice(0, 10);

const normalizeNir = (value: string) => value.replace(/[\s.-]/g, "").toUpperCase();

const formatNirForInput = (value: string) => {
  const compact = normalizeNir(value).slice(0, 15);
  const groups = [1, 2, 2, 2, 3, 3, 2];
  const parts: string[] = [];
  let cursor = 0;
  for (const size of groups) {
    const part = compact.slice(cursor, cursor + size);
    if (part) parts.push(part);
    cursor += size;
  }
  return parts.join(" ");
};

const validateNir = (value: string) => {
  const nir = normalizeNir(value);
  if (!/^[12]\d{4}(\d{2}|2A|2B)\d{8}$/.test(nir)) return false;
  const base = nir.slice(0, 13).replace("2A", "19").replace("2B", "18");
  const key = Number(nir.slice(13, 15));
  return 97 - (Number(base) % 97) === key;
};

const findValidNir = (text: string) => {
  const normalized = text
    .toUpperCase()
    .replace(/[OQ]/g, "0")
    .replace(/[IL|]/g, "1")
    .replace(/[S]/g, "5")
    .replace(/[B]/g, "8");
  const compact = normalized.replace(/[^0-9AB]/g, "");
  for (let index = 0; index <= compact.length - 15; index += 1) {
    const candidate = compact.slice(index, index + 15);
    if (validateNir(candidate)) return candidate;
  }
  return null;
};

const extractCarteVitaleFields = (text: string): OcrCarteVitaleResult => {
  const nir = findValidNir(text);

  return {
    nir,
    nom: null,
    prenom: null,
    confiance: nir && validateNir(nir) ? "haute" : "faible",
    nir_valide: Boolean(nir && validateNir(nir)),
    texte_brut: text,
  };
};

const loadImageElement = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });

const makeNirCrop = async (
  src: string,
  zone: { x: number; y: number; width: number; height: number },
  threshold = true,
) => {
  const image = await loadImageElement(src);
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  const cropX = Math.max(0, Math.round(sourceWidth * zone.x));
  const cropY = Math.max(0, Math.round(sourceHeight * zone.y));
  const cropWidth = Math.min(sourceWidth - cropX, Math.round(sourceWidth * zone.width));
  const cropHeight = Math.min(sourceHeight - cropY, Math.round(sourceHeight * zone.height));
  const scale = 4;
  const canvas = document.createElement("canvas");
  canvas.width = cropWidth * scale;
  canvas.height = cropHeight * scale;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return src;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, cropX, cropY, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);

  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let index = 0; index < data.data.length; index += 4) {
    const grey = data.data[index] * 0.299 + data.data[index + 1] * 0.587 + data.data[index + 2] * 0.114;
    const contrasted = Math.max(0, Math.min(255, (grey - 128) * 1.8 + 128));
    const value = threshold ? (contrasted > 142 ? 255 : 0) : contrasted;
    data.data[index] = value;
    data.data[index + 1] = value;
    data.data[index + 2] = value;
  }
  ctx.putImageData(data, 0, 0);
  return canvas.toDataURL("image/png");
};

const makeOcrCropVariant = async (
  src: string,
  zone: { x: number; y: number; width: number; height: number },
  variant: "color" | "gray" | "binary-soft" | "binary-hard" | "inverted",
) => {
  const image = await loadImageElement(src);
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  const cropX = Math.max(0, Math.round(sourceWidth * zone.x));
  const cropY = Math.max(0, Math.round(sourceHeight * zone.y));
  const cropWidth = Math.min(sourceWidth - cropX, Math.round(sourceWidth * zone.width));
  const cropHeight = Math.min(sourceHeight - cropY, Math.round(sourceHeight * zone.height));
  const scale = 6;
  const canvas = document.createElement("canvas");
  canvas.width = cropWidth * scale;
  canvas.height = cropHeight * scale;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return src;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, cropX, cropY, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);

  if (variant === "color") return canvas.toDataURL("image/png");

  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let index = 0; index < data.data.length; index += 4) {
    const red = data.data[index];
    const green = data.data[index + 1];
    const blue = data.data[index + 2];
    const grey = red * 0.299 + green * 0.587 + blue * 0.114;
    const contrasted = Math.max(0, Math.min(255, (grey - 120) * 2.4 + 128));
    let value = contrasted;
    if (variant === "binary-soft") value = contrasted > 122 ? 255 : 0;
    if (variant === "binary-hard") value = contrasted > 158 ? 255 : 0;
    if (variant === "inverted") value = contrasted > 138 ? 0 : 255;
    data.data[index] = value;
    data.data[index + 1] = value;
    data.data[index + 2] = value;
  }
  ctx.putImageData(data, 0, 0);
  return canvas.toDataURL("image/png");
};

const ocrOptions = {
  workerPath: "/tesseract/worker.min.js",
  corePath: "/tesseract/tesseract-core-simd-lstm.wasm.js",
  langPath: "/tessdata",
  gzip: true,
};

const runFocusedNirOcr = async (image: string, onProgress: (message: string) => void) => {
  const zones = [
    { x: 0.24, y: 0.31, width: 0.58, height: 0.18 },
    { x: 0.28, y: 0.35, width: 0.56, height: 0.16 },
    { x: 0.22, y: 0.36, width: 0.66, height: 0.22 },
    { x: 0.18, y: 0.42, width: 0.72, height: 0.24 },
    { x: 0.12, y: 0.30, width: 0.82, height: 0.36 },
    { x: 0.00, y: 0.00, width: 1.00, height: 0.72 },
  ];

  const worker = await createWorker("eng", undefined, {
    ...ocrOptions,
    logger: (message) => {
      if (message.status) {
        const percent = Math.round((message.progress ?? 0) * 100);
        onProgress(`Recherche NIR ${message.status} ${percent}%`);
      }
    },
  });

  try {
    await worker.setParameters({
      tessedit_char_whitelist: "0123456789AB ",
      tessedit_pageseg_mode: PSM.SINGLE_LINE,
      preserve_interword_spaces: "1",
      user_defined_dpi: "300",
    });

    let rawText = "";
    for (let index = 0; index < zones.length; index += 1) {
      onProgress(`Recherche NIR zone ${index + 1}/${zones.length}`);
      const crop = await makeNirCrop(image, zones[index], index < zones.length - 1);
      const result = await worker.recognize(crop);
      rawText += `\n${result.data.text}`;
      const nir = findValidNir(result.data.text);
      if (nir) return { nir, rawText };
    }

    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SPARSE_TEXT,
      tessedit_char_whitelist: "0123456789AB ",
    });
    const full = await worker.recognize(image);
    rawText += `\n${full.data.text}`;
    return { nir: findValidNir(rawText), rawText };
  } finally {
    await worker.terminate();
  }
};

const fseLabel = (soin: Soin) => {
  if (soin.fse_acceptee === true) return { label: "Acceptée", tone: "border-emerald-200 bg-emerald-50 text-emerald-700" };
  if (soin.fse_acceptee === false) return { label: "Refusée", tone: "border-rose-200 bg-rose-50 text-rose-700" };
  if (soin.fse_transmise) return { label: "En attente", tone: "border-blue-200 bg-blue-50 text-blue-700" };
  if (soin.fse_generee) return { label: "Générée", tone: "border-violet-200 bg-violet-50 text-violet-700" };
  return { label: "À préparer", tone: "border-slate-200 bg-slate-50 text-slate-600" };
};

const isPodTransmissible = (soin: Soin) => soin.patient.acte === "pod" && ["cabinet", "domicile"].includes(soin.patient.lieu);

const getFacturationAmount = (soin: Soin) => {
  if (soin.patient.acte === "pod" && soin.patient.lieu === "domicile") return 32.5;
  if (soin.patient.acte === "pod" && soin.patient.lieu === "cabinet") return 30;
  return soin.montant_patient ?? soin.montant_total ?? soin.montant;
};

function PaymentBadge({ statut, modePaiement }: { statut?: string; modePaiement?: string | null }) {
  const mp = modePaiement?.toLowerCase();
  const isPaid = statut === "fait" && mp && mp !== "non_paye" && mp !== "";
  const isUnpaid = statut === "fait" && (!mp || mp === "non_paye" || mp === "");
  const isCancelled = statut === "annule";
  if (isCancelled) return <span className="rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs font-semibold text-gray-500">Annulé</span>;
  if (isPaid) return <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">{mp === "teletransmission" ? "Télétrans." : mp?.toUpperCase()}</span>;
  if (isUnpaid) return <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">Non payé</span>;
  return <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-500">{statut ?? "—"}</span>;
}

const StatCard = ({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof ReceiptText;
  label: string;
  value: string;
  tone: string;
}) => (
  <div className={`rounded-lg border p-4 ${tone}`}>
    <div className="flex items-center gap-2 text-xs font-semibold uppercase">
      <Icon className="h-4 w-4" />
      {label}
    </div>
    <div className="mt-3 text-2xl font-semibold tracking-normal">{value}</div>
  </div>
);

const FacturationPage = () => {
  const [month, setMonth] = useState(currentMonthValue);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [soins, setSoins] = useState<(Soin & { date_session: string })[]>([]);
  const [resume, setResume] = useState<ComptaResume | null>(null);
  const [loading, setLoading] = useState(true);
  const [qr, setQr] = useState<QrVirement | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [connecteurs, setConnecteurs] = useState<FacturationConnecteurs | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [historyPatient, setHistoryPatient] = useState<{ label: string; items: PatientHistoryItem[] } | null>(null);
  const { identity: pscIdentity, loading: pscLoading, login: loginPsc, logout: logoutPsc } = usePSCSession();

  const bounds = useMemo(() => monthBounds(month), [month]);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const [resumeData, allSessions] = await Promise.all([
          soinsApi.getComptaResume(bounds.from, bounds.to),
          soinsApi.listSessions(),
        ]);
        const monthSessions = allSessions.filter((session) => session.date >= bounds.from && session.date <= bounds.to);
        const soinLists = await Promise.all(
          monthSessions
            .filter((session) => session.nb_soins > 0)
            .map(async (session) => {
              const items = await soinsApi.listSoins(session.date);
              return items.map((soin) => ({ ...soin, date_session: session.date }));
            }),
        );

        if (mounted) {
          setResume(resumeData);
          setSessions(monthSessions);
          setSoins(soinLists.flat());
        }
      } catch {
        toast.error("Impossible de charger la facturation");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, [bounds.from, bounds.to, reloadKey]);

  useEffect(() => {
    soinsApi
      .getFacturationConnecteurs()
      .then(setConnecteurs)
      .catch(() => setConnecteurs(null));
  }, []);

  const soinsPod = soins.filter(isPodTransmissible);
  const todaySoins = soinsPod.filter((soin) => soin.date_session === todayIso() && soin.statut !== "annule");
  const enAttente = soinsPod.filter((soin) => soin.fse_transmise && soin.fse_acceptee === null);
  const acceptes = soinsPod.filter((soin) => soin.fse_acceptee === true);
  const isTarifOk = (soin: Soin) => getFacturationAmount(soin) === (soin.patient.lieu === "domicile" ? 32.5 : 30);
  const hasCertifiedIdentity = (soin: Soin) => Boolean(soin.patient.nir && validateNir(soin.patient.nir) && soin.patient.nir_certifie);
  const isFseReady = (soin: Soin) =>
    soin.statut === "fait" &&
    soin.fse_generee &&
    !soin.fse_transmise &&
    hasCertifiedIdentity(soin) &&
    isTarifOk(soin);
  const aTransmettre = soinsPod.filter(isFseReady);
  const aPreparer = soinsPod.filter((soin) => soin.statut !== "annule" && !soin.fse_transmise && !isFseReady(soin));
  const transmises = soinsPod.filter((soin) => soin.fse_transmise);

  const transmit = async (soin: Soin) => {
    setBusyId(soin.id);
    try {
      await soinsApi.transmettreFse(soin.id);
      toast.success("FSE envoyée en sandbox");
      setSoins((current) =>
        current.map((item) => (item.id === soin.id ? { ...item, fse_generee: true, fse_transmise: true } : item)),
      );
    } catch {
      toast.error("Transmission impossible");
    } finally {
      setBusyId(null);
    }
  };

  const transmitReady = async () => {
    if (aTransmettre.length === 0) {
      toast.info("Aucune FSE prête à transmettre");
      return;
    }
    setBusyId(-1);
    let sent = 0;
    try {
      for (const soin of aTransmettre) {
        await soinsApi.transmettreFse(soin.id);
        sent += 1;
        setSoins((current) =>
          current.map((item) => (item.id === soin.id ? { ...item, fse_generee: true, fse_transmise: true } : item)),
        );
      }
      toast.success(`${sent} FSE transmise(s) en sandbox`);
    } catch {
      toast.error(`Transmission interrompue après ${sent} FSE`);
    } finally {
      setBusyId(null);
    }
  };

  const mergeSoin = (updated: Soin) => {
    setSoins((current) =>
      current.map((item) => (item.id === updated.id ? { ...updated, date_session: item.date_session } : item)),
    );
  };

  const updateFacturation = async (soin: Soin, payload: SoinFacturationUpdate) => {
    setBusyId(soin.id);
    try {
      const updated = await soinsApi.updateSoinFacturation(soin.id, payload);
      mergeSoin(updated);
      toast.success("File FSE mise à jour");
    } catch {
      toast.error("Modification impossible : motif requis si déjà payé/transmis");
    } finally {
      setBusyId(null);
    }
  };

  const prepareFse = async (soin: Soin) => {
    setBusyId(soin.id);
    try {
      await soinsApi.genererFse(soin.id);
      mergeSoin({ ...soin, fse_generee: true });
      toast.success("FSE préparée");
    } catch {
      toast.error("FSE impossible à préparer : vérifie l'identité patient");
    } finally {
      setBusyId(null);
    }
  };

  const cancelSoin = async (soin: Soin) => {
    const motif = window.prompt("Motif d'annulation du soin ?");
    if (!motif?.trim()) return;
    setBusyId(soin.id);
    try {
      const updated = await soinsApi.annulerSoin(soin.id, motif.trim());
      mergeSoin(updated);
      toast.success("Soin annulé avec trace audit");
    } catch {
      toast.error("Annulation impossible");
    } finally {
      setBusyId(null);
    }
  };

  const applyNoemie = async (soin: Soin, accepte: boolean) => {
    const motif = accepte ? "Paiement CPAM confirmé en sandbox" : window.prompt("Motif de refus NOEMIE ?") ?? "";
    setBusyId(soin.id);
    try {
      const updated = await soinsApi.noemieMock(soin.id, accepte, motif);
      mergeSoin(updated);
      toast.success(accepte ? "NOEMIE acceptée" : "NOEMIE refusée");
    } catch {
      toast.error("Retour NOEMIE impossible");
    } finally {
      setBusyId(null);
    }
  };

  const loadHistory = async (soin: Soin) => {
    setBusyId(soin.id);
    try {
      const items = await soinsApi.getPatientHistory(soin.patient_id);
      setHistoryPatient({ label: `${soin.patient.nom} ${soin.patient.prenom}`, items });
    } catch {
      toast.error("Historique indisponible");
    } finally {
      setBusyId(null);
    }
  };

  const showQr = async (soin: Soin) => {
    setBusyId(soin.id);
    try {
      setQr(await soinsApi.getQrVirement(soin.id));
    } catch {
      toast.error("QR virement indisponible");
    } finally {
      setBusyId(null);
    }
  };

  const deleteFacturationSoin = async (soin: Soin) => {
    setBusyId(soin.id);
    try {
      await soinsApi.deleteSoin(soin.id);
      setSoins((current) => current.filter((item) => item.id !== soin.id));
      toast.success("Soin supprimé de la facturation");
    } catch {
      toast.error("Suppression impossible");
    } finally {
      setBusyId(null);
    }
  };

  const preparationStatus = (soin: Soin) => {
    if (!hasCertifiedIdentity(soin)) {
      return {
        label: "Carte à scanner",
        hint: "NIR + identité INS",
        tone: "border-amber-200 bg-amber-50 text-amber-800",
      };
    }
    if (!isTarifOk(soin)) {
      return {
        label: "Tarif à corriger",
        hint: soin.patient.lieu === "domicile" ? "Domicile = 32,50 €" : "Cabinet = 30 €",
        tone: "border-amber-200 bg-amber-50 text-amber-800",
      };
    }
    if (soin.statut !== "fait") {
      return {
        label: "Soin à confirmer",
        hint: "Marquer fait",
        tone: "border-blue-200 bg-blue-50 text-blue-800",
      };
    }
    if (!soin.fse_generee) {
      return {
        label: "FSE à préparer",
        hint: "Prête après génération",
        tone: "border-blue-200 bg-blue-50 text-blue-800",
      };
    }
    return {
      label: "Prêt",
      hint: "À transmettre",
      tone: "border-emerald-200 bg-emerald-50 text-emerald-800",
    };
  };

  const renderSoinRow = (soin: Soin & { date_session: string }, mode: "prepare" | "transmit" | "sent") => {
    const fse = fseLabel(soin);
    const amount = getFacturationAmount(soin);
    const preparation = preparationStatus(soin);
    return (
      <div key={soin.id} className="grid gap-3 p-4 lg:grid-cols-[96px_minmax(0,1fr)_120px_150px_260px] lg:items-center">
        <div className="text-sm font-medium text-muted-foreground">{formatDate(soin.date_session)}</div>
        <div>
          <div className="font-semibold">
            {soin.patient.nom} {soin.patient.prenom}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>{soin.code_acte}</span>
            <span>{soin.patient.lieu === "domicile" ? "domicile" : "cabinet"}</span>
            <span className="text-muted-foreground">{preparation.hint}</span>
          </div>
        </div>
        <div className="font-semibold">{formatEuro(amount)}</div>
        <span className={`w-fit rounded-md border px-2 py-1 text-xs font-semibold ${mode === "prepare" ? preparation.tone : fse.tone}`}>
          {mode === "prepare" ? preparation.label : fse.label}
        </span>
        <div className="flex flex-wrap justify-end gap-2">
          {mode === "prepare" && (
            <>
              {!hasCertifiedIdentity(soin) && (
                <Button variant="outline" size="sm" onClick={() => setScanOpen(true)} disabled={busyId === soin.id}>
                  <Camera className="mr-2 h-4 w-4" />
                  Scanner carte
                </Button>
              )}
              {hasCertifiedIdentity(soin) && soin.statut !== "fait" && (
                <Button variant="outline" size="sm" onClick={() => updateFacturation(soin, { statut: "fait" })} disabled={busyId === soin.id || soin.fse_transmise}>
                  Fait
                </Button>
              )}
              {hasCertifiedIdentity(soin) && soin.statut === "fait" && !soin.fse_generee && (
                <Button variant="outline" size="sm" onClick={() => prepareFse(soin)} disabled={busyId === soin.id || soin.fse_transmise}>
                  {busyId === soin.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}
                  Préparer FSE
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => updateFacturation(soin, { lieu_soin: soin.patient.lieu === "cabinet" ? "domicile" : "cabinet" })}
                disabled={busyId === soin.id || soin.paye || soin.fse_transmise}
              >
                {soin.patient.lieu === "cabinet" ? "Domicile · 32,50 €" : "Cabinet · 30 €"}
              </Button>
            </>
          )}
          {mode === "transmit" && (
            <Button variant="outline" size="sm" onClick={() => transmit(soin)} disabled={busyId === soin.id || !isFseReady(soin)}>
              {busyId === soin.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              Transmettre
            </Button>
          )}
          {mode === "sent" && soin.fse_transmise && soin.fse_acceptee === null && (
            <>
              <Button variant="outline" size="sm" onClick={() => applyNoemie(soin, true)} disabled={busyId === soin.id}>
                NOEMIE OK
              </Button>
              <Button variant="outline" size="icon" onClick={() => applyNoemie(soin, false)} title="Refuser NOEMIE" disabled={busyId === soin.id}>
                <XCircle className="h-4 w-4 text-rose-600" />
              </Button>
            </>
          )}
          {mode !== "prepare" && (
            <Button variant="outline" size="icon" onClick={() => loadHistory(soin)} title="Historique patient">
              <UserCheck className="h-4 w-4" />
            </Button>
          )}
          {mode !== "prepare" && (
            <Button variant="outline" size="icon" asChild title="S3110 PDF">
              <a href={soinsApi.getS3110Url(soin.id)} target="_blank" rel="noreferrer">
                <FileText className="h-4 w-4" />
              </a>
            </Button>
          )}
          {mode === "transmit" && (
            <Button variant="outline" size="icon" onClick={() => cancelSoin(soin)} title="Annuler le soin" disabled={busyId === soin.id || soin.statut === "annule"}>
              <XCircle className="h-4 w-4 text-amber-700" />
            </Button>
          )}
          {mode !== "prepare" && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="icon" title="Supprimer le soin" disabled={busyId === soin.id}>
                  <Trash2 className="h-4 w-4 text-rose-600" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Supprimer ce soin ?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Le soin de {soin.patient.nom} {soin.patient.prenom} sera retiré de la facturation locale. Cette action sert à nettoyer les essais en sandbox.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Annuler</AlertDialogCancel>
                  <AlertDialogAction onClick={() => deleteFacturationSoin(soin)} className="bg-rose-600 text-white hover:bg-rose-700">
                    Supprimer
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto flex w-full max-w-[1500px] flex-col gap-5 p-4 md:p-5">
        <section className="rounded-lg border bg-card p-5 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <ReceiptText className="h-4 w-4 text-primary" />
                Télétransmission & facturation
              </div>
              <h1 className="mt-2 text-3xl font-semibold tracking-normal text-foreground">Facturation</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                FSE, encaissements, impayés, virements EPC et exports comptables.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="month"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={() => (pscIdentity ? logoutPsc() : loginPsc())}
                disabled={pscLoading}
                className={`inline-flex h-10 items-center justify-center rounded-md border px-4 text-sm font-semibold ${
                  pscIdentity
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-blue-200 bg-blue-50 text-blue-700"
                }`}
                title={pscIdentity ? "Déconnecter la session PSC mock" : "Connexion PSC mock locale"}
              >
                <ShieldCheck className="mr-2 h-4 w-4" />
                {pscIdentity ? `e-CPS mock · ${pscIdentity.prenom} ${pscIdentity.nom}` : "Connexion e-CPS mock"}
              </button>
              <Button variant="outline" onClick={() => setScanOpen(true)}>
                <Camera className="mr-2 h-4 w-4" />
                Scanner carte
              </Button>
              <Button asChild>
                <a href={soinsApi.getComptaCsvUrl(bounds.from, bounds.to)}>
                  <Download className="mr-2 h-4 w-4" />
                  Export CSV
                </a>
              </Button>
            </div>
          </div>
        </section>

        {loading ? (
          <div className="flex min-h-[360px] items-center justify-center rounded-lg border bg-card">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <section className="grid gap-3 md:grid-cols-5">
              <StatCard
                icon={ReceiptText}
                label="à préparer"
                value={String(aPreparer.length)}
                tone="border-emerald-200 bg-emerald-50 text-emerald-800"
              />
              <StatCard
                icon={Send}
                label="prêtes"
                value={String(aTransmettre.length)}
                tone="border-amber-200 bg-amber-50 text-amber-800"
              />
              <StatCard
                icon={AlertCircle}
                label="NOEMIE attente"
                value={String(enAttente.length)}
                tone="border-blue-200 bg-blue-50 text-blue-800"
              />
              <StatCard
                icon={Landmark}
                label="rétrocession"
                value={formatEuro(resume?.total_retrocession ?? 0)}
                tone="border-rose-200 bg-rose-50 text-rose-800"
              />
              <StatCard
                icon={ShieldCheck}
                label="NOEMIE acceptées"
                value={`${acceptes.length}/${Math.max(soinsPod.length, 1)}`}
                tone="border-violet-200 bg-violet-50 text-violet-800"
              />
            </section>

            <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
              <div className="flex flex-col gap-5">
                <div className="rounded-lg border bg-card shadow-sm">
                  <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center md:justify-between">
                    <div>
                      <h2 className="text-lg font-semibold">À préparer</h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Scanner, vérifier cabinet/domicile, marquer fait, puis la FSE passe dans la file à transmettre.
                      </p>
                    </div>
                    <Button variant="outline" onClick={() => setScanOpen(true)}>
                      <Camera className="mr-2 h-4 w-4" />
                      Préparer journée
                    </Button>
                  </div>
                  <div className="divide-y">
                    {aPreparer.length === 0 ? (
                      <div className="p-8 text-center text-sm text-muted-foreground">Aucune FSE à préparer sur cette période.</div>
                    ) : (
                      aPreparer.map((soin) => renderSoinRow(soin, "prepare"))
                    )}
                  </div>
                </div>

                <div className="rounded-lg border bg-card shadow-sm">
                  <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center md:justify-between">
                    <div>
                      <h2 className="text-lg font-semibold">À transmettre</h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        FSE prêtes après contrôle : NIR, INS, tarif et FSE générée.
                      </p>
                    </div>
                    <Button onClick={transmitReady} disabled={busyId === -1 || aTransmettre.length === 0}>
                      {busyId === -1 ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                      Transmettre les FSE prêtes
                    </Button>
                  </div>
                  <div className="divide-y">
                    {aTransmettre.length === 0 ? (
                      <div className="p-8 text-center text-sm text-muted-foreground">Aucune FSE prête à transmettre.</div>
                    ) : (
                      aTransmettre.map((soin) => renderSoinRow(soin, "transmit"))
                    )}
                  </div>
                </div>

                <div className="rounded-lg border bg-card shadow-sm">
                  <div className="border-b p-4">
                    <h2 className="text-lg font-semibold">Suivi transmis</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {transmises.length} FSE transmise(s), {enAttente.length} retour(s) NOEMIE en attente.
                    </p>
                  </div>
                  <div className="divide-y">
                    {transmises.length === 0 ? (
                      <div className="p-8 text-center text-sm text-muted-foreground">Aucune FSE transmise sur cette période.</div>
                    ) : (
                      transmises.map((soin) => renderSoinRow(soin, "sent"))
                    )}
                  </div>
                </div>
              </div>

              <aside className="flex flex-col gap-5">
                <div className="rounded-lg border bg-card p-4 shadow-sm">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Aujourd'hui
                  </div>
                  <div className="mt-4 space-y-2 text-sm">
                    {todaySoins.length === 0 ? (
                      <div className="rounded-md border bg-muted/30 px-3 py-2 text-muted-foreground">Aucun soin POD créé aujourd'hui.</div>
                    ) : (
                      todaySoins.map((soin) => (
                        <button
                          key={soin.id}
                          type="button"
                          onClick={() => loadHistory(soin)}
                          className="flex w-full items-center justify-between rounded-md border px-3 py-2 text-left"
                        >
                          <span>
                            {soin.patient.nom} {soin.patient.prenom}
                          </span>
                          <PaymentBadge statut={soin.statut} modePaiement={soin.mode_paiement} />
                        </button>
                      ))
                    )}
                  </div>
                </div>

                {historyPatient && (
                  <div className="rounded-lg border bg-card p-4 shadow-sm">
                    <div className="flex items-center gap-2 font-semibold">
                      <UserCheck className="h-4 w-4 text-primary" />
                      Historique patient
                    </div>
                    <div className="mt-1 text-sm text-muted-foreground">{historyPatient.label}</div>
                    <div className="mt-4 space-y-2 text-sm">
                      {historyPatient.items.length === 0 ? (
                        <div className="rounded-md border px-3 py-2 text-muted-foreground">Aucun historique.</div>
                      ) : (
                        historyPatient.items.slice(0, 5).map((item, index) => (
                          <div key={`${item.date}-${index}`} className="rounded-md border px-3 py-2">
                            <div className="flex items-center justify-between">
                              <span>{formatDate(item.date)}</span>
                              <span className="font-semibold">{formatEuro(item.montant)}</span>
                            </div>
                            <div className="mt-1 flex items-center gap-2 flex-wrap">
                              <PaymentBadge statut={item.statut} modePaiement={item.mode_paiement} />
                              <span className="text-xs text-muted-foreground">{item.lieu}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                <div className="rounded-lg border bg-card p-4 shadow-sm">
                  <div className="flex items-center gap-2 font-semibold">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    Connecteurs
                  </div>
                  <div className="mt-4 grid gap-2 text-sm">
                    {(["psc", "insi", "adri", "santeos"] as const).map((key) => {
                      const item = connecteurs?.[key];
                      return (
                        <div key={key} className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2">
                          <span className="uppercase text-muted-foreground">{key}</span>
                          <span className={`font-semibold ${item?.status === "pret" ? "text-emerald-700" : "text-amber-700"}`}>
                            {item ? `${item.mode} · ${item.status}` : "indisponible"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-lg border bg-card p-4 shadow-sm">
                  <div className="flex items-center gap-2 font-semibold">
                    <Landmark className="h-4 w-4 text-primary" />
                    Passage réel
                  </div>
                  <div className="mt-4 space-y-2 text-sm">
                    {[
                      "Accès PSC BAS validé ANS",
                      "Client INSi/ADRi homologué",
                      "Contrat SANTEOS ou OCT",
                      "Variables .env hors sandbox",
                    ].map((item) => (
                      <div key={item} className="rounded-md border bg-muted/30 px-3 py-2 text-muted-foreground">
                        {item}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border bg-card p-4 shadow-sm">
                  <div className="flex items-center gap-2 font-semibold">
                    <Landmark className="h-4 w-4 text-primary" />
                    Répartition
                  </div>
                  <div className="mt-4 space-y-3 text-sm">
                    <div className="flex items-center justify-between rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-rose-900">
                      <span className="font-medium">Rétrocession mois</span>
                      <span className="font-semibold">{formatEuro(resume?.total_retrocession ?? 0)}</span>
                    </div>
                    <div className="flex items-center justify-between rounded-md border border-teal-200 bg-teal-50 px-3 py-2 text-teal-900">
                      <span className="font-medium">Courchelettes</span>
                      <span className="font-semibold">{formatEuro(resume?.retrocession_par_site?.courchelettes ?? 0)}</span>
                    </div>
                    <div className="flex items-center justify-between rounded-md border border-indigo-200 bg-indigo-50 px-3 py-2 text-indigo-900">
                      <span className="font-medium">Libercourt</span>
                      <span className="font-semibold">{formatEuro(resume?.retrocession_par_site?.libercourt ?? 0)}</span>
                    </div>
                    {(resume?.retrocession_par_site?.autre ?? 0) > 0 && (
                      <div className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2">
                        <span className="font-medium">Autres lieux</span>
                        <span className="font-semibold">{formatEuro(resume?.retrocession_par_site?.autre ?? 0)}</span>
                      </div>
                    )}
                    {Object.entries(resume?.par_mode ?? {}).map(([mode, value]) => (
                      <div key={mode} className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2">
                        <span className="text-muted-foreground">{modePaiementLabel(mode)}</span>
                        <span className="font-semibold">{formatEuro(value)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border bg-card p-4 shadow-sm">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Journées
                  </div>
                  <div className="mt-4 space-y-2 text-sm">
                    {sessions.slice(0, 8).map((session) => (
                      <div key={session.id} className="flex items-center justify-between rounded-md border px-3 py-2">
                        <span>{formatDate(session.date)}</span>
                        <span className="text-muted-foreground">{session.nb_soins_faits} soin(s)</span>
                      </div>
                    ))}
                  </div>
                </div>

                {qr && (
                  <div className="rounded-lg border bg-card p-4 shadow-sm">
                    <div className="font-semibold">QR virement EPC</div>
                    <img src={qr.qr_code} alt="QR code virement" className="mx-auto mt-4 h-56 w-56 rounded-md border bg-white p-2" />
                    <div className="mt-3 text-sm text-muted-foreground">
                      {qr.reference} · {formatEuro(qr.montant)}
                    </div>
                  </div>
                )}
              </aside>
            </section>
          </>
        )}
      </main>
      <CarteVitaleScanner open={scanOpen} onOpenChange={setScanOpen} onWorkflowDone={() => setReloadKey((key) => key + 1)} />
    </div>
  );
};

export default FacturationPage;

const CarteVitaleScanner = ({
  open,
  onOpenChange,
  onWorkflowDone,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  onWorkflowDone: () => void;
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [step, setStep] = useState<"camera" | "review" | "manual" | "done">("camera");
  const [ocr, setOcr] = useState<OcrCarteVitaleResult | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [createdPatientId, setCreatedPatientId] = useState<number | null>(null);
  const [createdSoin, setCreatedSoin] = useState<Soin | null>(null);
  const [scannedLieu, setScannedLieu] = useState<"cabinet" | "domicile">("cabinet");
  const [manual, setManual] = useState({ nir: "", nom: "", prenom: "" });
  const [mobileCapture, setMobileCapture] = useState<MobileCaptureSession | null>(null);
  const [browserOcrProgress, setBrowserOcrProgress] = useState<string | null>(null);
  const [browserOcrError, setBrowserOcrError] = useState<string | null>(null);
  const [nirZoom, setNirZoom] = useState<string | null>(null);
  const [existingPatient, setExistingPatient] = useState<PatientLookupLocalResult | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [forceNewPatient, setForceNewPatient] = useState(false);
  const canCertify = validateNir(manual.nir) && Boolean(manual.nom.trim()) && Boolean(manual.prenom.trim());
  const foundPatient = existingPatient?.found ? existingPatient.patient : null;
  const mustChoosePatient = Boolean(foundPatient && selectedPatientId !== foundPatient.id && !forceNewPatient);

  useEffect(() => {
    if (!open) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setStep("camera");
      setOcr(null);
      setPhoto(null);
      setCreatedPatientId(null);
      setCreatedSoin(null);
      setMobileCapture(null);
      setBrowserOcrProgress(null);
      setBrowserOcrError(null);
      setNirZoom(null);
      setExistingPatient(null);
      setSelectedPatientId(null);
      setForceNewPatient(false);
      setManual({ nir: "", nom: "", prenom: "" });
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      } catch {
        toast.error("Caméra indisponible, passe en saisie manuelle");
        setStep("manual");
      }
    };

    startCamera();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [open]);

  useEffect(() => {
    if (!photo) {
      setNirZoom(null);
      return;
    }

    let cancelled = false;
    makeNirCrop(photo, { x: 0.00, y: 0.00, width: 1.00, height: 1.00 }, false)
      .then((crop) => {
        if (!cancelled) setNirZoom(crop);
      })
      .catch(() => {
        if (!cancelled) setNirZoom(null);
      });

    return () => {
      cancelled = true;
    };
  }, [photo]);

  useEffect(() => {
    if (!open || step === "camera" || step === "done") return;
    const nir = normalizeNir(manual.nir);
    const canLookupByNir = validateNir(nir);
    const canLookupByName = manual.nom.trim().length >= 3 || manual.prenom.trim().length >= 3;
    if (!canLookupByNir && !canLookupByName) {
      setExistingPatient(null);
      return;
    }

    let cancelled = false;
    const timeout = window.setTimeout(async () => {
      try {
        const result = await soinsApi.lookupPatientLocal({
          nir: canLookupByNir ? nir : undefined,
          nom: manual.nom,
          prenom: manual.prenom,
        });
        if (cancelled) return;
        setExistingPatient(result.found ? result : null);
        if (result.found && result.patient) {
          setScannedLieu(result.suggested_lieu);
          if (result.reason === "nir") {
            setSelectedPatientId(result.patient.id);
            setForceNewPatient(false);
          }
          setManual((current) => ({
            nir: current.nir || result.patient?.nir || "",
            nom: current.nom || result.patient?.nom || "",
            prenom: current.prenom || result.patient?.prenom || "",
          }));
        }
      } catch {
        if (!cancelled) setExistingPatient(null);
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [manual.nir, manual.nom, manual.prenom, open, step]);

  const runBrowserOcr = async (image: string) => {
    setBrowserOcrProgress("Recherche du NIR sur la carte...");
    setBrowserOcrError(null);
    try {
      const focused = await runFocusedNirOcr(image, setBrowserOcrProgress);
      let parsed = extractCarteVitaleFields(focused.rawText);
      if (!parsed.nir_valide) {
        setBrowserOcrProgress("OCR complet en secours...");
        const result = await recognize(image, "eng", {
          ...ocrOptions,
          logger: (message) => {
            if (message.status) {
              const percent = Math.round((message.progress ?? 0) * 100);
              setBrowserOcrProgress(`${message.status} ${percent}%`);
            }
          },
        });
        parsed = extractCarteVitaleFields(`${focused.rawText}\n${result.data.text}`);
      }
      setOcr(parsed);
      setManual((current) => ({
        ...current,
        nir: parsed.nir_valide && parsed.nir ? parsed.nir : current.nir,
      }));
      if (parsed.nir_valide) {
        setStep("review");
        toast.success("NIR détecté et validé");
      } else {
        setStep("manual");
        toast.warning("NIR non reconnu : recopie-le depuis la carte");
      }
    } catch {
      setStep("manual");
      setBrowserOcrError("OCR automatique indisponible. Utilise le zoom NIR ci-dessous puis recopie le numéro.");
      toast.error("OCR navigateur impossible, complète manuellement");
    } finally {
      setBrowserOcrProgress(null);
    }
  };

  useEffect(() => {
    if (!mobileCapture || step === "done") return;

    const interval = window.setInterval(async () => {
      try {
        const status = await soinsApi.getMobileCaptureStatus(mobileCapture.token);
        if (status.status === "done" && status.result) {
          setOcr(status.result);
          setPhoto(status.photo);
          setBrowserOcrError(null);
          setMobileCapture(null);
          toast.success("Photo téléphone reçue dans BioLens");
          if (status.result.nir_valide && status.result.nir) {
            setManual((current) => ({
              ...current,
              nir: status.result?.nir_valide && status.result.nir ? status.result.nir : current.nir,
            }));
            setStep("review");
          } else if (status.photo) {
            await runBrowserOcr(status.photo);
          } else {
            setStep("manual");
          }
        }
      } catch {
        setMobileCapture(null);
      }
    }, 2000);

    return () => window.clearInterval(interval);
  }, [mobileCapture, step]);

  const captureBlob = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return null;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    setPhoto(dataUrl);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  };

  const captureAndScan = async () => {
    if (working) return;
    setWorking(true);
    try {
      const blob = await captureBlob();
      if (!blob) throw new Error("capture");
      const result = await soinsApi.scanCarteVitale(blob);
      setOcr(result);
      if (result.nir_valide && result.nir) {
        setManual((current) => ({
          ...current,
          nir: result.nir_valide && result.nir ? result.nir : current.nir,
        }));
        setStep("review");
      } else {
        const dataUrl = await new Promise<string | null>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        });
        if (dataUrl) await runBrowserOcr(dataUrl);
        else setStep("manual");
      }
      if (!result.nir_valide) toast.warning("NIR non validé, vérifie ou saisis manuellement");
    } catch {
      toast.error("Scan impossible, passe en saisie manuelle");
      setStep("manual");
    } finally {
      setWorking(false);
    }
  };

  const createAndCertify = async () => {
    const nir = normalizeNir(manual.nir);
    if (!validateNir(nir)) {
      toast.error("NIR invalide : vérifie les 13 chiffres et la clé");
      return;
    }
    if (!manual.nom.trim() || !manual.prenom.trim()) {
      toast.error("Nom et prénom sont nécessaires pour INSi");
      return;
    }

    setWorking(true);
    try {
      const token = localStorage.getItem("biolens_token");
      if (!token) {
        toast.error("Connecte d'abord l'e-CPS mock");
        return;
      }

      const result = await soinsApi.runFacturationWorkflowLocal({
        nom: manual.nom.trim().toUpperCase(),
        prenom: manual.prenom.trim(),
        nir,
        lieu_soin: scannedLieu,
        date_soin: todayIso(),
        patient_id: selectedPatientId ?? undefined,
      }, token);
      setCreatedPatientId(result.patient.id);
      setCreatedSoin(result.soin);
      setStep("done");
      onWorkflowDone();
      toast.success("Patient, droits, soin POD et FSE préparés en local");
    } catch {
      toast.error("Workflow local impossible");
    } finally {
      setWorking(false);
    }
  };

  const createPodSoinForScannedPatient = async () => {
    if (!createdPatientId) {
      toast.error("Aucun patient scanné prêt");
      return;
    }

    setWorking(true);
    try {
      const amount = scannedLieu === "domicile" ? 32.5 : 30;
      const soin = await soinsApi.createSoin(todayIso(), {
        patient_id: createdPatientId,
        code_acte: "SP",
        statut: "todo",
        certif: true,
        paye: false,
        mode_paiement: null,
        montant: amount,
        montant_total: amount,
        montant_patient: amount,
        quantite: 1,
        tiers_payant_am: false,
        tiers_payant_mutuelle: false,
        note: "Créé depuis scan carte vitale - FSE à préparer",
        heure: "",
        periode: "",
      });
      await soinsApi.genererFse(soin.id);
      setCreatedSoin({ ...soin, fse_generee: true });
      toast.success(`Soin POD ${scannedLieu} créé et FSE préparée`);
    } catch {
      toast.error("Impossible de créer le soin POD facturable");
    } finally {
      setWorking(false);
    }
  };

  const retryPhoto = () => {
    setOcr(null);
    setPhoto(null);
    setMobileCapture(null);
    setBrowserOcrError(null);
    setBrowserOcrProgress(null);
    setNirZoom(null);
    setCreatedPatientId(null);
    setCreatedSoin(null);
    setExistingPatient(null);
    setSelectedPatientId(null);
    setForceNewPatient(false);
    setManual({ nir: "", nom: "", prenom: "" });
    setStep("camera");
  };

  const startMobileCapture = async () => {
    setWorking(true);
    try {
      const session = await soinsApi.createMobileCapture();
      setMobileCapture(session);
      toast.success("QR téléphone prêt");
    } catch {
      toast.error("Impossible de préparer la prise de photo téléphone");
    } finally {
      setWorking(false);
    }
  };

  const updateManual = (updates: Partial<typeof manual>) => {
    setManual((current) => ({ ...current, ...updates }));
    setSelectedPatientId(null);
    setForceNewPatient(false);
  };

  const associateFoundPatient = () => {
    if (!foundPatient) return;
    setSelectedPatientId(foundPatient.id);
    setForceNewPatient(false);
    setScannedLieu(existingPatient?.suggested_lieu === "domicile" ? "domicile" : "cabinet");
    setManual((current) => ({
      nir: current.nir || foundPatient.nir || "",
      nom: foundPatient.nom || current.nom,
      prenom: foundPatient.prenom || current.prenom,
    }));
    toast.success(`Dossier ${foundPatient.nom} associé`);
  };

  const createSeparatePatient = () => {
    setSelectedPatientId(null);
    setForceNewPatient(true);
    toast.info("BioLens créera un nouveau dossier patient");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Scanner carte vitale</DialogTitle>
          <DialogDescription>OCR local, validation NIR, certification INSi sandbox puis droits ADRi sandbox.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="overflow-hidden rounded-lg border bg-black">
            {step === "camera" ? (
              <div className="relative aspect-video">
                <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
                <div className="absolute inset-[18%] rounded-xl border-2 border-emerald-300 shadow-[0_0_0_999px_rgba(0,0,0,0.35)]" />
                <div className="absolute bottom-4 left-4 rounded-md bg-black/70 px-3 py-2 text-sm font-medium text-white">
                  Place la carte dans le cadre, puis clique sur Capturer
                </div>
              </div>
            ) : photo ? (
              <img src={photo} alt="Carte vitale capturée" className="aspect-video w-full object-cover" />
            ) : (
              <div className="flex aspect-video items-center justify-center text-sm text-white">Aucune photo</div>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          <div className="flex flex-col gap-3">
            <div className="rounded-lg border p-3">
              <div className="text-xs font-semibold uppercase text-muted-foreground">Parcours</div>
              <div className="mt-3 space-y-2 text-sm">
                {["Photo carte", "OCR NIR", "Validation clé", "INSi", "ADRi"].map((label, index) => (
                  <div key={label} className="flex items-center gap-2">
                    <CheckCircle2
                      className={`h-4 w-4 ${
                        step === "done" ||
                        (index === 0 && photo) ||
                        (index === 1 && ocr?.texte_brut) ||
                        (index === 2 && validateNir(manual.nir))
                          ? "text-emerald-600"
                          : "text-muted-foreground"
                      }`}
                    />
                    {label}
                  </div>
                ))}
              </div>
            </div>

            {(step === "review" || step === "manual" || step === "done") && (
              <div className="space-y-3 rounded-lg border p-3">
                <div>
                  <label className="text-xs font-semibold uppercase text-muted-foreground">NIR</label>
                  <input
                    value={manual.nir}
                    onChange={(event) => updateManual({ nir: formatNirForInput(event.target.value) })}
                    className="mt-1 h-10 w-full rounded-md border px-3 text-sm"
                    placeholder="Ex : 1 03 03 59 329 135 87"
                  />
                  <div className={`mt-1 text-xs ${validateNir(manual.nir) ? "text-emerald-700" : "text-amber-700"}`}>
                    {validateNir(manual.nir) ? "NIR mathématiquement valide" : "NIR à vérifier"}
                  </div>
                </div>
                {nirZoom && !validateNir(manual.nir) && (
                  <div className="rounded-md border border-slate-200 bg-white p-2">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase text-muted-foreground">Zoom NIR</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => photo && runBrowserOcr(photo)}
                        disabled={Boolean(browserOcrProgress)}
                      >
                        {browserOcrProgress ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : null}
                        Relancer OCR
                      </Button>
                    </div>
                    <img src={nirZoom} alt="Zone du NIR agrandie" className="max-h-28 w-full rounded border object-contain" />
                    <div className="mt-2 text-xs text-muted-foreground">
                      Recopie uniquement la ligne de chiffres visible ici. BioLens valide la clé automatiquement.
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold uppercase text-muted-foreground">Nom</label>
                    <input
                      value={manual.nom}
                      onChange={(event) => updateManual({ nom: event.target.value })}
                      className="mt-1 h-10 w-full rounded-md border px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold uppercase text-muted-foreground">Prénom</label>
                    <input
                      value={manual.prenom}
                      onChange={(event) => updateManual({ prenom: event.target.value })}
                      className="mt-1 h-10 w-full rounded-md border px-3 text-sm"
                    />
                  </div>
                </div>
                {existingPatient?.found && existingPatient.patient && (
                  <div
                    className={`rounded-md border p-3 text-sm ${
                      selectedPatientId === existingPatient.patient.id
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-blue-200 bg-blue-50 text-blue-900"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      <UserCheck className="h-4 w-4" />
                      {selectedPatientId === existingPatient.patient.id ? "Dossier associé" : "Dossier patient retrouvé"}
                    </div>
                    <div className="mt-1">
                      {existingPatient.patient.nom} {existingPatient.patient.prenom} · {existingPatient.patient.lieu}
                      {existingPatient.reason === "nir" ? " · NIR identique" : ` · similarité ${Math.round(existingPatient.score * 100)}%`}
                    </div>
                    {existingPatient.historique.length > 0 && (
                      <div className="mt-2 space-y-1 text-xs text-emerald-800">
                        {existingPatient.historique.slice(0, 2).map((item, index) => (
                          <div key={`${item.date}-${index}`}>
                            Dernier passage {formatDate(item.date)} · {item.lieu} · {formatEuro(item.montant)} · {item.mode_paiement ?? "non payé"}
                          </div>
                        ))}
                      </div>
                    )}
                    {selectedPatientId !== existingPatient.patient.id && !forceNewPatient && (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <Button type="button" size="sm" onClick={associateFoundPatient}>
                          Associer ce dossier
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={createSeparatePatient}>
                          Nouveau patient
                        </Button>
                      </div>
                    )}
                  </div>
                )}
                {forceNewPatient && (
                  <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    Nouveau dossier sélectionné. BioLens ne modifiera pas le dossier retrouvé.
                  </div>
                )}
                <div>
                  <label className="text-xs font-semibold uppercase text-muted-foreground">Soin POD à créer</label>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    {(["cabinet", "domicile"] as const).map((lieu) => (
                      <button
                        key={lieu}
                        type="button"
                        onClick={() => setScannedLieu(lieu)}
                        disabled={step === "done" || working}
                        className={`h-10 rounded-md border px-3 text-sm font-semibold ${
                          scannedLieu === lieu ? "border-primary bg-primary/10 text-primary" : "bg-white text-slate-700"
                        }`}
                      >
                        {lieu === "cabinet" ? "Cabinet · 30 €" : "Domicile · 32,50 €"}
                      </button>
                    ))}
                  </div>
                </div>
                {ocr?.message && <div className="text-xs text-amber-700">{ocr.message}</div>}
                {browserOcrError && <div className="text-xs text-amber-700">{browserOcrError}</div>}
                {browserOcrProgress && (
                  <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
                    {browserOcrProgress}
                  </div>
                )}
                {!canCertify && step !== "done" && (
                  <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    Complète le NIR valide, le nom et le prénom avant INSi/ADRi. Si l'OCR local échoue, recopie les infos visibles sur la carte.
                  </div>
                )}
                {mustChoosePatient && (
                  <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
                    Choisis d'abord si tu associes ce scan au dossier retrouvé ou si tu crées un nouveau patient.
                  </div>
                )}
              </div>
            )}

            {step === "done" && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                <div className="flex items-center gap-2 font-semibold">
                  <UserCheck className="h-4 w-4" />
                  Patient prêt pour FSE
                </div>
                <div className="mt-1">Patient #{createdPatientId}, identité certifiée et droits récupérés.</div>
                {createdSoin ? (
                  <div className="mt-3 rounded-md border border-emerald-200 bg-white/70 px-3 py-2">
                    Soin #{createdSoin.id} créé pour aujourd'hui · FSE générée · prêt à transmettre.
                  </div>
                ) : (
                  <Button className="mt-3 w-full" onClick={createPodSoinForScannedPatient} disabled={working}>
                    {working ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ReceiptText className="mr-2 h-4 w-4" />}
                    Créer le soin POD du jour
                  </Button>
                )}
              </div>
            )}

            {mobileCapture && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
                <div className="font-semibold">Photo depuis ton téléphone</div>
                <img src={mobileCapture.qr_code} alt="QR code photo mobile" className="mx-auto mt-3 h-44 w-44 rounded-md border bg-white p-2" />
                <a className="mt-3 block break-all text-xs underline" href={mobileCapture.url} target="_blank" rel="noreferrer">
                  {mobileCapture.url}
                </a>
                <div className="mt-2 text-xs">Scanne ce QR avec ton téléphone, prends la photo, puis reviens ici.</div>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button onClick={captureAndScan} disabled={working || step !== "camera"}>
                {working ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
                Capturer
              </Button>
              <Button variant="outline" onClick={startMobileCapture} disabled={working || step === "done"}>
                <QrCode className="mr-2 h-4 w-4" />
                Photo téléphone
              </Button>
              <Button variant="outline" onClick={retryPhoto} disabled={working}>
                Nouvelle photo
              </Button>
              <Button onClick={createAndCertify} disabled={working || step === "camera" || step === "done" || !canCertify || mustChoosePatient}>
                {working ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
                Certifier INSi + ADRi
              </Button>
              <Button variant="ghost" onClick={() => setStep("manual")} disabled={working || step === "done"}>
                Saisie manuelle
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
