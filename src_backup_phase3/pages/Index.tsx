import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import AppHeader from "@/components/AppHeader";
import AnalysisWorkspace from "@/components/AnalysisWorkspace";
import { Users, Camera, Zap, FileText, ChevronRight, User, Ruler, ArrowLeft } from "lucide-react";

// ─── TYPES ────────────────────────────────────────────────────────────────────

type FlowStep = "accueil" | "patient" | "analyse" | "resultats";

interface PatientInfo {
  nom: string;
  prenom: string;
  age: string;
  taille: string;
  sport: string;
  mode: "nouveau" | "rapide";
}

// ─── ÉTAPE ACCUEIL ────────────────────────────────────────────────────────────

function EtapeAccueil({ onNext }: { onNext: (mode: "nouveau" | "rapide") => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-2xl mx-auto py-16 px-4"
    >
      {/* Logo + titre */}
      <div className="text-center mb-12">
        <div className="w-16 h-16 mx-auto mb-5 rounded-2xl flex items-center justify-center" style={{ background: "hsl(196 90% 48% / 0.1)", border: "1px solid hsl(196 90% 48% / 0.3)" }}>
          <svg viewBox="0 0 32 32" fill="none" className="w-9 h-9">
            <circle cx="16" cy="7" r="3.5" fill="hsl(196 90% 48%)" />
            <line x1="16" y1="10.5" x2="16" y2="20" stroke="hsl(196 90% 48%)" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="10" y1="13.5" x2="22" y2="13.5" stroke="hsl(196 90% 48%)" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="16" y1="20" x2="11.5" y2="27" stroke="hsl(196 90% 48%)" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="16" y1="20" x2="20.5" y2="27" stroke="hsl(196 90% 48%)" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="10" cy="13.5" r="1.5" fill="hsl(196 90% 65%)" />
            <circle cx="22" cy="13.5" r="1.5" fill="hsl(196 90% 65%)" />
            <circle cx="16" cy="20" r="1.5" fill="hsl(196 90% 65%)" />
          </svg>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground mb-2">
          BioLens <span style={{ color: "hsl(196 90% 48%)" }}>AI</span>
        </h1>
        <p className="text-sm text-muted-foreground font-mono">
          Analyse posturale biomécanique assistée par IA
        </p>
      </div>

      {/* Flux en 4 étapes */}
      <div className="flex items-center justify-center gap-2 mb-10">
        {[
          { label: "Patient", icon: User },
          { label: "Photos", icon: Camera },
          { label: "Analyse", icon: Zap },
          { label: "Résultats", icon: FileText },
        ].map((step, i) => (
          <div key={i} className="flex items-center gap-2">
            <div className="flex flex-col items-center gap-1">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "hsl(196 90% 48% / 0.1)", border: "1px solid hsl(196 90% 48% / 0.25)" }}>
                <step.icon className="w-4 h-4" style={{ color: "hsl(196 90% 48%)" }} />
              </div>
              <span className="text-[10px] font-mono text-muted-foreground">{step.label}</span>
            </div>
            {i < 3 && <ChevronRight className="w-3 h-3 text-muted-foreground/40 mb-3" />}
          </div>
        ))}
      </div>

      {/* Choix du mode */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Nouveau patient */}
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onNext("nouveau")}
          className="p-5 rounded-xl text-left transition-all"
          style={{ background: "hsl(196 90% 48% / 0.06)", border: "1px solid hsl(196 90% 48% / 0.3)" }}
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: "hsl(196 90% 48% / 0.15)" }}>
              <Users className="w-4 h-4" style={{ color: "hsl(196 90% 48%)" }} />
            </div>
            <div>
              <div className="font-display text-sm font-medium text-foreground">Nouvelle analyse patient</div>
              <div className="text-[10px] font-mono text-muted-foreground">Avec dossier sauvegardé</div>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground font-mono leading-relaxed">
            Créer ou sélectionner un patient, analyser et sauvegarder dans Supabase pour le suivi longitudinal.
          </p>
          <div className="mt-3 flex items-center gap-1 text-[11px] font-mono" style={{ color: "hsl(196 90% 48%)" }}>
            Commencer <ChevronRight className="w-3 h-3" />
          </div>
        </motion.button>

        {/* Analyse rapide */}
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onNext("rapide")}
          className="p-5 rounded-xl text-left transition-all"
          style={{ background: "hsl(220 20% 8%)", border: "1px solid hsl(var(--border))" }}
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: "hsl(220 20% 12%)" }}>
              <Zap className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <div className="font-display text-sm font-medium text-foreground">Analyse rapide</div>
              <div className="text-[10px] font-mono text-muted-foreground">Sans sauvegarde</div>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground font-mono leading-relaxed">
            Analyser directement sans créer de dossier. Les résultats ne seront pas sauvegardés.
          </p>
          <div className="mt-3 flex items-center gap-1 text-[11px] font-mono text-amber-400">
            Continuer <ChevronRight className="w-3 h-3" />
          </div>
        </motion.button>
      </div>

      {/* Lien patients existants */}
      <div className="mt-6 text-center">
        <button
          onClick={() => window.location.href = "/patients"}
          className="text-[11px] font-mono text-muted-foreground hover:text-primary transition-colors flex items-center gap-1 mx-auto"
        >
          <Users className="w-3 h-3" />
          Voir tous mes patients
        </button>
      </div>
    </motion.div>
  );
}

