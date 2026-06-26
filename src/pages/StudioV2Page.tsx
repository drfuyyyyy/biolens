// ════════════════════════════════════════════════════════════════
// STUDIO v2 — Page principale
//
// Layout 3 colonnes :
//   [Bilan clinique] [Semelle 3D réaliste] [Édition zone]
// ════════════════════════════════════════════════════════════════

import React from "react";
import { Studio3DRealist } from "../components/Studio3DRealist";
import { ClinicalPanel } from "../components/ClinicalPanel";
import { ZoneControlPanel } from "../components/ZoneControlPanel";
import { useEditorStore } from "../store/editorStore";

export default function StudioV2Page() {
  const side = useEditorStore((s) => s.side);
  const setSide = useEditorStore((s) => s.setSide);
  const selectedZone = useEditorStore((s) => s.selectedZone);

  return (
    <div style={{
      minHeight: "100vh", background: "#050514",
      color: "#e2e8f0", padding: 20, fontFamily: "monospace",
    }}>
      <div style={{ maxWidth: 1800, margin: "0 auto" }}>

        {/* Toolbar */}
        <div style={{
          display: "flex", alignItems: "center", gap: 12,
          padding: "12px 16px", background: "#0e0e24",
          border: "1px solid #2a2a44", borderRadius: 10, marginBottom: 16,
        }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>
            ◈ BioLens — Studio v2
          </div>
          <div style={{ fontSize: 10, color: "#94a3b8" }}>
            Analyse clinique + Lattice adaptatif + Top sheet
          </div>
          <div style={{ flex: 1 }} />
          <div style={{ display: "flex", gap: 4 }}>
            {(["gauche", "droit"] as const).map(s => (
              <button key={s} onClick={() => setSide(s)} style={{
                padding: "6px 14px", borderRadius: 6,
                background: side === s ? "#6366f1" : "transparent",
                color: side === s ? "#fff" : "#94a3b8",
                border: `1px solid ${side === s ? "#6366f1" : "#2a2a44"}`,
                cursor: "pointer", fontFamily: "monospace",
                fontSize: 11, fontWeight: 700,
              }}>
                {s === "gauche" ? "◐ Gauche" : "◑ Droit"}
              </button>
            ))}
          </div>
        </div>

        {/* Main grid */}
        <div style={{
          display: "grid",
          gridTemplateColumns: selectedZone ? "380px 1fr 340px" : "380px 1fr",
          gap: 16, alignItems: "start",
          transition: "grid-template-columns 0.3s",
        }}>

          {/* Colonne 1 : Bilan clinique */}
          <div style={{ position: "sticky", top: 16, maxHeight: "calc(100vh - 120px)", overflowY: "auto" }}>
            <ClinicalPanel />
          </div>

          {/* Colonne 2 : Semelle 3D */}
          <div>
            <Studio3DRealist height={640} />
            <div style={{
              marginTop: 12, padding: "10px 14px",
              background: "#0e0e24", border: "1px solid #2a2a44",
              borderRadius: 10, fontSize: 10, color: "#94a3b8", lineHeight: 1.6,
            }}>
              💡 <strong style={{ color: "#e2e8f0" }}>Studio 3D interactif</strong>
              <br />→ Remplis le bilan clinique à gauche, clique "Analyser & Générer"
              <br />→ Clique une zone de la semelle pour la modifier manuellement
              <br />→ Le top sheet (surface lisse) est visible par-dessus le lattice
            </div>
          </div>

          {/* Colonne 3 : Édition zone (si sélectionnée) */}
          {selectedZone && (
            <div style={{ position: "sticky", top: 16 }}>
              <ZoneControlPanel />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
