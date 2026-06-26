// ════════════════════════════════════════════════════════════════
// BIOLENS v2 — Page principale
// Layout : Header + ProgressBar + Contenu central + Zenn en coin
// ════════════════════════════════════════════════════════════════

import React, { useEffect } from "react";
import { useBioLensStore } from "../store/bioLensStore";
import { ProgressBar } from "../components/ProgressBar";
import { Zenn } from "../components/Zenn";
import {
  EtapePatient, EtapeBilan, EtapeValidation,
  EtapeConception, EtapeExport,
} from "../components/Etapes";
import { isPatientValid } from "../components/EtapePatient";
import { EtapeWorkflow } from "../types";

// ── Messages contextuels de Zenn selon l'étape ──────────────────
const ZENN_MESSAGES: Record<EtapeWorkflow, string> = {
  patient: "Salut ! Remplis l'identité du patient. Tu peux aussi charger un patient archivé via 🔍 Archives.",
  bilan: "3 modes à ta dispo : photo de ta feuille, brouillon libre, ou formulaire structuré. Tu peux mixer les 3 !",
  validation: "Je vais analyser ton bilan avec les 52 règles cliniques et te proposer les éléments à placer.",
  conception: "C'est l'atelier ! On pose les éléments sur la semelle en 3D, tu gardes la main.",
  export: "Ta semelle est prête ! Plus qu'à exporter le STL pour ton Sidewinder X1.",
};

export const BioLensV2Page: React.FC = () => {
  const consultation = useBioLensStore((s) => s.getCurrentConsultation());
  const patient = useBioLensStore((s) => s.getCurrentPatient());
  const createNewPatient = useBioLensStore((s) => s.createNewPatient);
  const createNewConsultation = useBioLensStore((s) => s.createNewConsultation);
  const nextEtape = useBioLensStore((s) => s.nextEtape);
  const previousEtape = useBioLensStore((s) => s.previousEtape);

  // ── Init : créer patient + consultation si rien n'existe ──
  useEffect(() => {
    if (!consultation) {
      const patientId = createNewPatient();
      createNewConsultation(patientId);
    }
  }, [consultation, createNewPatient, createNewConsultation]);

  if (!consultation) {
    return (
      <div style={{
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
    <div style={{
      background: "#F8FAFC",
      fontFamily: "'Inter', sans-serif",
      display: "flex",
      flexDirection: "column",
      paddingBottom: 40,
    }}>
      {/* ─── HEADER ─── */}
      <Header />

      {/* ─── BARRE DE PROGRESSION ─── */}
      <ProgressBar />

      {/* ─── CONTENU PRINCIPAL ─── */}
      <main style={{
        flex: 1,
        padding: "32px 24px",
        maxWidth: 1200,
        width: "100%",
        margin: "0 auto",
        boxSizing: "border-box",
      }}>
        {/* Contenu de l'étape courante */}
        {etape === "patient" && <EtapePatient />}
        {etape === "bilan" && <EtapeBilan />}
        {etape === "validation" && <EtapeValidation />}
        {etape === "conception" && <EtapeConception />}
        {etape === "export" && <EtapeExport />}

        {/* Navigation Retour / Suivant */}
        <NavigationButtons
          onPrev={previousEtape}
          onNext={nextEtape}
          currentEtape={etape}
          canGoNext={etape !== "patient" || isPatientValid(patient).valid}
          nextBlockedReason={etape === "patient" ? isPatientValid(patient).reason : undefined}
        />
      </main>

      {/* ─── ZENN en coin bas-droite ─── */}
      <ZennCorner message={zennMessage} />
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// HEADER
// ═══════════════════════════════════════════════════════════════

const Header: React.FC = () => {
  const patient = useBioLensStore((s) => s.getCurrentPatient());

  return (
    <header style={{
      background: "#ffffff",
      borderBottom: "1px solid #E2E8F0",
      padding: "16px 32px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
    }}>
      {/* Logo */}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{
          width: 36, height: 36,
          borderRadius: 10,
          background: "linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#ffffff",
          fontWeight: 700,
          fontSize: 16,
          boxShadow: "0 4px 12px rgba(99, 102, 241, 0.25)",
        }}>
          B
        </div>
        <div>
          <div style={{ fontSize: 18, fontWeight: 700, color: "#0F172A" }}>
            BioLens
          </div>
          <div style={{ fontSize: 11, color: "#94A3B8", fontWeight: 500 }}>
            v2.0 · Phase 1 (squelette)
          </div>
        </div>
      </div>

      {/* Info patient actuel */}
      {patient && (patient.nom || patient.prenom) && (
        <div style={{
          padding: "8px 16px",
          background: "#EDE9FE",
          borderRadius: 10,
          fontSize: 13,
          color: "#6366F1",
          fontWeight: 500,
        }}>
          👤 {patient.prenom} {patient.nom}
        </div>
      )}
    </header>
  );
};

// ═══════════════════════════════════════════════════════════════
// NAVIGATION BOUTONS
// ═══════════════════════════════════════════════════════════════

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
    <div style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 32,
      paddingTop: 24,
      borderTop: "1px solid #E2E8F0",
    }}>
      <SecondaryButton onClick={onPrev} disabled={isFirst}>
        ← Retour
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
            ⚠ {nextBlockedReason}
          </div>
        )}
        {!isLast && (
          <PrimaryButton onClick={onNext} disabled={!canGoNext}>
            Suivant →
          </PrimaryButton>
        )}
      </div>
    </div>
  );
};

// ── Bouton primaire ──
const PrimaryButton: React.FC<{ onClick: () => void; disabled?: boolean; children: React.ReactNode }> = ({ onClick, disabled, children }) => {
  const [hovered, setHovered] = React.useState(false);
  const [pressed, setPressed] = React.useState(false);

  return (
    <button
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

// ── Bouton secondaire ──
const SecondaryButton: React.FC<{ onClick: () => void; disabled?: boolean; children: React.ReactNode }> = ({ onClick, disabled, children }) => {
  const [hovered, setHovered] = React.useState(false);

  return (
    <button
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

// ═══════════════════════════════════════════════════════════════
// ZENN EN COIN
// ═══════════════════════════════════════════════════════════════

const ZennCorner: React.FC<{ message: string }> = ({ message }) => {
  const [minimized, setMinimized] = React.useState(false);
  const [messageKey, setMessageKey] = React.useState(0);

  // Reset animation à chaque changement de message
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
      {/* Bouton minimize/restore */}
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
        {minimized ? "◀" : "✕"}
      </button>

      {!minimized && (
        <div key={messageKey} style={{
          animation: "zenn-appear 500ms ease-out",
        }}>
          <Zenn
            message={message}
            size="medium"
          />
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
          💬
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
