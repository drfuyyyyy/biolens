import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useParams } from "react-router-dom";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  FolderOpen,
  History,
  Home,
  LayoutList,
  Mail,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Printer,
  Save,
  Sparkles,
  Stethoscope,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";

import AppHeader from "@/components/AppHeader";
import { PrescriptionScanButton } from "@/components/patient/PrescriptionScanButton";
import { soinsApi, type PatientHistoryItem, type PatientSoin, type SessionSummary, type Soin, type SoinUpdate } from "@/lib/api";
import { localPatients } from "@/lib/localDb";
import { PanelSoinClinique } from "@/components/patient/PanelSoinClinique";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/StatusChip";
import { SwipeCard } from "@/components/ui/SwipeCard";
import { useCountUp } from "@/hooks/useCountUp";

type Lieu = "cabinet" | "domicile";
type Statut = Soin["statut"];
type ChipStatus = "fait" | "afaire" | "absent" | "annule";
type ModePaiement = NonNullable<Soin["mode_paiement"]>;
type ActeSoin = PatientSoin["acte"];
type FiltreJournee = "tous" | "todo" | "impayes" | "absents";

const STATUTS: { value: Statut; label: string }[] = [
  { value: "todo", label: "A faire" },
  { value: "fait", label: "Fait" },
  { value: "absent", label: "Absent" },
  { value: "annule", label: "Annule" },
];

const MODES: { value: ModePaiement; label: string }[] = [
  { value: "esp", label: "Esp" },
  { value: "cb", label: "CB" },
  { value: "chq", label: "Chq" },
  { value: "vir", label: "Vir" },
  { value: "teletransmission", label: "Télétrans." },
];

const modePaiementLabel = (mode: Soin["mode_paiement"]) => {
  if (mode === "teletransmission") return "Télétrans.";
  return mode?.toUpperCase() || null;
};

const ACTES: { value: ActeSoin; label: string }[] = [
  { value: "soin", label: "Soin" },
  { value: "pod", label: "POD" },
  { value: "siad", label: "SIAD" },
  { value: "semelle", label: "Semelle" },
  { value: "avsemelle", label: "Av. semelle" },
  { value: "examen_postural", label: "Examen postural" },
];

const TARIFS: Record<ActeSoin, Partial<Record<Lieu, number[]>> & { all?: number[] }> = {
  soin: { cabinet: [33, 34], domicile: [37, 40] },
  pod: { cabinet: [30], domicile: [32.5] },
  siad: { domicile: [35] },
  semelle: { all: [100] },
  avsemelle: { all: [] },
  examen_postural: { all: [25] },
};

const inputClass =
  "h-9 rounded-md border border-input bg-background px-3 text-sm outline-none transition-colors focus:border-primary";

const emptyPatient = {
  nom: "",
  prenom: "",
  tel: "",
  adresse: "",
  code_acces: "",
  ville: "",
  lieu: "cabinet" as Lieu,
  acte: "soin" as ActeSoin,
  diabetique: false,
  is_confrere: false,
  prescripteur: null as "certif" | "lib" | null,
};

const addDays = (isoDate: string, amount: number) => {
  const date = new Date(`${isoDate}T12:00:00`);
  date.setDate(date.getDate() + amount);
  return date.toISOString().slice(0, 10);
};

const toIso = (d: Date) => {
  const c = new Date(d); c.setHours(12, 0, 0, 0);
  return c.toISOString().slice(0, 10);
};

