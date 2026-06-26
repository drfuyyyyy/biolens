import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ETAPES_LABELS, ETAPES_ORDRE, useBioLensStore } from "../store/bioLensStore";
import { Zenn } from "../components/Zenn";
import { AnimatedLines } from "@/components/ui/AnimatedLines";
import {
  EtapePatient, EtapeBilan, EtapeValidation,
  EtapeConception, EtapeExport, EtapeEmpreinte,
} from "../components/Etapes";
import { isPatientValid } from "../components/EtapePatient";
import { EtapeWorkflow } from "../types";
import AppHeader from "@/components/AppHeader";
import "../styles/biolens-v2.css";

const ZENN_MESSAGES: Record<EtapeWorkflow, string> = {
  patient: "Salut ! Remplis l’identité du patient. Tu peux aussi charger un patient archivé via Archives.",
  bilan: "3 modes à ta dispo : photo de ta feuille, brouillon libre, ou formulaire structuré. Tu peux mixer les 3 !",
  validation: "Je vais analyser ton bilan avec les 52 règles cliniques et te proposer les éléments à placer.",
  empreinte: "Capture l’empreinte plantaire pour affiner le positionnement des éléments.",
  conception: "C’est l’atelier ! On pose les éléments sur la semelle en 3D, tu gardes la main.",
  export: "Ta semelle est prête ! Plus qu’à exporter le STL pour ton Sidewinder X1.",
};

export const BioLensV2Page: React.FC = () => {
  const navigate = useNavigate();
  const consultation = useBioLensStore((s) => s.getCurrentConsultation());
  const patient = useBioLensStore((s) => s.getCurrentPatient());
  const createNewPatient = useBioLensStore((s) => s.createNewPatient);
  const createNewConsultation = useBioLensStore((s) => s.createNewConsultation);
  const nextEtape = useBioLensStore((s) => s.nextEtape);
  const previousEtape = useBioLensStore((s) => s.previousEtape);

  useEffect(() => {
    if (!consultation) {
      const patientId = createNewPatient();
      createNewConsultation(patientId);
    }
  }, [consultation, createNewPatient, createNewConsultation]);

  if (!consultation) {
    return (
      <div className="blv2-loading" style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        minHeight: "100vh", fontFamily: "'Inter', sans-serif",
      }}>
        Initialisation...
      </div>
    );
  }

  const etape = consultation.etapeCourante;
  const zennMessage = ZENN_MESSAGES[etape];

  return (
    <div className="blv2-shell" style={{
      background: "hsl(240 6% 97%)",
      fontFamily: "'Inter', sans-serif",
      display: "flex",
      flexDirection: "column",
      minHeight: "100vh",
    }}>
      <AppHeader />

      {/* Breadcrumb */}
      <div style={{
        background: "#ffffff", borderBottom: "1px solid hsl(240 6% 88%)",
        padding: "10px 24px", display: "flex", alignItems: "center", gap: 12,
      }}>
        <button onClick={() => navigate(-1)} style={{
          width: 28, height: 28, borderRadius: 8,
          border: "1px solid hsl(240 6% 88%)", background: "#fff",
          display: "flex", alignItems: "center", justifyContent: "center",
          cursor: "pointer", color: "hsl(240 5% 50%)", fontSize: 14,
        }}>&#8592;</button>
        {patient && (patient.nom || patient.prenom) && (
          <span style={{
            padding: "3px 10px", borderRadius: 999,
            background: "hsl(245 58% 51% / 0.08)",
            border: "1px solid hsl(245 58% 51% / 0.2)",
            color: "hsl(245 58% 51%)", fontSize: 12, fontWeight: 600,
          }}>{patient.prenom} {patient.nom}</span>
        )}
        <span style={{ color: "hsl(240 5% 50%)", fontSize: 12 }}>
          {consultation ? ETAPES_LABELS[consultation.etapeCourante] : ""}
        </span>
      </div>

      {/* AnimatedLines decorative banner */}
      <div style={{ height: 60, overflow: "hidden", opacity: 0.5 }}>
        <AnimatedLines height={60} count={8} color="hsl(245 58% 65%)" />
      </div>

      {/* Main workspace */}
      <div className="blv2-workspace">
        <section className="blv2-content-pane">
          <ContextTopbar />

          <main className="blv2-main" style={{
            flex: 1,
            padding: "32px 24px",
            maxWidth: 1200,
            width: "100%",
            margin: "0 auto",
            boxSizing: "border-box",
          }}>
            {etape === "patient" && <EtapePatient />}
            {etape === "bilan" && <EtapeBilan />}
            {etape === "validation" && <EtapeValidation />}
            {etape === "empreinte" && <EtapeEmpreinte />}
            {etape === "conception" && <EtapeConception />}
            {etape === "export" && <EtapeExport />}

            <NavigationButtons
              onPrev={previousEtape}
              onNext={nextEtape}
              currentEtape={etape}
              canGoNext={etape !== "patient" || isPatientValid(patient).valid}
              nextBlockedReason={etape === "patient" ? isPatientValid(patient).reason : undefined}
            />
          </main>
        </section>
      </div>

      <ZennCorner message={zennMessage} />
    </div>
  );
};

