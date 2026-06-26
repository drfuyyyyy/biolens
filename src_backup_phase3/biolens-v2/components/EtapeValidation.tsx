// ════════════════════════════════════════════════════════════════
// BIOLENS v3 — Étape 3 : Validation + Moteur clinique
// Conforme Phase 0 — Partie 5 (gestion des conflits)
// ════════════════════════════════════════════════════════════════

import React, { useState, useMemo } from "react";
import { useBioLensStore } from "../store/bioLensStore";
import {
  runMoteurClinique,
  ResultatMoteur,
  ElementPropose,
  Conflit,
  Priorite,
} from "../moteur/moteurClinique";

// ── Couleurs par priorité ────────────────────────────────────────
const PRIORITE_COLORS: Record<Priorite, { bg: string; border: string; text: string; badge: string }> = {
  CRITIQUE: { bg: "#FFF5F5", border: "#FED7D7", text: "#C53030", badge: "#E53E3E" },
  IMPORTANT: { bg: "#FFFBEB", border: "#FCD34D", text: "#92400E", badge: "#D97706" },
  STANDARD: { bg: "#EFF6FF", border: "#BFDBFE", text: "#1E40AF", badge: "#3B82F6" },
  OPTIONNEL: { bg: "#F0FDF4", border: "#BBF7D0", text: "#166534", badge: "#22C55E" },
  PREFERENCE: { bg: "#F5F3FF", border: "#DDD6FE", text: "#5B21B6", badge: "#8B5CF6" },
};

const ELEMENT_ICONS: Record<string, string> = {
  support_voute: "🦶",
  talonnette: "🫙",
  decharge_epine: "🎯",
  decharge_mt1: "⚪",
  decharge_intermt: "〰",
  brc: "━",
  pelote_mt: "⭕",
  barre_morton: "═",
  coin_supi_post: "◤",
  coin_pron_post: "◥",
  coin_supi_ant: "◸",
  coin_pron_ant: "◹",
  compensation_ilmi: "📐",
  topsheet: "🟫",
  base: "🏗",
  voute_dynamique: "〜",
};

// ── Composant principal ─────────────────────────────────────────

