import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  CalendarDays, Euro, Users, AlertCircle, ChevronRight,
  MapPin, Clock, CheckCircle2, Zap, ArrowRight, FileText, ScanLine,
} from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { localPatients, planningConfig } from "@/lib/localDb";
import { useDailySummary, isoToday, formatEuro } from "@/hooks/useDailySummary";
import { soinsApi, type SessionSummary } from "@/lib/api";

// ── Helpers ────────────────────────────────────────────────────────────────────

function todayLabel() {
  return new Date().toLocaleDateString("fr-FR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

const DAY_COLORS = [
  { h: 245, s: 58, l: 51 }, // dim
  { h: 245, s: 58, l: 51 }, // lun
  { h: 168, s: 55, l: 38 }, // mar
  { h: 270, s: 55, l: 48 }, // mer
  { h: 168, s: 55, l: 38 }, // jeu
  { h: 245, s: 58, l: 51 }, // ven
  { h: 38,  s: 85, l: 48 }, // sam
];

function getPlanningInfo(isoDate: string) {
  const day = new Date(`${isoDate}T12:00:00`).getDay(); // 0=dim…6=sam
  const cfg = planningConfig.get();
  const jours: Record<number, string> = { 1: cfg.lundi, 2: cfg.mardi, 3: cfg.mercredi, 4: cfg.jeudi, 5: cfg.vendredi, 6: cfg.samedi };
  const ville = jours[day] || "Remplacement";
  return { ville, color: DAY_COLORS[day] ?? { h: 38, s: 85, l: 48 } };
}

function getMonthRange() {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1, 12);
  const last  = new Date(now.getFullYear(), now.getMonth() + 1, 0, 12);
  return {
    first: first.toISOString().slice(0, 10),
    last:  last.toISOString().slice(0, 10),
  };
}

// ── Types ──────────────────────────────────────────────────────────────────────

interface RecentPatient {
  id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  created_at: string;
}

// ── Page ───────────────────────────────────────────────────────────────────────

const TodayDashboard = () => {
  const navigate = useNavigate();
  const today = isoToday();
  const { data: summary, isLoading: summaryLoading } = useDailySummary(today);
  const planning = getPlanningInfo(today);

  const [session, setSession]           = useState<SessionSummary | null>(null);
  const [monthSessions, setMonthSessions] = useState<SessionSummary[]>([]);
  const [recentPatients, setRecentPatients] = useState<RecentPatient[]>([]);
  const [loadingSession, setLoadingSession] = useState(true);
  const [stalePatients, setStalePatients] = useState(0);

  useEffect(() => {
    soinsApi.getSession(today).then(setSession).catch(() => setSession(null)).finally(() => setLoadingSession(false));
    soinsApi.listSessions().then((all) => {
      const { first, last } = getMonthRange();
      setMonthSessions(all.filter((s) => s.date >= first && s.date <= last));
    }).catch(() => {});
    setRecentPatients(localPatients.list().slice(0, 4) as RecentPatient[]);
    // Alertes : patients sans analyse récente (>6 mois ou jamais)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const stale = localPatients.list().filter((p) =>
      !p.last_analysis || new Date(p.last_analysis) < sixMonthsAgo
    ).length;
    setStalePatients(stale);
  }, [today]);

  const monthEncaisse = monthSessions.reduce((a, s) => a + s.total_encaisse, 0);
  const monthSoins    = monthSessions.reduce((a, s) => a + s.nb_soins_faits, 0);
  const monthImpaye   = monthSessions.reduce((a, s) => a + s.total_impaye, 0);
  const pendingPrescriptions = summary?.actionsToHandle?.scannedPrescriptionsPending?.length ?? 0;
  const pendingFse           = summary?.actionsToHandle?.fseToTransmit?.length ?? 0;
  const unpaidCount          = summary?.actionsToHandle?.unpaidInvoices?.length ?? 0;

  return (
    <div style={{ minHeight: "100vh", background: "hsl(240 6% 97%)", fontFamily: "'Inter', sans-serif" }}>
      <AppHeader />

      <main style={{ maxWidth: 960, margin: "0 auto", padding: "28px 24px 48px" }}>

        {/* ── Greeting ── */}
        <div style={{ marginBottom: 28 }}>
          <p style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "hsl(240 5% 55%)", marginBottom: 6 }}>
            {todayLabel()}
          </p>
          <h1 style={{ fontSize: 30, fontWeight: 800, color: "hsl(240 5% 10%)", margin: 0 }}>
            Bonjour 👋
          </h1>
        </div>

        {/* ── TODAY CARD — action principale ── */}
        <TodayCard
          today={today}
          session={session}
          loading={loadingSession}
          planning={planning}
          onOpen={() => navigate(`/soins/${today}`)}
        />

        {/* ── KPI row ── */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, margin: "20px 0" }}>
          <KpiCard label="Encaissé ce mois" value={formatEuro(monthEncaisse)} icon={Euro} color="hsl(152 55% 38%)" />
          <KpiCard label="Soins réalisés" value={`${monthSoins}`} icon={CheckCircle2} color="hsl(210 88% 50%)" />
          <KpiCard label="Impayés en cours" value={formatEuro(monthImpaye)} icon={AlertCircle} color={monthImpaye > 0 ? "hsl(38 85% 48%)" : "hsl(152 55% 38%)"} />
        </div>

        {/* ── Two-col: Alertes + Derniers patients ── */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 8 }}>

          {/* En attente */}
          <section>
            <SectionTitle>En attente</SectionTitle>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {unpaidCount > 0 && (
                <AlertRow
                  label={`${unpaidCount} facture${unpaidCount > 1 ? "s" : ""} impayée${unpaidCount > 1 ? "s" : ""}`}
                  color="hsl(38 85% 48%)"
                  onClick={() => navigate("/gestion")}
                />
              )}
              {pendingPrescriptions > 0 && (
                <AlertRow
                  label={`${pendingPrescriptions} ordonnance${pendingPrescriptions > 1 ? "s" : ""} à traiter`}
                  color="hsl(270 58% 52%)"
                  onClick={() => navigate("/gestion")}
                />
              )}
              {pendingFse > 0 && (
                <AlertRow
                  label={`${pendingFse} FSE à transmettre`}
                  color="hsl(210 88% 50%)"
                  onClick={() => navigate("/gestion")}
                />
              )}
              {stalePatients > 0 && (
                <AlertRow
                  label={`${stalePatients} patient${stalePatients > 1 ? "s" : ""} sans examen récent`}
                  color="hsl(245 58% 51%)"
                  onClick={() => navigate("/patients")}
                />
              )}
              {unpaidCount === 0 && pendingPrescriptions === 0 && pendingFse === 0 && stalePatients === 0 && (
                <div style={{
                  padding: "14px 16px", borderRadius: 12,
                  background: "hsl(152 55% 38% / 0.07)",
                  border: "1.5px solid hsl(152 55% 38% / 0.2)",
                  fontSize: 13, color: "hsl(152 45% 35%)", fontWeight: 500,
                  display: "flex", alignItems: "center", gap: 8,
                }}>
                  <CheckCircle2 size={14} /> Aucune alerte en attente
                </div>
              )}

              {/* Accès rapide Gestion */}
              <button
                onClick={() => navigate("/gestion")}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  padding: "10px 14px", borderRadius: 10,
                  border: "1.5px solid hsl(240 6% 88%)",
                  background: "#fff", cursor: "pointer",
                  fontSize: 12, fontWeight: 500, color: "hsl(240 5% 44%)",
                  marginTop: 4,
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <FileText size={14} /> Facturation · Compta · RGPD
                </span>
                <ChevronRight size={14} />
              </button>
            </div>
          </section>

          {/* Derniers patients */}
          <section>
            <SectionTitle>Derniers dossiers</SectionTitle>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {recentPatients.map((p) => (
                <PatientRow key={p.id} patient={p} onClick={() => navigate(`/patients/${p.id}`)} />
              ))}
              <button
                onClick={() => navigate("/patients")}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                  padding: "9px 14px", borderRadius: 10,
                  border: "1.5px dashed hsl(240 6% 82%)",
                  background: "transparent", cursor: "pointer",
                  fontSize: 12, fontWeight: 500, color: "hsl(240 5% 55%)",
                  marginTop: 4,
                }}
              >
                <Users size={13} /> Voir tous les dossiers
              </button>
            </div>
          </section>
        </div>

        {/* ── Analyse rapide ── */}
        <div style={{ marginTop: 24 }}>
          <SectionTitle>Accès rapide</SectionTitle>
          <div style={{ display: "flex", gap: 10 }}>
            <QuickBtn icon={ScanLine} label="Scanner une ordonnance" onClick={() => navigate("/scans")} color="hsl(270 58% 52%)" />
            <QuickBtn icon={Zap} label="Analyse posturale rapide" onClick={() => navigate("/analysis-quick")} color="hsl(245 58% 51%)" />
            <QuickBtn icon={CalendarDays} label="Planning du mois" onClick={() => navigate("/soins")} color="hsl(340 72% 52%)" />
          </div>
        </div>

      </main>
    </div>
  );
};

