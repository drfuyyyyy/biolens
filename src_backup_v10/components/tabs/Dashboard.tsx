// ════════════════════════════════════════════════════════════════
// DASHBOARD — Accueil, fiche patient, templates cliniques
// Le cœur de l'expérience utilisateur : tout commence ici
// ════════════════════════════════════════════════════════════════

import React, { useState } from "react";
import { TOKENS, SPACING, RADIUS, FONT, NL_POINTURE_MM } from "../../theme/tokens";
import { Card, Button } from "../shared/UI";
import { CLINICAL_TEMPLATES, applyTemplate } from "../../lib/clinical/templates";
import {
  savePatient, loadAllPatients, deletePatient, genPatientId,
} from "../../lib/clinical/patient";
import {
  NLConfig, ConfectionParams, BilanClinique, PatientFile,
} from "../../lib/types";

interface DashboardProps {
  patient: any;
  setPatient: (p: any) => void;
  config: NLConfig;
  setConfig: (c: NLConfig) => void;
  configD: NLConfig;
  setConfigD: (c: NLConfig) => void;
  bilan: BilanClinique;
  setBilan: (b: BilanClinique) => void;
  confG: ConfectionParams;
  setConfG: (c: ConfectionParams) => void;
  confD: ConfectionParams;
  setConfD: (c: ConfectionParams) => void;
  activeTemplate: string | null;
  setActiveTemplate: (t: string | null) => void;
  patientIdRef: React.MutableRefObject<string>;
  setTab: (t: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = (props) => {
  const [patients, setPatients] = useState<PatientFile[]>(loadAllPatients());
  const [showPatients, setShowPatients] = useState(false);

  const handleTemplate = (tplId: string) => {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === tplId);
    if (!tpl) return;
    const r = applyTemplate(tpl, props.config, props.confG, props.bilan);
    props.setConfig(r.config);
    props.setConfigD(JSON.parse(JSON.stringify(r.config)));
    props.setConfG(r.conf);
    props.setConfD(JSON.parse(JSON.stringify(r.conf)));
    props.setBilan(r.bilan);
    props.setActiveTemplate(tplId);
  };

  const handleSavePatient = () => {
    const p: PatientFile = {
      id: props.patientIdRef.current,
      nom: props.patient.nom,
      prenom: props.patient.prenom,
      dateNaissance: props.patient.dateNaissance,
      dateCreation: new Date().toISOString(),
      dateModification: new Date().toISOString(),
      pointure: props.patient.pointure,
      poids: props.patient.poids,
      template: props.activeTemplate,
      config: props.config,
      configD: props.configD,
      bilan: props.bilan,
      confG: props.confG,
      confD: props.confD,
    };
    savePatient(p);
    setPatients(loadAllPatients());
  };

  const handleLoadPatient = (p: PatientFile) => {
    props.setPatient({
      nom: p.nom,
      prenom: p.prenom,
      dateNaissance: p.dateNaissance,
      pointure: p.pointure,
      poids: p.poids,
    });
    props.setConfig(p.config);
    props.setConfigD(p.configD);
    props.setBilan(p.bilan);
    props.setConfG(p.confG);
    props.setConfD(p.confD);
    props.setActiveTemplate(p.template);
    props.patientIdRef.current = p.id;
    setShowPatients(false);
  };

  const handlePointureChange = (v: number) => {
    props.setPatient({ ...props.patient, pointure: v });
    const dims = NL_POINTURE_MM[v as keyof typeof NL_POINTURE_MM];
    if (dims) {
      props.setConfig({ ...props.config, pointure: v, longueur: dims[0], largeur: dims[1] });
      props.setConfigD({ ...props.configD, pointure: v, longueur: dims[0], largeur: dims[1] });
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: SPACING.lg }}>
      {/* Hero */}
      <div style={{
        padding: "24px 28px",
        borderRadius: RADIUS.xl,
        background: "linear-gradient(135deg,#0a0a1e 0%,#0d1f3c 50%,#0a0a1e 100%)",
        border: `2px solid ${TOKENS.accent}30`,
        position: "relative" as const,
        overflow: "hidden" as const,
      }}>
        <div style={{
          position: "absolute" as const, top: -20, right: -20, fontSize: 120, opacity: 0.04, lineHeight: 1,
        }}>◈</div>
        <div style={{
          fontSize: FONT.size.base, color: TOKENS.accent, fontFamily: FONT.mono,
          fontWeight: FONT.weight.bold, marginBottom: 8, letterSpacing: 4,
        }}>
          BIOLENS AI™ · NEUROLATTICE™
        </div>
        <div style={{ fontSize: FONT.size.xxl, fontWeight: 900, color: TOKENS.white, marginBottom: 6, lineHeight: 1.2 }}>
          Semelles orthopédiques 3D<br />
          <span style={{ color: TOKENS.accent }}>en 3 minutes</span>
        </div>
        <div style={{ fontSize: FONT.size.base, color: TOKENS.muted, marginBottom: SPACING.lg, lineHeight: 1.7 }}>
          5€ de TPU · 3min de prescription · 4h d'impression<br />
          Une semelle meilleure qu'un labo à 120€
        </div>
      </div>

      {/* Patient */}
      <Card>
        <div style={{
          fontSize: FONT.size.base, fontWeight: FONT.weight.bold,
          color: TOKENS.accent, marginBottom: SPACING.md, fontFamily: FONT.mono,
        }}>
          👤 Patient · Réf {props.patientIdRef.current}
        </div>
        <div style={{
          display: "grid", gridTemplateColumns: "1fr 1fr 1fr 80px 80px",
          gap: SPACING.sm, marginBottom: SPACING.md,
        }}>
          {[
            { lbl: "Prénom",         key: "prenom",         type: "text" },
            { lbl: "Nom",            key: "nom",            type: "text" },
            { lbl: "Date naissance", key: "dateNaissance",  type: "date" },
            { lbl: "Pointure",       key: "pointure",       type: "number" },
            { lbl: "Poids (kg)",     key: "poids",          type: "number" },
          ].map(({ lbl, key, type }) => (
            <div key={key}>
              <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono, marginBottom: 3 }}>
                {lbl}
              </div>
              <input
                type={type}
                value={(props.patient as any)[key]}
                onChange={e => {
                  const val = type === "number" ? +e.target.value : e.target.value;
                  if (key === "pointure") handlePointureChange(+e.target.value);
                  else props.setPatient({ ...props.patient, [key]: val });
                }}
                style={{
                  width: "100%", padding: "6px 8px", borderRadius: RADIUS.sm,
                  fontSize: FONT.size.base, background: TOKENS.card2,
                  border: `1px solid ${TOKENS.border}`, color: TOKENS.white,
                  fontFamily: FONT.mono, boxSizing: "border-box" as const,
                }}
              />
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: SPACING.sm }}>
          <Button variant="success" onClick={handleSavePatient}>💾 Sauvegarder</Button>
          <Button variant="secondary" onClick={() => setShowPatients(!showPatients)}>
            📁 Dossiers ({patients.length})
          </Button>
          <Button variant="ghost" onClick={() => {
            props.patientIdRef.current = genPatientId();
            props.setPatient({ nom: "", prenom: "", dateNaissance: "", pointure: 43, poids: 70 });
          }}>+ Nouveau</Button>
        </div>

