import { motion } from "framer-motion";
import { AlertTriangle, Info, CheckCircle, XCircle, TrendingUp, TrendingDown, Minus, Activity, Ruler, Weight, Calendar, ChevronRight, Edit2, Trash2, Footprints } from "lucide-react";
import { ReactNode } from "react";

// ========================================
// RISK BADGE
// ========================================
type RiskLevel = "none" | "low" | "moderate" | "high" | "critical";

interface RiskBadgeProps {
  level: RiskLevel;
  label?: string;
}

const riskConfig: Record<RiskLevel, { label: string; className: string; dot: string }> = {
  none:     { label: "Aucun",    className: "badge-severity-low",      dot: "hsl(var(--success))" },
  low:      { label: "Faible",   className: "badge-severity-low",      dot: "hsl(var(--success))" },
  moderate: { label: "Modéré",   className: "badge-severity-moderate", dot: "hsl(var(--warning))" },
  high:     { label: "Élevé",    className: "badge-severity-high",     dot: "hsl(var(--destructive))" },
  critical: { label: "Critique", className: "badge-severity-high",     dot: "hsl(var(--destructive))" },
};

export const RiskBadge = ({ level, label }: RiskBadgeProps) => {
  const cfg = riskConfig[level];
  return (
    <span className={cfg.className} style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
      <span style={{ width: 5, height: 5, borderRadius: "50%", background: cfg.dot, display: "inline-block", flexShrink: 0 }} />
      {label ?? cfg.label}
    </span>
  );
};

// ========================================
// CLINICAL ALERT
// ========================================
type AlertVariant = "info" | "warning" | "critical" | "success";

interface ClinicalAlertProps {
  variant: AlertVariant;
  title?: string;
  children: ReactNode;
}

const alertIcons: Record<AlertVariant, typeof Info> = {
  info:     Info,
  warning:  AlertTriangle,
  critical: XCircle,
  success:  CheckCircle,
};

export const ClinicalAlert = ({ variant, title, children }: ClinicalAlertProps) => {
  const Icon = alertIcons[variant];
  return (
    <div className={`alert-clinical ${variant}`}>
      <Icon className="w-4 h-4 flex-shrink-0 mt-0.5 opacity-80" />
      <div className="flex flex-col gap-0.5">
        {title && (
          <span className="font-display font-semibold text-xs">{title}</span>
        )}
        <span className="text-xs text-muted-foreground leading-relaxed">{children}</span>
      </div>
    </div>
  );
};

// ========================================
// METRIC CARD
// ========================================
interface MetricCardProps {
  label: string;
  value: string | number;
  unit?: string;
  delta?: number | null;
  status?: "normal" | "warning" | "critical" | "good";
  icon?: typeof Activity;
  description?: string;
}

const statusColors: Record<string, string> = {
  normal:   "hsl(var(--foreground))",
  good:     "hsl(var(--success))",
  warning:  "hsl(var(--warning))",
  critical: "hsl(var(--destructive))",
};

