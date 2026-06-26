// ════════════════════════════════════════════════════════════════
// STUDIO — Version simple et efficace (v15)
//
// Architecture épurée :
//   1. Preview 3D en haut (sticky)
//   2. Semelle 2D cliquable à gauche + panneau zone à droite
//   3. Profils patients 1-clic (8 profils)
//   4. Top sheet amovible
// ════════════════════════════════════════════════════════════════

import React, { useState, useMemo, useEffect } from "react";
import { TOKENS, SPACING, RADIUS, FONT, MATERIAUX, STRUCTURES_META } from "../../theme/tokens";
import { Card, Button, Slider, Toggle, SectionTitle } from "../shared/UI";
import { Preview3D } from "../Preview3D";
import { FootPicker } from "../shared/FootPicker";
import { genNLStl, downloadSTL } from "../../lib/stl/engine";
import { estimatePrint, formatPrintTime } from "../../lib/print/estimator";
import { PATIENT_PROFILES, applyProfile } from "../../lib/clinical/profiles";
import {
  NLConfig, NLZone, ConfectionParams, BilanClinique,
  LatticeType, CorrectionType, MateriauType,
} from "../../lib/types";

interface StudioProps {
  config: NLConfig;
  setConfig: (c: NLConfig) => void;
  configD: NLConfig;
  setConfigD: (c: NLConfig) => void;
  confG: ConfectionParams;
  setConfG: (c: ConfectionParams) => void;
  confD: ConfectionParams;
  setConfD: (c: ConfectionParams) => void;
  patient: any;
  bilan: BilanClinique;
}

type Side = "gauche" | "droit";

