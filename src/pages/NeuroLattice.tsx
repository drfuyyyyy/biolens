// ════════════════════════════════════════════════════════════════
// NEUROLATTICE — Orchestrateur principal
// v12 : Studio fusionné (Configurateur + Confection + Export en 1 écran)
// ════════════════════════════════════════════════════════════════

import React, { useState, useRef } from "react";
import { TOKENS, SPACING, RADIUS, FONT } from "../theme/tokens";
import { Tab } from "../components/shared/UI";

import { NLConfig, ConfectionParams, BilanClinique } from "../lib/types";
import { defaultConfig, defaultBilan } from "../lib/clinical/bilan";
import { defaultConfection } from "../lib/clinical/confection";
import { genPatientId } from "../lib/clinical/patient";

import { Dashboard } from "../components/tabs/Dashboard";
import { BilanTab } from "../components/tabs/BilanTab";
import { StudioTab } from "../components/tabs/StudioTab";
import { PhotoAITab } from "../components/tabs/PhotoAITab";

type TabId = "concept" | "photoai" | "bilan" | "studio";

export default function NeuroLattice() {
  const [tab, setTab] = useState<TabId>("concept");
  const [patient, setPatient] = useState({
    nom: "", prenom: "", dateNaissance: "",
    pointure: 43, poids: 70,
  });
  const [config, setConfig] = useState<NLConfig>(defaultConfig());
  const [configD, setConfigD] = useState<NLConfig>(defaultConfig());
  const [bilan, setBilan] = useState<BilanClinique>(defaultBilan());
  const [confG, setConfG] = useState<ConfectionParams>(defaultConfection());
  const [confD, setConfD] = useState<ConfectionParams>(defaultConfection());
  const [activeTemplate, setActiveTemplate] = useState<string | null>(null);
  const patientIdRef = useRef<string>(genPatientId());

  return (
    <div style={{
      minHeight: "100vh",
      background: TOKENS.bg,
      color: TOKENS.text,
      fontFamily: FONT.mono,
    }}>
      <div style={{ maxWidth: 1400, margin: "0 auto", padding: SPACING.xl }}>

        <nav style={{
          display: "flex",
          gap: SPACING.sm,
          flexWrap: "wrap" as const,
          marginBottom: SPACING.xl,
          padding: SPACING.md,
          borderRadius: RADIUS.lg,
          background: TOKENS.card,
          border: `1px solid ${TOKENS.border}`,
          position: "sticky" as const,
          top: 0,
          zIndex: 20,
        }}>
          <Tab id="concept" label="Accueil" icon="◈" active={tab === "concept"} onClick={() => setTab("concept")} />
          <Tab id="photoai" label="Photo IA" icon="📷" active={tab === "photoai"} onClick={() => setTab("photoai")} />
          <Tab id="bilan" label="Bilan" icon="🩺" active={tab === "bilan"} onClick={() => setTab("bilan")} />
          <Tab id="studio" label="Studio 3D" icon="🎨" active={tab === "studio"} onClick={() => setTab("studio")} />
        </nav>

        {tab === "concept" && (
          <Dashboard
            patient={patient} setPatient={setPatient}
            config={config} setConfig={setConfig}
            configD={configD} setConfigD={setConfigD}
            bilan={bilan} setBilan={setBilan}
            confG={confG} setConfG={setConfG}
            confD={confD} setConfD={setConfD}
            activeTemplate={activeTemplate} setActiveTemplate={setActiveTemplate}
            patientIdRef={patientIdRef}
            setTab={(t) => setTab(t as TabId)}
          />
        )}

        {tab === "photoai" && (
          <PhotoAITab
            bilan={bilan} setBilan={setBilan}
            config={config} setConfig={setConfig}
            configD={configD} setConfigD={setConfigD}
            confG={confG} setConfG={setConfG}
            confD={confD} setConfD={setConfD}
          />
        )}

        {tab === "bilan" && (
          <BilanTab
            bilan={bilan} setBilan={setBilan}
            config={config} setConfig={setConfig}
            configD={configD} setConfigD={setConfigD}
            setTab={(t) => setTab(t as TabId)}
          />
        )}

        {tab === "studio" && (
          <StudioTab
            config={config} setConfig={setConfig}
            configD={configD} setConfigD={setConfigD}
            confG={confG} setConfG={setConfG}
            confD={confD} setConfD={setConfD}
            patient={patient}
            bilan={bilan}
          />
        )}
      </div>
    </div>
  );
}
