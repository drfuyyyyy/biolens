import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Activity, Footprints, Stethoscope, User, FileText, ClipboardList, Layers, Receipt, Download, HeartPulse, ScrollText } from "lucide-react";
import { toast } from "sonner";
import { localPatients, localScans } from "@/lib/localDb";
import { DocumentScanner } from "@/components/DocumentScanner";
import { PanelDiabete } from "@/components/patient/PanelDiabete";
import { PanelCompteRendu } from "@/components/patient/PanelCompteRendu";
import { PanelFactureGen } from "@/components/patient/PanelFactureGen";
import { FactureRapideForm } from "@/components/FactureRapide/FactureRapideForm";
import { PanelSoinClinique } from "@/components/patient/PanelSoinClinique";
import AppHeader from "@/components/AppHeader";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Patient {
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
}

interface Analysis {
  id: string;
  analysis_date: string;
  global_scores: Record<string, number> | null;
  patient_height_cm: number | null;
  notes: string;
}

type BookId = "infos" | "soins" | "analyses" | "ortheses" | "ordonnance" | "prescription" | "so" | "facture" | "diabete" | "cr";

// ── 3D Book shelf ─────────────────────────────────────────────────────────────

const W = 28;
const H = 120;
const D = 88;
const PAD = 12;

interface BookProps {
  label: string;
  sublabel?: string;
  description?: string;
  color: string;
  icon: React.ReactNode;
  isOpen: boolean;
  onClick: () => void;
}

function Book3D({ label, sublabel, description, color, icon, isOpen, onClick }: BookProps) {
  const [hovered, setHovered] = useState(false);

  const containerStyle: React.CSSProperties = {
    width: isOpen ? D + PAD : W + PAD,
    height: H,
    display: "grid",
    placeItems: "center",
    transformStyle: "preserve-3d",
    transform: isOpen
      ? "translateZ(0)"
      : hovered
        ? `translateY(-10px) translateZ(${D / -2}px)`
        : `translateZ(${D / -2}px)`,
    transition: "transform 0.3s cubic-bezier(.34,1.56,.64,1), width 0.3s",
    cursor: "pointer",
    userSelect: "none",
  };

  const bookStyle: React.CSSProperties = {
    width: W,
    height: H,
    position: "relative",
    transformStyle: "preserve-3d",
    transform: isOpen ? `translateZ(${W / -2}px) rotateY(-90deg)` : "none",
    transition: "transform 0.3s cubic-bezier(.34,1.56,.64,1)",
  };

  const face = (n: 1 | 2 | 3 | 4): React.CSSProperties => {
    const base: React.CSSProperties = { position: "absolute", transition: "background-color 0.3s" };
    if (n === 1) return { ...base, height: H, width: W, transform: `rotateY(0deg) translateZ(${D / 2}px)`, background: isOpen ? "#64748b" : "#f1f5f9", overflow: "hidden", borderRadius: "0 2px 2px 0" };
    if (n === 2) return { ...base, height: H, width: W, transform: `rotateY(180deg) translateZ(${D / 2}px)`, background: isOpen ? "#64748b" : "#f1f5f9" };
    if (n === 3) return { ...base, height: H, width: D, left: -W, transform: `rotateY(90deg) translateZ(${W / 2}px)`, background: isOpen ? "#f8fafc" : color, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 };
    return { ...base, height: H, width: D, left: -W, transform: `rotateY(-90deg) translateZ(${W / 2}px)`, background: isOpen ? "#f8fafc" : "#94a3b8" };
  };

  return (
    <div
      style={{ ...containerStyle, position: "relative" }}
      onClick={onClick}
      onMouseEnter={() => !isOpen && setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Tooltip */}
      {hovered && !isOpen && description && (
        <div style={{
          position: "absolute",
          bottom: "calc(100% + 10px)",
          left: "50%",
          transform: "translateX(-50%)",
          background: "hsl(240 10% 14%)",
          color: "#fff",
          borderRadius: 10,
          padding: "7px 11px",
          fontSize: 11,
          fontWeight: 500,
          fontFamily: "'Inter', sans-serif",
          whiteSpace: "nowrap",
          pointerEvents: "none",
          zIndex: 99,
          boxShadow: "0 4px 16px rgba(0,0,0,0.25)",
          lineHeight: 1.5,
        }}>
          <div style={{ fontWeight: 700, fontSize: 12, color: color, marginBottom: 1 }}>{label}</div>
          {description}
          <div style={{
            position: "absolute", bottom: -5, left: "50%", transform: "translateX(-50%)",
            width: 10, height: 10, background: "hsl(240 10% 14%)",
            clipPath: "polygon(0 0, 100% 0, 50% 100%)",
          }} />
        </div>
      )}
      <div style={bookStyle}>
        {/* Front cover */}
        <div style={face(1)}>
          <span style={{
            display: "block",
            transform: "rotateZ(90deg) translateX(8px)",
            marginTop: 20,
            whiteSpace: "nowrap",
            fontSize: 11,
            fontWeight: 700,
            color: "#64748b",
            fontFamily: "'Inter', sans-serif",
          }}>
            {label}
          </span>
        </div>

        {/* Back cover */}
        <div style={face(2)} />

        {/* Spine — visible when closed, becomes "pages" when open */}
        <div style={face(3)}>
          <div style={{ color: isOpen ? "#475569" : "#fff", fontSize: 20, transition: "color 0.3s" }}>
            {icon}
          </div>
          <span style={{
            whiteSpace: "nowrap",
            textAlign: "center",
            fontSize: 12,
            fontWeight: 800,
            color: isOpen ? "#475569" : "#fff",
            transition: "color 0.3s",
            fontFamily: "'Inter', sans-serif",
            letterSpacing: "0.04em",
          }}>
            {label}
          </span>
          {sublabel && (
            <span style={{
              fontSize: 9,
              color: isOpen ? "#94a3b8" : "rgba(255,255,255,0.75)",
              transition: "color 0.3s",
              fontFamily: "'Inter', sans-serif",
            }}>
              {sublabel}
            </span>
          )}
        </div>

        {/* Right side */}
        <div style={face(4)} />
      </div>
    </div>
  );
}

