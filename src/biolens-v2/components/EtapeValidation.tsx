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
import { enrichirElementConception } from "../moteur/structuresConception";
import { StructureDiagram } from "./BibliothequeStructures";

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
  const [vue, setVue] = useState<"clinique" | "geometrie" | "fabrication">("clinique");
  const nbConflitsNonResolus = conflits.filter(c => {
    const key = `${c.elementId}:${c.cote}`;
    return resolutions[key] === undefined;
  }).length;
  const nbVraisConflits = conflits.filter(c => c.nature === "conflit").length;
  const nbAjustements = conflits.filter(c => c.nature === "ajustement").length;

  return (
    <div className="blv2-validation-results">

      {/* ─ Stats ─ */}
      <div className="blv2-validation-stats">
        <StatCard value={reglesDeeclenchees.length} label="Règles déclenchées" color="#0F1F3D" />
        <StatCard value={elementsFusion.length} label="Éléments conception" color="#22C55E" />
        <StatCard value={conflits.length} label={nbVraisConflits > 0 ? "Conflits / ajustements" : "Ajustements"} color={nbVraisConflits > 0 ? "#E53E3E" : nbAjustements > 0 ? "#D97706" : "#94A3B8"} />
        <StatCard value={alertes.length} label="Alertes" color={alertes.length > 0 ? "#D97706" : "#94A3B8"} />
      </div>

      <div className="blv2-validation-tabs" role="tablist" aria-label="Lecture moteur clinique">
        <button className={vue === "clinique" ? "is-active" : ""} onClick={() => setVue("clinique")} type="button">Clinique</button>
        <button className={vue === "geometrie" ? "is-active" : ""} onClick={() => setVue("geometrie")} type="button">Géométrie</button>
        <button className={vue === "fabrication" ? "is-active" : ""} onClick={() => setVue("fabrication")} type="button">Fabrication</button>
      </div>

      {vue === "clinique" && (
        <div className="blv2-validation-section">
          {alertes.length > 0 && (
            <div className="blv2-validation-stack">
              <SectionTitle>Alertes cliniques</SectionTitle>
              {alertes.map((a, i) => (
                <div key={i} className="blv2-clinical-alert">
                  {a}
                </div>
              ))}
            </div>
          )}

          <div className="blv2-rule-overview">
            {reglesDeeclenchees.slice(0, 6).map((regle: any) => (
              <article key={regle.id} className="blv2-rule-card">
                <span className="blv2-rule-status">Règle OK</span>
                <strong>{regle.nom}</strong>
                <p>{regle.famille}</p>
                <small>{regle.priorite}</small>
              </article>
            ))}
          </div>

          <ReglesDetail regles={reglesDeeclenchees} />
        </div>
      )}

      {vue === "geometrie" && (
        <div className="blv2-validation-section">
          {conflits.length > 0 && (
            <ArbitragesSection
              conflits={conflits}
              resolutions={resolutions}
              customParams={customParams}
              onResoudre={onResoudre}
              onCustom={onCustom}
            />
          )}

          <ElementsSection
            elementsFusion={elementsFusion}
            elementsRefuses={elementsRefuses}
            onToggleRefus={onToggleRefus}
          />
        </div>
      )}

      {vue === "fabrication" && (
        <div className="blv2-validation-section">
          <div className="blv2-fabrication-hero">
            <div>
              <span>Structures actives</span>
              <h3>Lecture fabrication du moteur clinique</h3>
              <p>
                Chaque module garde sa règle clinique, puis expose la forme et la structure fabricable associée.
              </p>
            </div>
          </div>
          <ActiveStructuresSummary elements={elementsFusion} />
          <ElementsSection
            elementsFusion={elementsFusion}
            elementsRefuses={elementsRefuses}
            onToggleRefus={onToggleRefus}
          />
        </div>
      )}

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

const ActiveStructuresSummary: React.FC<{ elements: ElementPropose[] }> = ({ elements }) => {
  const structures = useMemo(() => {
    const map = new Map<string, { structure: NonNullable<ElementPropose["conception"]>["fabrication"]["structure"]; count: number; usages: string[] }>();
    for (const element of elements) {
      const structure = element.conception?.fabrication.structure;
      if (!structure) continue;
      const current = map.get(structure.id) || { structure, count: 0, usages: [] };
      current.count += 1;
      current.usages.push(`${element.nom} ${element.cote}`);
      map.set(structure.id, current);
    }
    return Array.from(map.values());
  }, [elements]);

  if (!structures.length) return null;

  return (
    <div className="blv2-active-structures">
      {structures.map(({ structure, count, usages }) => (
        <article key={structure.id} className="blv2-active-structure-card">
          <div className="blv2-active-structure-visual">
            <StructureDiagram structure={structure} />
          </div>
          <div>
            <span>{count} module{count > 1 ? "s" : ""} actif{count > 1 ? "s" : ""}</span>
            <strong>{structure.nom}</strong>
            <p>{structure.usage}</p>
            <small>{usages.slice(0, 3).join(" · ")}{usages.length > 3 ? " · ..." : ""}</small>
          </div>
        </article>
      ))}
    </div>
  );
};

const ElementsSection: React.FC<{
  elementsFusion: ElementPropose[];
  elementsRefuses: Set<string>;
  onToggleRefus: (key: string) => void;
}> = ({ elementsFusion, elementsRefuses, onToggleRefus }) => (
  <div>
    <SectionTitle>Éléments de conception proposés ({elementsFusion.length})</SectionTitle>
    <p className="blv2-validation-note">
      Chaque proposition garde la règle clinique d'origine et ajoute une structure fabricable prudente.
    </p>
    <div className="blv2-validation-stack">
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
);

const ArbitragesSection: React.FC<{
  conflits: Conflit[];
  resolutions: Record<string, number | "custom">;
  customParams: Record<string, Record<string, string>>;
  onResoudre: (key: string, idx: number) => void;
  onCustom: (key: string, params: Record<string, string>) => void;
}> = ({ conflits, resolutions, customParams, onResoudre, onCustom }) => (
  <div>
    <SectionTitle>Arbitrages moteur ({conflits.length})</SectionTitle>
    <p className="blv2-validation-note">
      Les valeurs proches sont des paramètres à arbitrer. Le terme conflit est réservé aux directions opposées.
    </p>
    <div className="blv2-validation-stack is-loose">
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
);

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
  const accent = conflit.nature === "conflit" ? "#E53E3E" : "#D97706";
  const softBg = conflit.nature === "conflit" ? "#FFF5F5" : "#FFFBEB";
  const resolvedBg = "#F0FDF4";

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
      border: `2px solid ${resolved ? "#22C55E" : accent}`,
      borderRadius: 12,
      overflow: "hidden",
    }}>
      {/* Header */}
      <div style={{
        padding: "12px 16px",
        background: resolved ? resolvedBg : softBg,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}>
        <div>
          <span style={{ fontSize: 14, fontWeight: 700, color: resolved ? "#166534" : accent }}>
            {resolved ? "✅" : conflit.nature === "conflit" ? "⚡" : "🛠"} {conflit.libelle.toUpperCase()} — {conflit.nom}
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
          const propositionConception = enrichirElementConception({
            elementId: conflit.elementId,
            nom: conflit.nom,
            cote: conflit.cote,
            parametres: prop.parametres,
            justification: prop.justification,
            regleSource: prop.regle,
          }).conception;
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
              <div style={{
                marginTop: 8,
                padding: "7px 10px",
                background: "#FFFFFF",
                border: "1px solid #E2E8F0",
                borderRadius: 6,
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
                alignItems: "center",
              }}>
                <span style={{ fontSize: 10, color: "#94A3B8", fontWeight: 800, textTransform: "uppercase" }}>Fabrication</span>
                <span style={{ fontSize: 11, color: "#334155", fontWeight: 700 }}>{propositionConception.fabrication.structure.nom}</span>
                <span style={{ fontSize: 10, color: "#64748B" }}>{formatModeFabrication(propositionConception.fabrication.mode)}</span>
                <span style={{ fontSize: 10, color: "#64748B" }}>coque {propositionConception.fabrication.coquePeripherique ? "oui" : "non"}</span>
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
          {element.conception && (
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              flexWrap: "wrap",
              marginTop: 6,
            }}>
              <span style={{
                padding: "2px 7px",
                background: "#EAF2F5",
                color: "#244B5D",
                borderRadius: 5,
                fontSize: 10,
                fontWeight: 800,
              }}>
                {element.conception.fabrication.structure.nom}
              </span>
              <span style={{ fontSize: 10, color: "#64748B" }}>
                {formatModeFabrication(element.conception.fabrication.mode)}
              </span>
              <span style={{ fontSize: 10, color: "#64748B" }}>
                rigidité {element.conception.fabrication.rigidite}
              </span>
            </div>
          )}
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
        <ElementConceptionDetail element={element} />
      )}
    </div>
  );
};

