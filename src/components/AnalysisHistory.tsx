import { motion } from "framer-motion";
import { Calendar, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Scores } from "@/types/posture";

interface HistoryEntry {
  id: string;
  analysis_date: string;
  global_scores: Scores | null;
  patient_height_cm: number | null;
  notes: string;
}

interface AnalysisHistoryProps {
  history: HistoryEntry[];
  patientName: string;
}

const AnalysisHistory = ({ history, patientName }: AnalysisHistoryProps) => {
  if (history.length === 0) {
    return (
      <div className="text-center py-20">
        <Calendar className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
        <p className="text-muted-foreground font-body text-sm">Aucune analyse enregistrée pour ce patient</p>
      </div>
    );
  }

  const getTrend = (idx: number, key: keyof Scores): "up" | "down" | "stable" | null => {
    if (idx >= history.length - 1) return null;
    const current = history[idx].global_scores?.[key];
    const previous = history[idx + 1].global_scores?.[key];
    if (current == null || previous == null) return null;
    if (current > previous + 2) return "up";
    if (current < previous - 2) return "down";
    return "stable";
  };

  const TrendIcon = ({ trend }: { trend: "up" | "down" | "stable" | null }) => {
    if (!trend) return null;
    if (trend === "up") return <TrendingUp className="w-3 h-3 text-success" />;
    if (trend === "down") return <TrendingDown className="w-3 h-3 text-destructive" />;
    return <Minus className="w-3 h-3 text-muted-foreground" />;
  };

  return (
    <div className="space-y-4">
      <h3 className="font-display text-sm tracking-wider text-primary">Historique des Analyses — {patientName}</h3>

      {/* Score evolution chart (simplified) */}
      {history.length >= 2 && (
        <div className="glass-panel glow-border rounded-lg p-5">
          <h4 className="data-label mb-3">Évolution du Score Global</h4>
          <div className="flex items-end gap-2 h-32">
            {[...history].reverse().map((entry, i) => {
              const score = entry.global_scores?.global ?? 0;
              return (
                <div key={entry.id} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-[10px] font-mono text-foreground">{score}</span>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${score}%` }}
                    transition={{ delay: i * 0.1 }}
                    className="w-full rounded-t bg-primary/40 min-h-[4px]"
                    style={{ boxShadow: `0 0 8px hsl(185 80% 50% / ${score / 200})` }}
                  />
                  <span className="text-[8px] font-mono text-muted-foreground">
                    {new Date(entry.analysis_date).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* History entries */}
      <div className="grid gap-3">
        {history.map((entry, idx) => (
          <motion.div key={entry.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}
            className="glass-panel glow-border rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primary" />
                <span className="font-display text-xs tracking-wider text-foreground">
                  {new Date(entry.analysis_date).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
                </span>
              </div>
              {entry.patient_height_cm && <span className="data-label">Taille: {entry.patient_height_cm} cm</span>}
            </div>

            {entry.global_scores && (
              <div className="grid grid-cols-6 gap-2">
                {(["global", "symmetry", "alignment", "stability", "compensation", "confidence"] as const).map((key) => (
                  <div key={key} className="text-center p-2 rounded bg-muted/30">
                    <div className="flex items-center justify-center gap-1">
                      <span className="font-mono text-sm text-foreground">{entry.global_scores![key]}</span>
                      <TrendIcon trend={getTrend(idx, key)} />
                    </div>
                    <span className="text-[9px] font-mono text-muted-foreground uppercase">
                      {key === "global" ? "Global" : key === "symmetry" ? "Sym." : key === "alignment" ? "Align." : key === "stability" ? "Stab." : key === "compensation" ? "Comp." : "Conf."}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {entry.notes && <p className="text-[11px] text-muted-foreground mt-2 font-body">{entry.notes}</p>}
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default AnalysisHistory;