// ── Content panels ─────────────────────────────────────────────────────────────

function PanelInfos({ patient, onSaved }: { patient: Patient; onSaved: (p: Patient) => void }) {
  const [form, setForm] = useState({
    first_name: patient.first_name,
    last_name: patient.last_name,
    date_of_birth: patient.date_of_birth ?? "",
    gender: patient.gender,
    height_cm: patient.height_cm?.toString() ?? "",
    weight_kg: patient.weight_kg?.toString() ?? "",
    shoe_size: patient.shoe_size ?? "",
    sport_activity: patient.sport_activity,
    medical_history: patient.medical_history,
    notes: patient.notes,
  });
  const [saving, setSaving] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChange = (key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => save({ ...form, [key]: value }), 900);
  };

  const save = (data: typeof form) => {
    setSaving(true);
    localPatients.update(patient.id, {
      first_name: data.first_name.trim(),
      last_name: data.last_name.trim(),
      date_of_birth: data.date_of_birth || null,
      gender: data.gender,
      height_cm: data.height_cm ? parseFloat(data.height_cm) : null,
      weight_kg: data.weight_kg ? parseFloat(data.weight_kg) : null,
      shoe_size: data.shoe_size || null,
      sport_activity: data.sport_activity,
      medical_history: data.medical_history,
      notes: data.notes,
    });
    setSaving(false);
    toast.success("Infos patient sauvegardées", { duration: 1200 });
    onSaved({ ...patient, ...data, height_cm: data.height_cm ? parseFloat(data.height_cm) : null, weight_kg: data.weight_kg ? parseFloat(data.weight_kg) : null });
  };

  const inputCls = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 transition-all";
  const labelCls = "block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1";

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-800">Informations patient</h2>
        {saving && <span className="text-xs text-indigo-500 font-medium animate-pulse">Sauvegarde...</span>}
        {!saving && <span className="text-xs text-emerald-500 font-medium">Sauvegarde auto active</span>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className={labelCls}>Prenom</label><input className={inputCls} value={form.first_name} onChange={(e) => handleChange("first_name", e.target.value)} /></div>
        <div><label className={labelCls}>Nom</label><input className={inputCls} value={form.last_name} onChange={(e) => handleChange("last_name", e.target.value)} /></div>
        <div><label className={labelCls}>Date de naissance</label><input type="date" className={inputCls} value={form.date_of_birth} onChange={(e) => handleChange("date_of_birth", e.target.value)} /></div>
        <div><label className={labelCls}>Genre</label>
          <select className={inputCls} value={form.gender} onChange={(e) => handleChange("gender", e.target.value)}>
            <option value="non_specifie">Non specifie</option>
            <option value="homme">Homme</option>
            <option value="femme">Femme</option>
          </select>
        </div>
        <div><label className={labelCls}>Taille (cm)</label><input type="number" className={inputCls} value={form.height_cm} onChange={(e) => handleChange("height_cm", e.target.value)} /></div>
        <div><label className={labelCls}>Poids (kg)</label><input type="number" className={inputCls} value={form.weight_kg} onChange={(e) => handleChange("weight_kg", e.target.value)} /></div>
        <div><label className={labelCls}>Pointure</label><input className={inputCls} value={form.shoe_size} onChange={(e) => handleChange("shoe_size", e.target.value)} /></div>
        <div><label className={labelCls}>Activite sportive</label><input className={inputCls} value={form.sport_activity} onChange={(e) => handleChange("sport_activity", e.target.value)} /></div>
      </div>

      <div><label className={labelCls}>Antecedents medicaux</label><textarea rows={3} className={`${inputCls} resize-none`} value={form.medical_history} onChange={(e) => handleChange("medical_history", e.target.value)} /></div>
      <div><label className={labelCls}>Notes</label><textarea rows={2} className={`${inputCls} resize-none`} value={form.notes} onChange={(e) => handleChange("notes", e.target.value)} /></div>
    </div>
  );
}

