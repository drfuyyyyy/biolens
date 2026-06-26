import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ReceiptText, CalendarCheck, ScanLine, BookText, Shield,
  ArrowRight, Euro, FileSearch, BookOpen, ShieldCheck,
  RefreshCw, CheckCircle2, AlertCircle, MapPin, Save,
  FileText, Zap, Lock,
} from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { localPatients, planningConfig, type PlanningConfig } from "@/lib/localDb";
import { soinsApi } from "@/lib/api";

// ── Chaque section répond à UNE question ──────────────────────────────────────

const SECTIONS = [
  {
    path: "/factures-rapides",
    icon: FileText,
    accentIcon: Zap,
    label: "Factures rapides",
    question: "Je veux une facture tout de suite ?",
    description: "Génère une facture PDF en quelques secondes : lieu, client, paiement.",
    color: { h: 199, s: 89, l: 48 },
  },
  {
    path: "/facturation",
    icon: ReceiptText,
    accentIcon: Euro,
    label: "Facturation",
    question: "Qu'est-ce que je dois facturer ?",
    description: "Actes en attente, télétransmission, paiements reçus et impayés.",
    color: { h: 210, s: 88, l: 50 },
  },
  {
    path: "/bilan",
    icon: CalendarCheck,
    accentIcon: FileSearch,
    label: "Bilan du jour",
    question: "Comment s'est passée ma journée ?",
    description: "Résumé quotidien des soins réalisés, encaissés et des absences.",
    color: { h: 152, s: 58, l: 38 },
  },
  {
    path: "/scans",
    icon: ScanLine,
    accentIcon: FileSearch,
    label: "Scans & ordonnances",
    question: "Quels documents sont arrivés ?",
    description: "Ordonnances scannées, documents en attente de traitement.",
    color: { h: 270, s: 58, l: 52 },
  },
  {
    path: "/comptabilite",
    icon: BookText,
    accentIcon: BookOpen,
    label: "Comptabilité",
    question: "Comment se porte mon activité ?",
    description: "Journaux, dépenses, bilan annuel 2035 et résultat fiscal.",
    color: { h: 38, s: 85, l: 48 },
  },
  {
    path: "/conformite",
    icon: Shield,
    accentIcon: ShieldCheck,
    label: "RGPD & Conformité",
    question: "Suis-je en règle avec mes obligations ?",
    description: "Registre des traitements, journal d'audit et consentements patients.",
    color: { h: 0, s: 70, l: 50 },
  },
  {
    path: "/securite",
    icon: Lock,
    accentIcon: ShieldCheck,
    label: "Verrouillage",
    question: "Comment protéger l'écran en mon absence ?",
    description: "Code PIN et verrouillage automatique après inactivité (Cmd/Ctrl + L).",
    color: { h: 245, s: 58, l: 51 },
  },
];

const JOURS = [
  { key: "lundi",    label: "Lundi" },
  { key: "mardi",    label: "Mardi" },
  { key: "mercredi", label: "Mercredi" },
  { key: "jeudi",    label: "Jeudi" },
  { key: "vendredi", label: "Vendredi" },
  { key: "samedi",   label: "Samedi" },
] as const;