export const StudioTab: React.FC<StudioProps> = ({
  config, setConfig, configD, setConfigD,
  confG, setConfG, confD, setConfD, patient, bilan,
}) => {
  const [side, setSide] = useState<Side>("gauche");
  const [activeZone, setActiveZone] = useState<string | null>("voute");
  const [activeProfile, setActiveProfile] = useState<string | null>(null);
  const [stlContent, setStlContent] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const currentConfig = side === "gauche" ? config : configD;
  const setCurrentConfig = side === "gauche" ? setConfig : setConfigD;
  const currentConf = side === "gauche" ? confG : confD;

  // Régénération automatique
  useEffect(() => {
    const timer = setTimeout(() => {
      setGenerating(true);
      try {
        const stl = genNLStl(currentConfig, side === "gauche" ? "Gauche" : "Droit", currentConf);
        setStlContent(stl);
      } catch (e) { console.error(e); }
      finally { setGenerating(false); }
    }, stlContent === null ? 50 : 500);
    return () => clearTimeout(timer);
  }, [currentConfig, currentConf, side]);

  const handleDownload = (s: Side) => {
    const cfg = s === "gauche" ? config : configD;
    const cf = s === "gauche" ? confG : confD;
    const content = genNLStl(cfg, s === "gauche" ? "Gauche" : "Droit", cf);
    const safeName = [patient?.prenom, patient?.nom].filter(Boolean).join("_") || "Patient";
    downloadSTL(content, `NL_${safeName}_${s === "gauche" ? "G" : "D"}_P${cfg.pointure}.stl`);
  };

  const handleProfile = (profileId: string) => {
    const profile = PATIENT_PROFILES.find(p => p.id === profileId);
    if (!profile) return;
    const newConfig = {
      ...applyProfile(profile, currentConfig),
      topSheet: profile.topSheet,
    };
    setCurrentConfig(newConfig);
    // Appliquer aux 2 pieds pour rapidité
    const otherConfig = side === "gauche" ? configD : config;
    const otherSet = side === "gauche" ? setConfigD : setConfig;
    otherSet({
      ...applyProfile(profile, otherConfig),
      topSheet: profile.topSheet,
    });
    setActiveProfile(profileId);
  };

  const estimate = useMemo(
    () => stlContent ? estimatePrint(stlContent, currentConf.materiau) : null,
    [stlContent, currentConf.materiau]
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: SPACING.lg }}>

      {/* ═══ PREVIEW 3D STICKY ═══ */}
      <div style={{
        position: "sticky" as const, top: 100, zIndex: 5,
        background: TOKENS.bg, paddingBottom: SPACING.sm,
      }}>
        <Card style={{ padding: 0, overflow: "hidden" as const }}>
          <div style={{
            padding: "10px 14px", borderBottom: `1px solid ${TOKENS.border}`,
            display: "flex", alignItems: "center", gap: SPACING.sm,
            flexWrap: "wrap" as const, background: TOKENS.card2,
          }}>
            <div style={{ fontSize: FONT.size.sm, fontFamily: FONT.mono, color: TOKENS.accent, fontWeight: 700 }}>
              🖥 Aperçu temps réel {generating && <span style={{ color: TOKENS.orange }}>⟳</span>}
            </div>
            <div style={{ display: "flex", gap: 4 }}>
              {(["gauche", "droit"] as Side[]).map(s => (
                <button key={s} onClick={() => setSide(s)} style={{
                  padding: "5px 12px", borderRadius: RADIUS.sm, fontSize: FONT.size.xs,
                  fontFamily: FONT.mono, fontWeight: 700,
                  background: side === s ? TOKENS.accent : "transparent",
                  color: side === s ? TOKENS.white : TOKENS.muted,
                  border: `1px solid ${side === s ? TOKENS.accent : TOKENS.border}`,
                  cursor: "pointer",
                }}>
                  {s === "gauche" ? "◐ G" : "◑ D"}
                </button>
              ))}
            </div>
            <div style={{ flex: 1 }} />
            {estimate && (
              <div style={{ display: "flex", gap: SPACING.md, alignItems: "center" }}>
                <span style={{ fontSize: FONT.size.xs, fontFamily: FONT.mono, color: TOKENS.muted }}>
                  ⏱ <span style={{ color: TOKENS.accent }}>{formatPrintTime(estimate.tempsImpressionMin)}</span>
                </span>
                <span style={{ fontSize: FONT.size.xs, fontFamily: FONT.mono, color: TOKENS.muted }}>
                  💶 <span style={{ color: TOKENS.green }}>{estimate.coutMatiereEur.toFixed(2)}€</span>
                </span>
                <span style={{ fontSize: FONT.size.xs, fontFamily: FONT.mono, color: TOKENS.muted }}>
                  ⚖ {estimate.poidsG}g
                </span>
              </div>
            )}
            <Button variant="success" size="sm" onClick={() => handleDownload(side)}>
              ↓ STL {side === "gauche" ? "G" : "D"}
            </Button>
            <Button variant="success" size="sm" onClick={() => {
              handleDownload("gauche");
              setTimeout(() => handleDownload("droit"), 400);
            }}>
              ↓ G+D
            </Button>
          </div>
          <Preview3D
            stlContent={stlContent}
            color={side === "gauche" ? "#6366f1" : "#8b5cf6"}
            height={280}
          />
        </Card>
      </div>

      {/* ═══ PROFILS PATIENTS (8 profils 1-clic) ═══ */}
      <Card>
        <div style={{ fontSize: FONT.size.base, fontWeight: 700, color: TOKENS.white, fontFamily: FONT.mono, marginBottom: 4 }}>
          ⚡ Correction automatique — Choisis le profil patient
        </div>
        <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, marginBottom: SPACING.md }}>
          1 clic = configuration complète optimale pour les 6 zones + top sheet
        </div>
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))",
          gap: SPACING.sm,
        }}>
          {PATIENT_PROFILES.map(p => {
            const isActive = activeProfile === p.id;
            return (
              <div
                key={p.id}
                onClick={() => handleProfile(p.id)}
                style={{
                  padding: "14px 12px", borderRadius: RADIUS.md,
                  border: `2px solid ${isActive ? p.color : TOKENS.border}`,
                  background: isActive ? p.color + "18" : TOKENS.card2,
                  cursor: "pointer", transition: "all 0.15s",
                  position: "relative" as const,
                }}>
                {isActive && (
                  <div style={{
                    position: "absolute" as const, top: 4, right: 6,
                    fontSize: FONT.size.xs, color: p.color, fontWeight: 900,
                  }}>✓</div>
                )}
                <div style={{ fontSize: 26, marginBottom: 6 }}>{p.emoji}</div>
                <div style={{
                  fontSize: FONT.size.sm, fontWeight: 700, fontFamily: FONT.mono,
                  color: isActive ? p.color : TOKENS.white, marginBottom: 3,
                }}>
                  {p.label}
                </div>
                <div style={{ fontSize: 9, color: TOKENS.muted, lineHeight: 1.4 }}>
                  {p.shortDesc}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* ═══ ÉDITEUR ZONE PAR ZONE (semelle cliquable) ═══ */}
      <div style={{ display: "grid", gridTemplateColumns: "280px 1fr", gap: SPACING.lg, alignItems: "start" }}>

        {/* Semelle cliquable */}
        <div>
          <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono, marginBottom: SPACING.sm }}>
            Cliquez une zone pour la modifier
          </div>
          <FootPicker
            config={currentConfig}
            activeZone={activeZone}
            setActiveZone={setActiveZone}
            side={side}
          />
        </div>

        {/* Panneau édition zone active */}
        <div>
          {activeZone && currentConfig.zones[activeZone] ? (
            <ZoneEditor
              zone={currentConfig.zones[activeZone]}
              onChange={(patch) => {
                setCurrentConfig({
                  ...currentConfig,
                  zones: { ...currentConfig.zones, [activeZone]: { ...currentConfig.zones[activeZone], ...patch } },
                });
              }}
            />
          ) : (
            <Card>
              <div style={{ textAlign: "center" as const, padding: SPACING.xl, color: TOKENS.muted }}>
                Cliquez sur une zone de la semelle à gauche
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* ═══ TOP SHEET (couche protectrice finale) ═══ */}
      <TopSheetPanel
        config={currentConfig}
        onChange={(ts) => setCurrentConfig({ ...currentConfig, topSheet: ts })}
      />
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// ZONE EDITOR — Éditeur de la zone sélectionnée
// ══════════════════════════════════════════════════════════════
const ZoneEditor: React.FC<{
  zone: NLZone;
  onChange: (patch: Partial<NLZone>) => void;
}> = ({ zone, onChange }) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  // 3 structures "rapides" adaptées à chaque zone + bouton "Plus d'options"
  const quickStructures: Record<string, LatticeType[]> = {
    talon:   ["gyroide", "octet_truss", "auxetique"],
    arriere: ["gyroide", "diamant", "biomimetic"],
    voute:   ["voronoi", "schwarz_p", "random_foam"],
    medio:   ["voronoi", "hexagonale", "auxetique"],
    avant:   ["hexagonale", "kagome", "ouvert"],
    orteils: ["micro_gyroide", "ouvert", "hexagonale"],
  };
  const zoneQuick = quickStructures[zone.id] || ["gyroide", "voronoi", "hexagonale"];
  const allStructures: LatticeType[] = [
    "gyroide", "voronoi", "hexagonale", "micro_gyroide", "ouvert", "diamant", "spirale",
    "auxetique", "octet_truss", "biomimetic", "schwarz_p", "kagome", "random_foam",
  ];

  return (
    <Card>
      {/* Header zone */}
      <div style={{
        display: "flex", alignItems: "center", gap: SPACING.sm,
        marginBottom: SPACING.md, paddingBottom: SPACING.sm,
        borderBottom: `1px solid ${TOKENS.border}`,
      }}>
        <div style={{ width: 14, height: 14, borderRadius: "50%", background: zone.color }} />
        <div style={{ flex: 1, fontSize: FONT.size.md, fontWeight: 700, color: TOKENS.white, fontFamily: FONT.mono }}>
          {zone.label}
        </div>
        <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono }}>
          Actuel : {STRUCTURES_META[zone.structure]?.label} {zone.densite}% +{zone.hauteur}mm
        </div>
      </div>

      {/* Structure — 3 choix rapides */}
      <div style={{ marginBottom: SPACING.md }}>
        <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono, marginBottom: 6 }}>
          Structure lattice
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
          {zoneQuick.map(s => {
            const meta = STRUCTURES_META[s];
            const active = zone.structure === s;
            return (
              <button key={s} onClick={() => onChange({ structure: s })} style={{
                padding: "10px", borderRadius: RADIUS.sm, fontFamily: FONT.mono, textAlign: "left" as const, cursor: "pointer",
                background: active ? meta.color + "25" : TOKENS.card2,
                border: `1px solid ${active ? meta.color : TOKENS.border}`,
                color: active ? meta.color : TOKENS.text,
              }}>
                <div style={{ fontSize: FONT.size.xs, fontWeight: 700 }}>{meta.label}</div>
                <div style={{ fontSize: 9, opacity: 0.7, marginTop: 2, lineHeight: 1.3 }}>{meta.desc}</div>
              </button>
            );
          })}
        </div>
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          style={{
            marginTop: SPACING.sm, padding: "5px 10px", fontSize: FONT.size.xs,
            fontFamily: FONT.mono, background: "transparent", color: TOKENS.muted,
            border: `1px solid ${TOKENS.border}`, borderRadius: RADIUS.sm, cursor: "pointer",
          }}>
          {showAdvanced ? "− Moins d'options" : "+ Voir les 13 structures"}
        </button>
        {showAdvanced && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 4, marginTop: SPACING.sm }}>
            {allStructures.map(s => {
              const meta = STRUCTURES_META[s];
              const active = zone.structure === s;
              return (
                <button key={s} onClick={() => onChange({ structure: s })} style={{
                  padding: "6px 8px", borderRadius: RADIUS.sm, fontSize: 10, fontFamily: FONT.mono, cursor: "pointer",
                  background: active ? meta.color + "25" : "transparent",
                  border: `1px solid ${active ? meta.color : TOKENS.border}`,
                  color: active ? meta.color : TOKENS.muted, fontWeight: active ? 700 : 400,
                }}>
                  {meta.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Sliders densité + hauteur */}
      <Slider label="Densité" value={zone.densite} min={5} max={50} step={1} unit="%" color={zone.color}
        onChange={v => onChange({ densite: v })} />
      <Slider label="Hauteur" value={zone.hauteur} min={0} max={10} step={0.5} unit="mm" color={zone.color}
        onChange={v => onChange({ hauteur: v })} />

      {/* Correction */}
      <div style={{ marginTop: SPACING.md }}>
        <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono, marginBottom: 4 }}>
          Correction biomécanique
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          {(["neutre", "supination", "pronation"] as CorrectionType[]).map(c => (
            <button key={c} onClick={() => onChange({ correction: c })} style={{
              flex: 1, padding: "6px", borderRadius: 5, fontSize: FONT.size.xs, fontFamily: FONT.mono, fontWeight: 700,
              background: zone.correction === c ? zone.color + "25" : "transparent",
              color: zone.correction === c ? zone.color : TOKENS.muted,
              border: `1px solid ${zone.correction === c ? zone.color : TOKENS.border}`, cursor: "pointer",
            }}>{c}</button>
          ))}
        </div>
      </div>

      {/* Stimulation */}
      <div style={{ marginTop: SPACING.md }}>
        <Toggle label="Stimulation proprioceptive (micro-reliefs)" value={zone.stimulation}
          color={zone.color} onChange={v => onChange({ stimulation: v })} />
      </div>
    </Card>
  );
};