const ElementConceptionDetail: React.FC<{ element: ElementPropose }> = ({ element }) => {
  const conception = element.conception;

  if (!conception) {
    return (
      <div style={{
        marginTop: 8, padding: "8px 12px",
        background: "#F8FAFC", borderRadius: 6,
        fontSize: 12, color: "#475569", fontStyle: "italic",
      }}>
        📖 {element.justification}
      </div>
    );
  }

  return (
    <div style={{
      marginTop: 10,
      display: "grid",
      gridTemplateColumns: "1.1fr repeat(3, 1fr)",
      gap: 10,
    }}>
      <div className="blv2-element-structure-preview">
        <StructureDiagram structure={conception.fabrication.structure} />
        <strong>{conception.fabrication.structure.nom}</strong>
        <span>{conception.fabrication.structure.zone}</span>
      </div>
      <ConceptionColumn
        title="Clinique"
        rows={[
          ["Règle", conception.clinique.regle],
          ["Objectif", conception.clinique.objectif],
          ["Justification", element.justification],
        ]}
      />
      <ConceptionColumn
        title="Géométrie"
        rows={[
          ["Élément", conception.geometrie.element],
          ["Zone", conception.geometrie.zone],
          ["Transition", conception.geometrie.transition],
          ...Object.entries(conception.geometrie.parametres).map(([k, v]) => [k, String(v)] as [string, string]),
        ]}
      />
      <ConceptionColumn
        title="Fabrication"
        rows={[
          ["Structure", conception.fabrication.structure.nom],
          ["Usage", conception.fabrication.structure.usage],
          ["Mode", formatModeFabrication(conception.fabrication.mode)],
          ["Rigidité", conception.fabrication.rigidite],
          ["Centre", conception.fabrication.centre],
          ["Périphérie", conception.fabrication.peripherie],
          ["Coque", conception.fabrication.coquePeripherique ? "oui" : "non"],
          ["Impression 3D", conception.fabrication.structure.impression3d],
          ["Fraisage", conception.fabrication.structure.fraisage],
        ]}
      />
    </div>
  );
};

const ConceptionColumn: React.FC<{ title: string; rows: [string, string][] }> = ({ title, rows }) => (
  <div style={{
    padding: 12,
    background: "#F8FAFC",
    border: "1px solid #E2E8F0",
    borderRadius: 8,
  }}>
    <div style={{ fontSize: 11, fontWeight: 800, color: "#334155", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
      {title}
    </div>
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {rows.map(([label, value]) => (
        <div key={`${label}:${value}`} style={{ fontSize: 11, lineHeight: 1.45 }}>
          <span style={{ color: "#94A3B8", fontWeight: 700 }}>{label} : </span>
          <span style={{ color: "#475569", fontWeight: 500 }}>{value}</span>
        </div>
      ))}
    </div>
  </div>
);

function formatModeFabrication(mode: string): string {
  if (mode === "impression_3d") return "impression 3D";
  if (mode === "fraisage") return "fraisage";
  return "impression 3D + fraisage";
}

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
