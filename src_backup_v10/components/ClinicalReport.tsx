import { motion } from "framer-motion";
import { AnalysisResult, ClinicalSynthesis, MultiViewFusion } from "@/types/posture";
import { FileText, Stethoscope, AlertTriangle, Shield, Layers, Brain, Target, Footprints, Activity } from "lucide-react";

interface ClinicalReportProps {
  results: Partial<Record<string, AnalysisResult>>;
  clinicalSynthesis?: ClinicalSynthesis | null;
  fusionResult?: MultiViewFusion | null;
}

const ClinicalReport = ({ results, clinicalSynthesis, fusionResult }: ClinicalReportProps) => {
  const allResults = Object.values(results).filter(Boolean) as AnalysisResult[];
  if (allResults.length === 0) return null;

  const allAsymmetries = allResults.flatMap((r) => r.asymmetries);
  const allCompensations = allResults.flatMap((r) => r.compensations);
  const strategies = allResults.map((r) => r.postural_strategy).filter(Boolean);

  const severityBadge = (s: string) => {
    const colors: Record<string, string> = {
      mild: "bg-primary/20 text-primary",
      moderate: "bg-warning/20 text-warning",
      significant: "bg-destructive/20 text-destructive",
    };
    return colors[s] || "bg-muted text-muted-foreground";
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">

      {/* AI Clinical Synthesis (priority display) */}
      {clinicalSynthesis && (
        <>
          {/* Executive Summary */}
          {clinicalSynthesis.executive_summary && (
            <div className="glass-panel glow-border rounded-lg p-5">
              <div className="flex items-center gap-2 mb-3">
                <Brain className="w-4 h-4 text-primary" />
                <h3 className="font-display text-sm tracking-wider text-primary">Synthèse Exécutive IA</h3>
              </div>
              <p className="text-sm text-foreground/90 font-body leading-relaxed">{clinicalSynthesis.executive_summary}</p>
            </div>
          )}

          {/* Morphotype Analysis */}
          {clinicalSynthesis.morphotype_analysis && (
            <div className="glass-panel glow-border rounded-lg p-5">
              <div className="flex items-center gap-2 mb-3">
                <Activity className="w-4 h-4 text-primary" />
                <h3 className="font-display text-sm tracking-wider text-primary">Analyse du Morphotype</h3>
              </div>
              <p className="text-sm text-foreground/90 font-body leading-relaxed">{clinicalSynthesis.morphotype_analysis}</p>
            </div>
          )}

          {/* Segmental Analysis */}
          {clinicalSynthesis.segmental_analysis && (
            <div className="glass-panel glow-border rounded-lg p-5">
              <div className="flex items-center gap-2 mb-3">
                <Target className="w-4 h-4 text-primary" />
                <h3 className="font-display text-sm tracking-wider text-primary">Analyse Segmentaire</h3>
              </div>
              <div className="space-y-3">
                {Object.entries(clinicalSynthesis.segmental_analysis).map(([key, value]) => {
                  if (!value) return null;
                  const labels: Record<string, string> = {
                    head_cervical: "🧠 Tête & Rachis Cervical",
                    shoulder_girdle: "💪 Ceinture Scapulaire",
                    thorax_spine: "🫁 Thorax & Rachis",
                    pelvis: "🦴 Bassin & Complexe Lombo-Pelvien",
                    lower_limbs: "🦵 Membres Inférieurs",
                    feet_ankles: "🦶 Pieds & Chevilles",
                  };
                  return (
                    <motion.div key={key} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="p-3 rounded bg-muted/30">
                      <span className="text-xs font-display text-primary">{labels[key] || key}</span>
                      <p className="text-[11px] text-foreground/80 mt-1 font-body leading-relaxed">{value}</p>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Risk Assessment */}
          {clinicalSynthesis.risk_assessment && (
            <div className="glass-panel glow-border rounded-lg p-5">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="w-4 h-4 text-warning" />
                <h3 className="font-display text-sm tracking-wider text-warning">Évaluation des Risques</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {clinicalSynthesis.risk_assessment.immediate_risks && clinicalSynthesis.risk_assessment.immediate_risks.length > 0 && (
                  <div className="p-3 rounded bg-destructive/5 border border-destructive/20">
                    <span className="text-[10px] font-display text-destructive">Risques immédiats</span>
                    <ul className="mt-1 space-y-0.5">
                      {clinicalSynthesis.risk_assessment.immediate_risks.map((r, i) => (
                        <li key={i} className="text-[11px] text-foreground/80">• {r}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {clinicalSynthesis.risk_assessment.long_term_risks && clinicalSynthesis.risk_assessment.long_term_risks.length > 0 && (
                  <div className="p-3 rounded bg-warning/5 border border-warning/20">
                    <span className="text-[10px] font-display text-warning">Risques à moyen/long terme</span>
                    <ul className="mt-1 space-y-0.5">
                      {clinicalSynthesis.risk_assessment.long_term_risks.map((r, i) => (
                        <li key={i} className="text-[11px] text-foreground/80">• {r}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              {clinicalSynthesis.risk_assessment.functional_impact && (
                <div className="mt-3 p-2 rounded bg-muted/30">
                  <span className="text-[10px] font-display text-muted-foreground">Impact fonctionnel</span>
                  <p className="text-[11px] text-foreground/80 mt-0.5">{clinicalSynthesis.risk_assessment.functional_impact}</p>
                </div>
              )}
            </div>
          )}

          {/* Therapeutic Recommendations */}
          {clinicalSynthesis.therapeutic_recommendations && (
            <div className="glass-panel glow-border rounded-lg p-5">
              <div className="flex items-center gap-2 mb-3">
                <Footprints className="w-4 h-4 text-primary" />
                <h3 className="font-display text-sm tracking-wider text-primary">Recommandations Thérapeutiques</h3>
              </div>
              <div className="space-y-3">
                {clinicalSynthesis.therapeutic_recommendations.orthotic_suggestions && (
                  <div className="p-3 rounded bg-primary/5 border border-primary/20">
                    <span className="text-[10px] font-display text-primary">🩴 Orthèses plantaires</span>
                    <p className="text-[11px] text-foreground/80 mt-1">{clinicalSynthesis.therapeutic_recommendations.orthotic_suggestions}</p>
                  </div>
                )}
                {clinicalSynthesis.therapeutic_recommendations.rehabilitation && (
                  <div className="p-3 rounded bg-primary/5 border border-primary/20">
                    <span className="text-[10px] font-display text-primary">🏋️ Rééducation</span>
                    <p className="text-[11px] text-foreground/80 mt-1">{clinicalSynthesis.therapeutic_recommendations.rehabilitation}</p>
                  </div>
                )}
                {clinicalSynthesis.therapeutic_recommendations.complementary_exams && clinicalSynthesis.therapeutic_recommendations.complementary_exams.length > 0 && (
                  <div className="p-3 rounded bg-muted/30">
                    <span className="text-[10px] font-display text-muted-foreground">🔬 Examens complémentaires</span>
                    <ul className="mt-1 space-y-0.5">
                      {clinicalSynthesis.therapeutic_recommendations.complementary_exams.map((e, i) => (
                        <li key={i} className="text-[11px] text-foreground/80">• {e}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {clinicalSynthesis.therapeutic_recommendations.follow_up && (
                  <div className="p-3 rounded bg-muted/30">
                    <span className="text-[10px] font-display text-muted-foreground">📅 Suivi</span>
                    <p className="text-[11px] text-foreground/80 mt-1">{clinicalSynthesis.therapeutic_recommendations.follow_up}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Differential Notes */}
          {clinicalSynthesis.differential_notes && (
            <div className="glass-panel rounded-lg p-5 border border-muted">
              <div className="flex items-center gap-2 mb-2">
                <Shield className="w-4 h-4 text-muted-foreground" />
                <h3 className="font-display text-sm tracking-wider text-muted-foreground">Diagnostics Différentiels</h3>
              </div>
              <p className="text-[11px] text-foreground/70 font-body leading-relaxed">{clinicalSynthesis.differential_notes}</p>
            </div>
          )}
        </>
      )}

      {/* Multi-View Fusion */}
      {fusionResult && fusionResult.crossPlaneCompensations.length > 0 && (
        <div className="glass-panel glow-border rounded-lg p-5">
          <div className="flex items-center gap-2 mb-3">
            <Layers className="w-4 h-4 text-accent" />
            <h3 className="font-display text-sm tracking-wider text-accent">Fusion Inter-Plans</h3>
            <span className="ml-auto text-[10px] font-mono text-muted-foreground">
              Cohérence : {fusionResult.consistencyScore}%
            </span>
          </div>
          <div className="mb-3 p-3 rounded bg-accent/5 border border-accent/20">
            <span className="text-[10px] font-display text-accent">Morphotype : {fusionResult.globalDiagnosis.posturalType}</span>
            <span className="text-[10px] font-mono text-muted-foreground ml-3">
              Chaîne dominante : {fusionResult.globalDiagnosis.dominantChain === "ascending" ? "↑ Ascendante" : fusionResult.globalDiagnosis.dominantChain === "descending" ? "↓ Descendante" : "↔ Mixte"}
            </span>
          </div>
          {fusionResult.globalDiagnosis.keyFindings.length > 0 && (
            <div className="mb-3">
              <span className="text-[10px] font-display text-foreground/60">Points clés</span>
              <ul className="mt-1 space-y-0.5">
                {fusionResult.globalDiagnosis.keyFindings.map((f, i) => (
                  <li key={i} className="text-[11px] text-foreground/80">✦ {f}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="space-y-2">
            {fusionResult.crossPlaneCompensations.map((c, i) => (
              <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className="flex items-start gap-2 p-2 rounded bg-muted/30">
                <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${severityBadge(c.severity)}`}>{c.severity}</span>
                <div>
                  <p className="text-[11px] text-foreground/80">{c.description}</p>
                  <div className="flex gap-1 mt-0.5">
                    {c.planes.map((p, j) => (
                      <span key={j} className="text-[9px] font-mono px-1 py-0.5 rounded bg-muted text-muted-foreground">{p}</span>
                    ))}
                  </div>
                </div>
                <span className="ml-auto text-[10px] font-mono text-muted-foreground">{Math.round(c.confidence * 100)}%</span>
              </motion.div>
            ))}
          </div>
          {fusionResult.globalDiagnosis.riskFactors.length > 0 && (
            <div className="mt-3 p-2 rounded bg-destructive/5 border border-destructive/20">
              <span className="text-[10px] font-display text-destructive">⚠ Facteurs de risque</span>
              <ul className="mt-1 space-y-0.5">
                {fusionResult.globalDiagnosis.riskFactors.map((r, i) => (
                  <li key={i} className="text-[11px] text-foreground/80">• {r}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Per-view clinical summaries (fallback / complement) */}
      <div className="glass-panel glow-border rounded-lg p-5">
        <div className="flex items-center gap-2 mb-3">
          <Stethoscope className="w-4 h-4 text-primary" />
          <h3 className="font-display text-sm tracking-wider text-primary">Synthèses par Vue</h3>
        </div>
        {allResults.map((r, i) => (
          <div key={i} className="mb-3">
            <span className="data-label">Vue {r.view === "front" ? "Face" : r.view === "back" ? "Dos" : "Profil"}</span>
            <p className="text-sm text-foreground/90 mt-1 font-body leading-relaxed">{r.clinical_summary}</p>
          </div>
        ))}
      </div>

      {/* Asymmetries */}
      {allAsymmetries.length > 0 && (
        <div className="glass-panel glow-border rounded-lg p-5">
          <h3 className="data-label mb-3">Asymétries détectées ({allAsymmetries.length})</h3>
          <div className="space-y-2">
            {allAsymmetries.map((a, i) => (
              <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className="flex items-start gap-2 p-2 rounded bg-muted/30">
                <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${severityBadge(a.severity)}`}>{a.severity}</span>
                <div>
                  <span className="text-xs font-mono text-foreground">{a.zone}</span>
                  <p className="text-[10px] text-muted-foreground">{a.description}</p>
                </div>
                <span className="ml-auto text-[10px] font-mono text-muted-foreground">{Math.round(a.confidence * 100)}%</span>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Postural Strategy */}
      {strategies.length > 0 && (
        <div className="glass-panel glow-border rounded-lg p-5">
          <h3 className="data-label mb-3">Stratégies posturales identifiées</h3>
          {strategies.map((s, i) => (
            <div key={i} className="mb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-display text-primary capitalize">{s.type}</span>
                <span className="text-[10px] font-mono text-muted-foreground">Probabilité: {Math.round(s.probability * 100)}%</span>
              </div>
              <ul className="mt-1 space-y-0.5">
                {s.signs.map((sign, j) => (
                  <li key={j} className="text-[11px] text-muted-foreground font-body">• {sign}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Compensations */}
      {allCompensations.length > 0 && (
        <div className="glass-panel glow-border rounded-lg p-5">
          <h3 className="data-label mb-3">Chaînes de compensation</h3>
          {allCompensations.map((c, i) => (
            <div key={i} className="mb-3 p-2 rounded bg-muted/30">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-accent/20 text-accent">
                  {c.chain === "ascending" ? "↑ Ascendante" : "↓ Descendante"}
                </span>
                <span className="text-[10px] font-mono text-muted-foreground">{Math.round(c.probability * 100)}%</span>
              </div>
              <p className="text-[11px] text-foreground/80 mt-1">{c.description}</p>
              <div className="flex gap-1 mt-1 flex-wrap">
                {c.segments.map((s, j) => (
                  <span key={j} className="text-[9px] font-mono px-1 py-0.5 rounded bg-muted text-muted-foreground">{s}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Disclaimer */}
      <div className="text-center py-2">
        <p className="text-[9px] font-mono text-muted-foreground/60">
          ⚕️ Ce rapport est généré automatiquement à partir de mesures biomécaniques réelles et d'une interprétation IA. Il ne remplace pas un examen clinique professionnel.
        </p>
      </div>
    </motion.div>
  );
};

export default ClinicalReport;