        {showPatients && patients.length > 0 && (
          <div style={{
            marginTop: SPACING.md, display: "flex", flexDirection: "column",
            gap: 4, maxHeight: 220, overflowY: "auto" as const,
          }}>
            {patients.map(p => (
              <div key={p.id} style={{
                display: "flex", alignItems: "center", gap: SPACING.sm, padding: "8px 12px",
                borderRadius: RADIUS.md, background: TOKENS.card2, border: `1px solid ${TOKENS.border}`,
              }}>
                <div style={{ flex: 1, cursor: "pointer" }} onClick={() => handleLoadPatient(p)}>
                  <div style={{
                    fontSize: FONT.size.sm, fontWeight: FONT.weight.bold,
                    color: TOKENS.white, fontFamily: FONT.mono,
                  }}>
                    {p.prenom || "—"} {p.nom || "—"}
                  </div>
                  <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted }}>
                    P{p.pointure} · {p.poids}kg · {p.template || "Standard"} ·
                    {" "}{new Date(p.dateModification).toLocaleDateString("fr-FR")}
                  </div>
                </div>
                <Button variant="danger" size="sm" onClick={() => {
                  deletePatient(p.id);
                  setPatients(loadAllPatients());
                }}>✕</Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Templates */}
      <div>
        <div style={{
          fontSize: FONT.size.lg, fontWeight: 800, color: TOKENS.white,
          marginBottom: 4, fontFamily: FONT.mono,
        }}>
          ⚡ Templates cliniques — 1 clic → STL prêt
        </div>
        <div style={{ fontSize: FONT.size.sm, color: TOKENS.muted, marginBottom: SPACING.md }}>
          Sélectionne la pathologie principale. Tout se configure automatiquement.
        </div>
        <div style={{
          display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
          gap: SPACING.md,
        }}>
          {CLINICAL_TEMPLATES.map(tpl => (
            <div
              key={tpl.id}
              onClick={() => handleTemplate(tpl.id)}
              style={{
                borderRadius: RADIUS.lg,
                padding: "16px 14px",
                cursor: "pointer",
                border: `2px solid ${props.activeTemplate === tpl.id ? tpl.color : TOKENS.border}`,
                background: props.activeTemplate === tpl.id ? tpl.color + "18" : TOKENS.card,
                transition: "all 0.18s",
                position: "relative" as const,
              }}
            >
              {props.activeTemplate === tpl.id && (
                <div style={{
                  position: "absolute" as const, top: 6, right: 8,
                  fontSize: FONT.size.sm, color: tpl.color, fontWeight: 900,
                }}>✓</div>
              )}
              <div style={{ fontSize: 28, marginBottom: 8 }}>{tpl.emoji}</div>
              <div style={{
                fontSize: FONT.size.base, fontWeight: 800,
                color: props.activeTemplate === tpl.id ? tpl.color : TOKENS.white,
                fontFamily: FONT.mono, marginBottom: 4,
              }}>
                {tpl.label}
              </div>
              <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, lineHeight: 1.5 }}>
                {tpl.shortDesc}
              </div>
            </div>
          ))}
        </div>
        {props.activeTemplate && (
          <div style={{
            marginTop: SPACING.md,
            padding: "12px 16px",
            borderRadius: RADIUS.md,
            background: `${CLINICAL_TEMPLATES.find(t => t.id === props.activeTemplate)?.color}15`,
            border: `1px solid ${CLINICAL_TEMPLATES.find(t => t.id === props.activeTemplate)?.color}40`,
          }}>
            <div style={{
              fontSize: FONT.size.sm, fontWeight: FONT.weight.bold,
              color: TOKENS.white, fontFamily: FONT.mono, marginBottom: 4,
            }}>
              ✓ {CLINICAL_TEMPLATES.find(t => t.id === props.activeTemplate)?.label}
            </div>
            <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, marginBottom: SPACING.sm }}>
              {CLINICAL_TEMPLATES.find(t => t.id === props.activeTemplate)?.indication}
            </div>
            <Button variant="primary" onClick={() => props.setTab("export")}>
              ⚡ Exporter le STL maintenant →
            </Button>
          </div>
        )}
      </div>

      {/* Stats business */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: SPACING.sm }}>
        {[
          ["💊", "Coût matière",  "~5€ / paire",    TOKENS.green],
          ["⏱",  "Prescription",  "< 3 minutes",    TOKENS.accent],
          ["🖨", "Impression",    "3–4 heures",     TOKENS.accent2],
          ["💶", "Valeur",        "40–80€ / paire", TOKENS.orange],
        ].map(([icon, label, val, col]) => (
          <div key={label as string} style={{
            padding: "14px",
            borderRadius: RADIUS.md,
            background: TOKENS.card,
            border: `1px solid ${col}25`,
          }}>
            <div style={{ fontSize: 22, marginBottom: 6 }}>{icon}</div>
            <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono, marginBottom: 2 }}>
              {label}
            </div>
            <div style={{
              fontSize: FONT.size.md, fontWeight: 800,
              color: col as string, fontFamily: FONT.mono,
            }}>
              {val}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
