import React, { useEffect, useMemo, useRef, useState } from "react";
import { ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ZoneGeometryData, ZoneId, ZoneConfig } from "./useInsoleGeometry";

export const ZONE_COLORS: Record<ZoneId, { base: string; lattice: string; selected: string; emissive: string }> = {
  TALON: {
    base: "#1d4ed8",
    lattice: "#60a5fa",
    selected: "#3b82f6",
    emissive: "#1e3a8a",
  },
  VOUTE_PLANTAIRE: {
    base: "#0f766e",
    lattice: "#2dd4bf",
    selected: "#14b8a6",
    emissive: "#042f2e",
  },
  AVANT_PIED: {
    base: "#b45309",
    lattice: "#fbbf24",
    selected: "#f59e0b",
    emissive: "#451a03",
  },
};

const vertexShader = `
  varying vec3 vWorldPosition;
  varying vec3 vNormalWorld;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const fragmentShader = `
  uniform vec3 uZoneColor;
  uniform vec3 uEmissiveColor;
  uniform float uDensity;
  uniform float uBuildProgress;
  uniform float uMaxHeight;
  uniform float uIsGenerating;
  uniform float uEmissiveIntensity;

  varying vec3 vWorldPosition;
  varying vec3 vNormalWorld;

  void main() {
    if (uIsGenerating > 0.5 && vWorldPosition.y > uBuildProgress * uMaxHeight) discard;

    vec3 viewDir = normalize(cameraPosition - vWorldPosition);
    float fresnel = pow(1.0 - max(dot(normalize(vNormalWorld), viewDir), 0.0), 2.2);
    float densityBoost = mix(0.82, 1.16, clamp(uDensity / 100.0, 0.0, 1.0));
    vec3 color = uZoneColor * densityBoost;
    color += uEmissiveColor * uEmissiveIntensity;
    color += vec3(0.72, 0.82, 1.0) * fresnel * 0.24;

    gl_FragColor = vec4(color, 0.92);
  }
`;

interface ZoneMeshProps {
  data: ZoneGeometryData;
  zone: ZoneConfig;
  selected: boolean;
  isGenerating: boolean;
  onZoneSelect?: (zone: ZoneId) => void;
  children?: React.ReactNode;
}

export const ZoneMesh: React.FC<ZoneMeshProps> = ({ data, zone, selected, isGenerating, onZoneSelect, children }) => {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const [hovered, setHovered] = useState(false);
  const { invalidate } = useThree();
  const colors = ZONE_COLORS[data.id];

  const uniforms = useMemo(
    () => ({
      uZoneColor: { value: new THREE.Color(selected ? colors.selected : colors.base) },
      uEmissiveColor: { value: new THREE.Color(colors.emissive) },
      uDensity: { value: zone.infillDensity },
      uBuildProgress: { value: 1 },
      uMaxHeight: { value: Math.max(0.6, data.height + 0.75) },
      uIsGenerating: { value: isGenerating ? 1 : 0 },
      uEmissiveIntensity: { value: selected ? 0.22 : 0.04 },
    }),
    [colors.base, colors.emissive, colors.selected, data.height, selected, zone.infillDensity, isGenerating],
  );

  useEffect(() => {
    const mat = materialRef.current;
    if (!mat) return;
    mat.uniforms.uZoneColor.value.set(selected ? colors.selected : colors.base);
    mat.uniforms.uDensity.value = zone.infillDensity;
    mat.uniforms.uIsGenerating.value = isGenerating ? 1 : 0;
    mat.uniforms.uEmissiveIntensity.value = selected ? 0.22 : hovered ? 0.18 : 0.04;
    mat.needsUpdate = true;
    invalidate();
  }, [colors.base, colors.selected, hovered, invalidate, isGenerating, selected, zone.infillDensity]);

  useFrame(({ clock }) => {
    if (!materialRef.current || !isGenerating) return;
    materialRef.current.uniforms.uBuildProgress.value = (clock.elapsedTime % 2) / 2;
  });

  if (!zone.active) return null;

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    onZoneSelect?.(data.id);
  };

  const handleOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    setHovered(true);
    document.body.style.cursor = "pointer";
    invalidate();
  };

  const handleOut = () => {
    setHovered(false);
    document.body.style.cursor = "";
    invalidate();
  };

  return (
    <group position={[0, selected ? 0.5 : 0, 0]}>
      <mesh
        geometry={data.geometry}
        castShadow
        receiveShadow
        onClick={handleClick}
        onPointerOver={handleOver}
        onPointerOut={handleOut}
      >
        <shaderMaterial
          ref={materialRef}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          uniforms={uniforms}
          transparent
          side={THREE.DoubleSide}
        />
      </mesh>
      {children}
    </group>
  );
};

