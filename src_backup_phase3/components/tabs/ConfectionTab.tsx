// ════════════════════════════════════════════════════════════════
// CONFECTION — 49 éléments podologiques + décharges sélectives
// ════════════════════════════════════════════════════════════════

import React, { useState } from "react";
import { TOKENS, SPACING, RADIUS, FONT, MATERIAUX } from "../../theme/tokens";
import { Card, Button, Slider, Toggle, SectionTitle } from "../shared/UI";
import { ConfectionParams, ConfElement, RigiditeType, TalonnetteType, MateriauType, DechargeSelective } from "../../lib/types";

interface ConfectionTabProps {
  confG: ConfectionParams;
  setConfG: (c: ConfectionParams) => void;
  confD: ConfectionParams;
  setConfD: (c: ConfectionParams) => void;
}

type Side = "gauche" | "droit";

export const ConfectionTab: React.FC<ConfectionTabProps> = ({ confG, setConfG, confD, setConfD }) => {
  const [side, setSide] = useState<Side>("gauche");
  const conf = side === "gauche" ? confG : confD;
  const setConf = side === "gauche" ? setConfG : setConfD;

  const up = (patch: Partial<ConfectionParams>) => setConf({ ...conf, ...patch });

  type ElementKey = {
    [K in keyof ConfectionParams]: ConfectionParams[K] extends ConfElement ? K : never
  }[keyof ConfectionParams];

  const updEl = (key: ElementKey, patch: Partial<ConfElement>) => {
    setConf({ ...conf, [key]: { ...(conf[key] as ConfElement), ...patch } } as ConfectionParams);
  };

  const copyGtoD = () => setConfD(JSON.parse(JSON.stringify(confG)));

  // Carte d'élément standard
  const ElementCard: React.FC<{
    title: string; icon: string; color: string; elemKey: ElementKey; extra?: React.ReactNode;
  }> = ({ title, icon, color, elemKey, extra }) => {
    const el = conf[elemKey] as ConfElement;
    return (
      <div style={{
        borderRadius: RADIUS.md,
        border: `1px solid ${el.active ? color : TOKENS.border}`,
        background: el.active ? color + "0a" : "transparent",
        marginBottom: SPACING.sm, overflow: "hidden" as const,
      }}>
        <div onClick={() => updEl(elemKey, { active: !el.active })} style={{
          display: "flex", alignItems: "center", gap: SPACING.sm, padding: "8px 12px",
          background: el.active ? color + "15" : TOKENS.card2, cursor: "pointer",
        }}>
          <span style={{ fontSize: FONT.size.lg }}>{icon}</span>
          <span style={{
            flex: 1, fontSize: FONT.size.sm, fontWeight: FONT.weight.bold,
            fontFamily: FONT.mono, color: el.active ? color : TOKENS.text,
          }}>{title}</span>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: el.active ? color : TOKENS.border }} />
        </div>
        {el.active && (
          <div style={{ padding: "10px 12px" }}>
            <Slider label="Hauteur" value={el.hauteur} min={0} max={20} step={0.5} onChange={v => updEl(elemKey, { hauteur: v })} color={color} />
            {el.rigidite !== undefined && (
              <div style={{ display: "flex", gap: 3, marginBottom: 6 }}>
                {(["souple", "neutre", "rigide"] as RigiditeType[]).map(r => (
                  <button key={r} onClick={() => updEl(elemKey, { rigidite: r })} style={{
                    flex: 1, padding: "3px", borderRadius: 5, fontSize: FONT.size.xs, fontFamily: FONT.mono,
                    background: el.rigidite === r ? color + "25" : "transparent",
                    color: el.rigidite === r ? color : TOKENS.muted,
                    border: `1px solid ${el.rigidite === r ? color : TOKENS.border}`, cursor: "pointer",
                  }}>{r}</button>
                ))}
              </div>
            )}
            {extra}
          </div>
        )}
      </div>
    );
  };

  const activeCount = [
    conf.sdvM, conf.sdvA, conf.sdvL, conf.scaphoide,
    conf.csp, conf.cpp, conf.cap, conf.ctp, conf.basculeLelievre, conf.basculeThomas,
    conf.barreRetroMeta, conf.peloteMeta, conf.barreMorton, conf.pincementRetroCapital, conf.creteSousPhalangienne,
    conf.coupoleTalon, conf.hemicouleInterne, conf.hemicouleExterne, conf.apophyseScaphoide,
    conf.releveurOrteils, conf.coinPayr, conf.creteInterOrteil, conf.peloteDigitale,
    ...Object.values(conf.sousCapitaux),
  ].filter(el => el.active).length
    + (conf.nicheMorton.active ? 1 : 0)
    + (conf.talonnette.active ? 1 : 0)
    + conf.dechargesSelectives.length
    + conf.ilotsUlcere.length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: SPACING.md }}>
      {/* Header + switch G/D */}
      <div style={{
        display: "flex", alignItems: "center", gap: SPACING.md, padding: "14px 18px",
        borderRadius: RADIUS.lg, background: `linear-gradient(135deg, ${TOKENS.card} 0%, #0a0a20 100%)`,
        border: `2px solid ${TOKENS.accent}30`,
      }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: FONT.size.md, fontWeight: FONT.weight.bold, color: TOKENS.white, fontFamily: FONT.mono, marginBottom: 2 }}>
            ⚕ Confection clinique BioLens™
          </div>
          <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted }}>
            {activeCount} élément{activeCount > 1 ? "s" : ""} actif{activeCount > 1 ? "s" : ""} · Pied {side}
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

      {/* Grille 3 colonnes */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: SPACING.md }}>

        {/* COL 1 : VOÛTE + COINS */}
        <div>
          <SectionTitle color="#0ea5e9">🦶 Soutiens de Voûte</SectionTitle>
          <ElementCard title="SDVm — Voûte médiale" icon="🏔" color="#0ea5e9" elemKey="sdvM" />
          <ElementCard title="SDVa — Voûte antérieure" icon="⛰" color="#0891b2" elemKey="sdvA" />
          <ElementCard title="SDVl — Voûte latérale" icon="◖" color="#0369a1" elemKey="sdvL" />
          <ElementCard title="Sous-scaphoïde" icon="◉" color="#7dd3fc" elemKey="scaphoide" />
          <ElementCard title="Apophyse méd. scaphoïde" icon="●" color="#38bdf8" elemKey="apophyseScaphoide" />

          <SectionTitle color="#8b5cf6">📐 Coins & Corrections</SectionTitle>
          <ElementCard title="CSP — Coin supinateur" icon="↗" color="#8b5cf6" elemKey="csp"
            extra={<Slider label="Angle" value={conf.csp.angle ?? 0} min={0} max={10} step={1} unit="°" onChange={v => updEl("csp", { angle: v })} color="#8b5cf6" />} />
          <ElementCard title="CPP — Coin pronateur" icon="↘" color="#7c3aed" elemKey="cpp"
            extra={<Slider label="Angle" value={conf.cpp.angle ?? 0} min={0} max={10} step={1} unit="°" onChange={v => updEl("cpp", { angle: v })} color="#7c3aed" />} />
          <ElementCard title="CAP — Coin avant-pied" icon="◁" color="#a78bfa" elemKey="cap" />
          <ElementCard title="CTP — Coin torsion post." icon="⟳" color="#c4b5fd" elemKey="ctp" />
          <ElementCard title="Bascule de Lelièvre" icon="⌣" color="#6d28d9" elemKey="basculeLelievre" />
          <ElementCard title="Bascule de Thomas" icon="⌢" color="#5b21b6" elemKey="basculeThomas" />
        </div>

        {/* COL 2 : MÉTATARSES */}
        <div>
          <SectionTitle color="#f59e0b">🦴 Éléments métatarsiens</SectionTitle>
          <ElementCard title="Barre rétro-métatarsale" icon="▬" color="#f59e0b" elemKey="barreRetroMeta" />
          <ElementCard title="Pelote métatarsale" icon="⊙" color="#d97706" elemKey="peloteMeta" />
          <ElementCard title="Barre de Morton" icon="◟" color="#b45309" elemKey="barreMorton" />
          <ElementCard title="Pincement rétro-capital" icon="⟪" color="#ea580c" elemKey="pincementRetroCapital" />
          <ElementCard title="Crête sous-phalangienne" icon="≡" color="#c2410c" elemKey="creteSousPhalangienne" />

          {/* Niche Morton */}
          <div style={{
            borderRadius: RADIUS.md, border: `1px solid ${conf.nicheMorton.active ? "#ef4444" : TOKENS.border}`,
            background: conf.nicheMorton.active ? "#ef444408" : "transparent", marginBottom: SPACING.sm, overflow: "hidden" as const,
          }}>
            <div onClick={() => up({ nicheMorton: { ...conf.nicheMorton, active: !conf.nicheMorton.active } })} style={{
              display: "flex", alignItems: "center", gap: SPACING.sm, padding: "8px 12px",
              background: conf.nicheMorton.active ? "#ef444415" : TOKENS.card2, cursor: "pointer",
            }}>
              <span style={{ fontSize: FONT.size.lg }}>⊘</span>
              <span style={{ flex: 1, fontSize: FONT.size.sm, fontWeight: 700, fontFamily: FONT.mono, color: conf.nicheMorton.active ? "#ef4444" : TOKENS.text }}>
                Niche Morton
              </span>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: conf.nicheMorton.active ? "#ef4444" : TOKENS.border }} />
            </div>
            {conf.nicheMorton.active && (
              <div style={{ padding: "10px 12px" }}>
                <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, marginBottom: 4 }}>Espace</div>
                <div style={{ display: "flex", gap: 4, marginBottom: 8 }}>
                  {([2, 3, 4] as const).map(e => (
                    <button key={e} onClick={() => up({ nicheMorton: { ...conf.nicheMorton, espace: e } })} style={{
                      flex: 1, padding: "4px", borderRadius: 5, fontSize: FONT.size.xs, fontFamily: FONT.mono, fontWeight: 700,
                      background: conf.nicheMorton.espace === e ? "#ef444420" : "transparent",
                      color: conf.nicheMorton.espace === e ? "#ef4444" : TOKENS.muted,
                      border: `1px solid ${conf.nicheMorton.espace === e ? "#ef4444" : TOKENS.border}`, cursor: "pointer",
                    }}>{e}-{e + 1}</button>
                  ))}
                </div>
                <Slider label="Profondeur" value={conf.nicheMorton.profondeur} min={1} max={5} step={0.5} onChange={v => up({ nicheMorton: { ...conf.nicheMorton, profondeur: v } })} color="#ef4444" />
              </div>
            )}
          </div>

          {/* Sous-capitaux M1-M5 */}
          <div style={{ fontSize: FONT.size.sm, fontWeight: 700, color: "#f59e0b", fontFamily: FONT.mono, marginTop: SPACING.md, marginBottom: SPACING.sm }}>
            Sous-capitaux M1→M5
          </div>
          {(["m1", "m2", "m3", "m4", "m5"] as const).map((m, i) => {
            const el = conf.sousCapitaux[m];
            const labels = ["Hallux", "2e rayon", "3e rayon", "4e rayon", "5e rayon"];
            return (
              <div key={m} style={{
                display: "flex", alignItems: "center", gap: SPACING.sm, padding: "6px 10px", borderRadius: RADIUS.sm,
                marginBottom: 4, background: el.active ? "#f59e0b12" : "transparent",
                border: `1px solid ${el.active ? "#f59e0b" : TOKENS.border}`,
              }}>
                <div onClick={() => setConf({ ...conf, sousCapitaux: { ...conf.sousCapitaux, [m]: { ...el, active: !el.active } } })}
                  style={{ display: "flex", alignItems: "center", gap: 6, flex: 1, cursor: "pointer" }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: el.active ? "#f59e0b" : TOKENS.border }} />
                  <span style={{ fontSize: FONT.size.xs, fontFamily: FONT.mono, fontWeight: 700, color: el.active ? "#f59e0b" : TOKENS.muted }}>M{i + 1}</span>
                  <span style={{ fontSize: FONT.size.xs, color: TOKENS.muted }}>{labels[i]}</span>
                </div>
                {el.active && (
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <input type="range" min={0} max={8} step={0.5} value={el.hauteur}
                      onChange={e => setConf({ ...conf, sousCapitaux: { ...conf.sousCapitaux, [m]: { ...el, hauteur: +e.target.value } } })}
                      style={{ width: 70, accentColor: "#f59e0b" }} />
                    <span style={{ fontSize: FONT.size.xs, fontFamily: FONT.mono, color: "#f59e0b", width: 34 }}>+{el.hauteur}mm</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* COL 3 : TALON + SPÉCIAUX + TORSIONS */}
        <div>
          <SectionTitle color="#6366f1">🦷 Talon & Arrière-Pied</SectionTitle>

          {/* Talonnette */}
          <div style={{
            borderRadius: RADIUS.md, border: `1px solid ${conf.talonnette.active ? "#6366f1" : TOKENS.border}`,
            background: conf.talonnette.active ? "#6366f108" : "transparent", marginBottom: SPACING.sm, overflow: "hidden" as const,
          }}>
            <div onClick={() => up({ talonnette: { ...conf.talonnette, active: !conf.talonnette.active } })} style={{
              display: "flex", alignItems: "center", gap: SPACING.sm, padding: "8px 12px",
              background: conf.talonnette.active ? "#6366f115" : TOKENS.card2, cursor: "pointer",
            }}>
              <span style={{ fontSize: FONT.size.lg }}>🦷</span>
              <span style={{ flex: 1, fontSize: FONT.size.sm, fontWeight: 700, fontFamily: FONT.mono, color: conf.talonnette.active ? "#6366f1" : TOKENS.text }}>
                Talonnette
              </span>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: conf.talonnette.active ? "#6366f1" : TOKENS.border }} />
            </div>
            {conf.talonnette.active && (
              <div style={{ padding: "10px 12px" }}>
                <div style={{ display: "flex", gap: 3, marginBottom: SPACING.sm, flexWrap: "wrap" as const }}>
                  {(["flex-petite", "flex-grande", "rigide", "amortissante", "anneau"] as TalonnetteType[]).map(t => (
                    <button key={t} onClick={() => up({ talonnette: { ...conf.talonnette, type: t } })} style={{
                      flex: 1, minWidth: 50, padding: "3px 2px", borderRadius: 5, fontSize: 7, fontFamily: FONT.mono,
                      background: conf.talonnette.type === t ? "#6366f120" : "transparent",
                      color: conf.talonnette.type === t ? "#6366f1" : TOKENS.muted,
                      border: `1px solid ${conf.talonnette.type === t ? "#6366f1" : TOKENS.border}`, cursor: "pointer",
                    }}>{t === "flex-petite" ? "Flex S" : t === "flex-grande" ? "Flex L" : t === "rigide" ? "Rigide" : t === "amortissante" ? "Amort." : "Anneau"}</button>
                  ))}
                </div>
                <Slider label="Hauteur" value={conf.talonnette.hauteur} min={0} max={15} step={0.5} onChange={v => up({ talonnette: { ...conf.talonnette, hauteur: v } })} color="#6366f1" />
                <Slider label="Angle" value={conf.talonnette.angle} min={-10} max={10} step={1} unit="°" onChange={v => up({ talonnette: { ...conf.talonnette, angle: v } })} color="#818cf8" />
                <Slider label="Évidement" value={conf.talonnette.evidement} min={0.5} max={2} step={0.5} onChange={v => up({ talonnette: { ...conf.talonnette, evidement: v } })} color="#c7d2fe" />
              </div>
            )}
          </div>

          <ElementCard title="Coupole talon" icon="⌒" color="#4f46e5" elemKey="coupoleTalon" />
          <ElementCard title="Hémicoule interne" icon="◑" color="#6366f1" elemKey="hemicouleInterne" />
          <ElementCard title="Hémicoule externe" icon="◐" color="#4338ca" elemKey="hemicouleExterne" />

          <SectionTitle color="#10b981">📐 Torsions biomécaniques</SectionTitle>
          <Slider label="Torsion avant-pied" value={conf.torsionAvantPied} min={-15} max={15} step={1} unit="°" onChange={v => up({ torsionAvantPied: v })} color="#10b981" />
          <Slider label="Torsion Lisfranc" value={conf.torsionLisfranc} min={-15} max={15} step={1} unit="°" onChange={v => up({ torsionLisfranc: v })} color="#059669" />
          <Slider label="Torsion Chopart" value={conf.torsionChopart} min={-15} max={15} step={1} unit="°" onChange={v => up({ torsionChopart: v })} color="#047857" />
          <Slider label="Rotation calcanéenne" value={conf.rotationCalcaneen} min={-5} max={5} step={0.5} unit="°" onChange={v => up({ rotationCalcaneen: v })} color="#065f46" />

          <SectionTitle color="#ef4444">✦ Éléments spéciaux</SectionTitle>
          <ElementCard title="Releveur d'orteils" icon="⬆" color="#ef4444" elemKey="releveurOrteils" />
          <ElementCard title="Coin de Payr" icon="◤" color="#dc2626" elemKey="coinPayr" />
          <ElementCard title="Crête inter-orteil" icon="‖" color="#b91c1c" elemKey="creteInterOrteil" />
          <ElementCard title="Pelote digitale" icon="⊕" color="#991b1b" elemKey="peloteDigitale" />
          <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 6, marginTop: SPACING.sm }}>
            <Toggle label="Micro-perforations" value={conf.microPerforations} onChange={v => up({ microPerforations: v })} color="#ef4444" />
            <Toggle label="Semelle entière" value={conf.semelleSi} onChange={v => up({ semelleSi: v })} color={TOKENS.orange} />
          </div>
        </div>
      </div>

      {/* Matériau */}
      <Card>
        <SectionTitle color={TOKENS.accent}>🧪 Matériau</SectionTitle>
        <div style={{ display: "flex", gap: SPACING.sm, flexWrap: "wrap" as const }}>
          {Object.entries(MATERIAUX).map(([id, m]) => (
            <button key={id} onClick={() => up({ materiau: id as MateriauType })} style={{
              padding: "8px 14px", borderRadius: RADIUS.md, fontFamily: FONT.mono,
              background: conf.materiau === id ? m.color + "20" : "transparent",
              color: conf.materiau === id ? m.color : TOKENS.muted,
              border: `1px solid ${conf.materiau === id ? m.color : TOKENS.border}`, cursor: "pointer",
              textAlign: "left" as const,
            }}>
              <div style={{ fontSize: FONT.size.sm, fontWeight: 700 }}>{m.label}</div>
              <div style={{ fontSize: FONT.size.xs, opacity: 0.7 }}>{m.desc}</div>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
};
