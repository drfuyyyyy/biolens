// ════════════════════════════════════════════════════════════════
// PHOTO AI — Analyse photo podologique via Claude Vision
// Proxy FastAPI local pour éviter les problèmes CORS
// ════════════════════════════════════════════════════════════════

import React, { useState } from "react";
import { TOKENS, SPACING, RADIUS, FONT } from "../../theme/tokens";
import { Card, Button } from "../shared/UI";
import { BilanClinique, ConfectionParams, NLConfig, NLZone } from "../../lib/types";
import { bilanToConfig } from "../../lib/clinical/bilan";

interface PhotoAITabProps {
  bilan: BilanClinique;
  setBilan: (b: BilanClinique) => void;
  config: NLConfig;
  setConfig: (c: NLConfig) => void;
  configD: NLConfig;
  setConfigD: (c: NLConfig) => void;
  confG: ConfectionParams;
  setConfG: (c: ConfectionParams) => void;
  confD: ConfectionParams;
  setConfD: (c: ConfectionParams) => void;
}

interface AnalysisState {
  loading: boolean;
  imageB64: string | null;
  imageType: string;
  result: string | null;
  error: string | null;
  applied: boolean;
}

export const PhotoAITab: React.FC<PhotoAITabProps> = (props) => {
  const [state, setState] = useState<AnalysisState>({
    loading: false, imageB64: null, imageType: "image/jpeg",
    result: null, error: null, applied: false,
  });

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const b64 = (e.target?.result as string).split(",")[1];
      setState(s => ({ ...s, imageB64: b64, imageType: file.type, result: null, applied: false, error: null }));
    };
    reader.readAsDataURL(file);
  };

  const analyse = async () => {
    if (!state.imageB64) return;
    setState(s => ({ ...s, loading: true, error: null, result: null }));
    try {
      const prompt = `Tu es un podologue expert. Analyse cette image podologique (empreinte, scan, baropodométrie, photo clinique, ou semelle usée).

Retourne UNIQUEMENT un JSON valide avec cette structure:
{
  "analyse": { "type_image": "empreinte|scan|baropodometrie|photo_clinique|semelle_usee", "description": "...", "confiance": 0.85 },
  "bilan": {
    "valgus_g": 0, "valgus_d": 0, "varus_g": 0, "varus_d": 0,
    "pied_plat_g": 0, "pied_plat_d": 0, "pied_creux_g": false, "pied_creux_d": false,
    "effondrement_plantaire": false, "fascite_g": false, "fascite_d": false,
    "epine_g": false, "epine_d": false, "morton": false, "morton_espace": 3,
    "metatarsalgie": false, "hallux_valgus_g": false, "hallux_valgus_d": false,
    "ilmi_mm": 0, "ilmi_cote": "aucun"
  },
  "zones_neurolattice": {
    "talon": { "structure": "gyroide", "densite": 28, "hauteur": 2, "correction": "neutre" },
    "arriere": { "structure": "gyroide", "densite": 22, "hauteur": 1, "correction": "neutre" },
    "voute": { "structure": "voronoi", "densite": 30, "hauteur": 5, "correction": "neutre" },
    "medio": { "structure": "voronoi", "densite": 18, "hauteur": 1, "correction": "neutre" },
    "avant": { "structure": "hexagonale", "densite": 12, "hauteur": 1, "correction": "neutre" },
    "orteils": { "structure": "micro_gyroide", "densite": 9, "hauteur": 0, "correction": "neutre" }
  },
  "recommandations": ["..."],
  "materiau_recommande": "tpu95a"
}`;

      const resp = await fetch("http://localhost:8000/api/claude-vision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-opus-4-6",
          max_tokens: 2000,
          messages: [{
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: state.imageType, data: state.imageB64 } },
              { type: "text", text: prompt },
            ],
          }],
        }),
      });

      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      const text = data.content?.[0]?.text || "";
      if (!text.match(/\{[\s\S]*\}/)) throw new Error("Réponse JSON invalide");
      setState(s => ({ ...s, loading: false, result: text }));
    } catch (e: any) {
      setState(s => ({ ...s, loading: false, error: e.message || "Erreur analyse" }));
    }
  };

  const apply = () => {
    if (!state.result) return;
    try {
      const m = state.result.match(/\{[\s\S]*\}/);
      if (!m) return;
      const parsed = JSON.parse(m[0]);

      if (parsed.bilan) {
        const newBilan: BilanClinique = { ...props.bilan, ...parsed.bilan };
        props.setBilan(newBilan);
        props.setConfig(bilanToConfig(newBilan, props.config, "gauche"));
        props.setConfigD(bilanToConfig(newBilan, props.configD, "droit"));
      }

      if (parsed.zones_neurolattice) {
        const zn = parsed.zones_neurolattice;
        const newZones: Record<string, NLZone> = { ...props.config.zones };
        Object.entries(zn).forEach(([id, z]: [string, any]) => {
          if (newZones[id]) {
            newZones[id] = { ...newZones[id], ...z };
          }
        });
        props.setConfig({ ...props.config, zones: newZones });
        props.setConfigD({ ...props.configD, zones: JSON.parse(JSON.stringify(newZones)) });
      }

      if (parsed.materiau_recommande) {
        props.setConfG({ ...props.confG, materiau: parsed.materiau_recommande });
        props.setConfD({ ...props.confD, materiau: parsed.materiau_recommande });
      }

      setState(s => ({ ...s, applied: true }));
    } catch (e) {
      setState(s => ({ ...s, error: "Erreur application" }));
    }
  };

  const parsed = (() => {
    if (!state.result) return null;
    try {
      const m = state.result.match(/\{[\s\S]*\}/);
      return m ? JSON.parse(m[0]) : null;
    } catch { return null; }
  })();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: SPACING.lg }}>
      <div style={{
        padding: "18px 22px", borderRadius: RADIUS.lg,
        background: "linear-gradient(135deg,#0a0a1e 0%,#0d1f3c 100%)",
        border: `2px solid ${TOKENS.accent}30`,
      }}>
        <div style={{ fontSize: FONT.size.lg, fontWeight: 700, color: TOKENS.white, marginBottom: 6, fontFamily: FONT.mono }}>
          📷 Analyse photo IA — BioLens Vision
        </div>
        <div style={{ fontSize: FONT.size.sm, color: TOKENS.muted, lineHeight: 1.7 }}>
          Importe une image podologique. L'IA l'analyse et propose une configuration NeuroLattice complète.
        </div>
      </div>

      {/* Upload */}
      <div
        onClick={() => document.getElementById("photo-input")?.click()}
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
        style={{
          border: `2px dashed ${state.imageB64 ? TOKENS.accent : TOKENS.border}`,
          borderRadius: RADIUS.xl, padding: 32, textAlign: "center" as const,
          background: state.imageB64 ? TOKENS.accent + "08" : "transparent",
          cursor: "pointer", transition: "all 0.2s",
        }}>
        <input id="photo-input" type="file" accept="image/*" style={{ display: "none" }}
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
        {state.imageB64 ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
            <img src={`data:${state.imageType};base64,${state.imageB64}`} style={{ maxHeight: 200, borderRadius: RADIUS.md }} />
            <div style={{ fontSize: FONT.size.sm, color: TOKENS.accent, fontFamily: FONT.mono }}>
              ✓ Image chargée
            </div>
          </div>
        ) : (
          <>
            <div style={{ fontSize: 40 }}>📷</div>
            <div style={{ fontSize: FONT.size.md, fontWeight: 700, color: TOKENS.white, fontFamily: FONT.mono, marginTop: 8 }}>
              Glisser-déposer ou cliquer
            </div>
          </>
        )}
      </div>

      {state.imageB64 && !state.loading && (
        <Button variant="primary" size="lg" onClick={analyse}>
          🔍 Analyser avec Claude Vision
        </Button>
      )}

      {state.loading && (
        <Card>
          <div style={{ textAlign: "center" as const, color: TOKENS.accent, fontFamily: FONT.mono }}>
            ⟳ Analyse en cours...
          </div>
        </Card>
      )}

      {state.error && (
        <Card style={{ background: TOKENS.red + "15", border: `1px solid ${TOKENS.red}40` }}>
          <div style={{ fontSize: FONT.size.sm, color: TOKENS.red, fontFamily: FONT.mono }}>❌ {state.error}</div>
          <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, marginTop: 4 }}>
            Vérifier que le backend FastAPI tourne sur localhost:8000
          </div>
        </Card>
      )}

      {parsed && (
        <>
          <Card>
            <div style={{ fontSize: FONT.size.sm, fontWeight: 700, color: TOKENS.green, fontFamily: FONT.mono, marginBottom: 8 }}>
              ✓ Analyse terminée
            </div>
            <div style={{ fontSize: FONT.size.sm, color: TOKENS.text, marginBottom: 4 }}>
              {parsed.analyse?.description}
            </div>
            <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted }}>
              Type: {parsed.analyse?.type_image} · Confiance: {Math.round((parsed.analyse?.confiance || 0) * 100)}%
            </div>
          </Card>

          {parsed.recommandations?.length > 0 && (
            <Card>
              <div style={{ fontSize: FONT.size.sm, fontWeight: 700, color: TOKENS.orange, fontFamily: FONT.mono, marginBottom: 8 }}>
                💡 Recommandations
              </div>
              {parsed.recommandations.map((r: string, i: number) => (
                <div key={i} style={{
                  fontSize: FONT.size.xs, color: TOKENS.text, padding: "4px 10px", marginBottom: 4,
                  borderRadius: RADIUS.sm, background: TOKENS.orange + "0a", borderLeft: `2px solid ${TOKENS.orange}`,
                }}>{r}</div>
              ))}
            </Card>
          )}

          <Button variant={state.applied ? "ghost" : "success"} size="lg" onClick={apply} disabled={state.applied}>
            {state.applied ? "✓ Configuration appliquée" : "⚡ Appliquer à NeuroLattice"}
          </Button>
        </>
      )}
    </div>
  );
};