const GestionPage = () => {
  const navigate = useNavigate();
  const [syncState, setSyncState] = useState<"idle" | "running" | "done" | "error">("idle");
  const [syncResult, setSyncResult] = useState<{ created: number; skipped: number } | null>(null);
  const [planning, setPlanning] = useState<PlanningConfig>(() => planningConfig.get());
  const [planningSaved, setPlanningSaved] = useState(false);

  const savePlanning = () => {
    planningConfig.set(planning);
    setPlanningSaved(true);
    setTimeout(() => setPlanningSaved(false), 2000);
  };

  const syncAllPatients = async () => {
    setSyncState("running");
    setSyncResult(null);

    try {
      const allSoinsPatients = await soinsApi.listPatients();
      let created = 0;
      let skipped = 0;

      for (const p of allSoinsPatients) {
        const nom = p.nom?.trim() || "";
        const prenom = p.prenom?.trim() || "";
        if (!nom) continue;
        const existing = localPatients.list().some(
          (lp) => lp.last_name.toLowerCase() === nom.toLowerCase() &&
                  lp.first_name.toLowerCase() === prenom.toLowerCase()
        );
        if (existing) { skipped++; continue; }

        const notes = [
          p.tel     ? `Tél : ${p.tel}`         : "",
          p.adresse ? `Adresse : ${p.adresse}` : "",
          p.ville   ? `Ville : ${p.ville}`     : "",
        ].filter(Boolean).join("\n");

        localPatients.create({
          first_name: prenom, last_name: nom,
          date_of_birth: null, gender: "non_specifie",
          height_cm: null, weight_kg: null, shoe_size: null,
          sport_activity: "", medical_history: "", notes,
          analysis_count: 0, last_analysis: null,
        });
        created++;
      }

      setSyncResult({ created, skipped });
      setSyncState("done");
    } catch {
      setSyncState("error");
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: "hsl(240 6% 97%)", fontFamily: "'Inter', sans-serif" }}>
      <AppHeader />

      <main style={{ maxWidth: 900, margin: "0 auto", padding: "32px 24px" }}>

        {/* Header */}
        <div style={{ marginBottom: 36 }}>
          <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "hsl(240 5% 55%)", marginBottom: 8 }}>
            Administration
          </p>
          <h1 style={{ fontSize: 28, fontWeight: 700, color: "hsl(240 5% 12%)", margin: 0 }}>
            Gestion
          </h1>
          <p style={{ fontSize: 14, color: "hsl(240 5% 48%)", marginTop: 8 }}>
            Facturation, comptabilité, documents et conformité réglementaire.
          </p>
        </div>

        {/* ── Sync patients banner ── */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16,
          padding: "16px 20px", borderRadius: 14, marginBottom: 28,
          background: syncState === "done" ? "hsl(152 55% 38% / 0.07)" : "hsl(245 58% 51% / 0.06)",
          border: `1.5px solid ${syncState === "done" ? "hsl(152 55% 38% / 0.25)" : "hsl(245 58% 51% / 0.2)"}`,
        }}>
          <div>
            <p style={{ fontSize: 13, fontWeight: 700, color: "hsl(240 5% 14%)", margin: 0 }}>
              Synchroniser les patients du planning → Dossiers
            </p>
            <p style={{ fontSize: 12, color: "hsl(240 5% 50%)", marginTop: 3 }}>
              {syncState === "done" && syncResult
                ? `✓ ${syncResult.created} dossier${syncResult.created > 1 ? "s" : ""} créé${syncResult.created > 1 ? "s" : ""} · ${syncResult.skipped} déjà présents`
                : syncState === "error"
                  ? "Erreur — vérifie que le backend Python est lancé"
                  : "Importe tous tes patients existants du planning dans Dossiers."}
            </p>
          </div>
          <button
            onClick={syncAllPatients}
            disabled={syncState === "running"}
            style={{
              display: "flex", alignItems: "center", gap: 7,
              padding: "9px 18px", borderRadius: 10, border: "none",
              background: syncState === "done" ? "hsl(152 55% 38%)" : "hsl(245 58% 51%)",
              color: "#fff", cursor: syncState === "running" ? "wait" : "pointer",
              fontSize: 13, fontWeight: 700, fontFamily: "'Inter', sans-serif",
              opacity: syncState === "running" ? 0.7 : 1,
              flexShrink: 0,
            }}
          >
            {syncState === "running"
              ? <><RefreshCw size={14} style={{ animation: "spin 1s linear infinite" }} /> Synchronisation…</>
              : syncState === "done"
                ? <><CheckCircle2 size={14} /> Synchronisé</>
                : syncState === "error"
                  ? <><AlertCircle size={14} /> Réessayer</>
                  : <><RefreshCw size={14} /> Synchroniser</>
            }
          </button>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

        {/* ── Config planning ── */}
        <div style={{
          padding: "20px 24px", borderRadius: 16, marginBottom: 20,
          background: "#fff", border: "1.5px solid hsl(240 6% 88%)",
          boxShadow: "0 2px 8px rgba(15,23,42,0.04)",
        }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 40, height: 40, borderRadius: 11, background: "hsl(168 55% 38% / 0.1)", border: "1.5px solid hsl(168 55% 38% / 0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <MapPin size={18} color="hsl(168 45% 35%)" />
              </div>
              <div>
                <div style={{ fontSize: 15, fontWeight: 700, color: "hsl(240 5% 12%)" }}>Planning des lieux</div>
                <div style={{ fontSize: 12, color: "hsl(240 5% 50%)", marginTop: 2 }}>Ville affichée sur le dashboard pour chaque jour de la semaine</div>
              </div>
            </div>
            <button
              onClick={savePlanning}
              style={{
                display: "flex", alignItems: "center", gap: 6, padding: "8px 16px",
                borderRadius: 10, border: "none",
                background: planningSaved ? "hsl(152 55% 38%)" : "hsl(245 58% 51%)",
                color: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600,
                fontFamily: "'Inter', sans-serif", transition: "background 0.2s",
              }}
            >
              {planningSaved ? <><CheckCircle2 size={14} /> Sauvegardé</> : <><Save size={14} /> Enregistrer</>}
            </button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
            {JOURS.map(({ key, label }) => (
              <div key={key}>
                <label style={{ display: "block", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "hsl(240 5% 52%)", marginBottom: 5 }}>
                  {label}
                </label>
                <input
                  type="text"
                  value={planning[key]}
                  onChange={(e) => setPlanning((p) => ({ ...p, [key]: e.target.value }))}
                  placeholder="(aucun)"
                  style={{
                    width: "100%", boxSizing: "border-box",
                    padding: "8px 10px", borderRadius: 8,
                    border: planning[key] ? "1.5px solid hsl(245 58% 51% / 0.4)" : "1.5px solid hsl(240 6% 86%)",
                    fontSize: 13, fontFamily: "'Inter', sans-serif",
                    color: "hsl(240 5% 14%)", outline: "none", background: "#fafafa",
                  }}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Section cards */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {SECTIONS.map((section, i) => (
            <SectionCard key={section.path} section={section} index={i} onNavigate={() => navigate(section.path)} />
          ))}
        </div>
      </main>
    </div>
  );
};

// ── Section card ──────────────────────────────────────────────────────────────

function SectionCard({
  section, index, onNavigate,
}: {
  section: typeof SECTIONS[number];
  index: number;
  onNavigate: () => void;
}) {
  const { h, s, l } = section.color;
  const c = (lightness: number, alpha = 1) => `hsla(${h} ${s}% ${lightness}% / ${alpha})`;
  const Icon = section.icon;

  return (
    <motion.button
      onClick={onNavigate}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, type: "spring", stiffness: 320, damping: 26 }}
      whileHover={{ scale: 1.01, y: -1 }}
      whileTap={{ scale: 0.99 }}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 20,
        padding: "20px 24px",
        borderRadius: 16,
        border: `1.5px solid ${c(l, 0.15)}`,
        background: "#ffffff",
        cursor: "pointer",
        textAlign: "left",
        width: "100%",
        boxShadow: `0 2px 8px ${c(l, 0.08)}`,
        transition: "box-shadow 0.15s",
      }}
    >
      {/* Icon tile */}
      <div style={{
        width: 48,
        height: 48,
        borderRadius: 13,
        background: c(l, 0.1),
        border: `1.5px solid ${c(l, 0.2)}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}>
        <Icon size={22} color={c(l - 6)} strokeWidth={1.8} />
      </div>

      {/* Text */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: "hsl(240 5% 12%)" }}>
            {section.label}
          </span>
          <span style={{
            fontSize: 12,
            fontWeight: 500,
            color: c(l - 4),
            background: c(l, 0.08),
            border: `1px solid ${c(l, 0.18)}`,
            borderRadius: 6,
            padding: "1px 8px",
          }}>
            {section.question}
          </span>
        </div>
        <p style={{ fontSize: 13, color: "hsl(240 5% 48%)", margin: "4px 0 0", lineHeight: 1.5 }}>
          {section.description}
        </p>
      </div>

      {/* Arrow */}
      <ArrowRight size={18} color="hsl(240 5% 65%)" style={{ flexShrink: 0 }} />
    </motion.button>
  );
}

export default GestionPage;
