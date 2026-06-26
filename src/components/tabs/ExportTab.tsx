// ════════════════════════════════════════════════════════════════
// EXPORT — Preview 3D + estimation temps/coût + téléchargement STL
// ════════════════════════════════════════════════════════════════

import React, { useState, useMemo } from "react";
import { TOKENS, SPACING, RADIUS, FONT, MATERIAUX } from "../../theme/tokens";
import { Card, Button } from "../shared/UI";
import { Preview3D } from "../Preview3D";
import { genNLStl, downloadSTL } from "../../lib/stl/engine";
import { estimatePrint, formatPrintTime } from "../../lib/print/estimator";
import { NLConfig, ConfectionParams } from "../../lib/types";

interface ExportProps {
  config: NLConfig;
  configD: NLConfig;
  confG: ConfectionParams;
  confD: ConfectionParams;
  patient: any;
}

type Side = "gauche" | "droit";

export const ExportTab: React.FC<ExportProps> = ({ config, configD, confG, confD, patient }) => {
  const [side, setSide] = useState<Side>("gauche");
  const [stlG, setStlG] = useState<string | null>(null);
  const [stlD, setStlD] = useState<string | null>(null);

  const generateSTL = (s: Side): string => {
    const cfg = s === "gauche" ? config : configD;
    const conf = s === "gauche" ? confG : confD;
    return genNLStl(cfg, s === "gauche" ? "Gauche" : "Droit", conf);
  };

  const handlePreview = () => {
    if (side === "gauche") {
      setStlG(generateSTL("gauche"));
    } else {
      setStlD(generateSTL("droit"));
    }
  };

  const handleDownload = (s: Side) => {
    const content = s === "gauche" ? stlG ?? generateSTL("gauche") : stlD ?? generateSTL("droit");
    const safeName = [patient?.prenom, patient?.nom].filter(Boolean).join("_") || "Patient";
    downloadSTL(content, `NL_${safeName}_${s === "gauche" ? "G" : "D"}_P${config.pointure}.stl`);
    // Garder pour prévisualisation après le téléchargement
    if (s === "gauche") setStlG(content);
    else setStlD(content);
  };

  const handleDownloadBoth = () => {
    handleDownload("gauche");
    setTimeout(() => handleDownload("droit"), 500);
  };

  // Estimation pour le pied sélectionné
  const currentSTL = side === "gauche" ? stlG : stlD;
  const currentMat = side === "gauche" ? confG.materiau : confD.materiau;
  const estimate = useMemo(() => {
    if (!currentSTL) return null;
    return estimatePrint(currentSTL, currentMat);
  }, [currentSTL, currentMat]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: SPACING.lg }}>
      {/* Switch G/D + bouton générer */}
      <div style={{ display: "flex", alignItems: "center", gap: SPACING.md, flexWrap: "wrap" as const }}>
        <div style={{ display: "flex", gap: 4 }}>
          {(["gauche", "droit"] as Side[]).map(s => (
            <button
              key={s}
              onClick={() => setSide(s)}
              style={{
                padding: "8px 16px",
                borderRadius: RADIUS.md,
                fontSize: FONT.size.sm,
                fontFamily: FONT.mono,
                fontWeight: FONT.weight.bold,
                background: side === s ? TOKENS.accent : "transparent",
                color: side === s ? TOKENS.white : TOKENS.muted,
                border: `1px solid ${side === s ? TOKENS.accent : TOKENS.border}`,
                cursor: "pointer",
              }}>
              {s === "gauche" ? "◐ Gauche" : "◑ Droit"}
            </button>
          ))}
        </div>
        <Button variant="primary" onClick={handlePreview}>
          🔄 Générer & prévisualiser
        </Button>
        <div style={{ flex: 1 }} />
        <Button variant="success" onClick={() => handleDownload(side)}>
          ↓ Télécharger {side === "gauche" ? "G" : "D"}
        </Button>
        <Button variant="success" onClick={handleDownloadBoth}>
          ↓ Les 2 (G + D)
        </Button>
      </div>

      {/* Preview 3D + Estimation côte à côte */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: SPACING.lg }}>
        <Card style={{ padding: 0, overflow: "hidden" as const }}>
          <div style={{
            padding: "10px 14px",
            borderBottom: `1px solid ${TOKENS.border}`,
            fontSize: FONT.size.sm,
            fontFamily: FONT.mono,
            color: TOKENS.accent,
            fontWeight: FONT.weight.bold,
          }}>
            🖥 Aperçu 3D · Pied {side}
          </div>
          <Preview3D stlContent={currentSTL} color={side === "gauche" ? "#6366f1" : "#8b5cf6"} height={420} />
        </Card>

        {/* Panneau d'estimation */}
        <div style={{ display: "flex", flexDirection: "column", gap: SPACING.md }}>
          <Card>
            <div style={{
              fontSize: FONT.size.base, fontWeight: FONT.weight.bold,
              color: TOKENS.accent2, marginBottom: SPACING.md, fontFamily: FONT.mono,
            }}>
              📊 Impression estimée
            </div>
            {estimate ? (
              <div style={{ display: "flex", flexDirection: "column", gap: SPACING.sm }}>
                <StatRow label="⏱ Temps" value={formatPrintTime(estimate.tempsImpressionMin)} color={TOKENS.accent} />
                <StatRow label="💶 Coût matière" value={`${estimate.coutMatiereEur.toFixed(2)} €`} color={TOKENS.green} />
                <StatRow label="⚖ Poids" value={`${estimate.poidsG} g`} color={TOKENS.text} />
                <StatRow label="📏 Filament" value={`${estimate.longueurFilamentM} m`} color={TOKENS.text} />
                <StatRow label="🔷 Triangles" value={estimate.triangles.toLocaleString("fr-FR")} color={TOKENS.muted} />
                <StatRow label="📦 Volume" value={`${estimate.volumeCm3} cm³`} color={TOKENS.muted} />
              </div>
            ) : (
              <div style={{ fontSize: FONT.size.sm, color: TOKENS.muted, fontFamily: FONT.mono, textAlign: "center" as const, padding: 20 }}>
                Génère d'abord pour voir l'estimation
              </div>
            )}
          </Card>

          {estimate && (
            <Card style={{
              background: `linear-gradient(135deg, ${TOKENS.green}15, ${TOKENS.accent2}15)`,
              border: `1px solid ${TOKENS.green}40`,
            }}>
              <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono, marginBottom: 4 }}>
                Marge commerciale estimée
              </div>
              <div style={{ fontSize: FONT.size.xl, fontWeight: 900, color: TOKENS.green, fontFamily: FONT.mono }}>
                +{(60 - estimate.coutMatiereEur).toFixed(0)}€ par semelle
              </div>
              <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, marginTop: 4 }}>
                (prix vente indicatif 60€ — matière {estimate.coutMatiereEur.toFixed(2)}€)
              </div>
            </Card>
          )}

          {/* Matériau choisi */}
          <Card>
            <div style={{
              fontSize: FONT.size.base, fontWeight: FONT.weight.bold,
              color: TOKENS.orange, marginBottom: SPACING.sm, fontFamily: FONT.mono,
            }}>
              🧪 Matériau
            </div>
            <div style={{ fontSize: FONT.size.md, fontWeight: 700, color: TOKENS.white, fontFamily: FONT.mono }}>
              {MATERIAUX[currentMat]?.label}
            </div>
            <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, marginTop: 4 }}>
              {MATERIAUX[currentMat]?.desc} · Shore {MATERIAUX[currentMat]?.shore}A
            </div>
            <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, marginTop: 2 }}>
              {MATERIAUX[currentMat]?.prixKg}€/kg · Extrusion {MATERIAUX[currentMat]?.temp}°C
            </div>
          </Card>
        </div>
      </div>

      {/* Réglages Cura recommandés */}
      <Card>
        <div style={{
          fontSize: FONT.size.base, fontWeight: FONT.weight.bold,
          color: TOKENS.accent, marginBottom: SPACING.md, fontFamily: FONT.mono,
        }}>
          ⚙ Réglages Cura recommandés (Sidewinder X1 + TPU 95A)
        </div>
        <div style={{
          display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: SPACING.sm,
        }}>
          {[
            ["Layer Height", "0.28 mm"],
            ["Walls", "2"],
            ["Infill", "0%"],
            ["Top/Bot layers", "3"],
            ["Speed walls", "25 mm/s"],
            ["Speed infill", "35 mm/s"],
            ["Extrusion temp", "225°C"],
            ["Bed temp", "50°C"],
            ["Retraction", "2 mm / 25mm/s"],
            ["Combing mode", "OFF (important!)"],
            ["Cooling", "40%"],
            ["Brim", "8 mm"],
          ].map(([k, v]) => (
            <div key={k} style={{
              padding: "6px 10px", borderRadius: RADIUS.sm,
              background: TOKENS.card2, border: `1px solid ${TOKENS.border}`,
            }}>
              <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono }}>
                {k}
              </div>
              <div style={{ fontSize: FONT.size.sm, color: TOKENS.accent, fontFamily: FONT.mono, fontWeight: FONT.weight.bold }}>
                {v}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

const StatRow: React.FC<{ label: string; value: string; color: string }> = ({ label, value, color }) => (
  <div style={{
    display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: "6px 10px", borderRadius: RADIUS.sm,
    background: TOKENS.card2, border: `1px solid ${TOKENS.border}`,
  }}>
    <span style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono }}>{label}</span>
    <span style={{ fontSize: FONT.size.sm, color, fontFamily: FONT.mono, fontWeight: FONT.weight.bold }}>{value}</span>
  </div>
);