// ── TODAY CARD ────────────────────────────────────────────────────────────────

function TodayCard({ today, session, loading, planning, onOpen }: {
  today: string; session: SessionSummary | null; loading: boolean;
  planning: { ville: string; color: { h: number; s: number; l: number } };
  onOpen: () => void;
}) {
  const { h, s, l } = planning.color;
  const c = (li: number, a = 1) => `hsla(${h} ${s}% ${li}% / ${a})`;

  const status = session?.cloturee
    ? { label: "Clôturée", bg: "hsl(152 55% 38% / 0.1)", color: "hsl(152 45% 32%)", border: "hsl(152 55% 38% / 0.3)" }
    : session && session.nb_soins > 0
      ? { label: "En cours", bg: "hsl(210 88% 50% / 0.1)", color: "hsl(210 70% 38%)", border: "hsl(210 88% 50% / 0.3)" }
      : { label: "À démarrer", bg: c(l, 0.08), color: c(l - 8), border: c(l, 0.25) };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 26 }}
      style={{
        borderRadius: 18,
        background: `linear-gradient(135deg, ${c(l, 0.12)}, ${c(l + 10, 0.06)})`,
        border: `2px solid ${c(l, 0.25)}`,
        padding: "24px 28px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 20,
        boxShadow: `0 4px 24px ${c(l, 0.12)}`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        {/* City icon */}
        <div style={{
          width: 52, height: 52, borderRadius: 16,
          background: c(l),
          display: "flex", alignItems: "center", justifyContent: "center",
          boxShadow: `0 4px 14px ${c(l, 0.4)}`,
          flexShrink: 0,
        }}>
          <MapPin size={24} color="#fff" strokeWidth={2} />
        </div>

        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 20, fontWeight: 800, color: "hsl(240 5% 10%)" }}>
              {planning.ville}
            </span>
            <span style={{
              fontSize: 11, fontWeight: 600, padding: "2px 9px", borderRadius: 20,
              background: status.bg, color: status.color,
              border: `1.5px solid ${status.border}`,
            }}>
              {status.label}
            </span>
          </div>
          <div style={{ fontSize: 13, color: "hsl(240 5% 44%)", display: "flex", gap: 12 }}>
            {loading ? (
              <span>Chargement…</span>
            ) : session ? (
              <>
                <span><strong style={{ color: "hsl(240 5% 20%)" }}>{session.nb_soins_faits}</strong> soins réalisés</span>
                <span><strong style={{ color: "hsl(240 5% 20%)" }}>{formatEuro(session.total_encaisse)}</strong> encaissés</span>
                {session.total_impaye > 0 && (
                  <span style={{ color: "hsl(38 85% 42%)" }}>
                    <strong>{formatEuro(session.total_impaye)}</strong> impayés
                  </span>
                )}
              </>
            ) : (
              <span>Journée non commencée</span>
            )}
          </div>
        </div>
      </div>

      {/* CTA */}
      <motion.button
        onClick={onOpen}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.97 }}
        style={{
          display: "flex", alignItems: "center", gap: 8,
          padding: "12px 22px",
          borderRadius: 12,
          background: c(l),
          color: "#fff",
          border: "none",
          cursor: "pointer",
          fontSize: 14, fontWeight: 700,
          fontFamily: "'Inter', sans-serif",
          boxShadow: `0 4px 14px ${c(l, 0.4)}`,
          flexShrink: 0,
          whiteSpace: "nowrap",
        }}
      >
        Ouvrir la journée <ArrowRight size={16} />
      </motion.button>
    </motion.div>
  );
}

