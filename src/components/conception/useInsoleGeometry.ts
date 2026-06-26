import { useMemo } from "react";
import * as THREE from "three";

export type ZoneId = "TALON" | "VOUTE_PLANTAIRE" | "AVANT_PIED";
export type InfillPattern = "rectilinear" | "gyroid";

export interface ZoneConfig {
  id: ZoneId;
  infillDensity: number;
  infillPattern: InfillPattern;
  thickness: number;
  active: boolean;
}

export interface OrthoticConfig {
  zones: Record<ZoneId, ZoneConfig>;
  totalLength: number;
  totalWidth: number;
  heelCupDepth: number;
  archHeight: number;
  medialWedge: number;
  lateralWedge: number;
  metatarsalPad: boolean;
  heelLift: number;
}

export interface ZoneGeometryData {
  id: ZoneId;
  geometry: THREE.BufferGeometry;
  lengthRange: [number, number];
  center: THREE.Vector3;
  labelPosition: THREE.Vector3;
  widthAtCenter: number;
  height: number;
}

const ZONE_RANGES: Record<ZoneId, [number, number]> = {
  TALON: [0, 0.4],
  VOUTE_PLANTAIRE: [0.4, 0.65],
  AVANT_PIED: [0.65, 1],
};

const ZONE_ORDER: ZoneId[] = ["TALON", "VOUTE_PLANTAIRE", "AVANT_PIED"];

const mmToScene = (mm: number) => mm / 22;

function widthAt(t: number, totalWidth: number): number {
  const heel = 0.55 + 0.16 * Math.sin(Math.min(t / 0.4, 1) * Math.PI);
  const arch = 0.55 - 0.2 * Math.sin(Math.max(0, Math.min((t - 0.36) / 0.28, 1)) * Math.PI);
  const forefoot = 0.82 + 0.2 * Math.sin(Math.max(0, Math.min((t - 0.62) / 0.32, 1)) * Math.PI);
  const toeTaper = 1 - 0.34 * Math.max(0, (t - 0.9) / 0.1);
  const blend = t < 0.38 ? heel : t < 0.66 ? arch : forefoot;
  return mmToScene(totalWidth) * blend * toeTaper;
}

function lateralOffsetAt(t: number, totalWidth: number): number {
  const medialArch = -0.09 * Math.sin(Math.max(0, Math.min((t - 0.32) / 0.36, 1)) * Math.PI);
  const toeDrift = 0.05 * Math.max(0, (t - 0.72) / 0.28);
  return mmToScene(totalWidth) * (medialArch + toeDrift);
}

function topHeightAt(t: number, config: OrthoticConfig, zone: ZoneId): number {
  const zoneThickness = mmToScene(config.zones[zone].thickness);
  const archLift = mmToScene(config.archHeight) * Math.sin(Math.max(0, Math.min((t - 0.34) / 0.34, 1)) * Math.PI);
  const heelLift = zone === "TALON" ? mmToScene(config.heelLift) : 0;
  const cup = zone === "TALON" ? mmToScene(config.heelCupDepth) * 0.25 : 0;
  return Math.max(0.12, zoneThickness + archLift * 0.45 + heelLift * 0.45 + cup);
}

function createZoneShape(config: OrthoticConfig, zone: ZoneId): THREE.Shape {
  const [start, end] = ZONE_RANGES[zone];
  const steps = 8;
  const length = mmToScene(config.totalLength);
  const right: THREE.Vector2[] = [];
  const left: THREE.Vector2[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = start + ((end - start) * i) / steps;
    const z = (t - 0.5) * length;
    const halfWidth = widthAt(t, config.totalWidth) / 2;
    const offset = lateralOffsetAt(t, config.totalWidth);
    right.push(new THREE.Vector2(offset + halfWidth, z));
    left.unshift(new THREE.Vector2(offset - halfWidth, z));
  }

  const points = [...right, ...left];
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p.x, p.y, 0)), true, "catmullrom", 0.35);
  const sampled = curve.getPoints(32).map((p) => new THREE.Vector2(p.x, p.y));
  return new THREE.Shape(sampled);
}

function createZoneGeometry(config: OrthoticConfig, zone: ZoneId): ZoneGeometryData {
  const [start, end] = ZONE_RANGES[zone];
  const centerT = (start + end) / 2;
  const height = topHeightAt(centerT, config, zone);
  const geometry = new THREE.ExtrudeGeometry(createZoneShape(config, zone), {
    depth: height,
    bevelEnabled: true,
    bevelSize: 0.035,
    bevelThickness: 0.035,
    bevelSegments: 5,
  });

  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();

  const length = mmToScene(config.totalLength);
  const center = new THREE.Vector3(lateralOffsetAt(centerT, config.totalWidth), height / 2, (centerT - 0.5) * length);
  const labelPosition = center.clone().add(new THREE.Vector3(0, height + 0.38, 0));

  return {
    id: zone,
    geometry,
    lengthRange: [(start - 0.5) * length, (end - 0.5) * length],
    center,
    labelPosition,
    widthAtCenter: widthAt(centerT, config.totalWidth),
    height,
  };
}

export function useInsoleGeometry(config: OrthoticConfig): ZoneGeometryData[] {
  const structuralKey = `${config.totalLength}:${config.totalWidth}:${config.heelCupDepth}:${config.archHeight}:${config.heelLift}`;

  return useMemo(() => {
    return ZONE_ORDER.map((zone) => createZoneGeometry(config, zone));
  }, [structuralKey]);
}

