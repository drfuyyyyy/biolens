// ════════════════════════════════════════════════════════════════
// NEUROLATTICE — Orchestrateur principal
//
// Avant: 4 186 lignes monolithiques
// Après: ~200 lignes — toute la logique est dans /lib et /components
//
// Cette page gère uniquement :
//   1. L'état global (patient, config, bilan, confection)
//   2. La navigation entre onglets
//   3. Le dispatch vers le bon composant tab
// ════════════════════════════════════════════════════════════════

import React, { useState, useRef } from "react";
import { TOKENS, SPACING, RADIUS, FONT } from "../theme/tokens";
import { Tab } from "../components/shared/UI";

// Types
import { NLConfig, ConfectionParams, BilanClinique } from "../lib/types";

// Logique métier
import { defaultConfig, defaultBilan } from "../lib/clinical/bilan";
import { defaultConfection } from "../lib/clinical/confection";
import { genPatientId } from "../lib/clinical/patient";

// Tabs
import { Dashboard } from "../components/tabs/Dashboard";
import { BilanTab } from "../components/tabs/BilanTab";
import { ConfectionTab } from "../components/tabs/ConfectionTab";
import { ConfigurateurTab } from "../components/tabs/ConfigurateurTab";
import { PhotoAITab } from "../components/tabs/PhotoAITab";
import { ExportTab } from "../components/tabs/ExportTab";

type TabId = "concept" | "photoai" | "bilan" | "confection" | "configurateur" | "export";

export default function NeuroLattice() {
  // ── État global ─────────────────────────────────────────────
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
      <div style={{
        maxWidth: 1400,
        margin: "0 auto",
        padding: SPACING.xl,
      }}>
        {/* Navigation */}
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
          zIndex: 10,
        }}>
          <Tab id="concept"       label="Accueil"       icon="◈" active={tab === "concept"}       onClick={() => setTab("concept")} />
          <Tab id="photoai"       label="Photo IA"      icon="📷" active={tab === "photoai"}       onClick={() => setTab("photoai")} />
          <Tab id="bilan"         label="Bilan"         icon="🩺" active={tab === "bilan"}         onClick={() => setTab("bilan")} />
          <Tab id="confection"    label="Confection"    icon="⚕" active={tab === "confection"}    onClick={() => setTab("confection")} />
          <Tab id="configurateur" label="Configurateur" icon="⚙" active={tab === "configurateur"} onClick={() => setTab("configurateur")} />
          <Tab id="export"        label="Export STL"    icon="↓" active={tab === "export"}        onClick={() => setTab("export")} />
        </nav>

        {/* Dispatch */}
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

        {tab === "confection" && (
          <ConfectionTab
            confG={confG} setConfG={setConfG}
            confD={confD} setConfD={setConfD}
          />
        )}

        {tab === "configurateur" && (
          <ConfigurateurTab
            config={config} setConfig={setConfig}
            configD={configD} setConfigD={setConfigD}
          />
        )}

        {tab === "export" && (
          <ExportTab
            config={config} configD={configD}
            confG={confG} confD={confD}
            patient={patient}
          />
        )}
      </div>
    </div>
  );
}
