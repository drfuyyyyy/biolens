import { useState, useCallback, lazy, Suspense, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Zap, Eye, FileText, Activity, Save, Download, Box, Footprints } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ViewType, PatientImages, AnalysisResult, Scores, ClinicalSynthesis, MultiViewFusion } from "@/types/posture";
import {
  initPoseLandmarker, detectPose, mapToAnatomicalLandmarks,
  computeBiomechanicalMeasurements, computeScores, detectAsymmetries, estimateCenterOfMass,
} from "@/lib/poseDetection";
import { computeAdvancedMeasurements, computeMultiViewFusion, computePodologyMeasurements } from "@/lib/advancedMeasurements";
import { generatePDF } from "@/lib/pdfExport";
import { calibrateMeasurements } from "@/lib/calibration";
import { analyserVue, genererRapportComplet, verifierBackend } from "@/lib/api";
import ImageUpload from "@/components/ImageUpload";
import ScoreGauge from "@/components/ScoreGauge";
import RadarChart from "@/components/RadarChart";
import AnnotatedSilhouette from "@/components/AnnotatedSilhouette";
import CompensationMap from "@/components/CompensationMap";
import CompensationModule from "@/components/CompensationModule";
import MeasurementsTable from "@/components/MeasurementsTable";
import ClinicalReport from "@/components/ClinicalReport";
import OrthoticSimulator from "@/components/OrthoticSimulator";
import type { OrthoticCorrection } from "@/components/DigitalTwin3D";

const DigitalTwin3D = lazy(() => import("@/components/DigitalTwin3D"));

type TabType = "resultats" | "corrections" | "rapport";
type ResultsSubTab = "overview" | "mesures" | "compensations";
type CorrectionsSubTab = "3d" | "simulation";

const viewLabels: Record<ViewType, string> = {
  front: "Face", back: "Dos", side: "Profil",
};

interface PatientInfo {
  nom: string; prenom: string; age: string;
  taille: string; sport: string; mode: "nouveau" | "rapide";
}

interface AnalysisWorkspaceProps {
  patientHeight: number | null;
  patientInfo?: PatientInfo | null;
  onSave?: (
    results: Partial<Record<ViewType, AnalysisResult>>,
    globalScores: Scores | null,
    clinicalSynthesis: ClinicalSynthesis | null,
    fusionResult: MultiViewFusion | null,
  ) => void;
}

