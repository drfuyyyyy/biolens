// ════════════════════════════════════════════════════════════════
// CONFIGURATEUR — Sliders par zone + choix structure lattice
// ════════════════════════════════════════════════════════════════

import React, { useState } from "react";
import { TOKENS, SPACING, RADIUS, FONT, STRUCTURES_META } from "../../theme/tokens";
import { Card, Button, Slider, Toggle, SectionTitle } from "../shared/UI";
import { NLConfig, NLZone, LatticeType, CorrectionType } from "../../lib/types";

interface ConfigProps {
  config: NLConfig;
  setConfig: (c: NLConfig) => void;
  configD: NLConfig;
  setConfigD: (c: NLConfig) => void;
}

type Side = "gauche" | "droit";

export const ConfigurateurTab: React.FC<ConfigProps> = ({ config, setConfig, configD, setConfigD }) => {
  const [side, setSide] = useState<Side>("gauche");
  const [activeZone, setActiveZone] = useState<string>("talon");

  const currentConfig = side === "gauche" ? config : configD;
  const setCurrentConfig = side === "gauche" ? setConfig : setConfigD;
  const zone = currentConfig.zones[activeZone];

  const updateZone = (patch: Partial<NLZone>) => {
    setCurrentConfig({
      ...currentConfig,
      zones: { ...currentConfig.zones, [activeZone]: { ...zone, ...patch } },
    });
  };

  const copyGtoD = () => {
    setConfigD(JSON.parse(JSON.stringify(config)));
  };

  const zonesList = Object.values(currentConfig.zones);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: SPACING.lg }}>
      {/* Header + G/D */}
      <div style={{
        display: "flex", alignItems: "center", gap: SPACING.md, padding: "14px 18px",
        borderRadius: RADIUS.lg, background: TOKENS.card, border: `2px solid ${TOKENS.accent}30`,
      }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: FONT.size.md, fontWeight: 700, color: TOKENS.white, fontFamily: FONT.mono }}>
            ⚙ Configurateur avancé
          </div>
          <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, marginTop: 2 }}>
            Ajustez chaque zone : structure lattice, densité, hauteur, correction
          </div>
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          {(["gauche", "droit"] as Side[]).map(s => (
            <Button key={s} variant={side === s ? "primary" : "ghost"} size="sm" onClick={() => setSide(s)}>
              {s === "gauche" ? "G" : "D"}
            </Button>
          ))}
        </div>
        <Button variant="success" size="sm" onClick={copyGtoD}>G→D</Button>
      </div>

      {/* Sélecteur de zone */}
      <div style={{ display: "flex", gap: SPACING.sm, flexWrap: "wrap" as const }}>
        {zonesList.map(z => (
          <button key={z.id} onClick={() => setActiveZone(z.id)} style={{
            padding: "8px 14px", borderRadius: RADIUS.md, fontFamily: FONT.mono, fontSize: FONT.size.sm,
            fontWeight: 700, cursor: "pointer",
            background: activeZone === z.id ? z.color + "25" : "transparent",
            color: activeZone === z.id ? z.color : TOKENS.muted,
            border: `2px solid ${activeZone === z.id ? z.color : TOKENS.border}`,
          }}>
            {z.label}
          </button>
        ))}
      </div>

      {/* Zone active */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: SPACING.lg }}>

        {/* Paramètres numériques */}
        <Card>
          <SectionTitle color={zone.color}>📊 {zone.label} — Paramètres</SectionTitle>

          <Slider label="Densité" value={zone.densite} min={5} max={50} step={1} unit="%" color={zone.color}
            onChange={v => updateZone({ densite: v })} />
          <Slider label="Hauteur" value={zone.hauteur} min={0} max={10} step={0.5} unit="mm" color={zone.color}
            onChange={v => updateZone({ hauteur: v })} />

          <div style={{ marginTop: SPACING.md }}>
            <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono, marginBottom: 4 }}>
              Correction biomécanique
            </div>
            <div style={{ display: "flex", gap: 4 }}>
              {(["neutre", "supination", "pronation"] as CorrectionType[]).map(c => (
                <button key={c} onClick={() => updateZone({ correction: c })} style={{
                  flex: 1, padding: "6px", borderRadius: 5, fontSize: FONT.size.xs, fontFamily: FONT.mono, fontWeight: 700,
                  background: zone.correction === c ? zone.color + "25" : "transparent",
                  color: zone.correction === c ? zone.color : TOKENS.muted,
                  border: `1px solid ${zone.correction === c ? zone.color : TOKENS.border}`, cursor: "pointer",
                }}>{c}</button>
              ))}
            </div>
          </div>

          <div style={{ marginTop: SPACING.md }}>
            <Toggle label="Stimulation proprioceptive (micro-reliefs)" value={zone.stimulation}
              color={zone.color} onChange={v => updateZone({ stimulation: v })} />
          </div>

          <div style={{ marginTop: SPACING.md, padding: "10px 12px", borderRadius: RADIUS.sm, background: zone.color + "10", border: `1px solid ${zone.color}30` }}>
            <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, marginBottom: 4 }}>Description clinique</div>
            <div style={{ fontSize: FONT.size.xs, color: TOKENS.text, lineHeight: 1.6 }}>
              {zone.descClinique}
            </div>
          </div>
        </Card>

        {/* Sélecteur structure */}
        <Card>
          <SectionTitle color={zone.color}>🧬 Structure lattice</SectionTitle>

          {/* Classiques */}
          <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono, marginBottom: SPACING.sm }}>
            — Classiques —
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: SPACING.md }}>
            {(["gyroide", "voronoi", "hexagonale", "micro_gyroide", "ouvert", "diamant", "spirale"] as LatticeType[]).map(s => {
              const meta = STRUCTURES_META[s];
              const active = zone.structure === s;
              return (
                <button key={s} onClick={() => updateZone({ structure: s })} style={{
                  padding: "8px 10px", borderRadius: RADIUS.sm, fontFamily: FONT.mono, textAlign: "left" as const, cursor: "pointer",
                  background: active ? meta.color + "20" : "transparent",
                  border: `1px solid ${active ? meta.color : TOKENS.border}`,
                  color: active ? meta.color : TOKENS.text,
                }}>
                  <div style={{ fontSize: FONT.size.xs, fontWeight: 700 }}>{meta.label}</div>
                  <div style={{ fontSize: 8, opacity: 0.7, marginTop: 2 }}>{meta.desc}</div>
                </button>
              );
            })}
          </div>

          {/* Innovantes v11 */}
          <div style={{ fontSize: FONT.size.xs, color: TOKENS.orange, fontFamily: FONT.mono, marginBottom: SPACING.sm }}>
            ⚡ Innovantes v11
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            {(["auxetique", "octet_truss", "biomimetic", "schwarz_p", "kagome", "random_foam"] as LatticeType[]).map(s => {
              const meta = STRUCTURES_META[s];
              const active = zone.structure === s;
              return (
                <button key={s} onClick={() => updateZone({ structure: s })} style={{
                  padding: "8px 10px", borderRadius: RADIUS.sm, fontFamily: FONT.mono, textAlign: "left" as const, cursor: "pointer",
                  background: active ? meta.color + "20" : meta.color + "05",
                  border: `1px solid ${active ? meta.color : meta.color + "30"}`,
                  color: active ? meta.color : TOKENS.text,
                }}>
                  <div style={{ fontSize: FONT.size.xs, fontWeight: 700 }}>{meta.label}</div>
                  <div style={{ fontSize: 8, opacity: 0.7, marginTop: 2 }}>{meta.desc}</div>
                </button>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
};