export const EtapeValidation: React.FC = () => {
  const consultation = useBioLensStore((s) => s.getCurrentConsultation());
  const patient = useBioLensStore((s) => s.getCurrentPatient());
  const updateCurrentConsultation = useBioLensStore((s) => s.updateCurrentConsultation);
  const nextEtape = useBioLensStore((s) => s.nextEtape);

  // Résolutions de conflits choisies par le podologue
  const [resolutions, setResolutions] = useState<Record<string, number | "custom">>({});
  const [customParams, setCustomParams] = useState<Record<string, Record<string, string>>>({});
  // Éléments refusés par le podologue
  const [elementsRefuses, setElementsRefuses] = useState<Set<string>>(new Set());
  const [moteurLance, setMoteurLance] = useState(false);

  const resultat: ResultatMoteur | null = useMemo(() => {
    if (!consultation || !moteurLance) return null;
    return runMoteurClinique(consultation.bilan, patient);
  }, [consultation, patient, moteurLance]);

  if (!consultation) return null;

  const handleLancerMoteur = () => setMoteurLance(true);

  const handleRelancer = () => {
    setMoteurLance(false);
    setTimeout(() => setMoteurLance(true), 50);
    setResolutions({});
    setCustomParams({});
    setElementsRefuses(new Set());
  };

  const toggleRefus = (key: string) => {
    setElementsRefuses(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleValiderEtPasserConception = () => {
    if (!resultat) return;
    // Sauvegarder les éléments validés dans le store pour Phase 4
    const elementsValides = resultat.elementsFusion.filter(el =>
      !elementsRefuses.has(`${el.elementId}:${el.cote}`)
    );
    updateCurrentConsultation({ notesLibres: JSON.stringify(elementsValides) });
    nextEtape();
  };

  return (
    <div style={{
      background: "#ffffff",
      borderRadius: 16,
      padding: 32,
      boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)",
      border: "1px solid #E2E8F0",
      fontFamily: "'Inter', sans-serif",
    }}>
      <h2 style={{ fontSize: 20, fontWeight: 600, color: "#0F172A", margin: "0 0 4px 0" }}>
        🧠 Validation — Moteur clinique
      </h2>
      <p style={{ fontSize: 13, color: "#64748B", margin: "0 0 24px 0" }}>
        Les 52 règles cliniques analysent le bilan et proposent les éléments à placer.
      </p>

      {!moteurLance ? (
        <LancerMoteurUI bilan={consultation.bilan} onLancer={handleLancerMoteur} />
      ) : resultat ? (
        <ResultatUI
          resultat={resultat}
          resolutions={resolutions}
          customParams={customParams}
          elementsRefuses={elementsRefuses}
          onResoudre={(key, idx) => setResolutions(p => ({ ...p, [key]: idx }))}
          onCustom={(key, params) => {
            setResolutions(p => ({ ...p, [key]: "custom" }));
            setCustomParams(p => ({ ...p, [key]: params }));
          }}
          onToggleRefus={toggleRefus}
          onRelancer={handleRelancer}
          onValider={handleValiderEtPasserConception}
        />
      ) : null}
    </div>
  );
};

// ── Écran de lancement ──────────────────────────────────────────

const LancerMoteurUI: React.FC<{ bilan: any; onLancer: () => void }> = ({ bilan, onLancer }) => {
  const nbPathologies = [
    bilan.fasciitePlantaire !== "non",
    bilan.epineCalcaneenne !== "non",
    bilan.halluxValgus !== "non",
    bilan.metatarsalgie !== "non",
    bilan.morton.cote !== "non",
    bilan.tendiniteAchille !== "non",
  ].filter(Boolean).length;

  const hasType = bilan.typePiedGauche || bilan.typePiedDroit;
  const hasValgusVarus = bilan.valgusGauche > 2 || bilan.valgusDroit > 2 || bilan.varusGauche > 2 || bilan.varusDroit > 2;

  return (
    <div>
      {/* Résumé du bilan */}
      <div style={{
        padding: 20,
        background: "#F8FAFC",
        borderRadius: 12,
        border: "1px solid #E2E8F0",
        marginBottom: 24,
      }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: "#94A3B8", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12 }}>
          Résumé du bilan saisi
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
          <SummaryCard icon="🦶" label="Type de pied" value={hasType ? `G: ${bilan.typePiedGauche || "—"} / D: ${bilan.typePiedDroit || "—"}` : "Non renseigné"} />
          <SummaryCard icon="🔥" label="Pathologies" value={`${nbPathologies} détectée(s)`} />
          <SummaryCard icon="😣" label="Douleurs" value={`${bilan.douleurs.length} zone(s)`} />
          <SummaryCard icon="📐" label="ILMI" value={bilan.ilmiMm !== 0 ? `${bilan.ilmiMm > 0 ? "+" : ""}${bilan.ilmiMm} mm` : "Symétrique"} />
          <SummaryCard icon="↗" label="Valgus/Varus" value={hasValgusVarus ? "Présent" : "Absent"} />
          <SummaryCard icon="🚶" label="Déroulé" value={bilan.attaqueGauche || bilan.attaqueDroit ? "Renseigné" : "Non renseigné"} />
        </div>
      </div>

      <button
        onClick={onLancer}
        style={{
          width: "100%",
          padding: "18px 24px",
          background: "linear-gradient(135deg, #6366F1, #8B5CF6)",
          color: "#ffffff",
          border: "none",
          borderRadius: 12,
          fontSize: 16,
          fontWeight: 700,
          cursor: "pointer",
          fontFamily: "'Inter', sans-serif",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
          boxShadow: "0 4px 20px rgba(99, 102, 241, 0.3)",
          transition: "all 200ms",
        }}
        onMouseEnter={e => (e.currentTarget.style.transform = "translateY(-1px)")}
        onMouseLeave={e => (e.currentTarget.style.transform = "translateY(0)")}
      >
        <span style={{ fontSize: 22 }}>🧠</span>
        Lancer le moteur clinique (52 règles)
      </button>
    </div>
  );
};

const SummaryCard: React.FC<{ icon: string; label: string; value: string }> = ({ icon, label, value }) => (
  <div style={{ padding: "10px 14px", background: "#ffffff", borderRadius: 8, border: "1px solid #E2E8F0" }}>
    <div style={{ fontSize: 10, color: "#94A3B8", fontWeight: 600, textTransform: "uppercase", marginBottom: 4 }}>{icon} {label}</div>
    <div style={{ fontSize: 13, color: "#334155", fontWeight: 600 }}>{value}</div>
  </div>
);

