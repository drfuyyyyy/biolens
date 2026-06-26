// ════════════════════════════════════════════════════════════════
// CLINICAL PANEL — Inputs cliniques + bouton "Analyser & Générer"
// ════════════════════════════════════════════════════════════════

import React, { useState } from "react";
import { useEditorStore } from "../store/editorStore";
import { analyzeAndGenerate, ClinicalAnalysis } from "../lib/clinicalEngine";

interface Props {
  onAnalyze?: (analysis: ClinicalAnalysis) => void;
}

export const ClinicalPanel: React.FC<Props> = ({ onAnalyze }) => {
  const clinical = useEditorStore((s) => s.clinical);
  const updateClinical = useEditorStore((s) => s.updateClinical);
  const applyZones = useEditorStore((s) => s.applyZones);
  const updateTopSheet = useEditorStore((s) => s.updateTopSheet);

  const [analysis, setAnalysis] = useState<ClinicalAnalysis | null>(null);

  const handleAnalyze = () => {
    const result = analyzeAndGenerate(clinical);
    setAnalysis(result);
    applyZones(result.zones);
    updateTopSheet(result.topSheet);
    onAnalyze?.(result);
  };

  const sectionStyle: React.CSSProperties = {
    padding: 14,
    background: "#0e0e24",
    border: "1px solid #2a2a44",
    borderRadius: 10,
    marginBottom: 12,
  };

  const labelStyle: React.CSSProperties = {
    fontSize: 11,
    fontFamily: "monospace",
    color: "#94a3b8",
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "8px 10px",
    background: "#1a1a2e",
    border: "1px solid #2a2a44",
    borderRadius: 6,
    color: "#e2e8f0",
    fontFamily: "monospace",
    fontSize: 12,
    outline: "none",
  };

  return (
    <div style={{ fontFamily: "monospace", color: "#e2e8f0" }}>
      {/* Header */}
      <div style={{
        padding: "14px 16px",
        background: "linear-gradient(135deg, #1e1e3f, #0e0e24)",
        border: "1px solid #6366f1",
        borderRadius: 10,
        marginBottom: 12,
      }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>
          🧠 Bilan clinique
        </div>
        <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 4, lineHeight: 1.5 }}>
          Renseigne les données du patient.<br/>
          L'IA génère automatiquement la semelle optimale.
        </div>
      </div>

      {/* Section 1 : Morphologie */}
      <div style={sectionStyle}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#fff", marginBottom: 10 }}>
          🦶 Morphologie
        </div>

        <div style={labelStyle}>Type de pied</div>
        <div style={{ display: "flex", gap: 4, marginBottom: 12 }}>
          {(["normal", "plat", "creux"] as const).map(t => (
            <button key={t} onClick={() => updateClinical({ typePied: t })} style={{
              flex: 1, padding: "8px", borderRadius: 6,
              background: clinical.typePied === t ? "#6366f1" : "transparent",
              color: clinical.typePied === t ? "#fff" : "#94a3b8",
              border: `1px solid ${clinical.typePied === t ? "#6366f1" : "#2a2a44"}`,
              cursor: "pointer", fontFamily: "monospace", fontSize: 11, fontWeight: 700,
              textTransform: "capitalize",
            }}>{t}</button>
          ))}
        </div>

        <div style={labelStyle}>Hauteur voûte ({clinical.hauteurVoute})</div>
        <input type="range" min={0} max={100} value={clinical.hauteurVoute}
          onChange={e => updateClinical({ hauteurVoute: +e.target.value })}
          style={{ width: "100%", accentColor: "#6366f1" }} />
        <div style={{ fontSize: 9, color: "#64748b", display: "flex", justifyContent: "space-between" }}>
          <span>0 (plat)</span><span>50 (normal)</span><span>100 (creux)</span>
        </div>
      </div>

      {/* Section 2 : Alignement */}
      <div style={sectionStyle}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#fff", marginBottom: 10 }}>
          🦵 Alignement
        </div>

        <div style={labelStyle}>Valgus ({clinical.valgus}°)</div>
        <input type="range" min={0} max={15} value={clinical.valgus}
          onChange={e => updateClinical({ valgus: +e.target.value, varus: 0 })}
          style={{ width: "100%", accentColor: "#8b5cf6", marginBottom: 10 }} />

        <div style={labelStyle}>Varus ({clinical.varus}°)</div>
        <input type="range" min={0} max={15} value={clinical.varus}
          onChange={e => updateClinical({ varus: +e.target.value, valgus: 0 })}
          style={{ width: "100%", accentColor: "#ec4899", marginBottom: 10 }} />

        <div style={labelStyle}>Répartition pression avant/arrière ({clinical.repartitionAvant}% avant)</div>
        <input type="range" min={30} max={70} value={clinical.repartitionAvant}
          onChange={e => updateClinical({ repartitionAvant: +e.target.value })}
          style={{ width: "100%", accentColor: "#f59e0b" }} />
      </div>

      {/* Section 3 : Pathologies */}
      <div style={sectionStyle}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#fff", marginBottom: 10 }}>
          🧠 Pathologies
        </div>

        {([
          ["fasciitePlantaire", "🔥 Fasciite plantaire"],
          ["epineCalcaneenne", "🔴 Épine calcanéenne"],
          ["halluxValgus", "⚪ Hallux valgus"],
          ["metatarsalgie", "🟡 Métatarsalgie"],
          ["morton", "⚡ Névrome de Morton"],
        ] as const).map(([key, label]) => {
          const active = clinical[key];
          return (
            <label key={key} style={{
              display: "flex", alignItems: "center", gap: 8,
              padding: "6px 8px", marginBottom: 4, borderRadius: 6,
              background: active ? "#6366f120" : "transparent",
              border: `1px solid ${active ? "#6366f1" : "#2a2a44"}`,
              cursor: "pointer",
            }}>
              <input type="checkbox" checked={active}
                onChange={e => updateClinical({ [key]: e.target.checked } as any)}
                style={{ accentColor: "#6366f1" }} />
              <span style={{ fontSize: 11, color: active ? "#fff" : "#94a3b8" }}>{label}</span>
            </label>
          );
        })}
      </div>

      {/* Section 4 : Patient */}
      <div style={sectionStyle}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#fff", marginBottom: 10 }}>
          👤 Patient
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
          <div>
            <div style={labelStyle}>Poids (kg)</div>
            <input type="number" value={clinical.poids} min={30} max={180}
              onChange={e => updateClinical({ poids: +e.target.value })}
              style={inputStyle} />
          </div>
          <div>
            <div style={labelStyle}>Pointure</div>
            <input type="number" value={clinical.pointure} min={34} max={48}
              onChange={e => updateClinical({ pointure: +e.target.value })}
              style={inputStyle} />
          </div>
        </div>

        <div style={labelStyle}>Activité</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
          {([
            ["ville", "🚶 Ville"],
            ["sport", "🏃 Sport"],
            ["travail", "💼 Travail"],
            ["diabetique", "⚠ Diabétique"],
          ] as const).map(([v, l]) => {
            const active = clinical.activite === v;
            return (
              <button key={v} onClick={() => updateClinical({ activite: v })} style={{
                padding: "7px", borderRadius: 6,
                background: active ? "#6366f120" : "transparent",
                color: active ? "#6366f1" : "#94a3b8",
                border: `1px solid ${active ? "#6366f1" : "#2a2a44"}`,
                fontFamily: "monospace", fontSize: 10, fontWeight: 700, cursor: "pointer",
              }}>{l}</button>
            );
          })}
        </div>
      </div>

      {/* Bouton analyse */}
      <button onClick={handleAnalyze} style={{
        width: "100%", padding: "14px", borderRadius: 10,
        background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
        color: "#fff", border: "none", cursor: "pointer",
        fontFamily: "monospace", fontSize: 14, fontWeight: 700,
        boxShadow: "0 4px 20px rgba(99,102,241,0.4)",
        marginBottom: 12,
      }}>
        ⚡ Analyser & Générer la semelle
      </button>

      {/* Résultats de l'analyse */}
      {analysis && (
        <div style={{
          padding: 14, background: "#0e0e24",
          border: "2px solid #10b981", borderRadius: 10,
        }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#10b981", marginBottom: 10 }}>
            ✓ Analyse terminée
          </div>

          <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 6, textTransform: "uppercase" }}>
            Diagnostics
          </div>
          {analysis.diagnostics.map((d, i) => (
            <div key={i} style={{
              padding: "6px 10px", marginBottom: 4, borderRadius: 6,
              background: "#1a1a2e", fontSize: 11, color: "#e2e8f0",
              borderLeft: "3px solid #10b981",
            }}>{d}</div>
          ))}

          <div style={{ fontSize: 11, color: "#94a3b8", margin: "12px 0 6px", textTransform: "uppercase" }}>
            Recommandations
          </div>
          {analysis.recommandations.map((r, i) => (
            <div key={i} style={{
              padding: "6px 10px", marginBottom: 4, borderRadius: 6,
              background: "#0a1f2c", fontSize: 10, color: "#94a3b8",
              borderLeft: "3px solid #0ea5e9", lineHeight: 1.5,
            }}>{r}</div>
          ))}
        </div>
      )}
    </div>
  );
};