// ─── ÉTAPE PATIENT ────────────────────────────────────────────────────────────

function EtapePatient({
  onNext, onBack,
}: {
  onNext: (info: PatientInfo) => void;
  onBack: () => void;
}) {
  const navigate = useNavigate();
  const [info, setInfo] = useState<PatientInfo>({
    nom: "", prenom: "", age: "", taille: "", sport: "", mode: "nouveau",
  });

  const set = (key: keyof PatientInfo, val: string) =>
    setInfo((prev) => ({ ...prev, [key]: val }));

  const canContinue = info.prenom.trim().length > 0 || info.nom.trim().length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -40 }}
      className="max-w-lg mx-auto py-10 px-4"
    >
      {/* Header étape */}
      <div className="flex items-center gap-3 mb-8">
        <button onClick={onBack} className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors" style={{ border: "1px solid hsl(var(--border))" }}>
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono text-muted-foreground">Étape 1/3</span>
            <div className="flex gap-1">
              <div className="w-8 h-1 rounded-full" style={{ background: "hsl(196 90% 48%)" }} />
              <div className="w-8 h-1 rounded-full bg-muted" />
              <div className="w-8 h-1 rounded-full bg-muted" />
            </div>
          </div>
          <h2 className="font-display text-lg font-medium text-foreground mt-1">Informations patient</h2>
        </div>
      </div>

      {/* Formulaire */}
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-mono text-muted-foreground block mb-1.5">Prénom</label>
            <input
              type="text"
              value={info.prenom}
              onChange={(e) => set("prenom", e.target.value)}
              placeholder="Marie"
              className="w-full px-3 py-2 rounded-lg bg-muted/30 border border-border text-foreground text-sm font-mono focus:outline-none focus:border-primary transition-colors"
            />
          </div>
          <div>
            <label className="text-[11px] font-mono text-muted-foreground block mb-1.5">Nom</label>
            <input
              type="text"
              value={info.nom}
              onChange={(e) => set("nom", e.target.value)}
              placeholder="Dupont"
              className="w-full px-3 py-2 rounded-lg bg-muted/30 border border-border text-foreground text-sm font-mono focus:outline-none focus:border-primary transition-colors"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-mono text-muted-foreground block mb-1.5">
              <Ruler className="w-3 h-3 inline mr-1" />
              Taille (cm)
            </label>
            <input
              type="number"
              value={info.taille}
              onChange={(e) => set("taille", e.target.value)}
              placeholder="175"
              min={100} max={220}
              className="w-full px-3 py-2 rounded-lg bg-muted/30 border border-border text-foreground text-sm font-mono focus:outline-none focus:border-primary transition-colors"
            />
          </div>
          <div>
            <label className="text-[11px] font-mono text-muted-foreground block mb-1.5">Âge</label>
            <input
              type="number"
              value={info.age}
              onChange={(e) => set("age", e.target.value)}
              placeholder="35"
              min={5} max={120}
              className="w-full px-3 py-2 rounded-lg bg-muted/30 border border-border text-foreground text-sm font-mono focus:outline-none focus:border-primary transition-colors"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-mono text-muted-foreground block mb-1.5">Activité sportive (optionnel)</label>
          <input
            type="text"
            value={info.sport}
            onChange={(e) => set("sport", e.target.value)}
            placeholder="Course à pied, natation..."
            className="w-full px-3 py-2 rounded-lg bg-muted/30 border border-border text-foreground text-sm font-mono focus:outline-none focus:border-primary transition-colors"
          />
        </div>

        {/* Option sauvegarder */}
        <div className="p-3 rounded-lg flex items-center justify-between" style={{ background: "hsl(196 90% 48% / 0.05)", border: "1px solid hsl(196 90% 48% / 0.2)" }}>
          <div>
            <div className="text-[11px] font-mono text-foreground">Sauvegarder dans la base patients</div>
            <div className="text-[10px] font-mono text-muted-foreground">Pour suivre l'évolution dans le temps</div>
          </div>
          <button
            onClick={() => set("mode", info.mode === "nouveau" ? "rapide" : "nouveau")}
            className="w-10 h-5 rounded-full transition-all relative"
            style={{ background: info.mode === "nouveau" ? "hsl(196 90% 48%)" : "hsl(220 20% 20%)" }}
          >
            <div className="absolute w-4 h-4 rounded-full bg-white top-0.5 transition-all" style={{ left: info.mode === "nouveau" ? "22px" : "2px" }} />
          </button>
        </div>
      </div>

      {/* Bouton continuer */}
      <motion.button
        whileHover={{ scale: canContinue ? 1.02 : 1 }}
        whileTap={{ scale: canContinue ? 0.98 : 1 }}
        onClick={() => canContinue && onNext(info)}
        disabled={!canContinue}
        className="w-full mt-6 py-3 rounded-xl font-display text-sm tracking-wider transition-all flex items-center justify-center gap-2"
        style={{
          background: canContinue ? "hsl(196 90% 48%)" : "hsl(220 20% 15%)",
          color: canContinue ? "white" : "hsl(220 20% 40%)",
          cursor: canContinue ? "pointer" : "not-allowed",
        }}
      >
        <Camera className="w-4 h-4" />
        Continuer vers les photos
      </motion.button>

      <p className="text-center text-[10px] font-mono text-muted-foreground mt-3">
        La taille est utilisée pour calibrer les mesures
      </p>
    </motion.div>
  );
}