// ── Affichage des résultats ─────────────────────────────────────

interface ResultatUIProps {
  resultat: ResultatMoteur;
  resolutions: Record<string, number | "custom">;
  customParams: Record<string, Record<string, string>>;
  elementsRefuses: Set<string>;
  onResoudre: (key: string, idx: number) => void;
  onCustom: (key: string, params: Record<string, string>) => void;
  onToggleRefus: (key: string) => void;
  onRelancer: () => void;
  onValider: () => void;
}

const ResultatUI: React.FC<ResultatUIProps> = ({
  resultat, resolutions, customParams, elementsRefuses,
  onResoudre, onCustom, onToggleRefus, onRelancer, onValider,
}) => {
  const { reglesDeeclenchees, elementsFusion, conflits, alertes } = resultat;
  const nbConflitsNonResolus = conflits.filter(c => {
    const key = `${c.elementId}:${c.cote}`;
    return resolutions[key] === undefined;
  }).length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>

      {/* ─ Stats ─ */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
        <StatCard value={reglesDeeclenchees.length} label="Règles déclenchées" color="#6366F1" />
        <StatCard value={elementsFusion.length} label="Éléments proposés" color="#22C55E" />
        <StatCard value={conflits.length} label="Conflits détectés" color={conflits.length > 0 ? "#E53E3E" : "#94A3B8"} />
        <StatCard value={alertes.length} label="Alertes" color={alertes.length > 0 ? "#D97706" : "#94A3B8"} />
      </div>

      {/* ─ Alertes ─ */}
      {alertes.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <SectionTitle>⚠ Alertes cliniques</SectionTitle>
          {alertes.map((a, i) => (
            <div key={i} style={{
              padding: "12px 16px",
              background: "#FFFBEB",
              border: "1px solid #FCD34D",
              borderRadius: 8,
              fontSize: 13,
              color: "#92400E",
              fontWeight: 500,
            }}>
              {a}
            </div>
          ))}
        </div>
      )}

      {/* ─ Conflits ─ */}
      {conflits.length > 0 && (
        <div>
          <SectionTitle>⚡ Conflits entre règles ({conflits.length})</SectionTitle>
          <p style={{ fontSize: 12, color: "#64748B", margin: "0 0 12px 0" }}>
            Plusieurs règles proposent des paramètres différents pour le même élément. Tranche toi-même.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {conflits.map(conflit => (
              <ConflitCard
                key={`${conflit.elementId}:${conflit.cote}`}
                conflit={conflit}
                resolution={resolutions[`${conflit.elementId}:${conflit.cote}`]}
                customP={customParams[`${conflit.elementId}:${conflit.cote}`]}
                onResoudre={(idx) => onResoudre(`${conflit.elementId}:${conflit.cote}`, idx)}
                onCustom={(params) => onCustom(`${conflit.elementId}:${conflit.cote}`, params)}
              />
            ))}
          </div>
        </div>
      )}

      {/* ─ Éléments proposés ─ */}
      <div>
        <SectionTitle>✅ Éléments proposés ({elementsFusion.length})</SectionTitle>
        <p style={{ fontSize: 12, color: "#64748B", margin: "0 0 12px 0" }}>
          Clique sur 🗑 pour refuser un élément. Les autres seront validés automatiquement.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {elementsFusion.map(el => {
            const key = `${el.elementId}:${el.cote}`;
            const refuse = elementsRefuses.has(key);
            return (
              <ElementCard
                key={key}
                element={el}
                refuse={refuse}
                onToggleRefus={() => onToggleRefus(key)}
              />
            );
          })}
        </div>
      </div>

      {/* ─ Règles déclenchées (détail collapsible) ─ */}
      <ReglesDetail regles={reglesDeeclenchees} />

      {/* ─ Actions ─ */}
      <div style={{ display: "flex", gap: 12, paddingTop: 8, borderTop: "1px solid #E2E8F0" }}>
        <button onClick={onRelancer} style={secondaryBtn}>
          🔄 Relancer l'analyse
        </button>
        <button
          onClick={onValider}
          disabled={nbConflitsNonResolus > 0}
          style={{
            ...primaryBtn,
            opacity: nbConflitsNonResolus > 0 ? 0.5 : 1,
            cursor: nbConflitsNonResolus > 0 ? "not-allowed" : "pointer",
          }}
          title={nbConflitsNonResolus > 0 ? `Résous les ${nbConflitsNonResolus} conflit(s) d'abord` : ""}
        >
          ✅ Valider et passer à la Conception →
          {nbConflitsNonResolus > 0 && <span style={{ fontSize: 11, opacity: 0.8 }}> ({nbConflitsNonResolus} conflit(s) en attente)</span>}
        </button>
      </div>
    </div>
  );
};

