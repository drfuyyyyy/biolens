// ════════════════════════════════════════════════════════════════
// FOOT PICKER — Vue 2D cliquable de la semelle
// Cliquer une zone → panneau d'édition apparaît
// ════════════════════════════════════════════════════════════════

import React from "react";
import { TOKENS, SPACING, RADIUS, FONT } from "../../theme/tokens";
import { NLConfig } from "../../lib/types";

interface FootPickerProps {
  config: NLConfig;
  activeZone: string | null;
  setActiveZone: (id: string | null) => void;
  side: "gauche" | "droit";
}

// Contour anatomique simplifié (path SVG)
const FOOT_PATH_G = "M 90,20 Q 110,10 130,20 Q 150,30 160,60 Q 165,100 155,140 Q 148,170 145,200 Q 145,230 150,260 Q 158,290 155,330 Q 145,370 120,390 Q 95,395 70,390 Q 40,375 30,340 Q 25,310 28,280 Q 32,250 38,220 Q 44,190 50,160 Q 55,130 65,100 Q 78,70 90,20 Z";
const FOOT_PATH_D = "M 110,20 Q 90,10 70,20 Q 50,30 40,60 Q 35,100 45,140 Q 52,170 55,200 Q 55,230 50,260 Q 42,290 45,330 Q 55,370 80,390 Q 105,395 130,390 Q 160,375 170,340 Q 175,310 172,280 Q 168,250 162,220 Q 156,190 150,160 Q 145,130 135,100 Q 122,70 110,20 Z";

// Zones avec positions relatives (en coordonnées SVG 200x400)
const ZONES_GEOMETRY = {
  orteils:  { cx: 100, cy: 40,  rx: 70, ry: 25, label: "Orteils", emoji: "🔴" },
  avant:    { cx: 100, cy: 95,  rx: 75, ry: 40, label: "Avant-pied", emoji: "🟠" },
  medio:    { cx: 100, cy: 160, rx: 70, ry: 30, label: "Médio-pied", emoji: "🟢" },
  voute:    { cx: 80,  cy: 210, rx: 45, ry: 40, label: "Voûte", emoji: "🔷" },
  arriere:  { cx: 100, cy: 290, rx: 70, ry: 35, label: "Arrière-pied", emoji: "🟣" },
  talon:    { cx: 100, cy: 355, rx: 60, ry: 35, label: "Talon", emoji: "🔵" },
};

export const FootPicker: React.FC<FootPickerProps> = ({ config, activeZone, setActiveZone, side }) => {
  const footPath = side === "gauche" ? FOOT_PATH_G : FOOT_PATH_D;

  return (
    <div style={{
      background: TOKENS.card,
      borderRadius: RADIUS.lg,
      border: `1px solid ${TOKENS.border}`,
      padding: SPACING.lg,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    }}>
      <svg viewBox="0 0 200 420" style={{ width: 200, height: 420, cursor: "pointer" }}>
        {/* Contour pied */}
        <path d={footPath} fill={TOKENS.card2} stroke={TOKENS.border} strokeWidth="2" />

        {/* Zones cliquables */}
        {Object.entries(ZONES_GEOMETRY).map(([id, g]) => {
          const zone = config.zones[id];
          if (!zone) return null;
          const isActive = activeZone === id;
          const color = zone.color;

          return (
            <g key={id} onClick={() => setActiveZone(id)} style={{ cursor: "pointer" }}>
              {/* Halo zone (ellipse colorée) */}
              <ellipse
                cx={g.cx} cy={g.cy} rx={g.rx} ry={g.ry}
                fill={color}
                opacity={isActive ? 0.4 : 0.18}
                style={{ transition: "opacity 0.2s" }}
              />
              {/* Bordure zone */}
              <ellipse
                cx={g.cx} cy={g.cy} rx={g.rx} ry={g.ry}
                fill="none"
                stroke={isActive ? color : color + "80"}
                strokeWidth={isActive ? 3 : 1.5}
                strokeDasharray={isActive ? "" : "4,3"}
              />
              {/* Label */}
              <text
                x={g.cx} y={g.cy}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="11"
                fontFamily="monospace"
                fontWeight={isActive ? "700" : "500"}
                fill={isActive ? color : TOKENS.text}
              >
                {g.label}
              </text>
              <text
                x={g.cx} y={g.cy + 14}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="9"
                fontFamily="monospace"
                fill={TOKENS.muted}
              >
                {zone.densite}% · +{zone.hauteur}mm
              </text>
            </g>
          );
        })}

        {/* Indicateur G/D en haut */}
        <text
          x="100" y="15"
          textAnchor="middle"
          fontSize="10"
          fontFamily="monospace"
          fill={TOKENS.muted}
        >
          Pied {side === "gauche" ? "◐ G" : "◑ D"} — Cliquez une zone
        </text>
      </svg>
    </div>
  );
};
