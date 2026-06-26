import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Save, Clock, TrendingUp, Footprints } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { ViewType, AnalysisResult, Scores, ClinicalSynthesis, MultiViewFusion } from "@/types/posture";
import AppHeader from "@/components/AppHeader";
import AnalysisWorkspace from "@/components/AnalysisWorkspace";
import AnalysisHistory from "@/components/AnalysisHistory";

interface Patient {
  id: string;
  first_name: string;
  last_name: string;
  height_cm: number | null;
  date_of_birth: string | null;
}

interface SavedAnalysis {
  id: string;
  analysis_date: string;
  global_scores: Scores | null;
  patient_height_cm: number | null;
  notes: string;
}

const PatientAnalysis = () => {
  const { patientId } = useParams<{ patientId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<SavedAnalysis[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [patientHeight, setPatientHeight] = useState<number | null>(null);

  useEffect(() => {
    if (user && patientId) {
      fetchPatient();
      fetchHistory();
    }
  }, [user, patientId]);

  const fetchPatient = async () => {
    const { data } = await supabase.from("patients").select("id, first_name, last_name, height_cm, date_of_birth").eq("id", patientId!).single();
    if (data) {
      setPatient(data);
      setPatientHeight(data.height_cm);
    }
    setLoading(false);
  };

  const fetchHistory = async () => {
    const { data } = await supabase.from("analyses").select("id, analysis_date, global_scores, patient_height_cm, notes").eq("patient_id", patientId!).order("analysis_date", { ascending: false });
    setHistory((data || []) as unknown as SavedAnalysis[]);
  };

  const saveAnalysis = useCallback(async (
    results: Partial<Record<ViewType, AnalysisResult>>,
    globalScores: Scores | null,
    clinicalSynthesis: ClinicalSynthesis | null,
    fusionResult: MultiViewFusion | null,
  ) => {
    if (!user || !patientId) return;

    const { error } = await supabase.from("analyses").insert({
      patient_id: patientId,
      practitioner_id: user.id,
      patient_height_cm: patientHeight,
      results: results as any,
      global_scores: globalScores as any,
      clinical_synthesis: clinicalSynthesis as any,
      fusion_result: fusionResult as any,
    });

    if (error) {
      toast.error("Erreur sauvegarde analyse");
      return;
    }
    toast.success("Analyse sauvegardée !");
    fetchHistory();
  }, [user, patientId, patientHeight]);

  if (loading) return (
    <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground font-mono text-sm">
      Chargement...
    </div>
  );

  if (!patient) return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-5">
      <AppHeader />
      <div style={{ width: 64, height: 64, borderRadius: 18, background: "hsl(240 6% 92%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <ArrowLeft size={28} color="hsl(240 5% 55%)" />
      </div>
      <div style={{ textAlign: "center" }}>
        <p style={{ fontSize: 17, fontWeight: 700, color: "hsl(240 5% 18%)", margin: "0 0 6px", fontFamily: "'Inter',sans-serif" }}>Patient introuvable</p>
        <p style={{ fontSize: 13, color: "hsl(240 5% 52%)", margin: 0, fontFamily: "'Inter',sans-serif" }}>Ce dossier n'existe pas ou a été supprimé.</p>
      </div>
      <button
        onClick={() => navigate(patientId ? `/patients/${patientId}` : "/patients")}
        style={{ display: "flex", alignItems: "center", gap: 8, padding: "11px 22px", borderRadius: 12, border: "none", background: "#6366f1", color: "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}
      >
        <ArrowLeft size={15} /> Retour au dossier
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <AppHeader />
      <main className="flex-1 p-4 md:p-6 max-w-[1600px] mx-auto w-full">
        {/* Patient header */}
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => navigate(`/patients/${patientId}`)} className="p-2 rounded-lg hover:bg-muted/50 text-muted-foreground"><ArrowLeft className="w-5 h-5" /></button>
          <div className="flex-1">
            <h2 className="font-display text-lg tracking-wider text-primary">{patient.first_name} {patient.last_name}</h2>
            <div className="flex gap-3 mt-1">
              {patient.date_of_birth && <span className="data-label">{new Date(patient.date_of_birth).toLocaleDateString("fr-FR")}</span>}
            </div>
          </div>

          {/* Calibration height input */}
          <div className="flex items-center gap-2 glass-panel rounded-lg px-3 py-2">
            <label className="data-label whitespace-nowrap">Taille (cm)</label>
            <input
              type="number"
              value={patientHeight || ""}
              onChange={(e) => setPatientHeight(e.target.value ? parseFloat(e.target.value) : null)}
              className="w-20 px-2 py-1 rounded bg-muted/50 border border-border text-foreground font-mono text-sm focus:outline-none focus:border-primary text-center"
              placeholder="175"
            />
          </div>

          <button onClick={() => navigate("/biolens-v2")}
            className="flex items-center gap-2 px-4 py-2 rounded-lg font-display text-xs tracking-wider transition-all bg-muted/30 text-muted-foreground hover:text-foreground">
            <Footprints className="w-4 h-4" /> Orthèses
          </button>

          <button onClick={() => setShowHistory(!showHistory)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-display text-xs tracking-wider transition-all
              ${showHistory ? "bg-primary/15 text-primary glow-border" : "bg-muted/30 text-muted-foreground hover:text-foreground"}`}>
            <Clock className="w-4 h-4" /> Historique ({history.length})
          </button>
        </div>

        {showHistory ? (
          <AnalysisHistory history={history} patientName={`${patient.first_name} ${patient.last_name}`} />
        ) : (
          <AnalysisWorkspace
            patientHeight={patientHeight}
            onSave={saveAnalysis}
          />
        )}
      </main>
    </div>
  );
};

export default PatientAnalysis;