export const MetricCard = ({ label, value, unit, delta, status = "normal", icon: Icon, description }: MetricCardProps) => {
  return (
    <div className="metric-card">
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5">
          {Icon && <Icon className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
          <span className="data-label leading-none">{label}</span>
        </div>
        {delta !== null && delta !== undefined && (
          <div className={`flex items-center gap-0.5 text-[0.6rem] font-mono font-medium`}
            style={{ color: delta > 0 ? "hsl(var(--success))" : delta < 0 ? "hsl(var(--destructive))" : "hsl(var(--muted-foreground))" }}>
            {delta > 0 ? <TrendingUp className="w-3 h-3" /> : delta < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
            {delta > 0 ? "+" : ""}{delta}
          </div>
        )}
      </div>
      <div className="flex items-baseline gap-1">
        <span className="font-mono font-semibold text-base leading-none" style={{ color: statusColors[status] }}>
          {value}
        </span>
        {unit && <span className="data-label text-[0.6rem] leading-none">{unit}</span>}
      </div>
      {description && (
        <p className="text-[0.65rem] text-muted-foreground mt-1.5 leading-snug">{description}</p>
      )}
    </div>
  );
};

// ========================================
// PATIENT CARD (liste patients)
// ========================================
interface PatientCardProps {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth?: string | null;
  heightCm?: number | null;
  weightKg?: number | null;
  shoeSize?: string | null;
  sportActivity?: string;
  lastAnalysis?: string | null;
  analysisCount?: number;
  onEdit: () => void;
  onDelete: () => void;
  onOpen: () => void;
  index?: number;
}

const getInitialsColor = (name: string): string => {
  const colors = [
    "hsl(196 90% 48% / 0.15)",
    "hsl(158 68% 42% / 0.15)",
    "hsl(38 92% 52% / 0.15)",
    "hsl(270 70% 60% / 0.15)",
    "hsl(10 80% 54% / 0.15)",
    "hsl(220 80% 58% / 0.15)",
  ];
  const hash = name.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return colors[hash % colors.length];
};

const getInitialsBorder = (name: string): string => {
  const colors = [
    "hsl(196 90% 48% / 0.35)",
    "hsl(158 68% 42% / 0.35)",
    "hsl(38 92% 52% / 0.35)",
    "hsl(270 70% 60% / 0.35)",
    "hsl(10 80% 54% / 0.35)",
    "hsl(220 80% 58% / 0.35)",
  ];
  const hash = name.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return colors[hash % colors.length];
};

const getInitialsTextColor = (name: string): string => {
  const colors = [
    "hsl(196 90% 60%)",
    "hsl(158 68% 55%)",
    "hsl(38 92% 60%)",
    "hsl(270 70% 70%)",
    "hsl(10 80% 65%)",
    "hsl(220 80% 68%)",
  ];
  const hash = name.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return colors[hash % colors.length];
};

const calculateAge = (dob: string): number => {
  const birth = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  if (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age--;
  return age;
};

const calculateBMI = (h: number, w: number): number => {
  return parseFloat((w / ((h / 100) ** 2)).toFixed(1));
};

const getBMIStatus = (bmi: number): { label: string; color: string } => {
  if (bmi < 18.5) return { label: "Maigreur", color: "hsl(var(--info))" };
  if (bmi < 25)   return { label: "Normal",   color: "hsl(var(--success))" };
  if (bmi < 30)   return { label: "Surpoids",  color: "hsl(var(--warning))" };
  return             { label: "Obésité",   color: "hsl(var(--destructive))" };
};

export const PatientCard = ({
  id, firstName, lastName, dateOfBirth, heightCm, weightKg, shoeSize,
  sportActivity, lastAnalysis, analysisCount = 0,
  onEdit, onDelete, onOpen, index = 0,
}: PatientCardProps) => {
  const fullName = `${firstName} ${lastName}`;
  const initials = `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase();
  const bgColor = getInitialsColor(fullName);
  const borderColor = getInitialsBorder(fullName);
  const textColor = getInitialsTextColor(fullName);

  const age = dateOfBirth ? calculateAge(dateOfBirth) : null;
  const bmi = heightCm && weightKg ? calculateBMI(heightCm, weightKg) : null;
  const bmiStatus = bmi ? getBMIStatus(bmi) : null;

  const lastAnalysisLabel = lastAnalysis
    ? new Date(lastAnalysis).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })
    : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: index * 0.04 }}
      className="card-clinical rounded-xl p-4 flex items-center gap-4 group cursor-pointer"
      onClick={onOpen}
    >
      {/* Avatar */}
      <div
        className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 font-display font-semibold text-sm"
        style={{ background: bgColor, border: `1px solid ${borderColor}`, color: textColor }}
      >
        {initials}
      </div>

      {/* Infos principales */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-display font-semibold text-sm text-foreground truncate">
            {firstName} <span className="uppercase">{lastName}</span>
          </span>
          {age !== null && (
            <span className="data-label flex-shrink-0">{age} ans</span>
          )}
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {heightCm && (
            <span className="data-label flex items-center gap-1">
              <Ruler className="w-2.5 h-2.5" />{heightCm} cm
            </span>
          )}
          {weightKg && (
            <span className="data-label flex items-center gap-1">
              <Weight className="w-2.5 h-2.5" />{weightKg} kg
            </span>
          )}
          {bmi && bmiStatus && (
            <span className="text-[0.6rem] font-mono font-medium" style={{ color: bmiStatus.color }}>
              IMC {bmi} — {bmiStatus.label}
            </span>
          )}
          {shoeSize && (
            <span className="data-label flex items-center gap-1">
              <Footprints className="w-2.5 h-2.5" />P. {shoeSize}
            </span>
          )}
          {sportActivity && (
            <span className="data-label truncate max-w-[120px]">{sportActivity}</span>
          )}
        </div>
      </div>

      {/* Stats & dernière analyse */}
      <div className="hidden md:flex flex-col items-end gap-1.5 flex-shrink-0">
        {lastAnalysisLabel ? (
          <>
            <div className="flex items-center gap-1.5">
              <Activity className="w-3 h-3 text-primary" />
              <span className="text-[0.65rem] font-mono text-foreground">{lastAnalysisLabel}</span>
            </div>
            <span className="data-label">{analysisCount} analyse{analysisCount > 1 ? "s" : ""}</span>
          </>
        ) : (
          <span className="status-pill pending">Aucune analyse</span>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
        <button
          onClick={(e) => { e.stopPropagation(); onEdit(); }}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
          title="Modifier"
        >
          <Edit2 className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
          title="Supprimer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Flèche */}
      <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors duration-150 flex-shrink-0" />
    </motion.div>
  );
};

// ========================================
// SECTION HEADER
// ========================================
interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  icon?: typeof Activity;
  action?: ReactNode;
}

export const SectionHeader = ({ title, subtitle, icon: Icon, action }: SectionHeaderProps) => (
  <div className="flex items-center justify-between mb-4">
    <div className="flex items-center gap-2">
      {Icon && (
        <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/15 flex items-center justify-center flex-shrink-0">
          <Icon className="w-3.5 h-3.5 text-primary" />
        </div>
      )}
      <div>
        <h2 className="font-display font-semibold text-sm tracking-tight text-foreground leading-none">{title}</h2>
        {subtitle && <p className="data-label mt-0.5 leading-none">{subtitle}</p>}
      </div>
    </div>
    {action && <div>{action}</div>}
  </div>
);

// ========================================
// LOADING SKELETON
// ========================================
export const PatientCardSkeleton = () => (
  <div className="card-clinical rounded-xl p-4 flex items-center gap-4">
    <div className="skeleton w-11 h-11 rounded-xl flex-shrink-0" />
    <div className="flex-1 flex flex-col gap-2">
      <div className="skeleton h-4 w-36 rounded" />
      <div className="skeleton h-3 w-56 rounded" />
    </div>
    <div className="skeleton h-3 w-24 rounded flex-shrink-0" />
  </div>
);

// ========================================
// EMPTY STATE
// ========================================
interface EmptyStateProps {
  icon: typeof Activity;
  title: string;
  description: string;
  action?: ReactNode;
}

export const EmptyState = ({ icon: Icon, title, description, action }: EmptyStateProps) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    className="flex flex-col items-center justify-center py-20 gap-4"
  >
    <div className="w-16 h-16 rounded-2xl bg-muted/50 border border-border flex items-center justify-center">
      <Icon className="w-7 h-7 text-muted-foreground/40" />
    </div>
    <div className="text-center">
      <p className="font-display font-semibold text-sm text-foreground mb-1">{title}</p>
      <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">{description}</p>
    </div>
    {action && <div className="mt-2">{action}</div>}
  </motion.div>
);