// ── Small components ──────────────────────────────────────────────────────────

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <p style={{
      fontSize: 11, fontWeight: 700, letterSpacing: "0.08em",
      textTransform: "uppercase", color: "hsl(240 5% 50%)",
      marginBottom: 10, marginTop: 0,
    }}>
      {children}
    </p>
  );
}

function KpiCard({ label, value, icon: Icon, color }: { label: string; value: string; icon: React.ElementType; color: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 28, delay: 0.08 }}
      style={{
        padding: "16px 18px", borderRadius: 14,
        background: "#fff",
        border: "1.5px solid hsl(240 6% 90%)",
        boxShadow: "0 2px 8px rgba(15,23,42,0.05)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <div style={{
          width: 30, height: 30, borderRadius: 8,
          background: `${color}18`,
          border: `1px solid ${color}30`,
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <Icon size={15} color={color} strokeWidth={2} />
        </div>
        <span style={{ fontSize: 11, fontWeight: 600, color: "hsl(240 5% 50%)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
          {label}
        </span>
      </div>
      <div style={{ fontSize: 22, fontWeight: 800, color: "hsl(240 5% 10%)" }}>{value}</div>
    </motion.div>
  );
}

function AlertRow({ label, color, onClick }: { label: string; color: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "10px 14px", borderRadius: 10,
        border: `1.5px solid ${color}30`,
        background: `${color}0d`,
        cursor: "pointer", width: "100%",
        fontSize: 12, fontWeight: 600, color,
        fontFamily: "'Inter', sans-serif",
      }}
    >
      <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <AlertCircle size={13} /> {label}
      </span>
      <ChevronRight size={13} />
    </button>
  );
}

