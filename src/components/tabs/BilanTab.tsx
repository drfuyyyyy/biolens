// ════════════════════════════════════════════════════════════════
// BILAN — Formulaire clinique podologique
// ════════════════════════════════════════════════════════════════

import React from "react";
import { TOKENS, SPACING, RADIUS, FONT } from "../../theme/tokens";
import { Card, Button, Slider, Toggle, SectionTitle } from "../shared/UI";
import { BilanClinique, NLConfig } from "../../lib/types";
import { bilanToConfig, genExplication } from "../../lib/clinical/bilan";

interface BilanTabProps {
  bilan: BilanClinique;
  setBilan: (b: BilanClinique) => void;
  config: NLConfig;
  setConfig: (c: NLConfig) => void;
  configD: NLConfig;
  setConfigD: (c: NLConfig) => void;
  setTab: (t: string) => void;
}

export const BilanTab: React.FC<BilanTabProps> = ({ bilan, setBilan, config, setConfig, configD, setConfigD, setTab }) => {
  const [applied, setApplied] = React.useState(false);
  const up = (patch: Partial<BilanClinique>) => {
    setBilan({ ...bilan, ...patch });
    setApplied(false);
  };

  const applyBilan = () => {
    setConfig(bilanToConfig(bilan, config, "gauche"));
    setConfigD(bilanToConfig(bilan, configD, "droit"));
    setApplied(true);
    // Redirection auto vers Studio après 800ms pour voir le résultat
    setTimeout(() => setTab("studio"), 800);
  };

  const explicG = genExplication(bilan, "gauche");
  const explicD = genExplication(bilan, "droit");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: SPACING.lg }}>
      <Card>
        <SectionTitle color={TOKENS.accent}>🩺 Bilan clinique — profil patient</SectionTitle>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: SPACING.xl }}>
          {/* PIED GAUCHE */}
          <div>
            <div style={{ fontSize: FONT.size.base, fontWeight: 700, color: "#6366f1", fontFamily: FONT.mono, marginBottom: SPACING.md }}>
              ◐ Pied gauche
            </div>
            <Slider label="Valgus" value={bilan.valgus_g} min={0} max={15} step={1} unit="°" color="#8b5cf6" onChange={v => up({ valgus_g: v })} />
            <Slider label="Varus" value={bilan.varus_g} min={0} max={10} step={1} unit="°" color="#ec4899" onChange={v => up({ varus_g: v })} />
            <div style={{ marginTop: SPACING.sm }}>
              <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono, marginBottom: 4 }}>Pied plat (grade)</div>
              <div style={{ display: "flex", gap: 4 }}>
                {[0, 1, 2, 3].map(g => (
                  <button key={g} onClick={() => up({ pied_plat_g: g as 0 | 1 | 2 | 3 })} style={{
                    flex: 1, padding: "5px", borderRadius: 5, fontSize: FONT.size.xs, fontFamily: FONT.mono, fontWeight: 700,
                    background: bilan.pied_plat_g === g ? TOKENS.accent2 + "30" : "transparent",
                    color: bilan.pied_plat_g === g ? TOKENS.accent2 : TOKENS.muted,
                    border: `1px solid ${bilan.pied_plat_g === g ? TOKENS.accent2 : TOKENS.border}`, cursor: "pointer",
                  }}>{g}</button>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 6, marginTop: SPACING.sm }}>
              <Toggle label="Pied creux" value={bilan.pied_creux_g} onChange={v => up({ pied_creux_g: v })} color="#f59e0b" />
              <Toggle label="Fasciite" value={bilan.fascite_g} onChange={v => up({ fascite_g: v })} color="#f97316" />
              <Toggle label="Épine" value={bilan.epine_g} onChange={v => up({ epine_g: v })} color="#ef4444" />
              <Toggle label="Hallux valgus" value={bilan.hallux_valgus_g} onChange={v => up({ hallux_valgus_g: v })} color="#94a3b8" />
            </div>
          </div>

          {/* PIED DROIT */}
          <div>
            <div style={{ fontSize: FONT.size.base, fontWeight: 700, color: "#8b5cf6", fontFamily: FONT.mono, marginBottom: SPACING.md }}>
              ◑ Pied droit
            </div>
            <Slider label="Valgus" value={bilan.valgus_d} min={0} max={15} step={1} unit="°" color="#8b5cf6" onChange={v => up({ valgus_d: v })} />
            <Slider label="Varus" value={bilan.varus_d} min={0} max={10} step={1} unit="°" color="#ec4899" onChange={v => up({ varus_d: v })} />
            <div style={{ marginTop: SPACING.sm }}>
              <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono, marginBottom: 4 }}>Pied plat (grade)</div>
              <div style={{ display: "flex", gap: 4 }}>
                {[0, 1, 2, 3].map(g => (
                  <button key={g} onClick={() => up({ pied_plat_d: g as 0 | 1 | 2 | 3 })} style={{
                    flex: 1, padding: "5px", borderRadius: 5, fontSize: FONT.size.xs, fontFamily: FONT.mono, fontWeight: 700,
                    background: bilan.pied_plat_d === g ? TOKENS.accent2 + "30" : "transparent",
                    color: bilan.pied_plat_d === g ? TOKENS.accent2 : TOKENS.muted,
                    border: `1px solid ${bilan.pied_plat_d === g ? TOKENS.accent2 : TOKENS.border}`, cursor: "pointer",
                  }}>{g}</button>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 6, marginTop: SPACING.sm }}>
              <Toggle label="Pied creux" value={bilan.pied_creux_d} onChange={v => up({ pied_creux_d: v })} color="#f59e0b" />
              <Toggle label="Fasciite" value={bilan.fascite_d} onChange={v => up({ fascite_d: v })} color="#f97316" />
              <Toggle label="Épine" value={bilan.epine_d} onChange={v => up({ epine_d: v })} color="#ef4444" />
              <Toggle label="Hallux valgus" value={bilan.hallux_valgus_d} onChange={v => up({ hallux_valgus_d: v })} color="#94a3b8" />
            </div>
          </div>
        </div>

        {/* Éléments bilatéraux */}
        <div style={{ marginTop: SPACING.lg }}>
          <div style={{ fontSize: FONT.size.base, fontWeight: 700, color: TOKENS.accent, fontFamily: FONT.mono, marginBottom: SPACING.md }}>
            Bilatéral
          </div>
          <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 6 }}>
            <Toggle label="Effondrement plantaire" value={bilan.effondrement_plantaire} onChange={v => up({ effondrement_plantaire: v })} color="#0ea5e9" />
            <Toggle label="Instabilité arrière" value={bilan.instabilite_arriere} onChange={v => up({ instabilite_arriere: v })} color="#6366f1" />
            <Toggle label="Métatarsalgie" value={bilan.metatarsalgie} onChange={v => up({ metatarsalgie: v })} color="#f59e0b" />
            <Toggle label="Morton" value={bilan.morton} onChange={v => up({ morton: v })} color="#06b6d4" />
            <Toggle label="Avant-pied plat" value={bilan.avp_plat} onChange={v => up({ avp_plat: v })} color="#10b981" />
            <Toggle label="Avant-pied creux" value={bilan.avp_creux} onChange={v => up({ avp_creux: v })} color="#f59e0b" />
            <Toggle label="Genu valgum" value={bilan.genu_valgum} onChange={v => up({ genu_valgum: v })} color="#8b5cf6" />
            <Toggle label="Genu varum" value={bilan.genu_varum} onChange={v => up({ genu_varum: v })} color="#ec4899" />
          </div>

          {bilan.morton && (
            <div style={{ marginTop: SPACING.sm }}>
              <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono, marginBottom: 4 }}>Espace Morton</div>
              <div style={{ display: "flex", gap: 4 }}>
                {([2, 3, 4] as const).map(e => (
                  <button key={e} onClick={() => up({ morton_espace: e })} style={{
                    flex: 1, padding: "5px 12px", borderRadius: 5, fontSize: FONT.size.xs, fontFamily: FONT.mono, fontWeight: 700,
                    background: bilan.morton_espace === e ? "#06b6d430" : "transparent",
                    color: bilan.morton_espace === e ? "#06b6d4" : TOKENS.muted,
                    border: `1px solid ${bilan.morton_espace === e ? "#06b6d4" : TOKENS.border}`, cursor: "pointer",
                  }}>{e}-{e + 1}</button>
                ))}
              </div>
            </div>
          )}

          <div style={{ marginTop: SPACING.md }}>
            <Slider label="ILMI (mm)" value={bilan.ilmi_mm} min={0} max={15} step={1} unit="mm" color={TOKENS.orange} onChange={v => up({ ilmi_mm: v })} />
            {bilan.ilmi_mm > 0 && (
              <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
                {(["gauche", "droit", "aucun"] as const).map(c => (
                  <button key={c} onClick={() => up({ ilmi_cote: c })} style={{
                    flex: 1, padding: "5px", borderRadius: 5, fontSize: FONT.size.xs, fontFamily: FONT.mono, fontWeight: 700,
                    background: bilan.ilmi_cote === c ? TOKENS.orange + "30" : "transparent",
                    color: bilan.ilmi_cote === c ? TOKENS.orange : TOKENS.muted,
                    border: `1px solid ${bilan.ilmi_cote === c ? TOKENS.orange : TOKENS.border}`, cursor: "pointer",
                  }}>{c}</button>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Explications cliniques */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: SPACING.md }}>
        <Card>
          <SectionTitle color="#6366f1">◐ Analyse pied gauche</SectionTitle>
          {explicG.map((l, i) => (
            <div key={i} style={{
              fontSize: FONT.size.xs, color: TOKENS.text, fontFamily: FONT.mono,
              padding: "5px 10px", marginBottom: 4, borderRadius: RADIUS.sm,
              background: "#6366f10a", borderLeft: "2px solid #6366f1",
            }}>{l}</div>
          ))}
        </Card>
        <Card>
          <SectionTitle color="#8b5cf6">◑ Analyse pied droit</SectionTitle>
          {explicD.map((l, i) => (
            <div key={i} style={{
              fontSize: FONT.size.xs, color: TOKENS.text, fontFamily: FONT.mono,
              padding: "5px 10px", marginBottom: 4, borderRadius: RADIUS.sm,
              background: "#8b5cf60a", borderLeft: "2px solid #8b5cf6",
            }}>{l}</div>
          ))}
        </Card>
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: SPACING.sm, flexDirection: "column" as const }}>
        {applied && (
          <div style={{
            padding: "12px 16px",
            borderRadius: RADIUS.md,
            background: TOKENS.green + "20",
            border: `1px solid ${TOKENS.green}50`,
            fontSize: FONT.size.sm,
            color: TOKENS.green,
            fontFamily: FONT.mono,
            fontWeight: 700,
          }}>
            ✓ Configuration appliquée ! Redirection vers Studio 3D...
          </div>
        )}
        <div style={{ display: "flex", gap: SPACING.sm }}>
          <Button variant="primary" onClick={applyBilan}>
            ⚡ Appliquer bilan → Voir la semelle en 3D
          </Button>
          <Button variant="secondary" onClick={() => setTab("studio")}>
            Aller au Studio 3D →
          </Button>
        </div>
      </div>
    </div>
  );
};
