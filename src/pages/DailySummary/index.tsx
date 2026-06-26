import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Clock,
  Euro,
  Users,
  Activity,
  CalendarDays,
  Loader2,
  ArrowUpRight,
  ShieldAlert,
  FileText,
  Wifi,
} from "lucide-react";
import AppHeader from "@/components/AppHeader";
import {
  useDailySummary,
  isoToday,
  prevDay,
  nextDay,
  formatDisplayDate,
  formatEuro,
} from "@/hooks/useDailySummary";

// ─── Stat Card ─────────────────────────────────────────────────────────────────

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div
      style={{
        padding: "16px 20px",
        borderRadius: 12,
        background: "hsl(240 5% 98%)",
        border: "1px solid hsl(240 6% 88%)",
        minWidth: 0,
      }}
    >
      <div
        style={{
          fontFamily: "IBM Plex Mono, monospace",
          fontSize: 10,
          color: "hsl(240 5% 50%)",
          textTransform: "uppercase",
          letterSpacing: "0.06em",
          marginBottom: 6,
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontFamily: "Space Grotesk, sans-serif",
          fontSize: 24,
          fontWeight: 700,
          color: "hsl(240 10% 10%)",
          lineHeight: 1,
        }}
      >
        {value}
      </div>
      {sub && (
        <div
          style={{
            fontFamily: "IBM Plex Mono, monospace",
            fontSize: 10,
            color: "hsl(240 5% 55%)",
            marginTop: 4,
          }}
        >
          {sub}
        </div>
      )}
    </div>
  );
}

// ─── Section wrapper ────────────────────────────────────────────────────────────

function Section({
  title,
  icon: Icon,
  count,
  children,
  accent,
}: {
  title: string;
  icon: React.ElementType;
  count?: number;
  children: React.ReactNode;
  accent?: string;
}) {
  const color = accent || "hsl(245 58% 51%)";
  return (
    <div
      style={{
        borderRadius: 12,
        border: "1px solid hsl(240 6% 88%)",
        background: "#fff",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "12px 16px",
          borderBottom: "1px solid hsl(240 6% 92%)",
          background: "hsl(240 5% 98%)",
        }}
      >
        <Icon width={14} height={14} style={{ color }} />
        <span
          style={{
            fontFamily: "Space Grotesk, sans-serif",
            fontSize: 13,
            fontWeight: 600,
            color: "hsl(240 10% 15%)",
            flex: 1,
          }}
        >
          {title}
        </span>
        {count !== undefined && count > 0 && (
          <span
            style={{
              fontFamily: "IBM Plex Mono, monospace",
              fontSize: 10,
              padding: "2px 7px",
              borderRadius: 999,
              background: `${color}18`,
              color,
              border: `1px solid ${color}30`,
            }}
          >
            {count}
          </span>
        )}
      </div>
      <div style={{ padding: "8px 0" }}>{children}</div>
    </div>
  );
}

// ─── Row ────────────────────────────────────────────────────────────────────────

