import React from "react";
import { Html } from "@react-three/drei";
import { ZoneGeometryData, ZoneConfig } from "./useInsoleGeometry";
import { ZONE_COLORS } from "./ZoneMesh";

const ZONE_LABELS: Record<string, string> = {
  TALON: "TALON",
  VOUTE_PLANTAIRE: "VOÛTE",
  AVANT_PIED: "AVANT-PIED",
};

interface ZoneLabelProps {
  data: ZoneGeometryData;
  zone: ZoneConfig;
  hidden: boolean;
}

export const ZoneLabel: React.FC<ZoneLabelProps> = ({ data, zone, hidden }) => {
  if (hidden || !zone.active) return null;
  const colors = ZONE_COLORS[data.id];

  return (
    <Html position={data.labelPosition.toArray()} center distanceFactor={10} zIndexRange={[8, 0]}>
      <div
        style={{
          minWidth: 118,
          padding: "6px 8px",
          border: `1px solid ${colors.lattice}66`,
          borderRadius: 8,
          background: "rgba(255,255,255,0.78)",
          color: colors.base,
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
          fontSize: 10,
          lineHeight: 1.35,
          textAlign: "center",
          pointerEvents: "none",
          boxShadow: "0 8px 20px rgba(15,23,42,0.08)",
          backdropFilter: "blur(8px)",
          whiteSpace: "nowrap",
        }}
      >
        <strong style={{ display: "block", letterSpacing: "0.06em" }}>{ZONE_LABELS[data.id]}</strong>
        <span>
          {zone.infillPattern.toUpperCase()} · {Math.round(zone.infillDensity)}%
        </span>
      </div>
    </Html>
  );
};

