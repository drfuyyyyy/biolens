import React from "react";
import { OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { useInsoleGeometry, OrthoticConfig, ZoneId } from "./useInsoleGeometry";
import { ZoneMesh } from "./ZoneMesh";
import { LatticeOverlay } from "./LatticeOverlay";
import { ZoneLabel } from "./ZoneLabel";

interface InsoleSceneProps {
  config: OrthoticConfig;
  isGenerating: boolean;
  onZoneSelect?: (zone: ZoneId) => void;
  selectedZone?: ZoneId | null;
}

export const InsoleScene: React.FC<InsoleSceneProps> = ({ config, isGenerating, onZoneSelect, selectedZone }) => {
  const zones = useInsoleGeometry(config);

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 8, 12]} fov={42} />
      <OrbitControls
        enablePan={false}
        minDistance={6}
        maxDistance={25}
        autoRotate={isGenerating}
        autoRotateSpeed={1.5}
        enableDamping
        dampingFactor={0.08}
        target={[0, 0, 0]}
      />

      <ambientLight intensity={0.3} />
      <directionalLight position={[5, 10, 5]} intensity={1.2} castShadow />
      <pointLight color="#4f46e5" position={[-5, 5, -5]} intensity={0.6} />
      <pointLight color="#f59e0b" position={[5, -3, 5]} intensity={0.4} />

      <group rotation={[0, 0, 0]}>
        {zones.map((data) => {
          const zone = config.zones[data.id];
          return (
            <ZoneMesh
              key={data.id}
              data={data}
              zone={zone}
              selected={selectedZone === data.id}
              isGenerating={isGenerating}
              onZoneSelect={onZoneSelect}
            >
              <LatticeOverlay data={data} zone={zone} />
              <ZoneLabel data={data} zone={zone} hidden={isGenerating} />
            </ZoneMesh>
          );
        })}
      </group>
    </>
  );
};

