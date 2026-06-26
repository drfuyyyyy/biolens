// ════════════════════════════════════════════════════════════════
// ZONE CONTROL PANEL — édition manuelle de la zone sélectionnée
// ════════════════════════════════════════════════════════════════

import React from "react";
import { useEditorStore, useSelectedZone, LatticePattern, Rigidite } from "../store/editorStore";

const PATTERNS: { id: LatticePattern; label: string; desc: string }[] = [
  { id: "gyroide",    label: "Gyroïde",    desc: "Amorti omnidirectionnel" },
  { id: "voronoi",    label: "Voronoï",    desc: "Cellules organiques" },
  { id: "hexagonale", label: "Hexagonale", desc: "Honeycomb rigide" },
  { id: "ouvert",     label: "Ouvert",     desc: "Décharge totale" },
  { id: "diamant",    label: "Diamant",    desc: "Rigide latéral" },
  { id: "gradient",   label: "Gradient",   desc: "Densité variable" },
];

const RIGIDITES: { id: Rigidite; label: string; shore: string }[] = [
  { id: "souple", label: "Souple", shore: "80A" },
  { id: "medium", label: "Medium", shore: "87A" },
  { id: "rigide", label: "Rigide", shore: "95A" },
];

export const ZoneControlPanel: React.FC = () => {
  const zone = useSelectedZone();
  const updateZone = useEditorStore((s) => s.updateZone);

  if (!zone) {
    return (
      <div style={{
        background: "#0e0e24", border: "1px solid #2a2a44",
        borderRadius: 14, padding: 24, textAlign: "center",
        color: "#64748b", fontFamily: "monospace", fontSize: 11,
      }}>
        ← Clique une zone de la semelle 3D
      </div>
    );
  }

  const color = zone.color;

  return (
    <div style={{
      background: "#0e0e24",
      border: `2px solid ${color}40`,
      borderRadius: 14, padding: 16,
      fontFamily: "monospace",
    }}>
      {/* Header */}
      <div style={{
        display: "flex", alignItems: "center", gap: 10,
        paddingBottom: 10, borderBottom: "1px solid #2a2a44", marginBottom: 14,
      }}>
        <div style={{
          width: 14, height: 14, borderRadius: "50%",
          background: color, boxShadow: `0 0 10px ${color}`,
        }} />
        <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>
          {zone.label}
        </div>
      </div>

      {/* Épaisseur */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 10, color: "#94a3b8", marginBottom: 6, textTransform: "uppercase" }}>
          Épaisseur · {zone.epaisseur} mm
        </div>
        <input type="range" min={0} max={10} step={0.5} value={zone.epaisseur}
          onChange={e => updateZone(zone.id, { epaisseur: +e.target.value })}
          style={{ width: "100%", accentColor: color }} />
      </div>

      {/* Densité */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 10, color: "#94a3b8", marginBottom: 6, textTransform: "uppercase" }}>
          Densité · {zone.densite} %
        </div>
        <input type="range" min={5} max={50} value={zone.densite}
          onChange={e => updateZone(zone.id, { densite: +e.target.value })}
          style={{ width: "100%", accentColor: color }} />
      </div>

      {/* Rigidité */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 10, color: "#94a3b8", marginBottom: 6, textTransform: "uppercase" }}>
          Rigidité (Shore)
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          {RIGIDITES.map(r => {
            const active = zone.rigidite === r.id;
            return (
              <button key={r.id} onClick={() => updateZone(zone.id, { rigidite: r.id })} style={{
                flex: 1, padding: "7px 6px", borderRadius: 6,
                background: active ? `${color}25` : "transparent",
                color: active ? color : "#94a3b8",
                border: `1px solid ${active ? color : "#2a2a44"}`,
                cursor: "pointer", fontFamily: "monospace",
              }}>
                <div style={{ fontSize: 10, fontWeight: 700 }}>{r.label}</div>
                <div style={{ fontSize: 8, opacity: 0.7, marginTop: 1 }}>{r.shore}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pattern */}
      <div>
        <div style={{ fontSize: 10, color: "#94a3b8", marginBottom: 6, textTransform: "uppercase" }}>
          Pattern lattice
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
          {PATTERNS.map(p => {
            const active = zone.pattern === p.id;
            return (
              <button key={p.id} onClick={() => updateZone(zone.id, { pattern: p.id })} style={{
                padding: "8px 10px", borderRadius: 6,
                background: active ? `${color}25` : "transparent",
                color: active ? color : "#e2e8f0",
                border: `1px solid ${active ? color : "#2a2a44"}`,
                cursor: "pointer", fontFamily: "monospace",
                textAlign: "left",
              }}>
                <div style={{ fontSize: 10, fontWeight: 700 }}>{p.label}</div>
                <div style={{ fontSize: 8, opacity: 0.7, marginTop: 2 }}>{p.desc}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