const ContextTopbar: React.FC = () => {
  const consultation = useBioLensStore((s) => s.getCurrentConsultation());
  const patient = useBioLensStore((s) => s.getCurrentPatient());

  if (!consultation) return null;

  const etape = consultation.etapeCourante;
  const patientReady = isPatientValid(patient).valid;
  const douleurs = consultation.bilan.douleurs.length;
  const elements = consultation.semelleGauche.elements.length + consultation.semelleDroit.elements.length;

  return (
    <div className="blv2-contextbar">
      <div className="blv2-contextbar-main">
        <div>
          <div className="blv2-context-eyebrow">BioLens v2 · etape clinique</div>
          <h1>{ETAPES_LABELS[etape]}</h1>
        </div>
        <WorkflowStepper />
      </div>
      <div className="blv2-context-metrics">
        <Metric label="Patient" value={patientReady ? "Complet" : "A completer"} tone={patientReady ? "ok" : "warn"} />
        <Metric label="Douleurs" value={`${douleurs}`} />
        <Metric label="Elements" value={`${elements}`} />
      </div>
    </div>
  );
};

const Metric: React.FC<{ label: string; value: string; tone?: "ok" | "warn" }> = ({ label, value, tone }) => (
  <div className={`blv2-metric${tone ? ` is-${tone}` : ""}`}>
    <span>{label}</span>
    <strong>{value}</strong>
  </div>
);

const WorkflowStepper: React.FC = () => {
  const consultation = useBioLensStore((s) => s.getCurrentConsultation());
  const goToEtape = useBioLensStore((s) => s.goToEtape);

  if (!consultation) return null;

  return (
    <div className="blv2-inline-stepper" aria-label="Progression du workflow">
      {ETAPES_ORDRE.map((step, index) => {
        const active = step === consultation.etapeCourante;
        const done = consultation.etapesValidees.includes(step);
        return (
          <button
            key={step}
            type="button"
            className={`blv2-inline-step${active ? " is-active" : ""}${done ? " is-done" : ""}`}
            onClick={() => goToEtape(step)}
          >
            <span>{done && !active ? "✓" : index + 1}</span>
            <strong>{ETAPES_LABELS[step]}</strong>
          </button>
        );
      })}
    </div>
  );
};

const STEP_HINTS: Record<EtapeWorkflow, string> = {
  patient: "Identite et morphologie",
  bilan: "Saisie clinique",
  validation: "Moteur clinique",
  empreinte: "Analyse plantaire",
  conception: "Atelier 3D",
  export: "Fichier STL",
};

interface NavigationButtonsProps {
  onPrev: () => void;
  onNext: () => void;
  currentEtape: EtapeWorkflow;
  canGoNext: boolean;
  nextBlockedReason?: string;
}

const NavigationButtons: React.FC<NavigationButtonsProps> = ({
  onPrev, onNext, currentEtape, canGoNext, nextBlockedReason,
}) => {
  const isFirst = currentEtape === "patient";
  const isLast = currentEtape === "export";

  return (
    <div className="blv2-navigation" style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 32,
      paddingTop: 24,
      borderTop: "1px solid #E2E8F0",
    }}>
      <SecondaryButton onClick={onPrev} disabled={isFirst}>
        &#8592; Retour
      </SecondaryButton>

      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {!canGoNext && nextBlockedReason && (
          <div style={{
            fontSize: 12,
            color: "#F59E0B",
            fontWeight: 500,
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}>
            &#9888; {nextBlockedReason}
          </div>
        )}
        {!isLast && (
          <PrimaryButton onClick={onNext} disabled={!canGoNext}>
            Suivant &#8594;
          </PrimaryButton>
        )}
      </div>
    </div>
  );
};

