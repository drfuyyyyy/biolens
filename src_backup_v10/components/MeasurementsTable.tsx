import { motion } from "framer-motion";
import { Measurement } from "@/types/posture";
import { CheckCircle, AlertTriangle, XCircle, Info, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";

interface MeasurementsTableProps {
  measurements: Measurement[];
}

const getConfidenceStyle = (c: number): { label: string; color: string } => {
  if (c >= 0.8) return { label: "Élevée",  color: "hsl(var(--success))" };
  if (c >= 0.5) return { label: "Moyenne", color: "hsl(var(--warning))" };
  return            { label: "Faible",  color: "hsl(var(--destructive))" };
};

const getInterpretationSeverity = (interp: string): "ok" | "mild" | "moderate" | "severe" => {
  const lower = interp.toLowerCase();
  if (lower.includes("normal") || lower.includes("symétrique") || lower.includes("physiolog")) return "ok";
  if (lower.includes("légère") || lower.includes("légèrement") || lower.includes("minime")) return "mild";
  if (lower.includes("augmenté") || lower.includes("réduit") || lower.includes("tendance") || lower.includes("modéré")) return "moderate";
  if (lower.includes("excessif") || lower.includes("significatif") || lower.includes("critique") || lower.includes("risque")) return "severe";
  return "ok";
};

const severityConfig = {
  ok:       { icon: CheckCircle,  color: "hsl(var(--success))",     bg: "hsl(var(--success) / 0.06)",     border: "hsl(var(--success) / 0.15)" },
  mild:     { icon: Info,         color: "hsl(var(--info))",         bg: "hsl(var(--info) / 0.06)",         border: "hsl(var(--info) / 0.15)" },
  moderate: { icon: AlertTriangle,color: "hsl(var(--warning))",     bg: "hsl(var(--warning) / 0.06)",     border: "hsl(var(--warning) / 0.15)" },
  severe:   { icon: XCircle,     color: "hsl(var(--destructive))", bg: "hsl(var(--destructive) / 0.06)", border: "hsl(var(--destructive) / 0.15)" },
};

const planeLabels: Record<string, string> = {
  frontal: "Frontal",
  sagittal: "Sagittal",
  transverse: "Transverse",
  podology: "Podologie",
};

const MeasurementsTable = ({ measurements }: MeasurementsTableProps) => {
  const [expandedRow, setExpandedRow] = useState<number | null>(null);
  const [filterPlane, setFilterPlane] = useState<string>("all");

  const planes = ["all", ...Array.from(new Set(measurements.map(m => m.plane)))];

  const filtered = filterPlane === "all"
    ? measurements
    : measurements.filter(m => m.plane === filterPlane);

  const available = filtered.filter(m => m.available !== false);
  const unavailable = filtered.filter(m => m.available === false);

  return (
    <div className="card-clinical rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-4">
        <div>
          <h3 className="font-display font-semibold text-sm text-foreground">Mesures Biomécaniques</h3>
          <p className="data-label mt-0.5">{available.length} mesures disponibles</p>
        </div>

        {/* Filtre par plan */}
        <div className="flex items-center gap-1">
          {planes.map(p => (
            <button
              key={p}
              onClick={() => setFilterPlane(p)}
              className={`tab-clinical py-1 px-2.5 text-[0.65rem] ${filterPlane === p ? "active" : ""}`}
            >
              {p === "all" ? "Tous" : planeLabels[p] ?? p}
            </button>
          ))}
        </div>
      </div>

      {/* Tableau */}
      <div className="divide-y divide-border/50">
        {available.map((m, i) => {
          const severity = getInterpretationSeverity(m.interpretation ?? "");
          const cfg = severityConfig[severity];
          const conf = getConfidenceStyle(m.confidence ?? 1);
          const Icon = cfg.icon;
          const isExpanded = expandedRow === i;

          return (
            <motion.div
              key={i}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: i * 0.025 }}
            >
              <button
                onClick={() => setExpandedRow(isExpanded ? null : i)}
                className="w-full px-5 py-3 flex items-center gap-4 hover:bg-muted/20 transition-colors text-left"
              >
                {/* Icône sévérité */}
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
                >
                  <Icon className="w-3.5 h-3.5" style={{ color: cfg.color }} />
                </div>

                {/* Nom mesure */}
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-medium text-foreground font-body leading-none">{m.name}</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="data-label text-[0.58rem]">
                      Plan {planeLabels[m.plane] ?? m.plane}
                    </span>
                    {m.landmarks_used && m.landmarks_used.length > 0 && (
                      <span className="data-label text-[0.55rem] opacity-60">
                        {m.landmarks_used.slice(0, 2).join(" · ")}
                      </span>
                    )}
                  </div>
                </div>

                {/* Valeur */}
                <div className="flex items-baseline gap-1 flex-shrink-0">
                  <span className="font-mono font-semibold text-sm" style={{ color: cfg.color }}>
                    {typeof m.value === "number" ? m.value.toFixed(m.unit === "°" ? 1 : 0) : m.value}
                  </span>
                  <span className="data-label text-[0.6rem]">{m.unit}</span>
                </div>

                {/* Confiance */}
                <div className="hidden md:flex items-center gap-1.5 flex-shrink-0">
                  <div className="flex gap-0.5">
                    {[1, 2, 3].map(bar => (
                      <div
                        key={bar}
                        className="w-1.5 h-3 rounded-sm"
                        style={{
                          background: (m.confidence ?? 1) >= bar / 3
                            ? conf.color
                            : "hsl(var(--muted))"
                        }}
                      />
                    ))}
                  </div>
                  <span className="data-label text-[0.58rem]">{conf.label}</span>
                </div>

                {/* Toggle expand */}
                {isExpanded
                  ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                  : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                }
              </button>

              {/* Détail expandé */}
              <AnimateExpand open={isExpanded}>
                <div
                  className="px-5 pb-3 pt-1 ml-11"
                  style={{ borderLeft: `2px solid ${cfg.color}30`, marginLeft: "2.5rem" }}
                >
                  <div
                    className="rounded-lg px-3 py-2.5 text-xs leading-relaxed text-muted-foreground"
                    style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
                  >
                    <Icon className="w-3 h-3 inline mr-1.5 mb-0.5" style={{ color: cfg.color }} />
                    {m.interpretation ?? "Aucune interprétation disponible."}
                  </div>
                </div>
              </AnimateExpand>
            </motion.div>
          );
        })}
      </div>

      {/* Mesures indisponibles */}
      {unavailable.length > 0 && (
        <div className="px-5 py-3 border-t border-border/50 bg-muted/10">
          <p className="data-label mb-2">
            {unavailable.length} mesure{unavailable.length > 1 ? "s" : ""} non disponible{unavailable.length > 1 ? "s" : ""} (vue insuffisante)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {unavailable.map((m, i) => (
              <span key={i} className="text-[0.58rem] font-mono px-2 py-0.5 rounded bg-muted/50 text-muted-foreground border border-border/50">
                {m.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// Mini composant d'expansion animée
const AnimateExpand = ({ open, children }: { open: boolean; children: React.ReactNode }) => (
  <motion.div
    initial={false}
    animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
    transition={{ duration: 0.2, ease: "easeInOut" }}
    style={{ overflow: "hidden" }}
  >
    {children}
  </motion.div>
);

export default MeasurementsTable;
