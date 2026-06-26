// ════════════════════════════════════════════════════════════════
// BIOLENS v2 — Barre de progression
// 5 étapes cliquables, état visuel selon validation/courante
// ════════════════════════════════════════════════════════════════

import React from "react";
import { useBioLensStore, ETAPES_ORDRE, ETAPES_LABELS } from "../store/bioLensStore";
import { EtapeWorkflow } from "../types";

export const ProgressBar: React.FC = () => {
  const consultation = useBioLensStore((s) => s.getCurrentConsultation());
  const goToEtape = useBioLensStore((s) => s.goToEtape);

  if (!consultation) return null;

  const currentEtape = consultation.etapeCourante;
  const validated = consultation.etapesValidees;

  return (
    <div className="blv2-progress" style={{
      width: "100%",
      padding: "20px 32px",
      background: "#ffffff",
      borderBottom: "1px solid #E2E8F0",
      fontFamily: "'Inter', sans-serif",
    }}>
      <div className="blv2-progress-track" style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        maxWidth: 900,
        margin: "0 auto",
      }}>
        {ETAPES_ORDRE.map((etape, idx) => {
          const isCurrent = etape === currentEtape;
          const isValidated = validated.includes(etape);
          const isClickable = true;  // On peut sauter partout

          return (
            <React.Fragment key={etape}>
              {/* Cercle étape */}
              <button
                className="blv2-step-button"
                onClick={() => isClickable && goToEtape(etape)}
                disabled={!isClickable}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 8,
                  background: "transparent",
                  border: "none",
                  cursor: isClickable ? "pointer" : "not-allowed",
                  padding: 4,
                  fontFamily: "'Inter', sans-serif",
                }}
              >
                <StepCircle
                  number={idx + 1}
                  isCurrent={isCurrent}
                  isValidated={isValidated}
                />
                <span className="blv2-step-label" style={{
                  fontSize: 12,
                  fontWeight: isCurrent ? 600 : 400,
                  color: isCurrent ? "#6366F1" : (isValidated ? "#475569" : "#94A3B8"),
                  transition: "color 200ms ease-out",
                }}>
                  {ETAPES_LABELS[etape]}
                </span>
              </button>

              {/* Ligne de liaison (sauf après la dernière étape) */}
              {idx < ETAPES_ORDRE.length - 1 && (
                <div className="blv2-step-line" style={{
                  flex: 1,
                  height: 2,
                  marginBottom: 22,
                  background: validated.includes(etape)
                    ? "#6366F1"
                    : "#E2E8F0",
                  transition: "background 300ms ease-out",
                  margin: "0 8px 22px 8px",
                }} />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

// ── Cercle individuel ───────────────────────────────────────────
interface StepCircleProps {
  number: number;
  isCurrent: boolean;
  isValidated: boolean;
}

const StepCircle: React.FC<StepCircleProps> = ({ number, isCurrent, isValidated }) => {
  const [pulseKey, setPulseKey] = React.useState(0);

  React.useEffect(() => {
    if (isCurrent) {
      const interval = setInterval(() => setPulseKey(k => k + 1), 2000);
      return () => clearInterval(interval);
    }
  }, [isCurrent]);

  return (
    <div className="blv2-step-circle-wrap" style={{ position: "relative", width: 36, height: 36 }}>
      {/* Halo pulsant si étape courante */}
      {isCurrent && (
        <div
          className="blv2-step-halo"
          key={pulseKey}
          style={{
            position: "absolute",
            top: -6,
            left: -6,
            width: 48,
            height: 48,
            borderRadius: "50%",
            background: "#6366F1",
            opacity: 0.3,
            animation: "pulse-halo 2s ease-out",
          }}
        />
      )}

      {/* Cercle principal */}
      <div className="blv2-step-circle" style={{
        width: 36,
        height: 36,
        borderRadius: "50%",
        background: isCurrent
          ? "#6366F1"
          : (isValidated ? "#8B5CF6" : "#F8FAFC"),
        border: isCurrent
          ? "none"
          : (isValidated ? "none" : "2px solid #E2E8F0"),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: isCurrent || isValidated ? "#ffffff" : "#94A3B8",
        fontWeight: 600,
        fontSize: 14,
        boxShadow: isCurrent ? "0 4px 12px rgba(99, 102, 241, 0.3)" : "none",
        transition: "all 300ms ease-out",
        fontFamily: "'Inter', sans-serif",
        position: "relative",
        zIndex: 1,
      }}>
        {isValidated && !isCurrent ? "✓" : number}
      </div>

      {/* Keyframes injectés */}
      <style>{`
        @keyframes pulse-halo {
          0% { opacity: 0.5; transform: scale(1); }
          100% { opacity: 0; transform: scale(1.5); }
        }
      `}</style>
    </div>
  );
};