function MiniCal({ currentDate, onSelect, onClose, anchorRect }: {
  currentDate: string;
  onSelect: (iso: string) => void;
  onClose: () => void;
  anchorRect: DOMRect;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [month, setMonth] = useState(() => {
    const d = new Date(`${currentDate}T12:00:00`);
    return new Date(d.getFullYear(), d.getMonth(), 1, 12);
  });
  const [sessionDates, setSessionDates] = useState<Set<string>>(new Set());

  useEffect(() => {
    soinsApi.listSessions().then((sessions: SessionSummary[]) => {
      setSessionDates(new Set(
        sessions.filter(s => s.nb_soins > 0 || s.cloturee).map(s => s.date)
      ));
    }).catch(() => {});
  }, []);

  const today = new Date().toISOString().slice(0, 10);

  // Fermer sur clic extérieur ou Echap
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", handler); document.removeEventListener("keydown", key); };
  }, [onClose]);

  // Grille du mois (lundi en premier)
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1, 12);
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0, 12);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const cells: { iso: string; inMonth: boolean }[] = [];
  for (let i = startOffset; i > 0; i--) {
    const d = new Date(firstDay); d.setDate(firstDay.getDate() - i);
    cells.push({ iso: toIso(d), inMonth: false });
  }
  for (let d = 1; d <= lastDay.getDate(); d++) {
    cells.push({ iso: toIso(new Date(month.getFullYear(), month.getMonth(), d, 12)), inMonth: true });
  }
  while (cells.length % 7) {
    const last = new Date(`${cells[cells.length - 1].iso}T12:00:00`);
    last.setDate(last.getDate() + 1);
    cells.push({ iso: toIso(last), inMonth: false });
  }

  const monthLabel = month.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  const top = anchorRect.bottom + 8;
  const right = window.innerWidth - anchorRect.right;

  return (
    <div ref={ref} style={{
      position: "fixed", top, right, zIndex: 9999,
      background: "#fff", borderRadius: 14, padding: "14px 12px",
      border: "1.5px solid hsl(240 6% 88%)",
      boxShadow: "0 8px 32px rgba(15,23,42,0.14)",
      width: 256, fontFamily: "'Inter', sans-serif",
    }}>
      {/* Navigation mois */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <button onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() - 1, 1, 12))}
          style={{ border: "none", background: "hsl(240 5% 95%)", borderRadius: 7, width: 26, height: 26, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "hsl(240 5% 40%)" }}>
          <ChevronLeft size={14} />
        </button>
        <span style={{ fontSize: 12, fontWeight: 700, color: "hsl(240 5% 14%)", textTransform: "capitalize" }}>{monthLabel}</span>
        <button onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() + 1, 1, 12))}
          style={{ border: "none", background: "hsl(240 5% 95%)", borderRadius: 7, width: 26, height: 26, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "hsl(240 5% 40%)" }}>
          <ChevronRight size={14} />
        </button>
      </div>

      {/* Jours de la semaine */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", marginBottom: 4 }}>
        {["L","M","M","J","V","S","D"].map((d, i) => (
          <div key={i} style={{ textAlign: "center", fontSize: 10, fontWeight: 700, color: "hsl(240 5% 52%)", padding: "2px 0" }}>{d}</div>
        ))}
      </div>

      {/* Cellules */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 2 }}>
        {cells.map(({ iso, inMonth }) => {
          const isToday = iso === today;
          const isCurrent = iso === currentDate;
          const hasSession = sessionDates.has(iso);
          return (
            <button key={iso} onClick={() => { onSelect(iso); onClose(); }} style={{
              border: "none", borderRadius: 7, padding: "4px 0 5px",
              fontSize: 12, fontWeight: isCurrent ? 700 : 500, cursor: "pointer",
              background: isCurrent ? "hsl(245 58% 51%)" : isToday ? "hsl(245 58% 51% / 0.1)" : "transparent",
              color: isCurrent ? "#fff" : isToday ? "hsl(245 58% 40%)" : inMonth ? "hsl(240 5% 14%)" : "hsl(240 5% 72%)",
              outline: isToday && !isCurrent ? "2px solid hsl(245 58% 51% / 0.35)" : "none",
              display: "flex", flexDirection: "column", alignItems: "center", gap: 2,
            }}>
              {new Date(`${iso}T12:00:00`).getDate()}
              <span style={{
                width: 4, height: 4, borderRadius: "50%",
                background: hasSession
                  ? (isCurrent ? "rgba(255,255,255,0.8)" : "hsl(245 58% 51%)")
                  : "transparent",
                flexShrink: 0,
              }} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

const formatLongDate = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00`).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

const getDefaultVilleForDate = (isoDate: string) => {
  const day = new Date(`${isoDate}T12:00:00`).getDay();
  if (day === 4) return "Courchelettes";
  if (day === 5) return "Libercourt";
  return "";
};

const getPlanningInfo = (isoDate: string) => {
  const day = new Date(`${isoDate}T12:00:00`).getDay();
  if (day === 4) return { label: "Jeudi habituel", ville: "Courchelettes", exceptional: false };
  if (day === 5) return { label: "Vendredi habituel", ville: "Libercourt", exceptional: false };
  return { label: "Remplacement / rattrapage", ville: "Lieu libre", exceptional: true };
};

const createPatientTemplate = (isoDate: string) => ({
  ...emptyPatient,
  ville: getDefaultVilleForDate(isoDate),
});

const getActeLabel = (acte: ActeSoin) => ACTES.find((item) => item.value === acte)?.label ?? acte;

const getTarifs = (acte: ActeSoin, lieu: Lieu) => {
  const tarifs = TARIFS[acte];
  return tarifs[lieu] ?? tarifs.all ?? [];
};

const getDefaultMontant = (patient: PatientSoin) => getTarifs(patient.acte, patient.lieu)[0] ?? 0;
const getDefaultMontantFromForm = (form: typeof emptyPatient) => getTarifs(form.acte, form.lieu)[0] ?? 0;

const formatEuro = (value: number) => `${value.toString().replace(".", ",")} €`;

const getSoinVisualState = (soin: Soin) => {
  if (soin.statut === "fait" && soin.paye) {
    return {
      label: soin.mode_paiement ? `Payé ${modePaiementLabel(soin.mode_paiement)}` : "Payé",
      pill: "border-emerald-200 bg-emerald-50 text-emerald-700",
      accent: "border-l-emerald-500 bg-emerald-50/25",
    };
  }
  if (soin.statut === "fait") {
    return {
      label: "Impayé",
      pill: "border-amber-200 bg-amber-50 text-amber-700",
      accent: "border-l-amber-500 bg-amber-50/25",
    };
  }
  if (soin.statut === "absent") {
    return {
      label: "Absent",
      pill: "border-orange-200 bg-orange-50 text-orange-700",
      accent: "border-l-orange-500 bg-orange-50/25",
    };
  }
  if (soin.statut === "annule") {
    return {
      label: "Annulé",
      pill: "border-rose-200 bg-rose-50 text-rose-700",
      accent: "border-l-rose-500 bg-rose-50/25",
    };
  }
  return {
    label: "A faire",
    pill: "border-slate-200 bg-slate-50 text-slate-600",
    accent: "border-l-slate-300 bg-background",
  };
};

const getRetrocessionBase = (soin: Soin) => {
  if (soin.patient.acte === "pod") return 30;
  if (soin.patient.acte !== "soin") return 0;
  if (soin.montant === 37) return 33;
  if (soin.montant === 40) return 34;
  if (soin.montant === 33 || soin.montant === 34) return soin.montant;
  return 0;
};

const getRetrocession = (soin: Soin) => getRetrocessionBase(soin) * 0.3;
const getDeplacementConserve = (soin: Soin) => {
  if (soin.patient.lieu !== "domicile") return 0;
  if (soin.patient.acte !== "soin" && soin.patient.acte !== "pod") return 0;
  return Math.max(0, soin.montant - getRetrocessionBase(soin));
};

const EMPTY_MODE_TOTALS: Record<ModePaiement, number> = {
  esp: 0,
  cb: 0,
  chq: 0,
  vir: 0,
  teletransmission: 0,
};

function findLocalPatientId(nom: string, prenom: string): string | undefined {
  return localPatients.list().find(
    (p) =>
      p.last_name.toLowerCase() === nom.toLowerCase() &&
      p.first_name.toLowerCase() === (prenom || "").toLowerCase()
  )?.id;
}

const JourneePage = () => {
  const navigate = useNavigate();
  const params = useParams();
  const { user } = useAuth();
  const date = params.date ?? new Date().toISOString().slice(0, 10);
  const planningInfo = useMemo(() => getPlanningInfo(date), [date]);

  const [loading, setLoading] = useState(true);
  const [patients, setPatients] = useState<PatientSoin[]>([]);
  const [soins, setSoins] = useState<Soin[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [patientForm, setPatientForm] = useState(() => createPatientTemplate(date));
  const [quickMontant, setQuickMontant] = useState(() => getDefaultMontantFromForm(createPatientTemplate(date)));
  const [showSugg, setShowSugg] = useState(false);
  // Suggestions de patients déjà créés, pendant la saisie nom/prénom (anti-doublon).
  const creationSuggestions = useMemo(() => {
    const q = `${patientForm.nom} ${patientForm.prenom}`.trim().toLowerCase();
    if (q.length < 2) return [];
    return patients
      .filter((p) => p.actif !== false && `${p.nom} ${p.prenom || ""}`.toLowerCase().includes(q))
      .slice(0, 6);
  }, [patients, patientForm.nom, patientForm.prenom]);
  const [savingIds, setSavingIds] = useState<Set<number>>(new Set());
  const [filtreJournee, setFiltreJournee] = useState<FiltreJournee>("tous");
  const [modeFinJournee, setModeFinJournee] = useState(false);
  const [compactView, setCompactView] = useState(false);
  const [journeeCloturee, setJourneeCloturee] = useState(false);
  const [showPatientSuggestions, setShowPatientSuggestions] = useState(false);
  const [patientSearch, setPatientSearch] = useState("");

  const [preparingSession, setPreparingSession] = useState(false);
  const [historyPatientId, setHistoryPatientId] = useState<number | null>(null);
  const [historyItems, setHistoryItems] = useState<PatientHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [editingPatientId, setEditingPatientId] = useState<number | null>(null);
  const [openOptionsId, setOpenOptionsId] = useState<number | null>(null);
  const [smsSoin, setSmsSoin] = useState<Soin | null>(null);
  const [carnet, setCarnet] = useState<{ localId: string; nom: string; prenom: string } | null>(null);
  // Position d'ancrage des fenêtres (historique / carnet) : près du bouton cliqué.
  const [winAnchor, setWinAnchor] = useState<{ top: number; left: number } | null>(null);
  const [smsMessage, setSmsMessage] = useState("");
  const [smsSending, setSmsSending] = useState(false);
  const [showMiniCal, setShowMiniCal] = useState(false);
  const [miniCalRect, setMiniCalRect] = useState<DOMRect | null>(null);
  const [showGlobalSms, setShowGlobalSms] = useState(false);
  const [globalSmsMessage, setGlobalSmsMessage] = useState("");
  const [globalSmsCustomNumbers, setGlobalSmsCustomNumbers] = useState("");
  const [globalSmsSending, setGlobalSmsSending] = useState(false);
  const [editPatientForm, setEditPatientForm] = useState({
    nom: "",
    prenom: "",
    tel: "",
    ville: "",
    lieu: "cabinet" as Lieu,
    acte: "soin" as ActeSoin,
  });

  const stats = useMemo(() => {
    return soins.reduce(
      (acc, soin) => {
        if (soin.statut === "fait") {
          acc.faits += 1;
          if (soin.paye) acc.encaisse += soin.montant;
          else acc.impaye += soin.montant;
        }
        if (soin.statut === "absent") acc.absents += 1;
        if (soin.statut === "annule") acc.annules += 1;
        return acc;
      },
      { encaisse: 0, impaye: 0, faits: 0, absents: 0, annules: 0 },
    );
  }, [soins]);
  const displayedEncaisse = useCountUp(stats.encaisse, { duration: 800, decimals: 2 });
  const displayedImpaye = useCountUp(stats.impaye, { duration: 800, decimals: 2, delay: 80 });

  const recap = useMemo(() => {
    const parMode = { ...EMPTY_MODE_TOTALS };
    const faits = soins.filter((soin) => soin.statut === "fait");
    const impayes = faits.filter((soin) => !soin.paye);
    const sansMode = faits.filter((soin) => soin.paye && !soin.mode_paiement);
    const todo = soins.filter((soin) => soin.statut === "todo");
    const certifs = soins.filter((soin) => soin.certif);
    const villeManquante = soins.filter((soin) => !soin.patient.ville.trim());
    const retrocession = faits.reduce((sum, soin) => sum + getRetrocession(soin), 0);
    const baseRetrocession = faits.reduce((sum, soin) => sum + getRetrocessionBase(soin), 0);
    const deplacementConserve = faits.reduce((sum, soin) => sum + getDeplacementConserve(soin), 0);
    const villeSession = planningInfo.ville.toLowerCase();
    const retrocessionParSite = faits.reduce(
      (acc, soin) => {
        const r = getRetrocession(soin);
        if (villeSession.includes("courchelettes")) {
          acc.courchelettes += r;
        } else if (villeSession.includes("libercourt")) {
          acc.libercourt += r;
        } else {
          acc.autre += r;
        }
        return acc;
      },
      { courchelettes: 0, libercourt: 0, autre: 0 },
    );

    faits.forEach((soin) => {
      if (soin.paye && soin.mode_paiement) {
        parMode[soin.mode_paiement] += soin.montant;
      }
    });

    const retrocessionLignes = faits
      .filter((soin) => getRetrocessionBase(soin) > 0)
      .map((soin) => {
        const base = getRetrocessionBase(soin);
        const retro = base * 0.3;
        const deplacement = getDeplacementConserve(soin);
        return {
          nom: soin.patient.nom,
          prenom: soin.patient.prenom || "",
          acte: soin.patient.acte,
          montant: soin.montant,
          base,
          retro,
          deplacement,
          domicile: soin.patient.lieu === "domicile",
        };
      });

    return {
      faits,
      impayes,
      sansMode,
      todo,
      certifs,
      villeManquante,
      parMode,
      totalAttendu: faits.reduce((sum, soin) => sum + soin.montant, 0),
      retrocession,
      baseRetrocession,
      deplacementConserve,
      retrocessionLignes,
      retrocessionParSite,
    };
  }, [soins, planningInfo]);

  const journeeClean = recap.todo.length === 0 && recap.sansMode.length === 0;
  const comptaClean = journeeClean && recap.villeManquante.length === 0;

  const patientsWithoutSoin = useMemo(() => {
    const used = new Set(soins.map((soin) => soin.patient_id));
    return patients.filter((patient) => !used.has(patient.id));
  }, [patients, soins]);

  const diabeticSoinsDuJour = useMemo(() => {
    return soins
      .filter((soin) => soin.patient.diabetique || soin.patient.acte === "pod")
      .sort((a, b) =>
        `${a.patient.nom} ${a.patient.prenom || ""}`
          .trim()
          .localeCompare(`${b.patient.nom} ${b.patient.prenom || ""}`.trim())
      );
  }, [soins]);

  const patientSuggestions = useMemo(() => {
    const query = patientSearch.trim().toLowerCase();
    const currentVille = patientForm.ville.toLowerCase();

    return patients
      .filter((patient) => {
        if (query.length === 0) return patient.ville.toLowerCase().includes(currentVille);
        return `${patient.nom} ${patient.prenom} ${patient.tel} ${patient.ville}`.toLowerCase().includes(query);
      })
      .sort((a, b) => {
        const aVille = a.ville.toLowerCase().includes(currentVille) ? 0 : 1;
        const bVille = b.ville.toLowerCase().includes(currentVille) ? 0 : 1;
        return aVille - bVille || a.nom.localeCompare(b.nom);
      })
      .slice(0, 8);
  }, [patientSearch, patientForm.ville, patients, soins]);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      setLoading(true);
      try {
        const sessionData = await soinsApi.getSession(date);
        const [patientsData, soinsData] = await Promise.all([
          soinsApi.listPatients(),
          soinsApi.listSoins(date),
        ]);
        if (!mounted) return;
        setPatients(patientsData);
        setSoins(soinsData);
        setSelectedPatientId("");
        setJourneeCloturee(sessionData.cloturee);
      } catch {
        toast.error("Impossible de charger la journée");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, [date]);

  useEffect(() => {
    setPatientForm((form) => {
      const defaultVille = getDefaultVilleForDate(date);
      const autoManaged = form.ville === "" || form.ville === "Courchelettes" || form.ville === "Libercourt";
      return autoManaged ? { ...form, ville: defaultVille } : form;
    });
  }, [date]);

  useEffect(() => {
    setQuickMontant(getDefaultMontantFromForm(patientForm));
  }, [patientForm.acte, patientForm.lieu]);

  // Mémorise la position du bouton cliqué pour y ancrer la fenêtre.
  const captureAnchor = (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setWinAnchor({ top: r.bottom + 8, left: r.left });
  };
  // Fenêtre ancrée près de l'interaction : grande, s'ouvre vers le haut si pas
  // assez de place en dessous, et reste entièrement dans l'écran.
  const winStyle = (width: number, maxH: number): React.CSSProperties => {
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    const w = Math.min(width, vw - 24);
    const a = winAnchor;
    const anchorTop = a ? a.top : 90;
    const left = Math.max(12, Math.min(a ? a.left : (vw - w) / 2, vw - w - 12));

    const spaceBelow = vh - anchorTop - 16;
    let top: number;
    let maxHeight: number;
    if (spaceBelow >= 340 || !a) {
      top = Math.max(12, anchorTop);
      maxHeight = Math.min(maxH, vh - top - 16);
    } else {
      // pas assez de place dessous → on ouvre au-dessus du bouton
      const buttonBottom = anchorTop - 8;
      maxHeight = Math.min(maxH, Math.max(buttonBottom - 24, 340));
      top = Math.max(12, buttonBottom - maxHeight - 8);
    }
    return { position: "fixed", top, left, width: w, maxHeight, zIndex: 50 };
  };

  // Échap ferme les fenêtres (carnet de soins, historique).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (carnet) setCarnet(null);
      if (historyPatientId !== null) { setHistoryPatientId(null); setHistoryItems([]); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [carnet, historyPatientId]);

  const updateSoin = async (soin: Soin, patch: SoinUpdate) => {
    const before = soins;
    const next = { ...soin, ...patch };
    setSoins((current) => current.map((item) => (item.id === soin.id ? next : item)));
    setSavingIds((current) => new Set(current).add(soin.id));

    try {
      const sensitiveFields = ["montant", "montant_total", "statut", "mode_paiement", "paye"] as const;
      const needsAuditReason =
        (soin.paye || soin.fse_transmise) &&
        sensitiveFields.some((field) => field in patch && String(patch[field] ?? "") !== String(soin[field] ?? ""));
      const apiPatch = needsAuditReason && !patch.motif_correction
        ? { ...patch, motif_correction: "correction_saisie_compta" }
        : patch;
      const saved = await soinsApi.updateSoin(soin.id, apiPatch);
      setSoins((current) => current.map((item) => (item.id === soin.id ? saved : item)));
    } catch {
      setSoins(before);
      toast.error("Modification non enregistrée");
    } finally {
      setSavingIds((current) => {
        const copy = new Set(current);
        copy.delete(soin.id);
        return copy;
      });
    }
  };

  const resetPatientFormAfterAdd = () => {
    const next = createPatientTemplate(date);
    setPatientForm(planningInfo.exceptional && patientForm.ville.trim() ? { ...next, ville: patientForm.ville.trim() } : next);
  };

  // Sync a soins patient to Supabase dossiers (silent — never blocks the soins workflow)
  const syncToSupabase = async (soinPatient: PatientSoin) => {
    if (!user) return;
    try {
      const lastName  = soinPatient.nom?.trim()    || "";
      const firstName = soinPatient.prenom?.trim() || "";
      if (!lastName) return;

      // Check if already exists (match by nom + prenom, case-insensitive)
      const { data: existing } = await supabase
        .from("patients")
        .select("id")
        .ilike("last_name",  lastName)
        .ilike("first_name", firstName)
        .limit(1);

      if (existing && existing.length > 0) return; // already has a dossier

      const notes = [
        soinPatient.tel     ? `Tél : ${soinPatient.tel}`         : "",
        soinPatient.adresse ? `Adresse : ${soinPatient.adresse}` : "",
        soinPatient.ville   ? `Ville : ${soinPatient.ville}`     : "",
      ].filter(Boolean).join("\n");

      await supabase.from("patients").insert({
        practitioner_id: user.id,
        first_name:      firstName,
        last_name:       lastName,
        gender:          "non_specifie",
        sport_activity:  "",
        medical_history: "",
        notes,
      });
    } catch {
      // Silent — soins workflow must never fail because of this
    }
  };

  const createPatientAndSoin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!patientForm.nom.trim()) {
      toast.error("Le nom est obligatoire");
      return;
    }

    try {
      const patient = await soinsApi.createPatient({ ...patientForm, nom: patientForm.nom.trim() });
      const soin = await soinsApi.createSoin(date, {
        patient_id: patient.id,
        statut: "todo",
        certif: false,
        paye: false,
        mode_paiement: null,
        montant: quickMontant,
        note: "",
        ordre: soins.length + 1,
        heure: "",
        periode: "",
      });

      setPatients((current) => [...current, patient].sort((a, b) => a.nom.localeCompare(b.nom)));
      setSoins((current) => [...current, soin].sort((a, b) => a.ordre - b.ordre));
      resetPatientFormAfterAdd();
      syncToSupabase(patient);
      toast.success("Passage ajouté");
    } catch {
      toast.error("Impossible d'ajouter le passage");
    }
  };

  const addSuggestedPatient = async (patient: PatientSoin) => {
    await addPatientToDay(patient, "Patient retrouvé et ajouté");
    setPatientSearch("");
    setShowPatientSuggestions(false);
  };

  const addPatientToDay = async (patient: PatientSoin, successMessage = "Patient ajouté à la journée") => {
    if (soins.some((soin) => soin.patient_id === patient.id)) {
      toast.info("Ce patient est déjà dans la journée");
      setShowPatientSuggestions(false);
      return;
    }

    try {
      let patientForSoin = patient;
      const replacementVille = planningInfo.exceptional ? patientForm.ville.trim() : "";
      if (replacementVille && patient.ville !== replacementVille) {
        patientForSoin = await soinsApi.updatePatient(patient.id, { ville: replacementVille });
        setPatients((current) => current.map((item) => (item.id === patientForSoin.id ? patientForSoin : item)));
      }

      const soin = await soinsApi.createSoin(date, {
        patient_id: patientForSoin.id,
        statut: "todo",
        certif: false,
        paye: false,
        mode_paiement: null,
        montant: getDefaultMontant(patientForSoin),
        note: "",
        ordre: soins.length + 1,
        heure: "",
        periode: "",
      });
      setSoins((current) => [...current, soin].sort((a, b) => a.ordre - b.ordre));
      resetPatientFormAfterAdd();
      syncToSupabase(patientForSoin);
      toast.success(successMessage);
    } catch {
      toast.error("Impossible d'ajouter ce patient");
    }
  };

  const addExistingPatient = async () => {
    const patientId = Number(selectedPatientId);
    if (!patientId) {
      toast.error("Choisis un patient à ajouter");
      return;
    }

    try {
      const patient = patients.find((item) => item.id === patientId);
      if (!patient) throw new Error("patient");
      await addPatientToDay(patient);
      setSelectedPatientId("");
    } catch {
      toast.error("Impossible d'ajouter le soin");
    }
  };

  const prepareCurrentSession = async () => {
    const ville = planningInfo.ville === "Lieu libre" ? patientForm.ville.trim() : planningInfo.ville;
    if (!ville) {
      toast.error("Renseigne une ville pour préparer cette journée");
      return;
    }
    // Met à jour la ville sur les patients déjà présents — sans ajouter d'anciens patients
    await applyReplacementVille(ville);
  };

  const applyReplacementVille = async (ville: string) => {
    const cleanVille = ville.trim();
    if (!cleanVille) {
      toast.error("Choisis Libercourt ou Courchelettes pour le remplacement");
      return;
    }

    setPatientForm((form) => ({ ...form, ville: cleanVille }));
    if (soins.length === 0) {
      toast.success(`Remplacement défini à ${cleanVille}`);
      return;
    }

    setPreparingSession(true);
    try {
      const patientIds = Array.from(new Set(soins.map((soin) => soin.patient_id)));
      const updatedPatients = await Promise.all(
        patientIds.map(async (patientId) => soinsApi.updatePatient(patientId, { ville: cleanVille })),
      );
      const byId = new Map(updatedPatients.map((patient) => [patient.id, patient]));
      setPatients((current) => current.map((patient) => byId.get(patient.id) ?? patient));
      setSoins((current) =>
        current.map((soin) => ({
          ...soin,
          patient: byId.get(soin.patient_id) ?? { ...soin.patient, ville: cleanVille },
        })),
      );
      toast.success(`Lieu du remplacement appliqué à ${cleanVille}`);
    } catch {
      toast.error("Impossible de changer le lieu du remplacement");
    } finally {
      setPreparingSession(false);
    }
  };

  const togglePatientHistory = async (patientId: number) => {
    if (historyPatientId === patientId) {
      setHistoryPatientId(null);
      setHistoryItems([]);
      return;
    }

    setHistoryPatientId(patientId);
    setHistoryLoading(true);
    try {
      const history = await soinsApi.getPatientHistory(patientId);
      setHistoryItems(history);
    } catch {
      toast.error("Impossible de charger l'historique patient");
      setHistoryPatientId(null);
      setHistoryItems([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const exportDayCsv = () => {
    window.open(soinsApi.getComptaCsvUrl(date, date), "_blank", "noopener,noreferrer");
  };

  const downloadTextFile = (content: string, filename: string, type = "text/plain;charset=utf-8") => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const exportRecapTxt = () => {
    downloadTextFile(buildRecapText(), `recap_soins_${date}.txt`);
  };

  const patientName = (soin: Soin) => `${soin.patient.nom} ${soin.patient.prenom || ""}`.trim();
  const buildSmsTemplate = (soin: Soin) => {
    const prenom = soin.patient.prenom || soin.patient.nom;
    if (soin.statut === "fait" && !soin.paye) {
      return `Bonjour ${prenom}, un reglement de ${formatEuro(soin.montant)} reste en attente pour votre seance de podologie. Merci de nous contacter.`;
    }
    return `Bonjour ${prenom}, rappel de votre rendez-vous de podologie le ${formatLongDate(date)}. Merci de nous prevenir en cas d'empechement.`;
  };

  const openSmsComposer = (soin: Soin) => {
    setSmsSoin(soin);
    setSmsMessage(buildSmsTemplate(soin));
  };

  const patientsSmsJour = useMemo(() => {
    const unique = new Map<number, Soin>();
    soins
      .filter((soin) => soin.statut !== "annule" && soin.statut !== "absent" && soin.patient.tel)
      .forEach((soin) => {
        if (!unique.has(soin.patient_id)) unique.set(soin.patient_id, soin);
      });
    return Array.from(unique.values()).sort((a, b) => patientName(a).localeCompare(patientName(b)));
  }, [soins]);

  const buildGlobalSmsTemplate = () => {
    const lieu = planningInfo.exceptional ? planningInfo.ville : `cabinet ${planningInfo.ville}`;
    return `Bonjour, rappel de votre rendez-vous de podologie le ${formatLongDate(date)} au ${lieu}. Merci de prevenir en cas d'empechement.`;
  };

  const openGlobalSmsComposer = () => {
    setGlobalSmsMessage(buildGlobalSmsTemplate());
    setShowGlobalSms(true);
  };

  const parseCustomSmsNumbers = () => {
    return globalSmsCustomNumbers
      .split(/[,;\n]+/)
      .map((phone) => phone.replace(/\s+/g, "").trim())
      .filter(Boolean);
  };

  const normalizeCustomSmsNumbersText = (value: string) => {
    return value
      .split(/[,;\n]+/)
      .map((phone) => phone.replace(/\s+/g, "").trim())
      .filter(Boolean)
      .map((phone) => {
        if (phone.startsWith("+33")) return `0${phone.slice(3)}`;
        if (phone.startsWith("0033")) return `0${phone.slice(4)}`;
        return phone;
      })
      .join("\n");
  };

  const copyGlobalSms = async () => {
    await navigator.clipboard.writeText(globalSmsMessage);
    toast.success("Message rappel copié");
  };

  const sendGlobalSmsToPatients = async () => {
    if (patientsSmsJour.length === 0) {
      toast.error("Aucun patient avec telephone sur cette journee");
      return;
    }
    setGlobalSmsSending(true);
    let success = 0;
    for (const soin of patientsSmsJour) {
      const prenom = soin.patient.prenom || soin.patient.nom;
      const message = globalSmsMessage.replace(/^Bonjour,/, `Bonjour ${prenom},`);
      try {
        await soinsApi.sendSms(soin.patient_id, message);
        success += 1;
      } catch {
        // Continue with the next patient; final toast summarizes successful sends.
      }
    }
    setGlobalSmsSending(false);
    toast.success(`${success}/${patientsSmsJour.length} SMS patients prepares`);
    if (success === patientsSmsJour.length) setShowGlobalSms(false);
  };

  const sendGlobalSmsToCustomNumbers = async () => {
    const normalizedText = normalizeCustomSmsNumbersText(globalSmsCustomNumbers);
    setGlobalSmsCustomNumbers(normalizedText);
    const customNumbers = normalizedText.split("\n").filter(Boolean);
    if (customNumbers.length === 0) {
      toast.error("Ajoute au moins un numero personnalise");
      return;
    }
    setGlobalSmsSending(true);
    try {
      const result = await soinsApi.sendCustomSms(customNumbers, globalSmsMessage);
      if (result.failed > 0) {
        const firstError = result.details.find((detail) => !detail.success)?.error;
        toast.error(
          `${result.success}/${result.total} envoyes. ${result.failed} echec(s).${
            firstError ? ` ${firstError.slice(0, 120)}` : ""
          }`,
        );
      } else {
        toast.success(`${result.success}/${result.total} SMS numeros personnalises prepares`);
      }
      if (result.failed === 0) setShowGlobalSms(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible d'envoyer aux numeros personnalises");
    } finally {
      setGlobalSmsSending(false);
    }
  };

  const sendSms = async () => {
    if (!smsSoin) return;
    setSmsSending(true);
    try {
      const result = await soinsApi.sendSms(smsSoin.patient_id, smsMessage);
      toast.success(result.dry_run ? "SMS pret en simulation" : "SMS envoye via Messages.app");
      setSmsSoin(null);
      setSmsMessage("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible d'envoyer le SMS");
    } finally {
      setSmsSending(false);
    }
  };

  const getPassageMoment = (soin: Soin) => {
    const periode = soin.periode === "matin" ? "Matin" : soin.periode === "apres_midi" ? "Apres-midi" : "";
    return [periode, soin.heure].filter(Boolean).join(" ");
  };
  const byPatientName = (a: Soin, b: Soin) => patientName(a).localeCompare(patientName(b));
  const sortedFaits = [...recap.faits].sort(byPatientName);
  const sortedImpayes = [...recap.impayes].sort(byPatientName);
  const sortedAbsents = soins.filter((soin) => soin.statut === "absent").sort(byPatientName);
  const sortedAnnules = soins.filter((soin) => soin.statut === "annule").sort(byPatientName);

  const buildRecapText = () => {
    const formatSoinLine = (soin: Soin) => {
        const mode = modePaiementLabel(soin.mode_paiement) ?? "sans mode";
      const moment = getPassageMoment(soin);
      const certif = soin.certif ? " · certif" : "";
      const note = soin.note ? ` · note: ${soin.note}` : "";
      return `- ${patientName(soin)} · ${soin.patient.ville || "ville non renseignee"} · ${soin.patient.lieu} · ${getActeLabel(
        soin.patient.acte,
      )} · ${formatEuro(soin.montant)} · ${mode}${certif}${moment ? ` · ${moment}` : ""}${note}`;
    };

    return [
      `RECAP SOINS - ${formatLongDate(date).toUpperCase()}`,
      `Lieu habituel: ${planningInfo.ville}`,
      `Statut: ${comptaClean ? "journee cloturable" : "a verifier"}`,
      "",
      "SYNTHESE",
      `- Total attendu: ${recap.totalAttendu.toFixed(2)} EUR`,
      `- Encaisse: ${stats.encaisse.toFixed(2)} EUR`,
      `- Impaye: ${stats.impaye.toFixed(2)} EUR`,
      `- Soins faits: ${recap.faits.length}`,
      `- Absents: ${sortedAbsents.length}`,
      `- Annules: ${sortedAnnules.length}`,
      `- Certificats: ${recap.certifs.length}`,
      "",
      "ENCAISSEMENTS PAR MODE",
      `- Especes: ${recap.parMode.esp.toFixed(2)} EUR`,
      `- CB: ${recap.parMode.cb.toFixed(2)} EUR`,
      `- Cheques: ${recap.parMode.chq.toFixed(2)} EUR`,
      `- Virements: ${recap.parMode.vir.toFixed(2)} EUR`,
      `- Teletransmission: ${recap.parMode.teletransmission.toFixed(2)} EUR`,
      "",
      "RETROCESSION",
      `- Base soumise: ${recap.baseRetrocession.toFixed(2)} EUR`,
      `- A reverser 30%: ${recap.retrocession.toFixed(2)} EUR`,
      `- Courchelettes: ${recap.retrocessionParSite.courchelettes.toFixed(2)} EUR`,
      `- Libercourt: ${recap.retrocessionParSite.libercourt.toFixed(2)} EUR`,
      `- Autres lieux: ${recap.retrocessionParSite.autre.toFixed(2)} EUR`,
      `- Deplacements conserves: ${recap.deplacementConserve.toFixed(2)} EUR`,
      "",
      "DETAIL DES SOINS FAITS",
      ...(sortedFaits.length ? sortedFaits.map(formatSoinLine) : ["- Aucun soin fait."]),
      "",
      "IMPAYES A SUIVRE",
      ...(sortedImpayes.length ? sortedImpayes.map(formatSoinLine) : ["- Aucun impaye."]),
      "",
      "ABSENTS / ANNULES",
      ...(sortedAbsents.length ? sortedAbsents.map((soin) => `- ${patientName(soin)} absent`) : []),
      ...(sortedAnnules.length ? sortedAnnules.map((soin) => `- ${patientName(soin)} annule`) : []),
      sortedAbsents.length === 0 && sortedAnnules.length === 0 ? "- Aucun." : "",
      "",
      "POINTS A VERIFIER",
      ...(recap.todo.length ? recap.todo.map((soin) => `- ${patientName(soin)}: statut encore à faire`) : []),
      ...(recap.sansMode.length ? recap.sansMode.map((soin) => `- ${patientName(soin)}: mode de paiement manquant`) : []),
      ...(recap.villeManquante.length ? recap.villeManquante.map((soin) => `- ${patientName(soin)}: ville manquante`) : []),
      recap.todo.length === 0 && recap.sansMode.length === 0 && recap.villeManquante.length === 0 ? "- Aucun." : "",
    ].join("\n");
  };

  const copyRecap = async () => {
    try {
      await navigator.clipboard.writeText(buildRecapText());
      toast.success("Récap copié");
    } catch {
      toast.error("Impossible de copier le récap");
    }
  };

  const mailRecap = () => {
    const subject = encodeURIComponent(`Recap soins ${date} - ${planningInfo.ville}`);
    const body = encodeURIComponent(buildRecapText());
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  const printRecap = () => {
    window.print();
  };

  const prepareVille = async (ville: string) => {
    await applyReplacementVille(ville);
  };

  const startEditPatient = (patient: PatientSoin) => {
    setEditingPatientId(patient.id);
    setEditPatientForm({
      nom: patient.nom,
      prenom: patient.prenom,
      tel: patient.tel,
      ville: patient.ville,
      lieu: patient.lieu,
      acte: patient.acte,
    });
  };

  const savePatientEdit = async (patientId: number) => {
    try {
      const updated = await soinsApi.updatePatient(patientId, editPatientForm);
      setPatients((current) => current.map((patient) => (patient.id === patientId ? updated : patient)));
      setSoins((current) =>
        current.map((soin) => (soin.patient_id === patientId ? { ...soin, patient: updated } : soin)),
      );
      setEditingPatientId(null);
      toast.success("Patient modifié");
    } catch {
      toast.error("Impossible de modifier le patient");
    }
  };

  const deletePassage = async (soinId: number) => {
    if (!confirm("Supprimer ce passage de la journee ?")) return;
    try {
      await soinsApi.deleteSoin(soinId);
      setSoins((current) => current.filter((soin) => soin.id !== soinId));
      toast.success("Passage supprimé");
    } catch {
      toast.error("Impossible de supprimer le passage");
    }
  };

  const resetJournee = async () => {
    if (!confirm("Reinitialiser cette journee ? Tous les passages de cette date seront supprimes, mais les dossiers patients restent conserves.")) {
      return;
    }

    setPreparingSession(true);
    try {
      const session = await soinsApi.resetSession(date);
      setSoins([]);
      setSelectedPatientId("");
      setJourneeCloturee(session.cloturee);
      setModeFinJournee(false);
      toast.success("Journée réinitialisée");
    } catch {
      toast.error("Impossible de réinitialiser la journée");
    } finally {
      setPreparingSession(false);
    }
  };

  const renderSoinCard = (soin: Soin) => {
    const saving = savingIds.has(soin.id);
    const tarifs = getTarifs(soin.patient.acte, soin.patient.lieu);
    const visual = getSoinVisualState(soin);

    const quickPaid = (mode: ModePaiement) => {
      updateSoin(soin, { statut: "fait", paye: true, mode_paiement: mode });
    };
    // Ouvre le dossier patient conservé (le crée s'il n'existe pas encore).
    const openDossier = () => {
      const nom = soin.patient.nom?.trim() || "";
      const prenom = soin.patient.prenom?.trim() || "";
      let localId = findLocalPatientId(nom, prenom);
      if (!localId) {
        localPatients.upsertFromSoins(nom, prenom);
        localId = findLocalPatientId(nom, prenom);
      }
      if (localId) navigate(`/patients/${localId}`);
      else toast.error("Impossible d'ouvrir le dossier");
    };
    // Ouvre le carnet de soins (description + douleurs) du patient dans une fenêtre.
    const openCarnet = () => {
      const nom = soin.patient.nom?.trim() || "";
      const prenom = soin.patient.prenom?.trim() || "";
      let localId = findLocalPatientId(nom, prenom);
      if (!localId) {
        localPatients.upsertFromSoins(nom, prenom);
        localId = findLocalPatientId(nom, prenom);
      }
      if (localId) setCarnet({ localId, nom, prenom });
      else toast.error("Impossible d'ouvrir le carnet de soins");
    };
    const editing = editingPatientId === soin.patient_id;
    const chipStatus: ChipStatus = soin.statut === "todo" ? "afaire" : soin.statut;
    const updateStatusFromChip = (next: ChipStatus) => {
      const statut = next === "afaire" ? "todo" : next;
      updateSoin(soin, {
        statut,
        ...(statut === "fait" ? {} : { paye: false, mode_paiement: null }),
      });
    };

    return (
      <SwipeCard
        key={soin.id}
        disabled={journeeCloturee || editing}
        onFait={() => updateSoin(soin, { statut: "fait" })}
        onAbsent={() => updateSoin(soin, { statut: "absent", paye: false, mode_paiement: null })}
      >
      <article className={`card-animated rounded-lg border border-l-4 p-3 shadow-sm transition-shadow hover:shadow-md ${visual.accent}`}>
        {editing && (
          <form
            className="mb-2 rounded-lg border bg-muted/30 p-2"
            onSubmit={(event) => {
              event.preventDefault();
              savePatientEdit(soin.patient_id);
            }}
          >
            <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              <input
                value={editPatientForm.nom}
                onChange={(event) => setEditPatientForm((form) => ({ ...form, nom: event.target.value }))}
                className={`${inputClass} h-8`}
                placeholder="Nom"
              />
              <input
                value={editPatientForm.prenom}
                onChange={(event) => setEditPatientForm((form) => ({ ...form, prenom: event.target.value }))}
                className={`${inputClass} h-8`}
                placeholder="Prenom"
              />
              <input
                value={editPatientForm.tel}
                onChange={(event) => setEditPatientForm((form) => ({ ...form, tel: event.target.value }))}
                className={`${inputClass} h-8`}
                placeholder="Telephone"
              />
              <input
                value={editPatientForm.ville}
                onChange={(event) => setEditPatientForm((form) => ({ ...form, ville: event.target.value }))}
                className={`${inputClass} h-8`}
                placeholder="Ville"
                autoFocus
              />
              <select
                value={editPatientForm.lieu}
                onChange={(event) => setEditPatientForm((form) => ({ ...form, lieu: event.target.value as Lieu }))}
                className={`${inputClass} h-8`}
              >
                <option value="cabinet">Cabinet</option>
                <option value="domicile">Domicile</option>
              </select>
              <select
                value={editPatientForm.acte}
                onChange={(event) => setEditPatientForm((form) => ({ ...form, acte: event.target.value as ActeSoin }))}
                className={`${inputClass} h-8`}
              >
                {ACTES.map((acte) => (
                  <option key={acte.value} value={acte.value}>
                    {acte.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-2 flex flex-wrap justify-end gap-2">
              <button
                type="submit"
                className="h-8 rounded-md border border-emerald-600 bg-emerald-600 px-3 text-xs font-semibold text-white"
              >
                Valider
              </button>
              <button
                type="button"
                onClick={() => setEditingPatientId(null)}
                className="h-8 rounded-md border border-input bg-card px-3 text-xs font-semibold text-muted-foreground"
              >
                Annuler
              </button>
            </div>
          </form>
        )}

        <div className="grid gap-2 xl:grid-cols-[minmax(180px,1fr)_auto_auto] xl:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip status={chipStatus} onChange={updateStatusFromChip} />
              <h3 className="text-lg font-bold leading-tight tracking-tight text-foreground break-words">
                <span className="uppercase">{soin.patient.nom}</span>
                {soin.patient.prenom && (
                  <span className="ml-1.5 font-medium text-foreground/70">{soin.patient.prenom}</span>
                )}
              </h3>
              <button
                type="button"
                onClick={openDossier}
                title="Ouvrir le dossier patient"
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100"
              >
                <FolderOpen className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={(e) => { captureAnchor(e); togglePatientHistory(soin.patient_id); }}
                title="Historique des passages"
                className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md border ${
                  historyPatientId === soin.patient_id
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-input bg-card text-muted-foreground hover:bg-muted"
                }`}
              >
                <History className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={(e) => { captureAnchor(e); openCarnet(); }}
                title="Carnet de soins (description + douleurs)"
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100"
              >
                <Stethoscope className="h-4 w-4" />
              </button>
              {soin.certif && <span className="rounded-md border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">Certif</span>}
              {!soin.patient.ville.trim() && (
                <button
                  type="button"
                  onClick={() => startEditPatient(soin.patient)}
                  className="rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700"
                >
                  Ville manquante
                </button>
              )}
              {soin.periode && (
                <span className="rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
                  {soin.periode === "matin" ? "Matin" : "Apres-midi"}
                </span>
              )}
              {soin.heure && <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold">{soin.heure}</span>}
              {saving && <Save className="h-3.5 w-3.5 animate-pulse text-muted-foreground" />}
            </div>
            <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{getActeLabel(soin.patient.acte)}</span>
              <span>·</span>
              <span>{soin.patient.tel || "Tél non renseigné"}</span>
              {soin.note && (
                <>
                  <span>·</span>
                  <span className="truncate">{soin.note}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <input
              type="number"
              value={soin.montant}
              min={0}
              step={0.5}
              onChange={(event) => updateSoin(soin, { montant: Number(event.target.value) })}
              className={`${inputClass} h-8 w-20 px-2 text-right font-semibold`}
            />
            {tarifs.map((tarif) => (
              <button
                key={tarif}
                type="button"
                onClick={() => updateSoin(soin, { montant: tarif })}
                className={`h-8 rounded-md border px-2.5 text-xs font-semibold transition-colors ${
                  soin.montant === tarif
                    ? "border-sky-600 bg-sky-600 text-white"
                    : "border-input bg-card text-muted-foreground hover:bg-muted"
                }`}
              >
                {formatEuro(tarif)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap justify-start gap-1 xl:justify-end">
            <button
              type="button"
              onClick={() => quickPaid("cb")}
              className="h-8 rounded-md border border-blue-600 bg-blue-600 px-2.5 text-xs font-semibold text-white"
            >
              Fait CB
            </button>
            <button
              type="button"
              onClick={() => quickPaid("esp")}
              className="h-8 rounded-md border border-emerald-600 bg-emerald-600 px-2.5 text-xs font-semibold text-white"
            >
              Fait Esp
            </button>
            <button
              type="button"
              onClick={() => quickPaid("chq")}
              className="h-8 rounded-md border border-teal-600 bg-teal-600 px-2.5 text-xs font-semibold text-white"
            >
              Chq
            </button>
            <button
              type="button"
              onClick={() => quickPaid("teletransmission")}
              className="h-8 rounded-md border border-violet-600 bg-violet-600 px-2.5 text-xs font-semibold text-white"
            >
              Télétrans.
            </button>
            <button
              type="button"
              onClick={() => openSmsComposer(soin)}
              className="h-8 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 text-xs font-semibold text-indigo-700"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              SMS
            </button>
            <button
              type="button"
              onClick={() => updateSoin(soin, { statut: "fait", paye: false, mode_paiement: null })}
              className="h-8 rounded-md border border-input bg-card px-2.5 text-xs font-medium text-muted-foreground"
            >
              Fait
            </button>
            <button
              type="button"
              onClick={() => updateSoin(soin, { statut: "absent", paye: false, mode_paiement: null })}
              className="h-8 rounded-md border border-amber-200 bg-amber-50 px-2.5 text-xs font-semibold text-amber-700"
            >
              Absent
            </button>
            <button
              type="button"
              onClick={() => updateSoin(soin, { statut: "annule", paye: false, mode_paiement: null })}
              className="h-8 rounded-md border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700"
            >
              Annule
            </button>
          </div>
        </div>

        <div className="mt-2 grid gap-2 xl:grid-cols-[auto_1fr_auto] xl:items-center">
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => updateSoin(soin, { periode: soin.periode === "matin" ? "" : "matin" })}
              className={`h-8 rounded-md border px-2.5 text-xs font-semibold ${
                soin.periode === "matin" ? "border-sky-600 bg-sky-600 text-white" : "border-input bg-card text-muted-foreground"
              }`}
            >
              Matin
            </button>
            <button
              type="button"
              onClick={() => updateSoin(soin, { periode: soin.periode === "apres_midi" ? "" : "apres_midi" })}
              className={`h-8 rounded-md border px-2.5 text-xs font-semibold ${
                soin.periode === "apres_midi" ? "border-sky-600 bg-sky-600 text-white" : "border-input bg-card text-muted-foreground"
              }`}
            >
              Aprem
            </button>
            <input
              type="time"
              value={soin.heure}
              onChange={(event) => updateSoin(soin, { heure: event.target.value })}
              className={`${inputClass} h-8 w-24 px-2 text-xs`}
            />
            <label className="flex h-8 w-fit items-center gap-2 rounded-md border px-2.5 text-xs">
              <input
                type="checkbox"
                checked={soin.certif}
                onChange={(event) => updateSoin(soin, { certif: event.target.checked })}
              />
              Certif
            </label>
          </div>

          <input
            value={soin.note}
            onChange={(event) => updateSoin(soin, { note: event.target.value })}
            placeholder="Note courte"
            className="h-8 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus:border-primary"
          />

          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setOpenOptionsId(openOptionsId === soin.id ? null : soin.id)}
              className={`h-8 rounded-md border px-2.5 text-xs font-medium ${
                openOptionsId === soin.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-card text-muted-foreground hover:bg-muted"
              }`}
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
              Options
            </button>
          </div>
        </div>

        {openOptionsId === soin.id && (
          <div className="mt-3 rounded-lg border bg-background/80 p-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => togglePatientHistory(soin.patient_id)}
                  className={`h-8 rounded-md border px-2.5 text-xs font-medium ${
                    historyPatientId === soin.patient_id
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-input bg-card text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <History className="h-3.5 w-3.5" />
                  Historique
                </button>
                <button
                  type="button"
                  onClick={() => startEditPatient(soin.patient)}
                  className="h-8 rounded-md border border-input bg-card px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Modifier
                </button>
                <button
                  type="button"
                  onClick={() => openSmsComposer(soin)}
                  className="h-8 rounded-md border border-input bg-card px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  SMS avancé
                </button>
                <button
                  type="button"
                  onClick={() => deletePassage(soin.id)}
                  className="h-8 rounded-md border border-rose-200 bg-rose-50 px-2.5 text-xs font-medium text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Supprimer
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {MODES.map((mode) => (
                  <button
                    key={mode.value}
                    type="button"
                    onClick={() =>
                      updateSoin(soin, {
                        statut: "fait",
                        paye: true,
                        mode_paiement: soin.mode_paiement === mode.value ? null : mode.value,
                      })
                    }
                    className={`h-8 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                      soin.mode_paiement === mode.value
                        ? mode.value === "cb"
                          ? "border-blue-600 bg-blue-600 text-white"
                          : mode.value === "esp"
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : mode.value === "chq"
                              ? "border-teal-600 bg-teal-600 text-white"
                              : "border-slate-600 bg-slate-600 text-white"
                        : "border-input bg-card text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

      </article>
      </SwipeCard>
    );
  };

  const renderCompactSoin = (soin: Soin) => {
    const statusLabel = STATUTS.find((statut) => statut.value === soin.statut)?.label ?? soin.statut;
    const statusClass =
      soin.statut === "fait"
        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
        : soin.statut === "absent"
          ? "border-amber-200 bg-amber-50 text-amber-700"
          : soin.statut === "annule"
            ? "border-rose-200 bg-rose-50 text-rose-700"
            : "border-slate-200 bg-slate-50 text-slate-600";

    return (
      <div key={`compact-${soin.id}`} className="grid grid-cols-[1.2fr_0.8fr_0.7fr_0.7fr_auto] items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusClass}`}>
              {statusLabel}
            </span>
            <span className="truncate font-semibold">{patientName(soin)}</span>
          </div>
          <div className="mt-0.5 truncate text-xs text-muted-foreground">
            {getActeLabel(soin.patient.acte)} · {soin.patient.tel || "Tél non renseigné"}{soin.note ? ` · ${soin.note}` : ""}
          </div>
        </div>
        <div className="text-xs text-muted-foreground">
          {soin.periode === "matin" ? "Matin" : soin.periode === "apres_midi" ? "Aprem" : "Sans horaire"}
          <div className="font-semibold text-foreground">{soin.heure || "-"}</div>
        </div>
        <input
          type="number"
          value={soin.montant}
          min={0}
          step={0.5}
          onChange={(event) => updateSoin(soin, { montant: Number(event.target.value) })}
          className={`${inputClass} h-8 w-20 px-2 text-right font-semibold`}
        />
        <div>
          <span
            className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
              soin.paye
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-700"
            }`}
          >
            {soin.paye ? modePaiementLabel(soin.mode_paiement) || "Paye" : "A regler"}
          </span>
        </div>
        <div className="flex justify-end gap-1">
          {(["cb", "esp", "chq"] as ModePaiement[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => updateSoin(soin, { statut: "fait", paye: true, mode_paiement: mode })}
              className={`h-8 rounded-md border px-2.5 text-xs font-semibold ${
                mode === "cb"
                  ? "border-blue-600 bg-blue-600 text-white"
                  : mode === "esp"
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-teal-600 bg-teal-600 text-white"
              }`}
            >
              {mode.toUpperCase()}
            </button>
          ))}
          <button
            type="button"
            onClick={() => updateSoin(soin, { statut: "fait", paye: true, mode_paiement: "teletransmission" })}
            className="h-8 rounded-md border border-violet-600 bg-violet-600 px-2.5 text-xs font-semibold text-white"
          >
            Télétrans.
          </button>
          <button
            type="button"
            onClick={() => updateSoin(soin, { statut: "absent", paye: false, mode_paiement: null })}
            className="h-8 rounded-md border border-amber-200 bg-amber-50 px-2.5 text-xs font-semibold text-amber-700"
          >
            Abs
          </button>
          <button
            type="button"
            onClick={() => startEditPatient(soin.patient)}
            className="h-8 rounded-md border border-input bg-card px-2.5 text-xs font-medium text-muted-foreground"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const renderEmptyStart = () => {
    if (loading || soins.length > 0 || modeFinJournee) return null;

    return (
      <section className="rounded-lg border border-primary/20 bg-primary/5 p-4 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Sparkles className="h-4 w-4" />
              Démarrer la journée
            </div>
            <h2 className="mt-1 text-xl font-semibold text-foreground">
              Prépare les patients habituels ou ajoute un passage ponctuel.
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Le jeudi et le vendredi chargent les patients habituels. En remplacement, choisis seulement le lieu de la journée.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => prepareVille("Courchelettes")} disabled={preparingSession}>
              <MapPin className="h-4 w-4" />
              {planningInfo.exceptional ? "Remplacement Courchelettes" : "Préparer Courchelettes"}
            </Button>
            <Button type="button" variant="outline" onClick={() => prepareVille("Libercourt")} disabled={preparingSession}>
              <MapPin className="h-4 w-4" />
              {planningInfo.exceptional ? "Remplacement Libercourt" : "Préparer Libercourt"}
            </Button>
          </div>
        </div>
      </section>
    );
  };

  const renderLieu = (lieu: Lieu) => {
    const filtered = soins
      .filter((soin) => soin.patient.lieu === lieu)
      .filter((soin) => {
        if (filtreJournee === "todo") return soin.statut === "todo";
        if (filtreJournee === "impayes") return soin.statut === "fait" && !soin.paye;
        if (filtreJournee === "absents") return soin.statut === "absent";
        return true;
      });
    const encaisse = filtered.reduce((sum, soin) => sum + (soin.paye ? soin.montant : 0), 0);

    return (
      <section className="min-w-0 rounded-lg border bg-card p-4 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">{lieu === "cabinet" ? "Cabinet" : "Domicile"}</h2>
            <p className="text-xs text-muted-foreground">
              {filtered.length} passage{filtered.length > 1 ? "s" : ""} · {encaisse.toFixed(2)} EUR encaissés
            </p>
          </div>
          <div className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
            {lieu === "cabinet" ? "33 / 34 / 30" : "37 / 40 / 32,5"}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed bg-muted/30 p-8 text-center text-sm text-muted-foreground">
            Aucun passage {lieu === "cabinet" ? "au cabinet" : "à domicile"}.
          </div>
        ) : compactView ? (
          <div className="flex flex-col gap-2">{filtered.map(renderCompactSoin)}</div>
        ) : (
          <div className="flex flex-col gap-3">
            {filtered.map((soin) => (
              <Fragment key={soin.id}>
                {renderSoinCard(soin)}
                {(soin.patient.diabetique || soin.patient.acte === "pod") && (
                  <PrescriptionScanButton
                    patientId={soin.patient_id}
                    patientName={`${soin.patient.nom} ${soin.patient.prenom}`}
                    localPatientId={findLocalPatientId(soin.patient.nom, soin.patient.prenom || "")}
                    backUrl={`/soins/${date}`}
                  />
                )}
              </Fragment>
            ))}
          </div>
        )}
      </section>
    );
  };

  const renderRecap = () => {
    const checklist = [
      {
        label: "Tous les passages ont un statut final",
        ok: recap.todo.length === 0,
        detail: recap.todo.length ? `${recap.todo.length} encore à faire` : "OK",
      },
      {
        label: "Impayés suivis dans l'agenda",
        ok: true,
        detail: recap.impayes.length ? `${formatEuro(stats.impaye)} a suivre` : "OK",
      },
      {
        label: "Tous les paiements ont un mode",
        ok: recap.sansMode.length === 0,
        detail: recap.sansMode.length ? `${recap.sansMode.length} sans mode` : "OK",
      },
      {
        label: "Toutes les villes sont renseignees",
        ok: recap.villeManquante.length === 0,
        detail: recap.villeManquante.length ? `${recap.villeManquante.length} a corriger` : "OK",
      },
    ];

    return (
      <section className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <div className="border-b bg-gradient-to-r from-slate-50 to-white p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold text-foreground">Recapitulatif fin de journee</h2>
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${
                  comptaClean
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {comptaClean ? "Journee cloturable" : "A verifier"}
              </span>
              {journeeCloturee && (
                <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
                  Cloturee
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Document de controle pour toi et pour le comptable.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={copyRecap}>
                <Copy className="h-4 w-4" />
                Copier
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={printRecap}>
                <Printer className="h-4 w-4" />
                Imprimer
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={mailRecap}>
                <Mail className="h-4 w-4" />
                Mail
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={exportDayCsv}>
                <Download className="h-4 w-4" />
                CSV compta
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={exportRecapTxt}>
                <Download className="h-4 w-4" />
                Recap TXT
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!comptaClean}
                onClick={async () => {
                  try {
                    await soinsApi.clotureSession(date, buildRecapText());
                    setJourneeCloturee(true);
                    toast.success("Journée sauvegardée et clôturée");
                  } catch {
                    toast.error("Impossible de sauvegarder la cloture");
                  }
                }}
              >
                <CheckCircle2 className="h-4 w-4" />
                Cloturer
              </Button>
            </div>
          </div>
          <div className="text-left md:text-right">
            <div className="text-4xl font-bold tracking-tight text-foreground">{displayedEncaisse} EUR</div>
            <div className="text-xs text-muted-foreground">
              {recap.faits.length} soin{recap.faits.length > 1 ? "s" : ""} fait{recap.faits.length > 1 ? "s" : ""}
            </div>
          </div>
        </div>
        </div>

        <div className="grid gap-3 p-4 lg:grid-cols-4">
          <div className="rounded-lg border bg-background p-4">
            <div className="text-xs font-semibold uppercase text-muted-foreground">Encaissements</div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              {MODES.map((mode) => (
                <div
                  key={mode.value}
                  className={`flex items-center justify-between rounded-md px-2.5 py-2 ${
                    mode.value === "cb"
                      ? "bg-blue-50 text-blue-800"
                      : mode.value === "esp"
                        ? "bg-emerald-50 text-emerald-800"
                        : mode.value === "chq"
                          ? "bg-teal-50 text-teal-800"
                          : "bg-slate-50 text-slate-700"
                  }`}
                >
                  <span>{mode.label}</span>
                  <span className="font-semibold">{recap.parMode[mode.value].toFixed(2)} EUR</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border bg-background p-4">
            <div className="text-xs font-semibold uppercase text-muted-foreground">Compta</div>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Total attendu</span>
                <span className="font-semibold">{recap.totalAttendu.toFixed(2)} EUR</span>
              </div>
              <div className="flex justify-between">
                <span>Encaisse</span>
                <span className="font-semibold text-emerald-700">{displayedEncaisse} EUR</span>
              </div>
              <div className="flex justify-between">
                <span>Impaye</span>
                <span className="font-semibold text-amber-700">{displayedImpaye} EUR</span>
              </div>
              <div className="flex justify-between">
                <span>Certifs</span>
                <span className="font-semibold">{recap.certifs.length}</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border bg-background p-4">
            <div className="text-xs font-semibold uppercase text-muted-foreground">Rétrocession</div>

            {recap.retrocessionLignes.length === 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">Aucun soin soumis à rétrocession.</p>
            ) : (
              <>
                {/* Détail ligne par ligne */}
                <div className="mt-3 overflow-hidden rounded-lg border">
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, fontFamily: "'Inter',sans-serif" }}>
                    <thead>
                      <tr style={{ background: "hsl(240 6% 97%)", borderBottom: "1px solid hsl(240 6% 90%)" }}>
                        <th style={{ padding: "6px 10px", textAlign: "left", fontWeight: 700, color: "hsl(240 5% 45%)", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.05em" }}>Patient</th>
                        <th style={{ padding: "6px 10px", textAlign: "right", fontWeight: 700, color: "hsl(240 5% 45%)", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.05em" }}>Montant</th>
                        <th style={{ padding: "6px 10px", textAlign: "right", fontWeight: 700, color: "hsl(240 5% 45%)", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.05em" }}>Base</th>
                        <th style={{ padding: "6px 10px", textAlign: "right", fontWeight: 700, color: "hsl(240 5% 45%)", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.05em" }}>30%</th>
                        {recap.deplacementConserve > 0 && (
                          <th style={{ padding: "6px 10px", textAlign: "right", fontWeight: 700, color: "hsl(240 5% 45%)", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.05em" }}>Garde</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {recap.retrocessionLignes.map((l, i) => (
                        <tr key={i} style={{ borderBottom: i < recap.retrocessionLignes.length - 1 ? "1px solid hsl(240 6% 93%)" : "none" }}>
                          <td style={{ padding: "7px 10px", color: "hsl(240 5% 20%)" }}>
                            <span style={{ fontWeight: 600 }}>{l.nom}</span>
                            {l.prenom && <span style={{ color: "hsl(240 5% 50%)", marginLeft: 4 }}>{l.prenom}</span>}
                            {l.domicile && <span style={{ marginLeft: 6, fontSize: 9, background: "hsl(210 60% 92%)", color: "hsl(210 60% 40%)", borderRadius: 4, padding: "1px 5px", fontWeight: 600 }}>dom.</span>}
                          </td>
                          <td style={{ padding: "7px 10px", textAlign: "right", color: "hsl(240 5% 40%)" }}>{l.montant.toFixed(2)}</td>
                          <td style={{ padding: "7px 10px", textAlign: "right", color: "hsl(240 5% 40%)" }}>{l.base.toFixed(2)}</td>
                          <td style={{ padding: "7px 10px", textAlign: "right", fontWeight: 700, color: "hsl(262 58% 50%)" }}>{l.retro.toFixed(2)}</td>
                          {recap.deplacementConserve > 0 && (
                            <td style={{ padding: "7px 10px", textAlign: "right", color: l.deplacement > 0 ? "hsl(142 60% 40%)" : "hsl(240 5% 65%)" }}>
                              {l.deplacement > 0 ? `+${l.deplacement.toFixed(2)}` : "—"}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: "hsl(262 58% 97%)", borderTop: "2px solid hsl(262 58% 85%)" }}>
                        <td style={{ padding: "7px 10px", fontWeight: 700, fontSize: 12, color: "hsl(240 5% 20%)" }}>Total</td>
                        <td style={{ padding: "7px 10px", textAlign: "right", fontWeight: 600, color: "hsl(240 5% 40%)" }}></td>
                        <td style={{ padding: "7px 10px", textAlign: "right", fontWeight: 600, color: "hsl(240 5% 40%)" }}>{recap.baseRetrocession.toFixed(2)}</td>
                        <td style={{ padding: "7px 10px", textAlign: "right", fontWeight: 800, color: "hsl(262 58% 50%)", fontSize: 14 }}>{recap.retrocession.toFixed(2)} €</td>
                        {recap.deplacementConserve > 0 && (
                          <td style={{ padding: "7px 10px", textAlign: "right", fontWeight: 700, color: "hsl(142 60% 40%)" }}>+{recap.deplacementConserve.toFixed(2)}</td>
                        )}
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Résumé par cabinet + déplacement */}
                <div className="mt-3 space-y-1.5 text-sm">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Cabinet · {planningInfo.ville || "non configuré"}</span>
                    <span className="font-semibold text-violet-700">{recap.retrocession.toFixed(2)} €</span>
                  </div>
                  {recap.deplacementConserve > 0 && (
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Déplacement conservé</span>
                      <span className="font-semibold text-emerald-700">+{recap.deplacementConserve.toFixed(2)} €</span>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="rounded-lg border bg-background p-4">
            <div className="text-xs font-semibold uppercase text-muted-foreground">Checklist</div>
            <div className="mt-3 space-y-2">
              {checklist.map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-foreground">{item.label}</span>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
                      item.ok
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-amber-200 bg-amber-50 text-amber-700"
                    }`}
                  >
                    {item.detail}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {recap.faits.length > 0 && (
          <div className="mx-4 mb-4 rounded-lg border bg-background p-4">
            <div className="mb-3 flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="text-xs font-semibold uppercase text-muted-foreground">Detail comptable</div>
                <p className="text-xs text-muted-foreground">Liste patient par patient pour controle avant partage.</p>
              </div>
              <div className="text-sm font-semibold text-foreground">{recap.faits.length} soins faits</div>
            </div>

            <div className="overflow-hidden rounded-lg border">
              <div className="grid grid-cols-[1.3fr_0.8fr_0.8fr_0.7fr_0.7fr] gap-2 bg-muted/60 px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
                <span>Patient</span>
                <span>Acte / lieu</span>
                <span>Horaire</span>
                <span>Reglement</span>
                <span className="text-right">Montant</span>
              </div>
              <div className="divide-y">
                {sortedFaits.map((soin) => (
                  <div
                    key={`detail-${soin.id}`}
                    className="grid grid-cols-[1.3fr_0.8fr_0.8fr_0.7fr_0.7fr] gap-2 px-3 py-2 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{patientName(soin)}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {soin.patient.tel || "Tél non renseigné"}
                        {soin.note ? ` · ${soin.note}` : ""}
                      </div>
                    </div>
                    <div className="text-muted-foreground">
                      {getActeLabel(soin.patient.acte)}
                      <div className="text-xs capitalize">{soin.patient.lieu}</div>
                    </div>
                    <div className="text-muted-foreground">{getPassageMoment(soin) || "-"}</div>
                    <div>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
                          soin.paye
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-amber-200 bg-amber-50 text-amber-700"
                        }`}
                      >
                        {soin.paye ? modePaiementLabel(soin.mode_paiement) || "Paye" : "Impaye"}
                      </span>
                      {soin.certif && <div className="mt-1 text-xs font-medium text-violet-700">Certif</div>}
                    </div>
                    <div className="text-right font-semibold">{soin.montant.toFixed(2)} EUR</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {(recap.impayes.length > 0 || recap.sansMode.length > 0 || recap.todo.length > 0 || recap.villeManquante.length > 0) && (
          <div className="mx-4 mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <div className="font-semibold">Points a verifier / suivre</div>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {recap.todo.map((soin) => (
                <span key={`todo-${soin.id}`}>{soin.patient.nom}: statut a faire</span>
              ))}
              {recap.impayes.map((soin) => (
                <span key={`impaye-${soin.id}`}>{soin.patient.nom}: impaye suivi {formatEuro(soin.montant)}</span>
              ))}
              {recap.sansMode.map((soin) => (
                <span key={`mode-${soin.id}`}>{soin.patient.nom}: mode manquant</span>
              ))}
              {recap.villeManquante.map((soin) => (
                <button
                  key={`ville-${soin.id}`}
                  type="button"
                  onClick={() => startEditPatient(soin.patient)}
                  className="underline"
                >
                  {soin.patient.nom}: ville manquante
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  };

  const quickTarifs = getTarifs(patientForm.acte, patientForm.lieu);

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      {historyPatientId !== null && (() => {
        const hSoin = soins.find((s) => s.patient_id === historyPatientId);
        const closeHistory = () => { setHistoryPatientId(null); setHistoryItems([]); };
        const openHistDossier = () => {
          const nom = hSoin?.patient.nom?.trim() || "";
          const prenom = hSoin?.patient.prenom?.trim() || "";
          let id = findLocalPatientId(nom, prenom);
          if (!id) { localPatients.upsertFromSoins(nom, prenom); id = findLocalPatientId(nom, prenom); }
          if (id) navigate(`/patients/${id}`);
        };
        return createPortal((
          <div className="fixed inset-0 z-50" onClick={closeHistory}>
            <div
              className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-2xl ring-1 ring-black/5"
              style={winStyle(560, 620)}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 border-b bg-blue-50/70 px-5 py-3">
                <div className="flex items-center gap-2 min-w-0">
                  <History className="h-4 w-4 text-blue-600 shrink-0" />
                  <h2 className="truncate text-base font-semibold text-foreground">
                    Historique — <span className="uppercase">{hSoin?.patient.nom}</span> {hSoin?.patient.prenom}
                  </h2>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={openHistDossier}
                    className="flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                  >
                    <FolderOpen className="h-3.5 w-3.5" /> Dossier
                  </button>
                  <button
                    type="button"
                    onClick={closeHistory}
                    className="rounded-md border border-input p-1.5 text-muted-foreground hover:bg-muted"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                {historyLoading ? (
                  <div className="text-sm text-muted-foreground">Chargement...</div>
                ) : historyItems.length === 0 ? (
                  <div className="text-sm text-muted-foreground">Aucun ancien passage trouve.</div>
                ) : (
                  <>
                    <div className="mb-2 flex flex-wrap gap-4 rounded-lg bg-muted/40 px-3 py-2 text-xs">
                      <span><strong>{historyItems.length}</strong> passage{historyItems.length > 1 ? "s" : ""}</span>
                      <span>Dernier&nbsp;: <strong>{new Date(`${historyItems[0].date}T12:00:00`).toLocaleDateString("fr-FR")}</strong></span>
                      <span>Total&nbsp;: <strong>{formatEuro(historyItems.reduce((sum, it) => sum + (it.montant || 0), 0))}</strong></span>
                    </div>
                    <div className="grid gap-1.5">
                      {historyItems.map((item) => (
                        <div
                          key={`${item.date}-${item.montant}-${item.statut}-${item.note}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background px-3 py-1.5 text-xs"
                        >
                          <span className="font-medium">
                            {new Date(`${item.date}T12:00:00`).toLocaleDateString("fr-FR")} · {getActeLabel(item.acte)}
                          </span>
                          <span className="text-muted-foreground">
                            {item.statut} · {formatEuro(item.montant)} · {modePaiementLabel(item.mode_paiement) || "sans mode"}
                            {item.certif ? " · certif" : ""}
                            {item.note ? ` · ${item.note}` : ""}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        ), document.body);
      })()}

      {carnet && createPortal((
        <div className="fixed inset-0 z-50" onClick={() => setCarnet(null)}>
          <div
            className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-2xl ring-1 ring-black/5"
            style={winStyle(720, 760)}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b bg-teal-50/60 px-5 py-3">
              <div className="flex items-center gap-2">
                <Stethoscope className="h-4 w-4 text-teal-600" />
                <h2 className="text-base font-semibold text-foreground">
                  Carnet de soins — <span className="uppercase">{carnet.nom}</span> {carnet.prenom}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCarnet(null)}
                className="rounded-md border border-input p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              <PanelSoinClinique patient={{ id: carnet.localId, first_name: carnet.prenom, last_name: carnet.nom }} />
            </div>
          </div>
        </div>
      ), document.body)}

      {smsSoin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-xl rounded-lg border bg-card p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase text-muted-foreground">
                  <MessageCircle className="h-4 w-4 text-primary" />
                  SMS via Messages.app
                </div>
                <h2 className="mt-1 text-xl font-semibold text-foreground">{patientName(smsSoin)}</h2>
                <p className="text-sm text-muted-foreground">
                  {smsSoin.patient.tel || "Telephone non renseigne"} · le SMS partira depuis ton iPhone si le mode reel est active.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSmsSoin(null)}
                className="rounded-md border border-input p-2 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-2">
              <label className="text-xs font-semibold uppercase text-muted-foreground">Message</label>
              <textarea
                value={smsMessage}
                onChange={(event) => setSmsMessage(event.target.value)}
                rows={5}
                className="w-full rounded-md border border-input bg-background p-3 text-sm outline-none focus:border-primary"
              />
              <div className={`text-right text-xs font-medium ${smsMessage.length > 160 ? "text-rose-700" : "text-muted-foreground"}`}>
                {smsMessage.length} / 160
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Prerequis : iPhone allume, meme Wi-Fi, Reglages &gt; Messages &gt; Transfert de messages texte &gt; Mac active.
            </div>

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => setSmsSoin(null)}>
                Annuler
              </Button>
              <Button onClick={sendSms} disabled={smsSending || !smsMessage.trim() || smsMessage.length > 160}>
                <MessageCircle className="h-4 w-4" />
                {smsSending ? "Envoi..." : "Envoyer le SMS"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {showGlobalSms && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-xl rounded-lg border bg-card p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase text-muted-foreground">
                  <MessageCircle className="h-4 w-4 text-primary" />
                  Rappel RDV global
                </div>
                <h2 className="mt-1 text-xl font-semibold text-foreground">{patientsSmsJour.length} patient(s) avec telephone</h2>
                <p className="text-sm text-muted-foreground">BioLens personnalisera le prenom au moment de l'envoi.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowGlobalSms(false)}
                className="rounded-md border border-input p-2 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-2">
              <label className="text-xs font-semibold uppercase text-muted-foreground">Message commun</label>
              <textarea
                value={globalSmsMessage}
                onChange={(event) => setGlobalSmsMessage(event.target.value)}
                rows={4}
                className="w-full rounded-md border border-input bg-background p-3 text-sm outline-none focus:border-primary"
              />
              <div className={`text-right text-xs font-medium ${globalSmsMessage.length > 150 ? "text-amber-700" : "text-muted-foreground"}`}>
                {globalSmsMessage.length} caracteres avant ajout du prenom
              </div>
            </div>

            <div className="mt-4 rounded-lg border bg-muted/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-foreground">Envoyer aux patients de la journée</div>
                  <div className="text-xs text-muted-foreground">{patientsSmsJour.length} patient(s) avec telephone</div>
                </div>
                <Button
                  onClick={sendGlobalSmsToPatients}
                  disabled={globalSmsSending || !globalSmsMessage.trim() || patientsSmsJour.length === 0}
                >
                  <MessageCircle className="h-4 w-4" />
                  Envoyer patients
                </Button>
              </div>
              <div className="mt-3 max-h-28 overflow-auto rounded-md border bg-background p-2 text-xs text-muted-foreground">
                {patientsSmsJour.length === 0 ? (
                  <div>Aucun numero mobile renseigne sur cette journee.</div>
                ) : (
                  patientsSmsJour.map((soin) => (
                    <div key={`sms-global-${soin.id}`} className="flex justify-between gap-2 border-b py-1 last:border-b-0">
                      <span className="font-medium text-foreground">{patientName(soin)}</span>
                      <span>{soin.patient.tel}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="mt-4 grid gap-2 rounded-lg border bg-background p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-foreground">Envoyer à des numéros personnalisés</div>
                  <div className="text-xs text-muted-foreground">{parseCustomSmsNumbers().length} numero(s) saisi(s)</div>
                </div>
                <Button
                  onClick={sendGlobalSmsToCustomNumbers}
                  disabled={globalSmsSending || !globalSmsMessage.trim() || parseCustomSmsNumbers().length === 0}
                >
                  <MessageCircle className="h-4 w-4" />
                  Envoyer numéros
                </Button>
              </div>
              <textarea
                value={globalSmsCustomNumbers}
                onChange={(event) => setGlobalSmsCustomNumbers(event.target.value)}
                onBlur={(event) => setGlobalSmsCustomNumbers(normalizeCustomSmsNumbersText(event.target.value))}
                rows={3}
                placeholder={"0612345678\n0712345678"}
                className="w-full rounded-md border border-input bg-background p-3 text-sm outline-none focus:border-primary"
              />
              <div className="text-xs text-muted-foreground">
                Format attendu : un numero par ligne, comme 0612345678.
              </div>
            </div>

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={copyGlobalSms}>
                <Copy className="h-4 w-4" />
                Copier
              </Button>
              {globalSmsSending && <Button disabled>Envoi...</Button>}
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto flex w-full max-w-[1500px] flex-col gap-4 p-4 md:p-5">
        <section className="overflow-hidden rounded-lg border bg-card shadow-sm">
          <div className="flex flex-col gap-4 border-b bg-gradient-to-r from-slate-50 to-white p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <CalendarDays className="h-4 w-4 text-primary" />
              Journee de soins
            </div>
            <h1 className="mt-2 text-3xl font-semibold capitalize tracking-normal text-foreground">
              {formatLongDate(date)}
            </h1>
            <div
              className={`mt-3 inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-semibold ${
                planningInfo.exceptional
                  ? "border-amber-200 bg-amber-50 text-amber-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              {planningInfo.label} · {planningInfo.ville}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={openGlobalSmsComposer}>
              <MessageCircle className="h-4 w-4" />
              Message rappel RDV
            </Button>
            <Button variant="outline" onClick={() => navigate("/soins")}>
              <CalendarDays className="h-4 w-4" />
              Agenda
            </Button>
            <Button variant="outline" size="icon" onClick={() => navigate(`/soins/${addDays(date, -1)}`)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            {/* Mini-calendrier popup */}
            <div style={{ position: "relative" }}>
              <button
                onClick={(e) => {
                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  setMiniCalRect(rect);
                  setShowMiniCal(v => !v);
                }}
                style={{
                  display: "flex", alignItems: "center", gap: 6,
                  height: 36, padding: "0 12px", borderRadius: 6,
                  border: "1px solid hsl(240 6% 80%)", background: "#fff",
                  cursor: "pointer", minWidth: 130,
                }}
              >
                <CalendarDays size={14} style={{ flexShrink: 0, color: "hsl(245 58% 51%)" }} />
                <span style={{ fontSize: 13, color: "hsl(240 5% 14%)", fontFamily: "'Inter',sans-serif", whiteSpace: "nowrap" }}>
                  {new Date(`${date}T12:00:00`).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })}
                </span>
              </button>
              {showMiniCal && miniCalRect && (
                <MiniCal
                  currentDate={date}
                  onSelect={(iso) => { setShowMiniCal(false); navigate(`/soins/${iso}`); }}
                  onClose={() => setShowMiniCal(false)}
                  anchorRect={miniCalRect}
                />
              )}
            </div>
            <Button variant="outline" size="icon" onClick={() => navigate(`/soins/${addDays(date, 1)}`)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          </div>

          <div className="grid gap-0 md:grid-cols-5">
            {[
              { label: "Encaisse", value: `${displayedEncaisse} EUR`, icon: Wallet, tone: "text-emerald-700", bg: "bg-emerald-50/70" },
              { label: "Impaye", value: `${displayedImpaye} EUR`, icon: CreditCard, tone: "text-amber-700", bg: "bg-amber-50/70" },
              { label: "Faits", value: stats.faits, icon: Stethoscope, tone: "text-blue-700", bg: "bg-blue-50/70" },
              { label: "Absents", value: stats.absents, icon: Home, tone: "text-orange-700", bg: "bg-orange-50/70" },
              { label: "Annules", value: stats.annules, icon: CalendarDays, tone: "text-rose-700", bg: "bg-rose-50/70" },
            ].map(({ label, value, icon: Icon, tone, bg }) => (
              <div key={label} className={`border-r last:border-r-0 p-4 ${bg}`}>
                <div className={`flex items-center gap-2 text-xs font-semibold uppercase ${tone}`}>
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </div>
                <div className="mt-2 text-2xl font-semibold text-foreground">{value}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="hidden gap-3 md:grid-cols-5">
          {[
            { label: "Encaisse", value: `${displayedEncaisse} EUR`, icon: Wallet, tone: "border-emerald-200 bg-emerald-50 text-emerald-800" },
            { label: "Impaye", value: `${displayedImpaye} EUR`, icon: CreditCard, tone: "border-amber-200 bg-amber-50 text-amber-800" },
            { label: "Faits", value: stats.faits, icon: Stethoscope, tone: "border-blue-200 bg-blue-50 text-blue-800" },
            { label: "Absents", value: stats.absents, icon: Home, tone: "border-yellow-200 bg-yellow-50 text-yellow-800" },
            { label: "Annules", value: stats.annules, icon: CalendarDays, tone: "border-rose-200 bg-rose-50 text-rose-800" },
          ].map(({ label, value, icon: Icon, tone }) => (
            <div key={label} className={`rounded-lg border p-3 shadow-sm ${tone}`}>
              <div className="flex items-center gap-2 text-xs uppercase opacity-75">
                <Icon className="h-3.5 w-3.5" />
                {label}
              </div>
              <div className="mt-2 text-xl font-semibold">{value}</div>
            </div>
          ))}
        </section>

        <section className="flex flex-col gap-3 rounded-lg border bg-card p-3 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1">
            {[
              { value: "tous", label: "Tous" },
              { value: "todo", label: "A faire" },
              { value: "impayes", label: "Impayes" },
              { value: "absents", label: "Absents" },
            ].map((filtre) => (
              <button
                key={filtre.value}
                type="button"
                onClick={() => setFiltreJournee(filtre.value as FiltreJournee)}
                className={`h-8 rounded-md border px-3 text-xs font-semibold ${
                  filtreJournee === filtre.value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-background text-muted-foreground"
                }`}
              >
                {filtre.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant={compactView ? "default" : "outline"} size="sm" onClick={() => setCompactView((value) => !value)}>
              <LayoutList className="h-4 w-4" />
              Vue compacte
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={prepareCurrentSession} disabled={preparingSession}>
              <MapPin className="h-4 w-4" />
              {preparingSession ? "Preparation..." : `Preparer ${planningInfo.ville}`}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={resetJournee} disabled={preparingSession || soins.length === 0}>
              <Trash2 className="h-4 w-4" />
              Reinitialiser journee
            </Button>

            <Button type="button" variant={modeFinJournee ? "default" : "outline"} size="sm" onClick={() => setModeFinJournee((value) => !value)}>
              <CheckCircle2 className="h-4 w-4" />
              Mode fin de journee
            </Button>
          </div>
        </section>

        {diabeticSoinsDuJour.length > 0 && !modeFinJournee && (
          <section className="rounded-lg border bg-card p-4 shadow-sm">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Stethoscope className="h-4 w-4 text-primary" />
                  Patients diabétiques de la journée
                </h2>
                <p className="text-xs text-muted-foreground">
                  Suivi rapide des patients diabétiques/POD déjà ajoutés à cette journée.
                </p>
              </div>
              <span className="rounded-md border border-primary/20 bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
                {diabeticSoinsDuJour.length} patient{diabeticSoinsDuJour.length > 1 ? "s" : ""}
              </span>
            </div>
            <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              {diabeticSoinsDuJour.length === 0 ? (
                <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
                  Aucun patient diabétique/POD dans cette journée.
                </div>
              ) : (
                diabeticSoinsDuJour.map((soin) => (
                  <div
                    key={soin.id}
                    className="relative flex flex-col gap-2 rounded-md border px-3 py-2 text-sm"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setFiltreJournee("tous")}
                      onKeyDown={(e) => e.key === "Enter" && setFiltreJournee("tous")}
                      className="flex cursor-pointer items-center justify-between hover:opacity-80"
                    >
                      <span>
                        <span className="font-semibold">
                          {soin.patient.nom} {soin.patient.prenom}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {soin.patient.ville || "ville ?"} · {soin.patient.lieu} · {getActeLabel(soin.patient.acte)} · {formatEuro(soin.montant)}
                        </span>
                      </span>
                      <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
                        soin.statut === "fait"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : soin.statut === "absent"
                            ? "border-amber-200 bg-amber-50 text-amber-700"
                            : "border-slate-200 bg-slate-50 text-slate-700"
                      }`}>
                        {soin.statut}
                      </span>
                    </div>
                    <PrescriptionScanButton
                      patientId={soin.patient_id}
                      patientName={`${soin.patient.nom} ${soin.patient.prenom}`}
                      localPatientId={findLocalPatientId(soin.patient.nom, soin.patient.prenom || "")}
                      backUrl={`/soins/${date}`}
                    />
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {renderEmptyStart()}

        {!modeFinJournee && (
        <section className="rounded-lg border bg-card p-4 shadow-sm">
          <div className="mb-3 flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <UserPlus className="h-4 w-4" />
                Ajouter rapidement un passage
              </h2>
              <p className="text-xs text-muted-foreground">
                Nouveau patient + soin en une seule action. Les tarifs changent selon l'acte et le lieu.
              </p>
            </div>

            <div className="flex min-w-0 gap-2">
              <select
                value={selectedPatientId}
                onChange={(event) => setSelectedPatientId(event.target.value)}
                className={`${inputClass} w-64 max-w-full`}
              >
                <option value="">Patient deja cree</option>
                {patientsWithoutSoin.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.nom} {patient.prenom} - {patient.lieu} - {getActeLabel(patient.acte)}
                  </option>
                ))}
              </select>
              <Button type="button" onClick={addExistingPatient} variant="outline">
                <Plus className="h-4 w-4" />
                Ajouter
              </Button>
            </div>
          </div>

          <div className="relative mb-3">
            <input
              value={patientSearch}
              onFocus={() => setShowPatientSuggestions(true)}
              onChange={(event) => {
                setPatientSearch(event.target.value);
                setShowPatientSuggestions(true);
              }}
              placeholder="Rechercher patient existant: nom, prenom, telephone, ville"
              className={`${inputClass} w-full`}
            />
            {showPatientSuggestions && patientSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-10 z-50 rounded-lg border bg-background p-2 shadow-xl">
                <div className="mb-1 flex items-center justify-between text-xs font-semibold text-muted-foreground">
                  <span>Patients deja enregistres</span>
                  <button type="button" onClick={() => setShowPatientSuggestions(false)} className="text-muted-foreground">
                    Fermer
                  </button>
                </div>
                <div className="grid gap-1">
                  {patientSuggestions.map((patient) => (
                    <button
                      key={patient.id}
                      type="button"
                      onClick={() => addSuggestedPatient(patient)}
                      className="flex items-center justify-between rounded-md px-2 py-2 text-left text-sm hover:bg-muted"
                    >
                      <span className="font-medium">
                        {patient.nom} {patient.prenom}
                      </span>
                      <span className="text-right text-xs text-muted-foreground">
                        {patient.tel ? `${patient.tel} · ` : ""}
                        {patient.ville || "ville ?"} · {getActeLabel(patient.acte)} · {patient.lieu}
                        {soins.some((soin) => soin.patient_id === patient.id) && (
                          <span className="ml-2 rounded bg-muted px-1.5 py-0.5">deja ajoute</span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <form onSubmit={createPatientAndSoin} className="grid gap-3 xl:grid-cols-[1fr_150px_190px_220px_auto]">
            <div className="grid gap-2 md:grid-cols-4">
              <div className="relative">
                <input
                  value={patientForm.nom}
                  onChange={(event) => { setPatientForm((form) => ({ ...form, nom: event.target.value })); setShowSugg(true); }}
                  onFocus={() => setShowSugg(true)}
                  onBlur={() => setTimeout(() => setShowSugg(false), 150)}
                  placeholder="Nom"
                  className={`${inputClass} w-full`}
                />
                {showSugg && creationSuggestions.length > 0 && (
                  <div className="absolute left-0 top-full z-50 mt-1 w-[340px] max-w-[90vw] overflow-hidden rounded-md border border-input bg-background shadow-lg">
                    <div className="border-b border-input px-3 py-1.5 text-[11px] font-semibold text-muted-foreground">
                      Patients déjà créés
                    </div>
                    {creationSuggestions.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onMouseDown={(event) => { event.preventDefault(); setShowSugg(false); addPatientToDay(p, "Patient existant ajouté à la journée"); }}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
                      >
                        <span className="font-medium">{p.nom} {p.prenom}</span>
                        <span className="truncate text-xs text-muted-foreground">{[p.ville, p.tel].filter(Boolean).join(" · ")}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <input
                value={patientForm.prenom}
                onChange={(event) => { setPatientForm((form) => ({ ...form, prenom: event.target.value })); setShowSugg(true); }}
                onFocus={() => setShowSugg(true)}
                onBlur={() => setTimeout(() => setShowSugg(false), 150)}
                placeholder="Prenom"
                className={inputClass}
              />
              <input
                value={patientForm.tel}
                onChange={(event) => setPatientForm((form) => ({ ...form, tel: event.target.value }))}
                placeholder="Telephone"
                className={inputClass}
              />
              <input
                value={patientForm.ville}
                onChange={(event) => setPatientForm((form) => ({ ...form, ville: event.target.value }))}
                placeholder="Courchelettes / Libercourt / autre"
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-2 gap-1">
              {(["cabinet", "domicile"] as Lieu[]).map((lieu) => (
                <button
                  key={lieu}
                  type="button"
                  onClick={() => setPatientForm((form) => ({ ...form, lieu }))}
                  className={`h-9 rounded-md border px-2 text-sm font-medium ${
                    patientForm.lieu === lieu
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input bg-background text-muted-foreground"
                  }`}
                >
                  {lieu === "cabinet" ? "Cab" : "Dom"}
                </button>
              ))}
            </div>

            <select
              value={patientForm.acte}
              onChange={(event) => setPatientForm((form) => ({ ...form, acte: event.target.value as ActeSoin }))}
              className={inputClass}
            >
              {ACTES.map((acte) => (
                <option key={acte.value} value={acte.value}>
                  {acte.label}
                </option>
              ))}
            </select>

            <div className="flex min-w-0 gap-1">
              {quickTarifs.map((tarif) => (
                <button
                  key={tarif}
                  type="button"
                  onClick={() => setQuickMontant(tarif)}
                  className={`h-9 rounded-md border px-3 text-sm font-semibold ${
                    quickMontant === tarif ? "border-sky-600 bg-sky-600 text-white" : "border-input bg-background"
                  }`}
                >
                  {formatEuro(tarif)}
                </button>
              ))}
              <input
                type="number"
                min={0}
                step={0.5}
                value={quickMontant}
                onChange={(event) => setQuickMontant(Number(event.target.value))}
                className={`${inputClass} w-24`}
              />
            </div>

            <Button type="submit" className="h-9">
              <Plus className="h-4 w-4" />
              Ajouter
            </Button>
          </form>
        </section>
        )}

        {loading ? (
          <section className="rounded-lg border bg-card py-12 text-center text-sm text-muted-foreground shadow-sm">
            Chargement de la journee...
          </section>
        ) : (
          <>
            <section className="grid gap-4 xl:grid-cols-2">
              {renderLieu("cabinet")}
              {renderLieu("domicile")}
            </section>
            {renderRecap()}
          </>
        )}
      </main>
    </div>
  );
};

export default JourneePage;