// ─── PAGE PRINCIPALE ──────────────────────────────────────────────────────────

const Index = () => {
  const [flowStep, setFlowStep] = useState<FlowStep>("accueil");
  const [patientInfo, setPatientInfo] = useState<PatientInfo | null>(null);

  const handleAccueil = (mode: "nouveau" | "rapide") => {
    if (mode === "rapide") {
      setPatientInfo({ nom: "", prenom: "Patient", age: "", taille: "", sport: "", mode: "rapide" });
      setFlowStep("analyse");
    } else {
      setFlowStep("patient");
    }
  };

  const handlePatientInfo = (info: PatientInfo) => {
    setPatientInfo(info);
    setFlowStep("analyse");
  };

  const handleAnalysisDone = () => {
    setFlowStep("resultats");
  };

  const reset = () => {
    setFlowStep("accueil");
    setPatientInfo(null);
  };

  const patientHeight = patientInfo?.taille ? parseFloat(patientInfo.taille) : null;
  const patientLabel = patientInfo
    ? [patientInfo.prenom, patientInfo.nom].filter(Boolean).join(" ") || "Patient"
    : null;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <AppHeader />

      {/* Barre de progression (visible seulement pendant le flux) */}
      <AnimatePresence>
        {flowStep !== "accueil" && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="border-b border-border"
            style={{ background: "hsl(220 20% 5%)" }}
          >
            <div className="max-w-[1400px] mx-auto px-5 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-4">
                {/* Steps indicator */}
                {[
                  { key: "patient", label: "Patient", icon: User, step: 1 },
                  { key: "analyse", label: "Analyse", icon: Camera, step: 2 },
                  { key: "resultats", label: "Résultats", icon: FileText, step: 3 },
                ].map((s, i) => {
                  const isDone = (flowStep === "analyse" && s.step < 2) ||
                    (flowStep === "resultats" && s.step < 3);
                  const isActive = flowStep === s.key ||
                    (flowStep === "resultats" && s.key === "resultats");

                  return (
                    <div key={s.key} className="flex items-center gap-2">
                      <div
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg"
                        style={{
                          background: isActive ? "hsl(196 90% 48% / 0.15)" : isDone ? "hsl(158 68% 42% / 0.1)" : "transparent",
                          border: `1px solid ${isActive ? "hsl(196 90% 48% / 0.4)" : isDone ? "hsl(158 68% 42% / 0.3)" : "transparent"}`,
                        }}
                      >
                        <s.icon className="w-3 h-3" style={{ color: isActive ? "hsl(196 90% 48%)" : isDone ? "hsl(158 68% 42%)" : "hsl(var(--muted-foreground))" }} />
                        <span className="text-[10px] font-mono" style={{ color: isActive ? "hsl(196 90% 65%)" : isDone ? "hsl(158 68% 55%)" : "hsl(var(--muted-foreground))" }}>
                          {s.label}
                        </span>
                        {isDone && <span className="text-[10px]" style={{ color: "hsl(158 68% 42%)" }}>✓</span>}
                      </div>
                      {i < 2 && <ChevronRight className="w-3 h-3 text-muted-foreground/30" />}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-3">
                {patientLabel && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg" style={{ background: "hsl(220 20% 10%)", border: "1px solid hsl(var(--border))" }}>
                    <User className="w-3 h-3 text-muted-foreground" />
                    <span className="text-[10px] font-mono text-muted-foreground">{patientLabel}</span>
                    {patientHeight && <span className="text-[10px] font-mono text-muted-foreground">· {patientHeight}cm</span>}
                  </div>
                )}
                <button onClick={reset} className="text-[10px] font-mono text-muted-foreground hover:text-foreground transition-colors">
                  Nouvelle analyse
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Contenu principal */}
      <main className="flex-1 overflow-auto">
        <AnimatePresence mode="wait">
          {flowStep === "accueil" && (
            <EtapeAccueil key="accueil" onNext={handleAccueil} />
          )}

          {flowStep === "patient" && (
            <EtapePatient
              key="patient"
              onNext={handlePatientInfo}
              onBack={() => setFlowStep("accueil")}
            />
          )}

          {(flowStep === "analyse" || flowStep === "resultats") && (
            <motion.div
              key="analyse"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="p-4 md:p-5 max-w-[1400px] mx-auto w-full"
            >
              <AnalysisWorkspace
                patientHeight={patientHeight}
                patientInfo={patientInfo}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      {flowStep === "accueil" && (
        <footer className="border-t border-border px-5 py-3">
          <div className="max-w-[1400px] mx-auto flex items-center justify-between">
            <p className="text-[10px] font-mono text-muted-foreground">
              BioLens AI — Analyse posturale biomécanique · MediaPipe + IA
            </p>
            <p className="text-[10px] font-mono text-muted-foreground">
              Outil d'aide à la décision clinique
            </p>
          </div>
        </footer>
      )}
    </div>
  );
};

export default Index;
