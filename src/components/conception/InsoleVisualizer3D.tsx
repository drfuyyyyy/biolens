import React from "react";
import { Canvas } from "@react-three/fiber";
import { InsoleScene } from "./InsoleScene";
import type { OrthoticConfig, ZoneId, ZoneConfig, InfillPattern } from "./useInsoleGeometry";

export type { OrthoticConfig, ZoneId, ZoneConfig, InfillPattern };

export interface InsoleVisualizerProps {
  config: OrthoticConfig;
  isGenerating: boolean;
  onZoneSelect?: (zone: ZoneId) => void;
  selectedZone?: ZoneId | null;
}

export const InsoleVisualizer3D: React.FC<InsoleVisualizerProps> = ({
  config,
  isGenerating,
  onZoneSelect,
  selectedZone = null,
}) => {
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        minHeight: 420,
        overflow: "hidden",
        borderRadius: 18,
      }}
    >
      <Canvas
        frameloop={isGenerating ? "always" : "demand"}
        shadows
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        dpr={[1, 1.5]}
        style={{ width: "100%", height: "100%", background: "transparent" }}
      >
        <InsoleScene
          config={config}
          isGenerating={isGenerating}
          onZoneSelect={onZoneSelect}
          selectedZone={selectedZone}
        />
      </Canvas>

      {isGenerating && (
        <div
          style={{
            position: "absolute",
            left: 18,
            right: 18,
            bottom: 16,
            height: 8,
            borderRadius: 999,
            background: "rgba(15, 23, 42, 0.12)",
            overflow: "hidden",
            boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.24)",
          }}
        >
          <div
            style={{
              width: "38%",
              height: "100%",
              borderRadius: 999,
              background: "linear-gradient(90deg, #4f46e5, #2dd4bf, #f59e0b)",
              animation: "biolens-build-progress 2s linear infinite",
            }}
          />
        </div>
      )}

      <style>{`
        @keyframes biolens-build-progress {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(280%); }
        }
      `}</style>
    </div>
  );
};

export default InsoleVisualizer3D;