// ══════════════════════════════════════════════════════════════
// TOP SHEET — Panneau couche protectrice finale
// ══════════════════════════════════════════════════════════════
const TopSheetPanel: React.FC<{
  config: NLConfig;
  onChange: (ts: NLConfig["topSheet"]) => void;
}> = ({ config, onChange }) => {
  const ts = config.topSheet || { active: false, thickness: 1.5, material: "tpu87a" as MateriauType };

  return (
    <Card style={{
      background: ts.active ? `linear-gradient(135deg, ${TOKENS.accent}10, ${TOKENS.green}10)` : TOKENS.card,
      border: `2px solid ${ts.active ? TOKENS.accent + "50" : TOKENS.border}`,
    }}>
      <div style={{
        display: "flex", alignItems: "center", gap: SPACING.md,
        marginBottom: ts.active ? SPACING.md : 0,
      }}>
        <div style={{ fontSize: 32 }}>📄</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: FONT.size.base, fontWeight: 700, color: TOKENS.white, fontFamily: FONT.mono }}>
            Top Sheet — Couche protectrice finale
          </div>
          <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, marginTop: 2, lineHeight: 1.5 }}>
            Fine couche souple imprimée par-dessus tous les éléments.
            Le patient ne marche PAS directement sur les reliefs : surface lisse et confortable.
          </div>
        </div>
        <Toggle label={ts.active ? "Activé" : "Désactivé"} value={ts.active}
          color={TOKENS.accent} onChange={v => onChange({ ...ts, active: v })} />
      </div>

      {ts.active && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: SPACING.md }}>
          {/* Épaisseur */}
          <div>
            <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono, marginBottom: 6 }}>
              Épaisseur
            </div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" as const }}>
              {[
                { v: 1,   lbl: "Minimale",    desc: "1mm — léger, transparent" },
                { v: 1.5, lbl: "Standard",    desc: "1.5mm — équilibre" },
                { v: 2,   lbl: "Confort",     desc: "2mm — plus doux" },
                { v: 3,   lbl: "Diabétique",  desc: "3mm — protection max" },
              ].map(opt => (
                <button key={opt.v} onClick={() => onChange({ ...ts, thickness: opt.v })} style={{
                  flex: 1, minWidth: 80, padding: "8px", borderRadius: RADIUS.sm,
                  fontFamily: FONT.mono, cursor: "pointer",
                  background: ts.thickness === opt.v ? TOKENS.accent + "25" : "transparent",
                  border: `1px solid ${ts.thickness === opt.v ? TOKENS.accent : TOKENS.border}`,
                  color: ts.thickness === opt.v ? TOKENS.accent : TOKENS.text,
                  textAlign: "left" as const,
                }}>
                  <div style={{ fontSize: FONT.size.xs, fontWeight: 700 }}>{opt.lbl}</div>
                  <div style={{ fontSize: 9, opacity: 0.7, marginTop: 2 }}>{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Matériau */}
          <div>
            <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono, marginBottom: 6 }}>
              Matériau du top sheet
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {(["tpu80a", "tpu87a", "tpu95a"] as MateriauType[]).map(m => {
                const meta = MATERIAUX[m];
                const active = ts.material === m;
                return (
                  <button key={m} onClick={() => onChange({ ...ts, material: m })} style={{
                    padding: "8px 12px", borderRadius: RADIUS.sm, fontFamily: FONT.mono, cursor: "pointer",
                    background: active ? meta.color + "20" : "transparent",
                    border: `1px solid ${active ? meta.color : TOKENS.border}`,
                    color: active ? meta.color : TOKENS.text, textAlign: "left" as const,
                  }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                      <span style={{ fontSize: FONT.size.xs, fontWeight: 700 }}>{meta.label}</span>
                      <span style={{ fontSize: 9, opacity: 0.7 }}>Shore {meta.shore}A</span>
                    </div>
                    <div style={{ fontSize: 9, opacity: 0.7, marginTop: 2 }}>{meta.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{
            gridColumn: "1 / -1",
            padding: "8px 12px", borderRadius: RADIUS.sm,
            background: TOKENS.accent + "0a", borderLeft: `3px solid ${TOKENS.accent}`,
            fontSize: FONT.size.xs, color: TOKENS.text, lineHeight: 1.6,
          }}>
            💡 <strong>Le top sheet est imprimé par-dessus la semelle</strong>
            avec un petit espace (0.3mm) pour qu'il puisse être retiré et remplacé après usure.
            Le patient marche sur cette surface lisse, pas sur les reliefs des éléments de confection.
          </div>
        </div>
      )}
    </Card>
  );
};