function PanelSoins({ patient }: { patient: Patient }) {
  const navigate = useNavigate();
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="flex flex-col gap-5">
      <PanelSoinClinique patient={patient} />

      <div className="flex flex-col gap-2">
        <p className="text-xs text-slate-500">
          Les passages et encaissements sont gérés dans l'agenda journalier.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            onClick={() => navigate(`/soins/${today}`)}
            className="flex items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-left hover:border-teal-300 transition-colors"
          >
            <Stethoscope className="h-5 w-5 text-teal-600 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-teal-800">Session aujourd'hui</div>
              <div className="text-xs text-teal-600">Ouvrir la journee du {new Date().toLocaleDateString("fr-FR")}</div>
            </div>
          </button>
          <button
            onClick={() => navigate("/soins")}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left hover:border-indigo-300 transition-colors"
          >
            <Activity className="h-5 w-5 text-slate-500 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-slate-700">Agenda complet</div>
              <div className="text-xs text-slate-500">Vue mensuelle des sessions</div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}

function PanelAnalyses({ patient, analyses, onNewAnalysis }: { patient: Patient; analyses: Analysis[]; onNewAnalysis: () => void }) {
  const formatScore = (scores: Record<string, number> | null) => {
    if (!scores) return null;
    const vals = Object.values(scores).filter((v) => typeof v === "number");
    if (!vals.length) return null;
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-800">Examens cliniques</h2>
        <button
          onClick={onNewAnalysis}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
        >
          + Nouvel examen
        </button>
      </div>

      {analyses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
          <p className="text-sm text-slate-500">Aucun examen clinique enregistre.</p>
          <button onClick={onNewAnalysis} className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors">
            Demarrer le premier examen
          </button>
        </div>
      ) : (
        <div className="grid gap-2">
          {analyses.map((a) => {
            const avg = formatScore(a.global_scores);
            return (
              <button
                key={a.id}
                onClick={onNewAnalysis}
                className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-indigo-300 transition-colors"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 font-bold text-sm">
                  {avg ?? "—"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-800">
                    {new Date(a.analysis_date).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}
                  </div>
                  {a.notes && <div className="truncate text-xs text-slate-500">{a.notes}</div>}
                </div>
                {avg !== null && (
                  <div className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${avg >= 70 ? "bg-emerald-100 text-emerald-700" : avg >= 45 ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700"}`}>
                    {avg}/100
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PanelOrtheses({ patient }: { patient: Patient }) {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-base font-semibold text-slate-800">Ortheses sur mesure</h2>
      <p className="text-sm text-slate-500">
        Concevez les ortheses plantaires de <strong>{patient.first_name} {patient.last_name}</strong> avec le module BioLens v2 : bilan clinique, empreinte, conception 3D et export STL.
      </p>
      <button
        onClick={() => navigate("/biolens-v2")}
        className="flex items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-5 py-4 text-left hover:border-indigo-400 hover:bg-indigo-100 transition-colors"
      >
        <Footprints className="h-6 w-6 text-indigo-600 shrink-0" />
        <div>
          <div className="text-sm font-semibold text-indigo-800">Ouvrir BioLens v2</div>
          <div className="text-xs text-indigo-500">Bilan · Empreinte · Conception · Export STL</div>
        </div>
      </button>
    </div>
  );
}

function PanelOrdonnance({ patient }: { patient: Patient }) {
  return <DocumentScanner patientId={patient.id} type="ordonnance" color="#0ea5e9" label="Ordonnances" />;
}

function PanelPrescription({ patient }: { patient: Patient }) {
  return <DocumentScanner patientId={patient.id} type="prescription" color="#10b981" label="Prescriptions" />;
}

function PanelSO({ patient }: { patient: Patient }) {
  return <DocumentScanner patientId={patient.id} type="so" color="#f97316" label="Semelles Orthopédiques" />;
}

function PanelFacture({ patient }: { patient: Patient }) {
  const [tab, setTab] = useState<"rapide" | "honoraires">("rapide");
  const civilite = patient.gender === "homme" ? "M." : "Mme";

  const segBtn = (key: "rapide" | "honoraires"): React.CSSProperties => ({
    padding: "8px 16px", borderRadius: 9, cursor: "pointer", fontSize: 13, fontWeight: 700,
    border: tab === key ? "1.5px solid hsl(210 88% 50%)" : "1.5px solid hsl(240 6% 86%)",
    background: tab === key ? "hsl(210 88% 50% / 0.08)" : "#fff",
    color: tab === key ? "hsl(210 88% 40%)" : "hsl(240 5% 45%)",
    fontFamily: "'Inter',sans-serif",
  });

  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        <button onClick={() => setTab("rapide")} style={segBtn("rapide")}>⚡ Facture rapide</button>
        <button onClick={() => setTab("honoraires")} style={segBtn("honoraires")}>Note d'honoraires</button>
      </div>
      {tab === "rapide" ? (
        <FactureRapideForm
          embedded
          initial={{ civilite, prenom: patient.first_name, nom: patient.last_name }}
        />
      ) : (
        <PanelFactureGen patient={patient} />
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

const BOOKS: { id: BookId; label: string; sublabel: string; description: string; color: string; icon: React.ReactNode }[] = [
  { id: "infos",        label: "Infos",     sublabel: "Identite",     description: "Coordonnées, taille, poids, pointure, antécédents", color: "#f59e0b", icon: <User size={18} /> },
  { id: "soins",        label: "Soins",     sublabel: "Sessions",     description: "Sessions de soins podologiques et suivi", color: "#0d9488", icon: <Stethoscope size={18} /> },
  { id: "analyses",     label: "Examen",    sublabel: "Clinique",     description: "Examens posturaux et bilans cliniques", color: "#6366f1", icon: <Activity size={18} /> },
  { id: "ortheses",     label: "Ortheses",  sublabel: "BioLens v2",   description: "Conception et suivi des orthèses sur mesure", color: "#8b5cf6", icon: <Footprints size={18} /> },
  { id: "ordonnance",   label: "Ordo",      sublabel: "Ordonnances",  description: "Scan et archivage des ordonnances médicales", color: "#0ea5e9", icon: <FileText size={18} /> },
  { id: "prescription", label: "Prescrip.", sublabel: "Prescriptions", description: "Prescriptions podologiques et comptes-rendus", color: "#10b981", icon: <ClipboardList size={18} /> },
  { id: "so",           label: "S.O.",      sublabel: "Semelles",     description: "Documents liés aux semelles orthopédiques", color: "#f97316", icon: <Layers size={18} /> },
  { id: "facture",      label: "Facture",   sublabel: "Facturation",  description: "Factures, devis et documents comptables", color: "#e11d48", icon: <Receipt size={18} /> },
  { id: "diabete",      label: "Diabète",   sublabel: "Suivi pied",   description: "Wagner, monofilament, IPS, photos plaies", color: "#0891b2", icon: <HeartPulse size={18} /> },
  { id: "cr",           label: "CR",        sublabel: "Compte-rendu", description: "Comptes-rendus podologiques à envoyer au médecin", color: "#7c3aed", icon: <ScrollText size={18} /> },
];

const PatientDossier = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [loading, setLoading] = useState(true);
  const initialBook = (searchParams.get("book") as BookId | null) ?? "infos";
  const [openBook, setOpenBook] = useState<BookId>(initialBook);

  useEffect(() => {
    if (!id) return;
    const load = () => {
      const p = localPatients.get(id);
      if (p) setPatient(p as Patient);
      setLoading(false);
    };
    load();
  }, [id]);

  const exportPDF = () => {
    if (!patient) return;

    const TYPES = [
      { key: "ordonnance" as const,   label: "Ordonnances" },
      { key: "prescription" as const, label: "Prescriptions" },
      { key: "so" as const,           label: "Semelles orthopédiques" },
      { key: "facture" as const,      label: "Factures" },
    ];

    const scansByType = TYPES.map((t) => ({
      ...t,
      scans: localScans.list(patient.id, t.key),
    })).filter((t) => t.scans.length > 0);

    const totalScans = scansByType.reduce((n, t) => n + t.scans.length, 0);

    const age = patient.date_of_birth
      ? `${new Date().getFullYear() - new Date(patient.date_of_birth).getFullYear()} ans`
      : "";

    const rows = [
      patient.date_of_birth && ["Date de naissance", new Date(patient.date_of_birth).toLocaleDateString("fr-FR")],
      age && ["Âge", age],
      patient.gender !== "non_specifie" && ["Genre", patient.gender === "homme" ? "Homme" : "Femme"],
      patient.height_cm && ["Taille", `${patient.height_cm} cm`],
      patient.weight_kg && ["Poids", `${patient.weight_kg} kg`],
      patient.shoe_size && ["Pointure", patient.shoe_size],
      patient.sport_activity && ["Activité", patient.sport_activity],
    ].filter(Boolean) as [string, string][];

    const scanSections = scansByType.map((t) => `
<div class="section">${t.label} (${t.scans.length})</div>
<div class="scans">
  ${t.scans.map((s) => `
  <div class="scan">
    <img src="${s.image}" alt="${t.label}">
    <div class="cap">${s.note ? `<strong>${s.note}</strong><br>` : ""}${new Date(s.created_at).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}</div>
  </div>`).join("")}
</div>`).join("");

    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
<title>Dossier — ${patient.first_name} ${patient.last_name}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;padding:36px 44px;color:#1e293b;font-size:13px}
header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px;padding-bottom:20px;border-bottom:2px solid #e2e8f0}
.logo{font-size:11px;font-weight:800;letter-spacing:.1em;color:#6366f1;text-transform:uppercase}
h1{font-size:22px;font-weight:700;margin-bottom:2px}
.meta{color:#64748b;font-size:11px}
.section{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#94a3b8;border-bottom:1px solid #e2e8f0;padding-bottom:5px;margin:24px 0 12px;page-break-after:avoid}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px 16px;margin-bottom:4px}
.cell .lbl{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#94a3b8;margin-bottom:2px}
.cell .val{font-size:13px;color:#1e293b}
p{line-height:1.65;color:#334155;white-space:pre-wrap}
.scans{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:4px}
.scan{page-break-inside:avoid}
.scan img{width:100%;border:1px solid #e2e8f0;border-radius:5px;display:block;filter:grayscale(1) contrast(1.15) brightness(1.05)}
.scan .cap{font-size:9px;color:#64748b;margin-top:5px;text-align:center;line-height:1.4}
.footer{margin-top:40px;font-size:10px;color:#cbd5e1;display:flex;justify-content:space-between;border-top:1px solid #f1f5f9;padding-top:10px}
@media print{
  body{padding:16px 20px}
  .scans{grid-template-columns:repeat(3,1fr)}
  @page{margin:15mm 15mm}
}
</style></head><body>
<header>
  <div>
    <h1>${patient.first_name} ${patient.last_name}</h1>
    <div class="meta">Généré le ${new Date().toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}${totalScans > 0 ? ` · ${totalScans} document${totalScans > 1 ? "s" : ""}` : ""}</div>
  </div>
  <div class="logo">BioLens</div>
</header>

${rows.length > 0 ? `<div class="section">Informations patient</div><div class="grid">${rows.map(([l, v]) => `<div class="cell"><div class="lbl">${l}</div><div class="val">${v}</div></div>`).join("")}</div>` : ""}
${patient.medical_history ? `<div class="section">Antécédents médicaux</div><p>${patient.medical_history}</p>` : ""}
${patient.notes ? `<div class="section">Notes cliniques</div><p>${patient.notes}</p>` : ""}
${scanSections}
<div class="footer"><span>BioLens</span><span>${patient.first_name} ${patient.last_name}</span><span>${new Date().toLocaleDateString("fr-FR")}</span></div>
<script>window.addEventListener("load",()=>setTimeout(()=>{window.print();},400))</script>
</body></html>`;

    const win = window.open("", "_blank");
    if (!win) { toast.error("Activez les pop-ups pour exporter en PDF."); return; }
    win.document.write(html);
    win.document.close();
  };

  const handleBookClick = useCallback((bookId: BookId) => {
    setOpenBook((prev) => (prev === bookId ? bookId : bookId));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[hsl(240_6%_97%)]">
        <AppHeader />
        <div className="flex items-center justify-center py-32 text-sm text-slate-400">Chargement du dossier...</div>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="min-h-screen bg-[hsl(240_6%_97%)]">
        <AppHeader />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "70vh", gap: 20, padding: 32 }}>
          <div style={{ width: 72, height: 72, borderRadius: 20, background: "hsl(240 6% 92%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <User size={32} color="hsl(240 5% 60%)" />
          </div>
          <div style={{ textAlign: "center" }}>
            <p style={{ fontSize: 18, fontWeight: 700, color: "hsl(240 5% 20%)", margin: "0 0 6px", fontFamily: "'Inter',sans-serif" }}>Dossier introuvable</p>
            <p style={{ fontSize: 13, color: "hsl(240 5% 52%)", margin: 0, fontFamily: "'Inter',sans-serif" }}>Ce patient n'existe pas ou a été supprimé.</p>
          </div>
          <button
            onClick={() => navigate("/patients")}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "11px 22px", borderRadius: 12, border: "none", background: "#6366f1", color: "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}
          >
            <ArrowLeft size={15} /> Retour à la liste
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[hsl(240_6%_97%)] font-sans">
      <AppHeader />

      {/* Breadcrumb */}
      <div style={{ background: "#fff", borderBottom: "1px solid hsl(240 6% 88%)", padding: "10px 24px", display: "flex", alignItems: "center", gap: 12 }}>
        <button
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/patients"))}
          title="Retour à la page précédente"
          style={{ width: 28, height: 28, borderRadius: 8, border: "1px solid hsl(240 6% 88%)", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "hsl(240 5% 50%)" }}
        >
          <ArrowLeft size={14} />
        </button>
        <span style={{ fontSize: 13, color: "hsl(240 5% 40%)", fontWeight: 600 }}>
          {patient.first_name} {patient.last_name}
        </span>
        {patient.date_of_birth && (
          <span style={{ fontSize: 12, color: "hsl(240 5% 55%)" }}>
            {new Date().getFullYear() - new Date(patient.date_of_birth).getFullYear()} ans
          </span>
        )}
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
          {analyses.length > 0 && (
            <span style={{ fontSize: 11, background: "hsl(245 58% 51% / 0.1)", color: "hsl(245 58% 51%)", padding: "2px 8px", borderRadius: 999, fontWeight: 600 }}>
              {analyses.length} examen{analyses.length > 1 ? "s" : ""}
            </span>
          )}
          <button
            onClick={exportPDF}
            title="Exporter le dossier en PDF"
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 8, border: "1px solid hsl(240 6% 86%)", background: "#fff", cursor: "pointer", fontSize: 12, fontWeight: 600, color: "hsl(240 5% 40%)", fontFamily: "'Inter',sans-serif" }}
          >
            <Download size={13} /> PDF
          </button>
        </div>
      </div>

      {/* Book shelf */}
      <div style={{ background: "#fff", borderBottom: "1px solid hsl(240 6% 88%)", padding: "32px 0 0", display: "flex", flexDirection: "column", alignItems: "center", gap: 0 }}>
        <div style={{ display: "flex", gap: 6, perspective: "3500px" }}>
          {BOOKS.map((book) => (
            <Book3D
              key={book.id}
              label={book.label}
              sublabel={book.sublabel}
              description={book.description}
              color={book.color}
              icon={book.icon}
              isOpen={openBook === book.id}
              onClick={() => handleBookClick(book.id)}
            />
          ))}
        </div>

        {/* Active book label bar */}
        <div style={{ display: "flex", gap: 2, marginTop: 8 }}>
          {BOOKS.map((b) => (
            <div key={b.id} style={{
              width: openBook === b.id ? D + PAD : W + PAD,
              height: 3,
              borderRadius: 999,
              background: openBook === b.id ? b.color : "transparent",
              transition: "width 0.3s, background 0.3s",
            }} />
          ))}
        </div>
      </div>

      {/* Content panel */}
      <div style={{ maxWidth: 860, margin: "0 auto", padding: "32px 24px" }}>
        <div style={{
          background: "#fff",
          border: "1px solid hsl(240 6% 88%)",
          borderRadius: 16,
          padding: "28px 28px",
          boxShadow: "0 2px 16px rgba(15,23,42,0.05)",
        }}>
          {openBook === "infos" && <PanelInfos patient={patient} onSaved={setPatient} />}
          {openBook === "soins" && <PanelSoins patient={patient} />}
          {openBook === "analyses" && (
            <PanelAnalyses
              patient={patient}
              analyses={analyses}
              onNewAnalysis={() => navigate(`/analysis/${id}`)}
            />
          )}
          {openBook === "ortheses" && <PanelOrtheses patient={patient} />}
          {openBook === "ordonnance" && <PanelOrdonnance patient={patient} />}
          {openBook === "prescription" && <PanelPrescription patient={patient} />}
          {openBook === "so" && <PanelSO patient={patient} />}
          {openBook === "facture" && <PanelFacture patient={patient} />}
          {openBook === "diabete" && <PanelDiabete patientId={patient.id} />}
          {openBook === "cr" && <PanelCompteRendu patientId={patient.id} patientName={`${patient.first_name} ${patient.last_name}`} />}
        </div>
      </div>
    </div>
  );
};

export default PatientDossier;
