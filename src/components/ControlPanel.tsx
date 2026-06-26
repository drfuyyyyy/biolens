// ════════════════════════════════════════════════════════════════
// CONTROL PANEL — Panneau de modification de la zone sélectionnée
// ════════════════════════════════════════════════════════════════
// Lit la zone sélectionnée depuis le store.
// Chaque contrôle appelle updateZone → re-render immédiat du Canvas.
// ════════════════════════════════════════════════════════════════

import React from "react";
import { useEditorStore, useSelectedZone, LatticePattern, Rigidite } from "../store/editorStore";

const PATTERNS: { id: LatticePattern; label: string; desc: string }[] = [
  { id: "gyroide",    label: "Gyroïde",    desc: "Amorti omnidirectionnel" },
  { id: "voronoi",    label: "Voronoï",    desc: "Cellules organiques" },
  { id: "hexagonale", label: "Hexagonale", desc: "Honeycomb souple" },
  { id: "ouvert",     label: "Ouvert",     desc: "Décharge maximale" },
  { id: "diamant",    label: "Diamant",    desc: "Rigide latéral" },
];

const RIGIDITES: { id: Rigidite; label: string; desc: string }[] = [
  { id: "souple", label: "Souple", desc: "Shore 80A" },
  { id: "medium", label: "Medium", desc: "Shore 87A" },
  { id: "rigide", label: "Rigide", desc: "Shore 95A" },
];

export const ControlPanel: React.FC = () => {
  const zone = useSelectedZone();
  const updateZone = useEditorStore((s) => s.updateZone);

  if (!zone) {
    return (
      <div
        style={{
          background: "#0e0e24",
          border: "1px solid #2a2a44",
          borderRadius: 14,
          padding: 32,
          textAlign: "center",
          color: "#64748b",
          fontFamily: "monospace",
          fontSize: 12,
        }}
      >
        ← Cliquez une zone de la semelle pour la modifier
      </div>
    );
  }

  const color = zone.color;

  return (
    <div
      style={{
        background: "#0e0e24",
        border: `2px solid ${color}40`,
        borderRadius: 14,
        padding: 20,
        fontFamily: "monospace",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          paddingBottom: 12,
          borderBottom: "1px solid #2a2a44",
          marginBottom: 16,
        }}
      >
        <div
          style={{
            width: 14,
            height: 14,
            borderRadius: "50%",
            background: color,
            boxShadow: `0 0 12px ${color}`,
          }}
        />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>
            {zone.label}
          </div>
          <div style={{ fontSize: 10, color: "#64748b", marginTop: 2 }}>
            Zone ID : {zone.id}
          </div>
        </div>
      </div>

      {/* ═══ Épaisseur ═══ */}
      <Section label="Épaisseur" color={color}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <input
            type="range"
            min={0}
            max={10}
            step={0.5}
            value={zone.epaisseur}
            onChange={(e) =>
              updateZone(zone.id, { epaisseur: parseFloat(e.target.value) })
            }
            style={{ flex: 1, accentColor: color }}
          />
          <div
            style={{
              minWidth: 60,
              textAlign: "right",
              fontSize: 13,
              fontWeight: 700,
              color: color,
            }}
          >
            {zone.epaisseur} mm
          </div>
        </div>
      </Section>

      {/* ═══ Densité ═══ */}
      <Section label="Densité du lattice" color={color}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <input
            type="range"
            min={5}
            max={50}
            step={1}
            value={zone.densite}
            onChange={(e) =>
              updateZone(zone.id, { densite: parseInt(e.target.value) })
            }
            style={{ flex: 1, accentColor: color }}
          />
          <div
            style={{
              minWidth: 60,
              textAlign: "right",
              fontSize: 13,
              fontWeight: 700,
              color: color,
            }}
          >
            {zone.densite} %
          </div>
        </div>
      </Section>

      {/* ═══ Rigidité ═══ */}
      <Section label="Rigidité (Shore)" color={color}>
        <div style={{ display: "flex", gap: 4 }}>
          {RIGIDITES.map((r) => {
            const active = zone.rigidite === r.id;
            return (
              <button
                key={r.id}
                onClick={() => updateZone(zone.id, { rigidite: r.id })}
                style={{
                  flex: 1,
                  padding: "8px 10px",
                  borderRadius: 8,
                  fontFamily: "monospace",
                  background: active ? `${color}25` : "transparent",
                  color: active ? color : "#94a3b8",
                  border: `1px solid ${active ? color : "#2a2a44"}`,
                  cursor: "pointer",
                  textAlign: "center",
                  transition: "all 0.15s",
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 700 }}>{r.label}</div>
                <div style={{ fontSize: 9, opacity: 0.7, marginTop: 2 }}>
                  {r.desc}
                </div>
              </button>
            );
          })}
        </div>
      </Section>

      {/* ═══ Pattern lattice ═══ */}
      <Section label="Pattern lattice" color={color}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 6,
          }}
        >
          {PATTERNS.map((p) => {
            const active = zone.pattern === p.id;
            return (
              <button
                key={p.id}
                onClick={() => updateZone(zone.id, { pattern: p.id })}
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  fontFamily: "monospace",
                  background: active ? `${color}25` : "transparent",
                  color: active ? color : "#e2e8f0",
                  border: `1px solid ${active ? color : "#2a2a44"}`,
                  cursor: "pointer",
                  textAlign: "left",
                  transition: "all 0.15s",
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 700 }}>{p.label}</div>
                <div style={{ fontSize: 9, opacity: 0.7, marginTop: 2 }}>
                  {p.desc}
                </div>
              </button>
            );
          })}
        </div>
      </Section>

      {/* ═══ Résumé JSON (debug / pour export futur) ═══ */}
      <div
        style={{
          marginTop: 16,
          padding: "10px 12px",
          borderRadius: 8,
          background: "#050514",
          border: "1px solid #2a2a44",
          fontSize: 10,
          color: "#64748b",
          lineHeight: 1.6,
        }}
      >
        <div style={{ color: "#94a3b8", fontWeight: 700, marginBottom: 4 }}>
          État actuel de la zone :
        </div>
        {JSON.stringify(
          {
            epaisseur: zone.epaisseur,
            densite: zone.densite,
            rigidite: zone.rigidite,
            pattern: zone.pattern,
          },
          null,
          2
        )}
      </div>
    </div>
  );
};

// ── Helper : section avec label ──────────────────────────────
const Section: React.FC<{
  label: string;
  color: string;
  children: React.ReactNode;
}> = ({ label, color, children }) => (
  <div style={{ marginBottom: 16 }}>
    <div
      style={{
        fontSize: 10,
        color: "#94a3b8",
        marginBottom: 6,
        textTransform: "uppercase",
        letterSpacing: 0.5,
      }}
    >
      {label}
    </div>
    {children}
  </div>
);
