// ════════════════════════════════════════════════════════════════
// PHOTO AI — Version robuste avec logs + gestion erreurs complète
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
  imageName: string;
  result: string | null;
  error: string | null;
  applied: boolean;
  logs: string[];
}

const API_URL = "http://localhost:8000/api/claude-vision";

export const PhotoAITab: React.FC<PhotoAITabProps> = (props) => {
  const [state, setState] = useState<AnalysisState>({
    loading: false, imageB64: null, imageType: "image/jpeg", imageName: "",
    result: null, error: null, applied: false, logs: [],
  });

  const log = (msg: string) => {
    console.log(`[PhotoAI] ${msg}`);
    setState(s => ({ ...s, logs: [...s.logs, `${new Date().toLocaleTimeString()} - ${msg}`] }));
  };

  const handleFile = (file: File) => {
    log(`Fichier: ${file.name} (${(file.size / 1024).toFixed(1)} KB, type: "${file.type}")`);
    
    // Détecter l'extension si le type MIME est vide ou incorrect
    const ext = file.name.toLowerCase().split('.').pop() || '';
    const imageExtensions = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'heic', 'heif'];
    const isImageByExt = imageExtensions.includes(ext);
    const isImageByType = file.type.startsWith("image/");
    
    if (!isImageByType && !isImageByExt) {
      setState(s => ({ ...s, error: `Le fichier doit être une image (JPG, PNG, WebP). Reçu: ${file.type || 'type inconnu'}` }));
      return;
    }
    
    // Déterminer le type MIME à utiliser
    let mimeType = file.type;
    if (!mimeType || !mimeType.startsWith("image/")) {
      const extMap: Record<string, string> = {
        jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
        webp: "image/webp", gif: "image/gif", bmp: "image/bmp",
      };
      mimeType = extMap[ext] || "image/jpeg";
      log(`Type MIME déduit depuis extension: ${mimeType}`);
    }
    
    if (file.size > 10 * 1024 * 1024) {
      setState(s => ({ ...s, error: "Image trop grande (max 10 MB)" }));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setState(s => ({ ...s, error: "Erreur de lecture" }));
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      if (!dataUrl) return;
      const b64 = dataUrl.split(",")[1];
      log(`Image chargée: ${b64.length} caractères base64`);
      setState(s => ({
        ...s, imageB64: b64, imageType: mimeType, imageName: file.name,
        result: null, applied: false, error: null,
      }));
    };
    reader.readAsDataURL(file);
  };

  const analyse = async () => {
    if (!state.imageB64) return;
    log("Démarrage analyse...");
    setState(s => ({ ...s, loading: true, error: null, result: null, logs: [] }));

    try {
      log(`Appel ${API_URL}`);
      const prompt = `Tu es un podologue expert. Analyse cette image podologique.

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

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);

      const resp = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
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

      clearTimeout(timeoutId);
      log(`Statut HTTP: ${resp.status}`);

      if (!resp.ok) {
        const errText = await resp.text();
        throw new Error(`HTTP ${resp.status}: ${errText.slice(0, 150)}`);
      }

      const data = await resp.json();
      const text = data.content?.[0]?.text || "";
      if (!text) throw new Error("Réponse vide");
      if (!text.match(/\{[\s\S]*\}/)) throw new Error("Pas de JSON dans la réponse");

      log("Analyse terminée");
      setState(s => ({ ...s, loading: false, result: text }));
    } catch (e: any) {
      let errorMsg = "Erreur inconnue";
      if (e.name === "AbortError") errorMsg = "Délai dépassé (60s)";
      else if (e.message?.includes("Failed to fetch")) errorMsg = "Backend inaccessible sur localhost:8000";
      else if (e.message?.includes("HTTP 404")) errorMsg = "Route /api/claude-vision introuvable dans main.py";
      else if (e.message?.includes("HTTP 500")) errorMsg = "Erreur serveur - vérifier ANTHROPIC_API_KEY";
      else errorMsg = e.message || "Erreur inconnue";
      log(`Erreur: ${errorMsg}`);
      setState(s => ({ ...s, loading: false, error: errorMsg }));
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
          if (newZones[id]) newZones[id] = { ...newZones[id], ...z };
        });
        props.setConfig({ ...props.config, zones: newZones });
        props.setConfigD({ ...props.configD, zones: JSON.parse(JSON.stringify(newZones)) });
      }
      if (parsed.materiau_recommande) {
        props.setConfG({ ...props.confG, materiau: parsed.materiau_recommande });
        props.setConfD({ ...props.confD, materiau: parsed.materiau_recommande });
      }
      setState(s => ({ ...s, applied: true }));
    } catch (e: any) {
      setState(s => ({ ...s, error: "Erreur application: " + e.message }));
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
          📷 Analyse photo IA
        </div>
        <div style={{ fontSize: FONT.size.sm, color: TOKENS.muted, lineHeight: 1.7 }}>
          Importe une image podologique. L'IA propose une configuration complète.<br/>
          <span style={{ color: TOKENS.orange, fontSize: FONT.size.xs }}>
            ⚠ Nécessite le backend FastAPI actif sur localhost:8000 avec /api/claude-vision
          </span>
        </div>
      </div>

      <div
        onClick={() => document.getElementById("photo-input")?.click()}
        onDragOver={e => { e.preventDefault(); e.stopPropagation(); }}
        onDrop={e => { e.preventDefault(); e.stopPropagation(); const f = e.dataTransfer.files?.[0]; if (f) handleFile(f); }}
        style={{
          border: `2px dashed ${state.imageB64 ? TOKENS.accent : TOKENS.border}`,
          borderRadius: RADIUS.xl, padding: 32, textAlign: "center" as const,
          background: state.imageB64 ? TOKENS.accent + "08" : "transparent",
          cursor: "pointer",
        }}>
        <input id="photo-input" type="file" accept="image/*" style={{ display: "none" }}
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }} />
        {state.imageB64 ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
            <img src={`data:${state.imageType};base64,${state.imageB64}`}
              style={{ maxHeight: 200, maxWidth: "100%", borderRadius: RADIUS.md, objectFit: "contain" as const }}
              alt="Aperçu" />
            <div style={{ fontSize: FONT.size.sm, color: TOKENS.accent, fontFamily: FONT.mono }}>
              ✓ {state.imageName}
            </div>
            <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted }}>Cliquer pour changer</div>
          </div>
        ) : (
          <>
            <div style={{ fontSize: 40 }}>📷</div>
            <div style={{ fontSize: FONT.size.md, fontWeight: 700, color: TOKENS.white, fontFamily: FONT.mono, marginTop: 8 }}>
              Glisser-déposer une image
            </div>
            <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, marginTop: 4 }}>
              JPG, PNG, WebP · Max 10 MB
            </div>
          </>
        )}
      </div>

      {state.imageB64 && !state.loading && !parsed && (
        <Button variant="primary" size="lg" onClick={analyse}>
          🔍 Analyser avec Claude Vision
        </Button>
      )}

      {state.loading && (
        <Card>
          <div style={{ textAlign: "center" as const, padding: SPACING.lg }}>
            <div style={{ fontSize: FONT.size.md, color: TOKENS.accent, fontFamily: FONT.mono, marginBottom: 8 }}>
              ⟳ Analyse... (10-30 secondes)
            </div>
          </div>
        </Card>
      )}

      {state.error && (
        <Card style={{ background: TOKENS.red + "15", border: `1px solid ${TOKENS.red}40` }}>
          <div style={{ fontSize: FONT.size.sm, color: TOKENS.red, fontFamily: FONT.mono, fontWeight: 700, marginBottom: 8 }}>
            ❌ {state.error}
          </div>
          <div style={{ fontSize: FONT.size.xs, color: TOKENS.muted, lineHeight: 1.7 }}>
            <strong>Solutions :</strong><br/>
            1. Backend démarré : <code style={{ background: TOKENS.card, padding: "2px 6px" }}>python main.py</code><br/>
            2. Route <code>/api/claude-vision</code> dans main.py<br/>
            3. Variable ANTHROPIC_API_KEY définie<br/>
            4. Console navigateur F12 pour détails
          </div>
        </Card>
      )}

      {state.logs.length > 0 && (
        <Card>
          <div style={{ fontSize: FONT.size.xs, fontWeight: 700, color: TOKENS.muted, fontFamily: FONT.mono, marginBottom: 8 }}>
            📋 Journal
          </div>
          <div style={{ maxHeight: 150, overflowY: "auto" as const, fontFamily: FONT.mono, fontSize: 10 }}>
            {state.logs.map((l, i) => (
              <div key={i} style={{ padding: "2px 6px", color: TOKENS.text }}>{l}</div>
            ))}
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