const PrimaryButton: React.FC<{ onClick: () => void; disabled?: boolean; children: React.ReactNode }> = ({ onClick, disabled, children }) => {
  const [hovered, setHovered] = React.useState(false);
  const [pressed, setPressed] = React.useState(false);

  return (
    <button
      className="blv2-button blv2-button-primary"
      onClick={disabled ? undefined : onClick}
      onMouseEnter={() => !disabled && setHovered(true)}
      onMouseLeave={() => { setHovered(false); setPressed(false); }}
      onMouseDown={() => !disabled && setPressed(true)}
      onMouseUp={() => setPressed(false)}
      disabled={disabled}
      style={{
        padding: "12px 24px",
        background: disabled ? "#CBD5E1" : (hovered ? "#4F46E5" : "#6366F1"),
        color: "#ffffff",
        border: "none",
        borderRadius: 10,
        fontSize: 14,
        fontWeight: 600,
        cursor: disabled ? "not-allowed" : "pointer",
        fontFamily: "'Inter', sans-serif",
        boxShadow: disabled ? "none" : (hovered ? "0 8px 24px rgba(99, 102, 241, 0.35)" : "0 4px 12px rgba(99, 102, 241, 0.25)"),
        transform: pressed ? "scale(0.98)" : (hovered && !disabled ? "translateY(-1px)" : "none"),
        transition: "all 150ms ease-out",
        opacity: disabled ? 0.7 : 1,
      }}
    >
      {children}
    </button>
  );
};

const SecondaryButton: React.FC<{ onClick: () => void; disabled?: boolean; children: React.ReactNode }> = ({ onClick, disabled, children }) => {
  const [hovered, setHovered] = React.useState(false);

  return (
    <button
      className="blv2-button blv2-button-secondary"
      onClick={onClick}
      disabled={disabled}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        padding: "12px 24px",
        background: disabled ? "transparent" : (hovered ? "#F8FAFC" : "#ffffff"),
        color: disabled ? "#CBD5E1" : "#475569",
        border: `1px solid ${disabled ? "#E2E8F0" : (hovered ? "#CBD5E1" : "#E2E8F0")}`,
        borderRadius: 10,
        fontSize: 14,
        fontWeight: 500,
        cursor: disabled ? "not-allowed" : "pointer",
        fontFamily: "'Inter', sans-serif",
        transition: "all 150ms ease-out",
      }}
    >
      {children}
    </button>
  );
};

const ZennCorner: React.FC<{ message: string }> = ({ message }) => {
  const [minimized, setMinimized] = React.useState(false);
  const [messageKey, setMessageKey] = React.useState(0);

  React.useEffect(() => {
    setMessageKey(k => k + 1);
  }, [message]);

  return (
    <div style={{
      position: "fixed",
      bottom: 24,
      right: 24,
      zIndex: 100,
      display: "flex",
      flexDirection: "column",
      alignItems: "flex-end",
      gap: 12,
    }}>
      <button
        onClick={() => setMinimized(!minimized)}
        style={{
          position: "absolute",
          top: -8,
          right: -8,
          width: 24,
          height: 24,
          borderRadius: "50%",
          background: "#ffffff",
          border: "1px solid #E2E8F0",
          fontSize: 10,
          cursor: "pointer",
          color: "#94A3B8",
          zIndex: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 2px 4px rgba(15, 23, 42, 0.05)",
        }}
        title={minimized ? "Afficher Zenn" : "Minimiser Zenn"}
      >
        {minimized ? "+" : "−"}
      </button>

      {!minimized && (
        <div key={messageKey} style={{ animation: "zenn-appear 500ms ease-out" }}>
          <Zenn message={message} size="medium" />
        </div>
      )}

      {minimized && (
        <button
          onClick={() => setMinimized(false)}
          style={{
            width: 50, height: 50,
            borderRadius: "50%",
            background: "#6366F1",
            border: "none",
            cursor: "pointer",
            boxShadow: "0 4px 12px rgba(99, 102, 241, 0.3)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#ffffff",
            fontSize: 20,
          }}
          title="Afficher Zenn"
        >
          Z
        </button>
      )}

      <style>{`
        @keyframes zenn-appear {
          0% { opacity: 0; transform: translateY(20px); }
          100% { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

export default BioLensV2Page;