const AnalysisWorkspace = ({ patientHeight, patientInfo, onSave }: AnalysisWorkspaceProps) => {
  const [images, setImages] = useState<PatientImages>({});
  const [results, setResults] = useState<Partial<Record<ViewType, AnalysisResult>>>({});
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisStep, setAnalysisStep] = useState("");
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [activeView, setActiveView] = useState<ViewType>("front");
  const [activeTab, setActiveTab] = useState<TabType>("resultats");
  const [resultsSubTab, setResultsSubTab] = useState<ResultsSubTab>("overview");
  const [correctionsSubTab, setCorrectionsSubTab] = useState<CorrectionsSubTab>("3d");
  const [orthoticCorrection, setOrthoticCorrection] = useState<OrthoticCorrection>({
    leftHeelLift: 0, rightHeelLift: 0,
    leftPronation: 0, rightPronation: 0,
    leftSupination: 0, rightSupination: 0,
  });
  const [clinicalSynthesis, setClinicalSynthesis] = useState<ClinicalSynthesis | null>(null);
  const [fusionResult, setFusionResult] = useState<MultiViewFusion | null>(null);
  const [backendActif, setBackendActif] = useState(false);

  useEffect(() => { verifierBackend().then(setBackendActif); }, []);

  const handleImageSet = useCallback((view: ViewType, dataUrl: string) => {
    setImages((prev) => ({ ...prev, [view]: dataUrl }));
  }, []);

  const handleImageRemove = useCallback((view: ViewType) => {
    setImages((prev) => { const n = { ...prev }; delete n[view]; return n; });
    setResults((prev) => { const n = { ...prev }; delete n[view]; return n; });
  }, []);

  const loadImageElement = (dataUrl: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = dataUrl;
    });

  const generateLocalSummary = (measurements: any[], asymmetries: any[], scores: any): string => {
    const parts: string[] = [`Score global : ${scores.global}/100.`];
    if (asymmetries.length === 0) parts.push("Aucune asymétrie significative.");
    else asymmetries.forEach((a: any) => parts.push(`- ${a.zone} : ${a.description}`));
    return parts.join(" ");
  };

  const analyzeImages = useCallback(async () => {
    const views = (Object.keys(images) as ViewType[]).filter((v) => images[v]);
    if (views.length === 0) { toast.error("Importez au moins une image."); return; }

    setAnalyzing(true);
    setAnalysisProgress(5);
    const newResults: Partial<Record<ViewType, AnalysisResult>> = {};

    try {
      setAnalysisStep("Initialisation MediaPipe...");
      await initPoseLandmarker();
      setAnalysisProgress(15);

      for (let vi = 0; vi < views.length; vi++) {
        const view = views[vi];
        const baseProgress = 15 + vi * (60 / views.length);
        try {
          setAnalysisStep(`Détection landmarks — ${viewLabels[view]}...`);
          setAnalysisProgress(baseProgress);
          const imgEl = await loadImageElement(images[view]!);
          const poseResult = await detectPose(imgEl);

          if (!poseResult?.landmarks?.length) {
            toast.error(`Aucune pose détectée — ${viewLabels[view]}`);
            continue;
          }

          const landmarks = mapToAnatomicalLandmarks(poseResult, view);
          setAnalysisStep(`Mesures biomécaniques — ${viewLabels[view]}...`);
          setAnalysisProgress(baseProgress + 10);

          const baseMeasurements = computeBiomechanicalMeasurements(landmarks, view);
          const advancedMeasurements = computeAdvancedMeasurements(landmarks);
          const podologyMeasurements = computePodologyMeasurements(landmarks);
          let measurements = [...baseMeasurements, ...advancedMeasurements, ...podologyMeasurements];

          if (patientHeight) measurements = calibrateMeasurements(measurements, landmarks, patientHeight);

          const scores = computeScores(landmarks, baseMeasurements);
          const asymmetries = detectAsymmetries(landmarks, baseMeasurements);
          const centerOfMass = estimateCenterOfMass(landmarks);

          setAnalysisStep(`Interprétation clinique IA — ${viewLabels[view]}...`);
          setAnalysisProgress(baseProgress + 18);

          let compensations: AnalysisResult["compensations"] = [];
          let posturalStrategy: AnalysisResult["postural_strategy"] = { type: "mixed", probability: 0.5, signs: [] };
          let clinicalSummary = "";

          if (backendActif) {
            try {
              const mesures: Record<string, number> = {};
              measurements.forEach((m) => { if (m.available && typeof m.value === "number") mesures[m.name] = m.value; });
              const res = await analyserVue(mesures, view, {
                taille_patient: patientHeight ?? undefined,
                age_patient: patientInfo?.age ? parseInt(patientInfo.age) : undefined,
                sport: patientInfo?.sport || undefined,
              });
              clinicalSummary = res.synthese || "";
              if (res.analyse_compensations?.compensations_detectees) {
                compensations = res.analyse_compensations.compensations_detectees.map((c: any) => ({
                  chain: c.rang <= 2 ? "ascending" : "descending",
                  segments: [c.zone],
                  description: c.chaine || c.message,
                  probability: 0.75,
                }));
              }
            } catch {
              clinicalSummary = generateLocalSummary(measurements, asymmetries, scores);
            }
          } else {
            try {
              const { data, error } = await supabase.functions.invoke("analyze-posture", {
                body: { landmarks, measurements, asymmetries, scores, center_of_mass: centerOfMass, view },
              });
              if (!error && data && !data.error) {
                compensations = data.compensations || [];
                posturalStrategy = data.postural_strategy || posturalStrategy;
                clinicalSummary = data.clinical_summary || "";
              } else {
                clinicalSummary = generateLocalSummary(measurements, asymmetries, scores);
              }
            } catch {
              clinicalSummary = generateLocalSummary(measurements, asymmetries, scores);
            }
          }

          newResults[view] = { landmarks, measurements, asymmetries, compensations, scores, postural_strategy: posturalStrategy, center_of_mass: centerOfMass, clinical_summary: clinicalSummary, view };
          toast.success(`${viewLabels[view]} analysée ✓`);
        } catch (err: any) {
          toast.error(`Erreur — ${viewLabels[view]}: ${err.message}`);
        }
      }

      const viewCount = Object.keys(newResults).length;
      if (viewCount >= 2) {
        setAnalysisStep("Fusion multi-vues...");
        setAnalysisProgress(80);
        const allViewData = Object.values(newResults).filter(Boolean).map((r) => ({ view: r!.view, landmarks: r!.landmarks, measurements: r!.measurements }));
        setFusionResult(computeMultiViewFusion(allViewData));

        if (backendActif) {
          try {
            setAnalysisStep("Rapport clinique complet...");
            setAnalysisProgress(90);
            const mF = newResults.front?.measurements.reduce((a: any, m) => { if (m.available) a[m.name] = m.value; return a; }, {});
            const mB = newResults.back?.measurements.reduce((a: any, m) => { if (m.available) a[m.name] = m.value; return a; }, {});
            const mS = newResults.side?.measurements.reduce((a: any, m) => { if (m.available) a[m.name] = m.value; return a; }, {});
            await genererRapportComplet({ mesures_front: mF, mesures_back: mB, mesures_side: mS, taille_patient: patientHeight ?? undefined });
          } catch {}
        }
      }
    } catch (err: any) {
      toast.error(`Erreur : ${err.message}`);
    }

    setResults(newResults);
    setAnalyzing(false);
    setAnalysisStep("");
    setAnalysisProgress(100);
    if (Object.keys(newResults).length > 0) {
      setActiveView(Object.keys(newResults)[0] as ViewType);
      setActiveTab("resultats");
      setResultsSubTab("overview");
    }
  }, [images, patientHeight, patientInfo, backendActif]);

  const hasResults = Object.keys(results).length > 0;
  const currentResult = results[activeView];
  const imageCount = Object.keys(images).length;

  const allResults = Object.values(results).filter(Boolean) as AnalysisResult[];
  const globalScores: Scores | null = allResults.length > 0 ? {
    symmetry: allResults.reduce((a, r) => a + r.scores.symmetry, 0) / allResults.length,
    alignment: allResults.reduce((a, r) => a + r.scores.alignment, 0) / allResults.length,
    stability: allResults.reduce((a, r) => a + r.scores.stability, 0) / allResults.length,
    compensation: allResults.reduce((a, r) => a + r.scores.compensation, 0) / allResults.length,
    confidence: allResults.reduce((a, r) => a + r.scores.confidence, 0) / allResults.length,
    global: allResults.reduce((a, r) => a + r.scores.global, 0) / allResults.length,
  } : null;

  const handleExportPDF = async () => {
    if (!hasResults || !globalScores) return;
    toast.info("Génération du PDF...");
    try {
      await generatePDF({ results, globalScores, clinicalSynthesis, fusionResult, patientHeight, images });
      toast.success("PDF généré ✓");
    } catch (err: any) { toast.error("Erreur PDF: " + err.message); }
  };

  const mainTabs = [
    { key: "resultats" as TabType, label: "Résultats", icon: Eye, desc: "Scores · Mesures · Compensations" },
    { key: "corrections" as TabType, label: "Corrections", icon: Box, desc: "Jumeau 3D · Orthèses" },
    { key: "rapport" as TabType, label: "Rapport", icon: FileText, desc: "Synthèse clinique · Export" },
  ];

  return (
    <div className="space-y-4">

      <div className="flex items-center gap-2">
        <div className={`w-1.5 h-1.5 rounded-full ${backendActif ? "bg-green-500" : "bg-amber-500"}`} />
        <span className="text-[10px] font-mono text-muted-foreground">
          {backendActif ? "Normes cliniques Smekens · Avagnina · Goldcher actives" : "Mode local"}
        </span>
      </div>

      {/* ── PHOTOS ── */}
      <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        className="rounded-xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))", background: "hsl(220 20% 6%)" }}>
        <div className="px-5 py-3 flex items-center justify-between border-b border-border">
          <div>
            <h2 className="font-display text-sm tracking-wider text-primary">Photos posturales</h2>
            <p className="text-[10px] font-mono text-muted-foreground mt-0.5">
              {patientHeight ? `Calibré ${patientHeight} cm` : "Taille non renseignée"} · {imageCount}/3 photos
            </p>
          </div>
          <div className="flex gap-2">
            {hasResults && onSave && (
              <button onClick={() => onSave(results, globalScores, clinicalSynthesis, fusionResult)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono"
                style={{ background: "hsl(158 68% 42% / 0.12)", border: "1px solid hsl(158 68% 42% / 0.3)", color: "hsl(158 68% 55%)" }}>
                <Save className="w-3.5 h-3.5" /> Sauvegarder
              </button>
            )}
            {hasResults && (
              <button onClick={handleExportPDF}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono"
                style={{ background: "hsl(220 20% 10%)", border: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>
                <Download className="w-3.5 h-3.5" /> PDF
              </button>
            )}
          </div>
        </div>
        <div className="p-5">
          <div className="flex flex-wrap justify-center gap-5">
            <ImageUpload view="front" label="Vue Face" image={images.front} onImageSet={handleImageSet} onImageRemove={handleImageRemove} />
            <ImageUpload view="back" label="Vue Dos" image={images.back} onImageSet={handleImageSet} onImageRemove={handleImageRemove} />
            <ImageUpload view="side" label="Vue Profil" image={images.side} onImageSet={handleImageSet} onImageRemove={handleImageRemove} />
          </div>
          <div className="mt-5 flex justify-center">
            <motion.button
              whileHover={{ scale: imageCount > 0 && !analyzing ? 1.02 : 1 }}
              whileTap={{ scale: imageCount > 0 && !analyzing ? 0.98 : 1 }}
              onClick={analyzeImages} disabled={imageCount === 0 || analyzing}
              className="flex items-center gap-2 px-8 py-3 rounded-xl font-display text-sm tracking-wider transition-all disabled:opacity-40"
              style={{ background: imageCount > 0 && !analyzing ? "hsl(196 90% 48%)" : "hsl(220 20% 15%)", color: imageCount > 0 && !analyzing ? "white" : "hsl(220 20% 40%)" }}>
              {analyzing ? <><Loader2 className="w-4 h-4 animate-spin" /> Analyse en cours...</> : <><Zap className="w-4 h-4" /> Lancer l'analyse</>}
            </motion.button>
          </div>
        </div>
      </motion.section>

      {/* ── PROGRESSION ── */}
      <AnimatePresence>
        {analyzing && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="rounded-xl p-4" style={{ background: "hsl(220 20% 6%)", border: "1px solid hsl(196 90% 48% / 0.3)" }}>
            <div className="flex items-center gap-3 mb-3">
              <Activity className="w-4 h-4 text-primary animate-pulse" />
              <span className="font-mono text-xs text-primary">{analysisStep}</span>
              <span className="font-mono text-xs text-muted-foreground ml-auto">{analysisProgress}%</span>
            </div>
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <motion.div className="h-full rounded-full" style={{ background: "hsl(196 90% 48%)" }}
                animate={{ width: `${analysisProgress}%` }} transition={{ duration: 0.5, ease: "easeOut" }} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── RÉSULTATS ── */}
      <AnimatePresence>
        {hasResults && !analyzing && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="space-y-4">

            {/* 3 ONGLETS */}
            <div className="grid grid-cols-3 gap-3">
              {mainTabs.map((tab) => (
                <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                  className="p-3 rounded-xl text-left transition-all"
                  style={{ background: activeTab === tab.key ? "hsl(196 90% 48% / 0.12)" : "hsl(220 20% 6%)", border: `1px solid ${activeTab === tab.key ? "hsl(196 90% 48% / 0.5)" : "hsl(var(--border))"}` }}>
                  <div className="flex items-center gap-2 mb-1">
                    <tab.icon className="w-3.5 h-3.5" style={{ color: activeTab === tab.key ? "hsl(196 90% 48%)" : "hsl(var(--muted-foreground))" }} />
                    <span className="font-display text-xs tracking-wide" style={{ color: activeTab === tab.key ? "hsl(196 90% 65%)" : "hsl(var(--foreground))" }}>{tab.label}</span>
                  </div>
                  <p className="text-[10px] font-mono text-muted-foreground">{tab.desc}</p>
                </button>
              ))}
            </div>

            {/* SÉLECTEUR VUE */}
            {activeTab !== "rapport" && (
              <div className="flex gap-1.5">
                {(Object.keys(results) as ViewType[]).map((view) => (
                  <button key={view} onClick={() => setActiveView(view)}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-mono transition-all"
                    style={{ background: activeView === view ? "hsl(196 90% 48% / 0.15)" : "hsl(220 20% 8%)", border: `1px solid ${activeView === view ? "hsl(196 90% 48% / 0.4)" : "hsl(var(--border))"}`, color: activeView === view ? "hsl(196 90% 65%)" : "hsl(var(--muted-foreground))" }}>
                    {viewLabels[view]}
                  </button>
                ))}
              </div>
            )}

            {/* RÉSULTATS */}
            {activeTab === "resultats" && (
              <div className="space-y-4">
                <div className="flex gap-1 p-1 rounded-lg w-fit" style={{ background: "hsl(220 20% 6%)", border: "1px solid hsl(var(--border))" }}>
                  {[
                    { key: "overview" as ResultsSubTab, label: "Vue d'ensemble" },
                    { key: "mesures" as ResultsSubTab, label: "Mesures" },
                    { key: "compensations" as ResultsSubTab, label: "Compensations" },
                  ].map((sub) => (
                    <button key={sub.key} onClick={() => setResultsSubTab(sub.key)}
                      className="px-3 py-1.5 rounded-md text-[11px] font-mono transition-all"
                      style={{ background: resultsSubTab === sub.key ? "hsl(196 90% 48% / 0.15)" : "transparent", color: resultsSubTab === sub.key ? "hsl(196 90% 65%)" : "hsl(var(--muted-foreground))" }}>
                      {sub.label}
                    </button>
                  ))}
                </div>

                {resultsSubTab === "overview" && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                    <div>{currentResult && images[activeView] && <AnnotatedSilhouette image={images[activeView]!} result={currentResult} />}</div>
                    <div className="space-y-4">
                      {globalScores && (
                        <div className="rounded-xl p-4 flex flex-col items-center" style={{ background: "hsl(220 20% 6%)", border: "1px solid hsl(var(--border))" }}>
                          <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider mb-3">Score global</span>
                          <ScoreGauge label="Global" value={globalScores.global} size="lg" />
                        </div>
                      )}
                      {globalScores && (
                        <div className="rounded-xl p-4" style={{ background: "hsl(220 20% 6%)", border: "1px solid hsl(var(--border))" }}>
                          <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider block mb-3">Indices</span>
                          <div className="grid grid-cols-3 gap-2 justify-items-center">
                            <ScoreGauge label="Symétrie" value={globalScores.symmetry} size="sm" />
                            <ScoreGauge label="Alignement" value={globalScores.alignment} size="sm" />
                            <ScoreGauge label="Stabilité" value={globalScores.stability} size="sm" />
                            <ScoreGauge label="Confiance" value={globalScores.confidence} size="sm" />
                            <ScoreGauge label="Compens." value={100 - globalScores.compensation} size="sm" />
                          </div>
                        </div>
                      )}
                      {currentResult?.center_of_mass && (
                        <div className="rounded-xl p-4 text-center" style={{ background: "hsl(220 20% 6%)", border: "1px solid hsl(var(--border))" }}>
                          <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider block mb-2">Centre de masse</span>
                          <span className="font-mono text-sm text-foreground">
                            {currentResult.center_of_mass.displacement === "centered" ? "Centré" :
                             currentResult.center_of_mass.displacement === "left" ? "Déplacé gauche" :
                             currentResult.center_of_mass.displacement === "right" ? "Déplacé droit" :
                             currentResult.center_of_mass.displacement === "anterior" ? "Projeté avant" : "Projeté arrière"}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="space-y-4">
                      {globalScores && <RadarChart scores={globalScores} />}
                      {currentResult && currentResult.compensations.length > 0 && <CompensationMap compensations={currentResult.compensations} />}
                    </div>
                  </div>
                )}

                {resultsSubTab === "mesures" && currentResult && <MeasurementsTable measurements={currentResult.measurements} />}
                {resultsSubTab === "compensations" && <CompensationModule results={results} globalScores={globalScores} />}
              </div>
            )}

            {/* CORRECTIONS */}
            {activeTab === "corrections" && (
              <div className="space-y-4">
                <div className="flex gap-1 p-1 rounded-lg w-fit" style={{ background: "hsl(220 20% 6%)", border: "1px solid hsl(var(--border))" }}>
                  {[
                    { key: "3d" as CorrectionsSubTab, label: "Jumeau 3D", icon: Box },
                    { key: "simulation" as CorrectionsSubTab, label: "Orthèses", icon: Footprints },
                  ].map((sub) => (
                    <button key={sub.key} onClick={() => setCorrectionsSubTab(sub.key)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-mono transition-all"
                      style={{ background: correctionsSubTab === sub.key ? "hsl(196 90% 48% / 0.15)" : "transparent", color: correctionsSubTab === sub.key ? "hsl(196 90% 65%)" : "hsl(var(--muted-foreground))" }}>
                      <sub.icon className="w-3.5 h-3.5" />{sub.label}
                    </button>
                  ))}
                </div>

                {correctionsSubTab === "3d" && currentResult && (
                  <Suspense fallback={<div className="w-full h-[500px] flex items-center justify-center text-muted-foreground"><Loader2 className="animate-spin mr-2" /> Chargement 3D...</div>}>
                    <DigitalTwin3D landmarks={currentResult.landmarks} scores={currentResult.scores} corrections={orthoticCorrection} />
                  </Suspense>
                )}

                {correctionsSubTab === "simulation" && currentResult && (
                  <OrthoticSimulator landmarks={currentResult.landmarks} originalMeasurements={currentResult.measurements} originalScores={currentResult.scores} onCorrectionChange={setOrthoticCorrection} />
                )}
              </div>
            )}

            {/* RAPPORT */}
            {activeTab === "rapport" && (
              <ClinicalReport results={results} clinicalSynthesis={clinicalSynthesis} fusionResult={fusionResult} />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {!hasResults && !analyzing && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="text-center py-16 rounded-xl" style={{ border: "1px dashed hsl(var(--border))" }}>
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center" style={{ background: "hsl(220 20% 8%)" }}>
            <Activity className="w-7 h-7" style={{ color: "hsl(196 90% 48% / 0.5)" }} />
          </div>
          <h2 className="font-display text-base tracking-wider text-muted-foreground">Prêt pour l'analyse</h2>
          <p className="text-[11px] font-mono text-muted-foreground/60 mt-2 max-w-sm mx-auto">
            Importez 1 à 3 photos puis lancez l'analyse posturale biomécanique
          </p>
        </motion.div>
      )}
    </div>
  );
};

export default AnalysisWorkspace;