function Row({
  left,
  right,
  sub,
  badge,
  onClick,
}: {
  left: string;
  right?: string;
  sub?: string;
  badge?: { label: string; color: string };
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      style={{
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "9px 16px",
        textAlign: "left",
        background: "transparent",
        border: "none",
        cursor: onClick ? "pointer" : "default",
        transition: "background 0.12s",
        gap: 8,
      }}
      onMouseEnter={(e) => {
        if (onClick) (e.currentTarget as HTMLElement).style.background = "hsl(240 5% 97%)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.background = "transparent";
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontFamily: "Space Grotesk, sans-serif",
            fontSize: 13,
            fontWeight: 500,
            color: "hsl(240 10% 15%)",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {left}
        </div>
        {sub && (
          <div
            style={{
              fontFamily: "IBM Plex Mono, monospace",
              fontSize: 10,
              color: "hsl(240 5% 55%)",
              marginTop: 1,
            }}
          >
            {sub}
          </div>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
        {badge && (
          <span
            style={{
              fontFamily: "IBM Plex Mono, monospace",
              fontSize: 10,
              padding: "2px 7px",
              borderRadius: 999,
              background: `${badge.color}18`,
              color: badge.color,
              border: `1px solid ${badge.color}30`,
            }}
          >
            {badge.label}
          </span>
        )}
        {right && (
          <span
            style={{
              fontFamily: "IBM Plex Mono, monospace",
              fontSize: 12,
              fontWeight: 600,
              color: "hsl(240 10% 20%)",
            }}
          >
            {right}
          </span>
        )}
        {onClick && (
          <ArrowUpRight width={12} height={12} style={{ color: "hsl(240 5% 60%)" }} />
        )}
      </div>
    </button>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div
      style={{
        padding: "16px",
        textAlign: "center",
        fontFamily: "IBM Plex Mono, monospace",
        fontSize: 11,
        color: "hsl(240 5% 65%)",
      }}
    >
      {label}
    </div>
  );
}

// ─── Payment badge ──────────────────────────────────────────────────────────────

function paymentBadge(status: "paid" | "tp" | "pending") {
  if (status === "paid") return { label: "Payé", color: "hsl(142 72% 30%)" };
  if (status === "tp") return { label: "Tiers payant", color: "hsl(245 58% 51%)" };
  return { label: "En attente", color: "hsl(38 92% 50%)" };
}

// ─── Main Page ──────────────────────────────────────────────────────────────────

export default function DailySummaryPage() {
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState(isoToday());
  const { data, isLoading, isError } = useDailySummary(currentDate);

  const isToday = currentDate === isoToday();
  const isFuture = currentDate > isoToday();

  const totalActions = data
    ? data.actionsToHandle.unpaidInvoices.length +
      data.actionsToHandle.scannedPrescriptionsPending.length +
      data.actionsToHandle.fseToTransmit.length +
      data.actionsToHandle.actsWithoutAssessment.length
    : 0;

  const isEmpty =
    !isLoading &&
    data &&
    data.stats.actsCount === 0 &&
    data.activity.length === 0;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <AppHeader />

      <main style={{ flex: 1, maxWidth: 900, margin: "0 auto", width: "100%", padding: "24px 20px" }}>
        {/* Navigation date */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 24,
          }}
        >
          <button
            onClick={() => setCurrentDate(prevDay(currentDate))}
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              border: "1px solid hsl(240 6% 88%)",
              background: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <ChevronLeft width={16} height={16} />
          </button>

          <div style={{ textAlign: "center" }}>
            <div
              style={{
                fontFamily: "Space Grotesk, sans-serif",
                fontSize: 18,
                fontWeight: 700,
                color: "hsl(240 10% 10%)",
                textTransform: "capitalize",
              }}
            >
              {isToday ? "Aujourd'hui" : isFuture ? formatDisplayDate(currentDate) : formatDisplayDate(currentDate)}
            </div>
            {!isToday && (
              <div
                style={{
                  fontFamily: "IBM Plex Mono, monospace",
                  fontSize: 10,
                  color: "hsl(240 5% 55%)",
                  marginTop: 2,
                }}
              >
                {isFuture ? "Journée à venir" : "Bilan passé"}
              </div>
            )}
          </div>

          <button
            onClick={() => setCurrentDate(nextDay(currentDate))}
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              border: "1px solid hsl(240 6% 88%)",
              background: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              opacity: isFuture ? 0.4 : 1,
            }}
            disabled={isFuture}
          >
            <ChevronRight width={16} height={16} />
          </button>
        </div>

        {/* Loading */}
        {isLoading && (
          <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
            <Loader2 width={24} height={24} className="animate-spin" style={{ color: "hsl(245 58% 51%)" }} />
          </div>
        )}

        {/* Error */}
        {isError && (
          <div
            style={{
              textAlign: "center",
              padding: 40,
              color: "hsl(0 72% 51%)",
              fontFamily: "IBM Plex Mono, monospace",
              fontSize: 12,
            }}
          >
            <Wifi width={20} height={20} style={{ margin: "0 auto 8px" }} />
            Impossible de charger le bilan — backend inaccessible
          </div>
        )}

        {/* Journée vide */}
        {isEmpty && !isLoading && (
          <div
            style={{
              textAlign: "center",
              padding: 60,
              color: "hsl(240 5% 60%)",
            }}
          >
            <CalendarDays
              width={32}
              height={32}
              style={{ margin: "0 auto 12px", opacity: 0.4 }}
            />
            <div style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 15, fontWeight: 600 }}>
              Aucun acte ce jour
            </div>
            <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 11, marginTop: 4 }}>
              Pas de bilan à afficher
            </div>
          </div>
        )}

        {data && !isEmpty && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            style={{ display: "flex", flexDirection: "column", gap: 20 }}
          >
            {/* Zone 1 — Chiffres clés */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12 }}>
              <StatCard label="Patients" value={String(data.stats.patientsCount)} />
              <StatCard label="Actes" value={String(data.stats.actsCount)} />
              <StatCard
                label="Encaissé"
                value={formatEuro(data.stats.cashedAmount)}
              />
              <StatCard
                label="À encaisser"
                value={formatEuro(data.stats.pendingAmount)}
                sub={data.stats.pendingAmount > 0 ? "En attente" : undefined}
              />
            </div>

            {/* Zone 2 — Actions à traiter */}
            {totalActions > 0 && (
              <Section
                title="Actions à traiter"
                icon={AlertCircle}
                count={totalActions}
                accent="hsl(38 92% 40%)"
              >
                {data.actionsToHandle.unpaidInvoices.map((item) => (
                  <Row
                    key={item.soinId}
                    left={item.patientName}
                    right={formatEuro(item.amount)}
                    sub={`Impayé depuis ${item.ageDays} jour${item.ageDays > 1 ? "s" : ""}`}
                    badge={{ label: "Impayé", color: "hsl(0 72% 45%)" }}
                    onClick={() => navigate(`/soins`)}
                  />
                ))}
                {data.actionsToHandle.scannedPrescriptionsPending.map((item) => (
                  <Row
                    key={item.prescriptionId}
                    left={item.patientName || "Ordonnance non rattachée"}
                    sub="Ordonnance scannée — à rattacher"
                    badge={{ label: "À trier", color: "hsl(245 58% 51%)" }}
                    onClick={() => navigate("/scans")}
                  />
                ))}
                {data.actionsToHandle.fseToTransmit.map((item) => (
                  <Row
                    key={item.soinId}
                    left={item.patientName}
                    sub="FSE générée — non transmise"
                    badge={{ label: "FSE", color: "hsl(195 85% 40%)" }}
                    onClick={() => navigate("/facturation")}
                  />
                ))}
              </Section>
            )}

            {/* Zone 3 — Activité */}
            {data.activity.length > 0 && (
              <Section
                title="Activité de la journée"
                icon={Activity}
                count={data.activity.length}
                accent="hsl(245 58% 51%)"
              >
                {data.activity.map((item) => {
                  const b = paymentBadge(item.paymentStatus);
                  return (
                    <Row
                      key={item.soinId}
                      left={item.patientName}
                      right={formatEuro(item.amount)}
                      sub={`${item.time}  ·  ${item.actLabel}`}
                      badge={b}
                      onClick={() => navigate("/soins")}
                    />
                  );
                })}
              </Section>
            )}

            {/* Zone 4 — Demain */}
            {data.tomorrow.appointmentsCount > 0 && (
              <Section
                title={`Demain — ${data.tomorrow.appointmentsCount} RDV prévus`}
                icon={CalendarDays}
                accent="hsl(142 72% 30%)"
              >
                {data.tomorrow.firstAppointmentTime && (
                  <Row
                    left={data.tomorrow.firstAppointmentPatient || "Premier RDV"}
                    sub={`Premier RDV à ${data.tomorrow.firstAppointmentTime}`}
                    badge={{ label: "Premier", color: "hsl(245 58% 51%)" }}
                  />
                )}
                {data.tomorrow.atRiskPatientsCount > 0 && (
                  <Row
                    left={`${data.tomorrow.atRiskPatientsCount} patient${data.tomorrow.atRiskPatientsCount > 1 ? "s" : ""} à risque ou diabétique${data.tomorrow.atRiskPatientsCount > 1 ? "s" : ""}`}
                    badge={{ label: "Vigilance", color: "hsl(38 92% 40%)" }}
                  />
                )}
              </Section>
            )}
          </motion.div>
        )}
      </main>
    </div>
  );
}
