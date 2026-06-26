// ════════════════════════════════════════════════════════════════
// TOOLBAR — Barre d'outils haut de l'éditeur
// ════════════════════════════════════════════════════════════════

import React from "react";
import { useEditorStore } from "../store/editorStore";

export const Toolbar: React.FC = () => {
  const side = useEditorStore((s) => s.side);
  const setSide = useEditorStore((s) => s.setSide);
  const resetZones = useEditorStore((s) => s.resetZones);
  const zones = useEditorStore((s) => s.zones);

  const handleExport = () => {
    const data = {
      side,
      zones: Object.values(zones),
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `neurolattice_${side}_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const btnStyle = (active: boolean, color = "#6366f1"): React.CSSProperties => ({
    padding: "8px 16px",
    borderRadius: 8,
    fontFamily: "monospace",
    fontSize: 12,
    fontWeight: 700,
    background: active ? color : "transparent",
    color: active ? "#fff" : "#94a3b8",
    border: `1px solid ${active ? color : "#2a2a44"}`,
    cursor: "pointer",
    transition: "all 0.15s",
  });

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "12px 16px",
        background: "#0e0e24",
        border: "1px solid #2a2a44",
        borderRadius: 14,
        marginBottom: 16,
        flexWrap: "wrap",
      }}
    >
      <div
        style={{
          fontSize: 13,
          fontWeight: 700,
          color: "#fff",
          fontFamily: "monospace",
          marginRight: 8,
        }}
      >
        ◈ Éditeur NeuroLattice
      </div>

      {/* Switch G/D */}
      <div style={{ display: "flex", gap: 4 }}>
        <button
          onClick={() => setSide("gauche")}
          style={btnStyle(side === "gauche", "#6366f1")}
        >
          ◐ Gauche
        </button>
        <button
          onClick={() => setSide("droit")}
          style={btnStyle(side === "droit", "#8b5cf6")}
        >
          ◑ Droit
        </button>
      </div>

      <div style={{ flex: 1 }} />

      {/* Actions */}
      <button
        onClick={resetZones}
        style={{
          padding: "8px 16px",
          borderRadius: 8,
          fontFamily: "monospace",
          fontSize: 12,
          fontWeight: 700,
          background: "transparent",
          color: "#94a3b8",
          border: "1px solid #2a2a44",
          cursor: "pointer",
        }}
      >
        ↺ Réinitialiser
      </button>

      <button
        onClick={handleExport}
        style={{
          padding: "8px 16px",
          borderRadius: 8,
          fontFamily: "monospace",
          fontSize: 12,
          fontWeight: 700,
          background: "#10b981",
          color: "#fff",
          border: "1px solid #10b981",
          cursor: "pointer",
        }}
      >
        ↓ Exporter JSON
      </button>
    </div>
  );
};