function PatientRow({ patient, onClick }: { patient: RecentPatient; onClick: () => void }) {
  const initials = `${patient.first_name[0] ?? ""}${patient.last_name[0] ?? ""}`.toUpperCase();
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex", alignItems: "center", gap: 10,
        padding: "9px 12px", borderRadius: 10,
        border: "1.5px solid hsl(240 6% 90%)",
        background: "#fff", cursor: "pointer", width: "100%",
        textAlign: "left",
        fontFamily: "'Inter', sans-serif",
        transition: "border-color 0.12s",
      }}
    >
      <div style={{
        width: 32, height: 32, borderRadius: "50%",
        background: "hsl(245 58% 51% / 0.1)",
        border: "1.5px solid hsl(245 58% 51% / 0.2)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 11, fontWeight: 700, color: "hsl(245 58% 42%)",
        flexShrink: 0,
      }}>
        {initials}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "hsl(240 5% 12%)", lineHeight: 1.2 }}>
          {patient.first_name} {patient.last_name}
        </div>
        {patient.date_of_birth && (
          <div style={{ fontSize: 11, color: "hsl(240 5% 55%)", marginTop: 1 }}>
            {new Date(patient.date_of_birth).toLocaleDateString("fr-FR")}
          </div>
        )}
      </div>
      <ChevronRight size={13} color="hsl(240 5% 60%)" />
    </button>
  );
}

function QuickBtn({ icon: Icon, label, onClick, color }: { icon: React.ElementType; label: string; onClick: () => void; color: string }) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ scale: 1.03, y: -1 }}
      whileTap={{ scale: 0.98 }}
      style={{
        display: "flex", alignItems: "center", gap: 8,
        padding: "10px 16px", borderRadius: 11,
        border: `1.5px solid ${color}25`,
        background: `${color}0d`,
        cursor: "pointer",
        fontSize: 13, fontWeight: 600,
        color,
        fontFamily: "'Inter', sans-serif",
      }}
    >
      <Icon size={15} strokeWidth={2} />
      {label}
    </motion.button>
  );
}

export default TodayDashboard;
