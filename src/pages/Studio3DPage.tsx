// ════════════════════════════════════════════════════════════════
// STUDIO 3D — Page complète
//
// Layout :
//   ┌──────────────────────┬─────────────────────┐
//   │                      │                     │
//   │   Semelle 3D         │   ControlPanel      │
//   │   (cliquable)        │   (apparaît quand   │
//   │                      │    zone sélectionnée)│
//   │                      │                     │
//   └──────────────────────┴─────────────────────┘
// ════════════════════════════════════════════════════════════════

import React from "react";
import { Toolbar } from "../components/Toolbar";
import { Studio3DInteractive } from "../components/Studio3DInteractive";
import { ControlPanel } from "../components/ControlPanel";
import { useEditorStore } from "../store/editorStore";

export default function Studio3DPage() {
  const selectedZone = useEditorStore((s) => s.selectedZone);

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
      <div style={{ maxWidth: 1600, margin: "0 auto" }}>
        <Toolbar />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: selectedZone ? "1fr 420px" : "1fr",
            gap: 20,
            alignItems: "start",
            transition: "grid-template-columns 0.25s ease",
          }}
        >
          {/* Semelle 3D interactive */}
          <div>
            <Studio3DInteractive height={600} />

            <div
              style={{
                marginTop: 12,
                padding: "12px 16px",
                background: "#0e0e24",
                border: "1px solid #2a2a44",
                borderRadius: 10,
                fontSize: 11,
                color: "#94a3b8",
                lineHeight: 1.7,
                fontFamily: "monospace",
              }}
            >
              💡 <strong style={{ color: "#e2e8f0" }}>Studio 3D interactif</strong>
              <br />
              <span style={{ fontSize: 10 }}>
                → Clique une zone de la semelle pour la modifier
                <br />
                → Le panneau de réglages apparaît à droite
                <br />
                → Les changements s'appliquent en temps réel sur la 3D
              </span>
            </div>
          </div>

          {/* Panneau de contrôle (apparaît seulement si zone sélectionnée) */}
          {selectedZone && (
            <div style={{ position: "sticky", top: 20 }}>
              <ControlPanel />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
