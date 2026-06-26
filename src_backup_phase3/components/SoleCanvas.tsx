// ════════════════════════════════════════════════════════════════
// CANVAS — Semelle SVG interactive
// ════════════════════════════════════════════════════════════════
// Chaque zone est un <path> SVG avec onClick qui appelle selectZone.
// Le style (couleur, opacité, bordure) vient directement du store :
// quand on change une prop d'une zone, le canvas se met à jour seul.
// ════════════════════════════════════════════════════════════════

import React from "react";
import { useEditorStore, ZoneId, ZoneData } from "../store/editorStore";

// ── Chemins SVG de chaque zone du pied ────────────────────────
// Coordonnées en viewBox 200x400 — pied vu de dessous (plante)
// Les chemins sont approximatifs mais permettent la sélection
const ZONE_PATHS: Record<ZoneId, string> = {
  orteils: "M 60,20 Q 70,5 100,5 Q 130,5 140,20 L 150,60 L 50,60 Z",
  avant:   "M 50,60 L 150,60 L 160,140 Q 160,155 155,160 L 45,160 Q 40,155 40,140 Z",
  medio:   "M 45,160 L 155,160 L 160,200 L 40,200 Z",
  voute:   "M 40,200 L 160,200 L 160,270 Q 140,275 100,275 Q 60,275 40,270 Z",
  arriere: "M 40,270 Q 60,275 100,275 Q 140,275 160,270 L 155,330 Q 130,340 100,340 Q 70,340 45,330 Z",
  talon:   "M 45,330 Q 70,340 100,340 Q 130,340 155,330 L 150,390 Q 125,395 100,395 Q 75,395 50,390 Z",
};

// Position du label au centre de chaque zone
const ZONE_LABELS: Record<ZoneId, { x: number; y: number }> = {
  orteils: { x: 100, y: 35 },
  avant:   { x: 100, y: 110 },
  medio:   { x: 100, y: 180 },
  voute:   { x: 100, y: 235 },
  arriere: { x: 100, y: 305 },
  talon:   { x: 100, y: 365 },
};

// ── Mapping pattern → texture SVG (visuelle) ──────────────────
const PATTERN_FILLS: Record<string, string> = {
  gyroide:    "url(#pattern-gyroide)",
  voronoi:    "url(#pattern-voronoi)",
  hexagonale: "url(#pattern-hexagonale)",
  ouvert:     "url(#pattern-ouvert)",
  diamant:    "url(#pattern-diamant)",
};

interface SoleCanvasProps {
  width?: number;
  height?: number;
}

export const SoleCanvas: React.FC<SoleCanvasProps> = ({ width = 320, height = 640 }) => {
  const zones = useEditorStore((s) => s.zones);
  const selectedZone = useEditorStore((s) => s.selectedZone);
  const selectZone = useEditorStore((s) => s.selectZone);
  const side = useEditorStore((s) => s.side);

  const isFlipped = side === "droit";

  return (
    <div
      style={{
        background: "#0e0e24",
        border: "1px solid #2a2a44",
        borderRadius: 14,
        padding: 16,
        userSelect: "none",
      }}
    >
      {/* Indication */}
      <div
        style={{
          fontSize: 11,
          fontFamily: "monospace",
          color: "#64748b",
          textAlign: "center",
          marginBottom: 10,
        }}
      >
        Pied {side === "gauche" ? "◐ Gauche" : "◑ Droit"} · Cliquez une zone
      </div>

      <svg
        viewBox="0 0 200 400"
        width={width}
        height={height}
        style={{
          display: "block",
          margin: "0 auto",
          transform: isFlipped ? "scaleX(-1)" : undefined,
        }}
      >
        {/* Définitions des patterns SVG (textures visuelles) */}
        <defs>
          <pattern id="pattern-gyroide" x="0" y="0" width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M 0,4 Q 2,0 4,4 T 8,4" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="0.8" />
          </pattern>
          <pattern id="pattern-voronoi" x="0" y="0" width="10" height="10" patternUnits="userSpaceOnUse">
            <polygon points="5,0 10,3 8,9 2,9 0,3" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="0.6" />
          </pattern>
          <pattern id="pattern-hexagonale" x="0" y="0" width="10" height="9" patternUnits="userSpaceOnUse">
            <polygon points="5,0 10,2.5 10,6.5 5,9 0,6.5 0,2.5" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="0.6" />
          </pattern>
          <pattern id="pattern-ouvert" x="0" y="0" width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="6" cy="6" r="4" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="0.5" />
          </pattern>
          <pattern id="pattern-diamant" x="0" y="0" width="8" height="8" patternUnits="userSpaceOnUse">
            <polygon points="4,0 8,4 4,8 0,4" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="0.6" />
          </pattern>
        </defs>

        {/* Contour anatomique */}
        <path
          d="M 100,5 Q 145,5 160,40 Q 170,90 160,180 Q 155,240 155,300 Q 150,380 130,395 Q 100,400 70,395 Q 50,380 45,300 Q 45,240 40,180 Q 30,90 40,40 Q 55,5 100,5 Z"
          fill="#1a1a2e"
          stroke="#2a2a44"
          strokeWidth="2"
        />

        {/* Zones cliquables */}
        {(Object.keys(ZONE_PATHS) as ZoneId[]).map((zoneId) => {
          const zone = zones[zoneId];
          const isSelected = selectedZone === zoneId;
          const path = ZONE_PATHS[zoneId];
          const labelPos = ZONE_LABELS[zoneId];

          return (
            <g
              key={zoneId}
              onClick={(e) => {
                e.stopPropagation();
                selectZone(zoneId);
              }}
              style={{ cursor: "pointer" }}
            >
              {/* Fond coloré semi-transparent */}
              <path
                d={path}
                fill={zone.color}
                fillOpacity={isSelected ? 0.45 : 0.2}
                stroke={isSelected ? zone.color : `${zone.color}80`}
                strokeWidth={isSelected ? 3 : 1.5}
                strokeDasharray={isSelected ? "" : "4,3"}
                style={{ transition: "all 0.2s ease" }}
              />
              {/* Texture pattern par-dessus */}
              <path
                d={path}
                fill={PATTERN_FILLS[zone.pattern] || "none"}
                pointerEvents="none"
                style={{ opacity: 0.6 }}
              />
              {/* Label (inversé si droit pour rester lisible) */}
              <g
                transform={isFlipped ? `translate(${labelPos.x * 2}, 0) scale(-1, 1)` : undefined}
                pointerEvents="none"
              >
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  textAnchor="middle"
                  fontSize="12"
                  fontFamily="monospace"
                  fontWeight={isSelected ? 700 : 500}
                  fill={isSelected ? zone.color : "#e2e8f0"}
                >
                  {zone.label}
                </text>
                <text
                  x={labelPos.x}
                  y={labelPos.y + 13}
                  textAnchor="middle"
                  fontSize="9"
                  fontFamily="monospace"
                  fill="#64748b"
                >
                  {zone.densite}% · {zone.epaisseur}mm
                </text>
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