// ── Carte conflit ────────────────────────────────────────────────

const ConflitCard: React.FC<{
  conflit: Conflit;
  resolution?: number | "custom";
  customP?: Record<string, string>;
  onResoudre: (idx: number) => void;
  onCustom: (params: Record<string, string>) => void;
}> = ({ conflit, resolution, customP, onResoudre, onCustom }) => {
  const [showCustom, setShowCustom] = useState(false);
  const [customInput, setCustomInput] = useState<Record<string, string>>({});
  const resolved = resolution !== undefined;

  const moy = useMemo(() => {
    const numKeys = Object.keys(conflit.propositions[0].parametres).filter(k =>
      typeof conflit.propositions[0].parametres[k] === "number"
    );
    const moyParams: Record<string, string> = {};
    for (const k of numKeys) {
      const vals = conflit.propositions.map(p => p.parametres[k] as number);
      moyParams[k] = (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1);
    }
    return moyParams;
  }, [conflit]);

  return (
    <div style={{
      border: `2px solid ${resolved ? "#22C55E" : "#E53E3E"}`,
      borderRadius: 12,
      overflow: "hidden",
    }}>
      {/* Header */}
      <div style={{
        padding: "12px 16px",
        background: resolved ? "#F0FDF4" : "#FFF5F5",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}>
        <div>
          <span style={{ fontSize: 14, fontWeight: 700, color: resolved ? "#166534" : "#C53030" }}>
            {resolved ? "✅" : "⚡"} CONFLIT — {conflit.nom}
          </span>
          <span style={{
            marginLeft: 8, fontSize: 11, padding: "2px 8px",
            background: "#E2E8F0", borderRadius: 4, color: "#475569",
          }}>
            {conflit.cote}
          </span>
        </div>
        {resolved && (
          <span style={{ fontSize: 12, color: "#166534", fontWeight: 600 }}>
            {resolution === "custom" ? "Paramètres personnalisés" : `Résolu : Choix ${(resolution as number) + 1}`}
          </span>
        )}
      </div>

      {/* Propositions */}
      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
        {conflit.propositions.map((prop, i) => {
          const chosen = resolution === i;
          return (
            <div key={i} style={{
              padding: 12,
              background: chosen ? "#F0FDF4" : "#F8FAFC",
              border: `1.5px solid ${chosen ? "#22C55E" : "#E2E8F0"}`,
              borderRadius: 8,
              transition: "all 150ms",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#6366F1" }}>
                  Règle {prop.regle}
                </div>
                <button
                  onClick={() => onResoudre(i)}
                  style={{
                    padding: "4px 12px",
                    background: chosen ? "#22C55E" : "#6366F1",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {chosen ? "✓ Choisi" : `Choisir (${i + 1})`}
                </button>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 6 }}>
                {Object.entries(prop.parametres).map(([k, v]) => (
                  <span key={k} style={{
                    padding: "3px 8px",
                    background: "#EDE9FE",
                    borderRadius: 4,
                    fontSize: 11,
                    color: "#5B21B6",
                    fontWeight: 500,
                  }}>
                    {k}: {String(v)}
                  </span>
                ))}
              </div>
              <div style={{ fontSize: 11, color: "#64748B", fontStyle: "italic" }}>
                {prop.justification}
              </div>
            </div>
          );
        })}

        {/* Choix 3 : Moyenne */}
        {Object.keys(moy).length > 0 && (
          <div style={{
            padding: 12,
            background: resolution === conflit.propositions.length ? "#F0FDF4" : "#FAFAFA",
            border: `1.5px solid ${resolution === conflit.propositions.length ? "#22C55E" : "#CBD5E1"}`,
            borderRadius: 8,
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <span style={{ fontSize: 12, fontWeight: 700, color: "#475569" }}>Moyenne automatique</span>
                <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
                  {Object.entries(moy).map(([k, v]) => (
                    <span key={k} style={{ padding: "2px 6px", background: "#E2E8F0", borderRadius: 4, fontSize: 10, color: "#475569" }}>
                      {k}: {v}
                    </span>
                  ))}
                </div>
              </div>
              <button
                onClick={() => { onResoudre(conflit.propositions.length); }}
                style={{
                  padding: "4px 12px",
                  background: resolution === conflit.propositions.length ? "#22C55E" : "#94A3B8",
                  color: "#fff", border: "none", borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: "pointer",
                }}
              >
                {resolution === conflit.propositions.length ? "✓ Choisi" : "Moyenne"}
              </button>
            </div>
          </div>
        )}

        {/* Choix 4 : Personnalisé */}
        <div style={{ borderTop: "1px solid #E2E8F0", paddingTop: 10 }}>
          <button
            onClick={() => setShowCustom(s => !s)}
            style={{ background: "transparent", border: "none", color: "#6366F1", fontSize: 12, fontWeight: 600, cursor: "pointer", padding: 0 }}
          >
            ✏ {showCustom ? "Masquer" : "Entrer des paramètres personnalisés"}
          </button>
          {showCustom && (
            <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-end" }}>
              {Object.keys(conflit.propositions[0].parametres).map(k => (
                typeof conflit.propositions[0].parametres[k] === "number" && (
                  <div key={k}>
                    <label style={{ fontSize: 10, color: "#64748B", display: "block", marginBottom: 2 }}>{k}</label>
                    <input
                      type="number"
                      value={customInput[k] ?? ""}
                      onChange={e => setCustomInput(p => ({ ...p, [k]: e.target.value }))}
                      style={{ width: 70, padding: "4px 8px", border: "1px solid #E2E8F0", borderRadius: 6, fontSize: 13, fontFamily: "'Inter', sans-serif" }}
                    />
                  </div>
                )
              ))}
              <button
                onClick={() => { onCustom(customInput); setShowCustom(false); }}
                style={{ padding: "5px 14px", background: "#6366F1", color: "#fff", border: "none", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer" }}
              >
                Appliquer
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ── Carte élément ────────────────────────────────────────────────

const ElementCard: React.FC<{
  element: ElementPropose;
  refuse: boolean;
  onToggleRefus: () => void;
}> = ({ element, refuse, onToggleRefus }) => {
  const [expanded, setExpanded] = useState(false);
  const icon = ELEMENT_ICONS[element.elementId] || "🔹";

  return (
    <div style={{
      padding: "10px 14px",
      background: refuse ? "#F8FAFC" : "#ffffff",
      border: `1px solid ${refuse ? "#CBD5E1" : "#E2E8F0"}`,
      borderRadius: 10,
      opacity: refuse ? 0.5 : 1,
      transition: "all 150ms",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ fontSize: 18, minWidth: 24 }}>{icon}</span>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: refuse ? "#94A3B8" : "#334155" }}>
              {element.nom}
            </span>
            <CoteBadge cote={element.cote} />
            <span style={{
              fontSize: 10, padding: "2px 6px",
              background: "#F1F5F9", color: "#64748B",
              borderRadius: 4, fontWeight: 500,
            }}>
              {element.regleSource}
            </span>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
            {Object.entries(element.parametres).map(([k, v]) => (
              <span key={k} style={{
                padding: "1px 6px", background: "#EDE9FE",
                borderRadius: 3, fontSize: 10, color: "#5B21B6",
              }}>
                {k}: {String(v)}
              </span>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button
            onClick={() => setExpanded(s => !s)}
            style={{
              padding: "4px 8px", background: "#F1F5F9",
              border: "none", borderRadius: 6,
              fontSize: 11, color: "#64748B", cursor: "pointer",
            }}
          >
            {expanded ? "▲" : "💡"}
          </button>
          <button
            onClick={onToggleRefus}
            style={{
              padding: "4px 8px",
              background: refuse ? "#F0FDF4" : "#FFF5F5",
              border: `1px solid ${refuse ? "#BBF7D0" : "#FED7D7"}`,
              borderRadius: 6,
              fontSize: 11,
              color: refuse ? "#166534" : "#C53030",
              cursor: "pointer",
            }}
          >
            {refuse ? "✓ Restaurer" : "🗑 Refuser"}
          </button>
        </div>
      </div>
      {expanded && (
        <div style={{
          marginTop: 8, padding: "8px 12px",
          background: "#F8FAFC", borderRadius: 6,
          fontSize: 12, color: "#475569", fontStyle: "italic",
        }}>
          📖 {element.justification}
        </div>
      )}
    </div>
  );
};

// ── Détail des règles déclenchées (collapsible) ──────────────────

const ReglesDetail: React.FC<{ regles: any[] }> = ({ regles }) => {
  const [open, setOpen] = useState(false);

  const parFamille = useMemo(() => {
    const map: Record<string, typeof regles> = {};
    for (const r of regles) {
      if (!map[r.famille]) map[r.famille] = [];
      map[r.famille].push(r);
    }
    return map;
  }, [regles]);

  return (
    <div>
      <button
        onClick={() => setOpen(s => !s)}
        style={{
          display: "flex", alignItems: "center", gap: 8,
          background: "transparent", border: "none",
          color: "#64748B", fontSize: 13, fontWeight: 600,
          cursor: "pointer", padding: 0, fontFamily: "'Inter', sans-serif",
        }}
      >
        {open ? "▼" : "▶"} Détail des {regles.length} règles déclenchées
      </button>
      {open && (
        <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 12 }}>
          {Object.entries(parFamille).map(([famille, rs]) => (
            <div key={famille}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
                {famille}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {rs.map(r => {
                  const col = PRIORITE_COLORS[r.priorite as Priorite];
                  return (
                    <div key={r.id} style={{
                      padding: "6px 12px",
                      background: col.bg,
                      border: `1px solid ${col.border}`,
                      borderRadius: 6,
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      fontSize: 12,
                    }}>
                      <span style={{
                        padding: "1px 6px",
                        background: col.badge,
                        color: "#fff",
                        borderRadius: 4,
                        fontSize: 10,
                        fontWeight: 700,
                      }}>{r.id}</span>
                      <span style={{ color: col.text, fontWeight: 500, flex: 1 }}>{r.nom}</span>
                      <span style={{ color: col.text, fontSize: 10, fontWeight: 600 }}>{r.priorite}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ── Petits composants utilitaires ────────────────────────────────

const StatCard: React.FC<{ value: number; label: string; color: string }> = ({ value, label, color }) => (
  <div style={{
    padding: "14px 16px",
    background: "#ffffff",
    border: "1px solid #E2E8F0",
    borderRadius: 10,
    textAlign: "center",
  }}>
    <div style={{ fontSize: 28, fontWeight: 800, color }}>{value}</div>
    <div style={{ fontSize: 11, color: "#94A3B8", fontWeight: 500, marginTop: 2 }}>{label}</div>
  </div>
);

const CoteBadge: React.FC<{ cote: string }> = ({ cote }) => (
  <span style={{
    padding: "1px 8px",
    background: cote === "gauche" ? "#DBEAFE" : cote === "droit" ? "#FCE7F3" : "#F3E8FF",
    color: cote === "gauche" ? "#1E40AF" : cote === "droit" ? "#9D174D" : "#5B21B6",
    borderRadius: 4,
    fontSize: 10,
    fontWeight: 700,
    textTransform: "uppercase" as const,
  }}>
    {cote === "gauche" ? "G" : cote === "droit" ? "D" : "G+D"}
  </span>
);

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{
    fontSize: 13, fontWeight: 700, color: "#334155",
    marginBottom: 10,
  }}>
    {children}
  </div>
);

const primaryBtn: React.CSSProperties = {
  flex: 1,
  padding: "12px 20px",
  background: "linear-gradient(135deg, #6366F1, #8B5CF6)",
  color: "#ffffff",
  border: "none",
  borderRadius: 10,
  fontSize: 14,
  fontWeight: 700,
  cursor: "pointer",
  fontFamily: "'Inter', sans-serif",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
};

const secondaryBtn: React.CSSProperties = {
  padding: "12px 16px",
  background: "#ffffff",
  color: "#475569",
  border: "1px solid #E2E8F0",
  borderRadius: 10,
  fontSize: 13,
  fontWeight: 500,
  cursor: "pointer",
  fontFamily: "'Inter', sans-serif",
};
