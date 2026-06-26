// ════════════════════════════════════════════════════════════════
// NEUROLATTICE EDITOR — Page principale
// ════════════════════════════════════════════════════════════════
// Architecture :
//   [Toolbar]
//   ┌──────────────┬──────────────────┐
//   │ SoleCanvas   │  ControlPanel    │
//   │ (SVG clic)   │  (modifs live)   │
//   └──────────────┴──────────────────┘
//
// State central (Zustand) : les 3 composants communiquent par le store.
// ════════════════════════════════════════════════════════════════

import React from "react";
import { Toolbar } from "../components/Toolbar";
import { SoleCanvas } from "../components/SoleCanvas";
import { ControlPanel } from "../components/ControlPanel";

export default function NeuroLatticeEditor() {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#050514",
        color: "#e2e8f0",
        padding: 24,
        fontFamily: "monospace",
      }}
    >
      <div style={{ maxWidth: 1400, margin: "0 auto" }}>
        <Toolbar />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(340px, 400px) 1fr",
            gap: 20,
            alignItems: "start",
          }}
        >
          {/* Canvas SVG interactif */}
          <div style={{ position: "sticky", top: 20 }}>
            <SoleCanvas />
            <div
              style={{
                marginTop: 12,
                padding: "10px 14px",
                background: "#0e0e24",
                border: "1px solid #2a2a44",
                borderRadius: 10,
                fontSize: 10,
                color: "#64748b",
                lineHeight: 1.7,
              }}
            >
              💡 <strong style={{ color: "#94a3b8" }}>Utilisation :</strong>
              <br />
              1. Cliquez sur une zone → elle devient sélectionnée
              <br />
              2. Modifiez ses paramètres dans le panneau à droite
              <br />
              3. Les changements s'appliquent en temps réel
              <br />
              4. Basculez entre pied gauche/droit en haut
            </div>
          </div>

          {/* Panneau de contrôle */}
          <ControlPanel />
        </div>
      </div>
    </div>
  );
}
