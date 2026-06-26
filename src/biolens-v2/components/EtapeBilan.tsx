// ================================================================
// ETAPE 2 -- Bilan Clinique (Phase 3 : avec analyse IA)
// 3 modes : Photo / Brouillon / Formulaire structure
// + bouton Analyser -> remplit le formulaire automatiquement
// ================================================================
import React, { useState, useRef, useEffect } from "react";
import { useBioLensStore } from "../store/bioLensStore";
import {
  TypePied, Cote, ZoneDouleur, MomentDouleur, AttaqueMarche,
  AppuiMarche, Propulsion, Douleur, Bilan,
} from "../types";
type ModeBilan = "photo" | "brouillon" | "formulaire";

const SYSTEM_PROMPT_EXTRACTION = `Tu es un assistant d'aide a la podologie. On te donne des notes brutes d'un podologue (brouillon ecrit vite, photo de feuille de bilan, ou les deux).
Tu dois extraire les informations cliniques et retourner UNIQUEMENT un JSON valide (sans backticks, sans commentaires, sans texte avant ou apres).
Structure JSON attendue :
{
  "typePiedGauche": null,
  "typePiedDroit": null,
  "valgusGauche": 0,
  "valgusDroit": 0,
  "varusGauche": 0,
  "varusDroit": 0,
  "ilmiMm": 0,
  "fasciitePlantaire": "non",
  "epineCalcaneenne": "non",
  "halluxValgus": "non",
  "metatarsalgie": "non",
  "mortonCote": "non",
  "mortonEspace": null,
  "tendiniteAchille": "non",
  "chirurgiePied": false,
  "chirurgiePiedDetail": "",
  "attaqueGauche": null,
  "attaqueDroit": null,
  "appuiGauche": null,
  "appuiDroit": null,
  "douleurs": [],
  "autrePathologie": "",
  "hypotheses": "",
  "confiance": "moyenne",
  "notes_interpretation": ""
}
Regles :
- Si une information est absente ou ambigue, garde la valeur par defaut
- D ou droit = droit, G ou gauche = gauche
- bilat ou bilateral = bilateral
- valgus 5 -> valgusDroit ou valgusGauche = 5 selon le contexte
- Intensite douleur EVA : si pas precisee, mettre 5
- confiance = haute si les infos sont claires, moyenne si partiellement lisibles, faible si tres peu d infos`;

async function analyserBilanIA(brouillon: string, photoBase64: string | null): Promise<any> {
  const content: any[] = [];
  if (photoBase64) {
    content.push({
      type: "image",
      source: {
        type: "base64",
        media_type: "image/jpeg",
        data: photoBase64.replace(/^data:image\/(jpeg|png|gif|webp);base64,/, ""),
      },
    });
  }
  const texte = [
    photoBase64 ? "Voici une photo de ma feuille de bilan (ci-dessus)." : "",
    brouillon ? `Voici mes notes en vrac :\n${brouillon}` : "",
    !photoBase64 && !brouillon ? "Aucune donnee fournie." : "",
  ].filter(Boolean).join("\n\n");
  content.push({ type: "text", text: texte });
  const response = await fetch("http://localhost:8000/api/claude-vision", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "meta-llama/llama-4-scout-17b-16e-instruct",
      max_tokens: 1000,
      messages: [
        { role: "system", content: SYSTEM_PROMPT_EXTRACTION },
        { role: "user", content },
      ],
    }),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.detail || `Erreur backend ${response.status}`);
  }
  const text = data.content?.map((b: any) => b.text || "").join("") || "";
  if (!text.trim()) {
    throw new Error("Reponse IA vide");
  }
  return JSON.parse(text.replace(/```json|```/g, "").trim());
}

function appliquerResultatIA(resultat: any, bilan: Bilan): Partial<Bilan> {
  const patch: Partial<Bilan> = {};
  if (resultat.typePiedGauche !== undefined) patch.typePiedGauche = resultat.typePiedGauche;
  if (resultat.typePiedDroit !== undefined) patch.typePiedDroit = resultat.typePiedDroit;
  if (resultat.valgusGauche !== undefined) patch.valgusGauche = resultat.valgusGauche;
  if (resultat.valgusDroit !== undefined) patch.valgusDroit = resultat.valgusDroit;
  if (resultat.varusGauche !== undefined) patch.varusGauche = resultat.varusGauche;
  if (resultat.varusDroit !== undefined) patch.varusDroit = resultat.varusDroit;
  if (resultat.ilmiMm !== undefined) patch.ilmiMm = resultat.ilmiMm;
  if (resultat.fasciitePlantaire !== undefined) patch.fasciitePlantaire = resultat.fasciitePlantaire;
  if (resultat.epineCalcaneenne !== undefined) patch.epineCalcaneenne = resultat.epineCalcaneenne;
  if (resultat.halluxValgus !== undefined) patch.halluxValgus = resultat.halluxValgus;
  if (resultat.metatarsalgie !== undefined) patch.metatarsalgie = resultat.metatarsalgie;
  if (resultat.mortonCote !== undefined) patch.morton = { cote: resultat.mortonCote, espace: resultat.mortonEspace || null };
  if (resultat.tendiniteAchille !== undefined) patch.tendiniteAchille = resultat.tendiniteAchille;
  if (resultat.chirurgiePied !== undefined) patch.chirurgiePied = resultat.chirurgiePied;
  if (resultat.chirurgiePiedDetail !== undefined) patch.chirurgiePiedDetail = resultat.chirurgiePiedDetail;
  if (resultat.attaqueGauche !== undefined) patch.attaqueGauche = resultat.attaqueGauche;
  if (resultat.attaqueDroit !== undefined) patch.attaqueDroit = resultat.attaqueDroit;
  if (resultat.appuiGauche !== undefined) patch.appuiGauche = resultat.appuiGauche;
  if (resultat.appuiDroit !== undefined) patch.appuiDroit = resultat.appuiDroit;
  if (resultat.douleurs?.length) patch.douleurs = resultat.douleurs;
  if (resultat.autrePathologie) patch.autrePathologie = resultat.autrePathologie;
  if (resultat.hypotheses) patch.hypotheses = resultat.hypotheses;
  return patch;
}

export const EtapeBilan: React.FC = () => {
  const consultation = useBioLensStore((s) => s.getCurrentConsultation());
  const updateConsultation = useBioLensStore((s) => s.updateCurrentConsultation);
  const [mode, setMode] = useState<ModeBilan>("formulaire");
  const [analyseEnCours, setAnalyseEnCours] = useState(false);
  const [analyseResultat, setAnalyseResultat] = useState<{ notes: string; confiance: string } | null>(null);
  const [analyseRaw, setAnalyseRaw] = useState<any | null>(null);
  const [analyseErreur, setAnalyseErreur] = useState<string | null>(null);
  if (!consultation) return null;
  const bilan = consultation.bilan;
  const updateBilan = (patch: Partial<Bilan>) => {
    updateConsultation({ bilan: { ...bilan, ...patch } });
  };
  const handleAnalyser = async () => {
    const hasBrouillon = bilan.brouillon.trim().length > 0;
    const hasPhoto = !!bilan.photoUrl;
    if (!hasBrouillon && !hasPhoto) {
      setAnalyseErreur("Ajoute une photo ou un brouillon avant d'analyser.");
      return;
    }
    setAnalyseEnCours(true);
    setAnalyseErreur(null);
    setAnalyseResultat(null);
    try {
      const resultat = await analyserBilanIA(bilan.brouillon, bilan.photoUrl);
      const patch = appliquerResultatIA(resultat, bilan);
      updateBilan(patch);
      setAnalyseResultat({
        notes: resultat.notes_interpretation || "Analyse terminee.",
        confiance: resultat.confiance || "moyenne",
      });
      setAnalyseRaw(resultat);
      setMode("formulaire");
    } catch (e: any) {
      setAnalyseErreur(e?.message ? `Erreur analyse IA : ${e.message}` : "Erreur lors de l'analyse IA. Verifie que le backend est lance.");
    } finally {
      setAnalyseEnCours(false);
    }
  };
  const confianceCouleur = analyseResultat?.confiance === "haute"
    ? { bg: "#F0FDF4", border: "#BBF7D0", text: "#166534", badge: "#22C55E" }
    : analyseResultat?.confiance === "moyenne"
    ? { bg: "#FFFBEB", border: "#FCD34D", text: "#92400E", badge: "#D97706" }
    : { bg: "#FFF5F5", border: "#FED7D7", text: "#C53030", badge: "#E53E3E" };

  return (
    <div className="blv2-form-card blv2-bilan-card" style={{ background: "#ffffff", borderRadius: 16, padding: 32, boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)", border: "1px solid #E2E8F0", fontFamily: "'Inter', sans-serif" }}>
      <h2 style={{ fontSize: 20, fontWeight: 600, color: "#0F172A", margin: "0 0 4px 0" }}>
        Bilan Clinique
      </h2>
      <p style={{ fontSize: 13, color: "#64748B", margin: "0 0 24px 0" }}>
        Saisis ton bilan : photo de ta feuille, ecrit en vrac, ou formulaire structure
      </p>
      {analyseRaw && (
        <RetranscriptionIA resultat={analyseRaw} onClose={() => { setAnalyseRaw(null); setAnalyseResultat(null); }} />
      )}
      {analyseResultat && (
        <div style={{ marginBottom: 20, padding: "14px 16px", background: confianceCouleur.bg, border: `1.5px solid ${confianceCouleur.border}`, borderRadius: 10, display: "flex", gap: 12, alignItems: "flex-start" }}>
          <span style={{ fontSize: 20 }}>&#x1F916;</span>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <strong style={{ fontSize: 13, color: confianceCouleur.text }}>Analyse IA terminee</strong>
              <span style={{ padding: "1px 8px", background: confianceCouleur.badge, color: "#fff", borderRadius: 4, fontSize: 10, fontWeight: 700, textTransform: "uppercase" as const }}>
                Confiance {analyseResultat.confiance}
              </span>
            </div>
            <p style={{ fontSize: 12, color: confianceCouleur.text, margin: 0 }}>{analyseResultat.notes}</p>
            <p style={{ fontSize: 11, color: "#94A3B8", margin: "6px 0 0 0" }}>Le formulaire a ete pre-rempli. Verifie et corrige si besoin.</p>
          </div>
          <button onClick={() => setAnalyseResultat(null)} style={{ background: "transparent", border: "none", color: "#94A3B8", cursor: "pointer", fontSize: 16 }}>x</button>
        </div>
      )}
      {analyseErreur && (
        <div style={{ marginBottom: 16, padding: "10px 14px", background: "#FFF5F5", border: "1px solid #FED7D7", borderRadius: 8, fontSize: 13, color: "#C53030" }}>
          &#x26A0; {analyseErreur}
        </div>
      )}
      {(bilan.brouillon.trim() || bilan.photoUrl) && (
        <button
          onClick={handleAnalyser}
          disabled={analyseEnCours}
          style={{ width: "100%", padding: "14px 20px", marginBottom: 20, background: analyseEnCours ? "#94A3B8" : "linear-gradient(135deg, #D4A017, #F0A500)", color: "#ffffff", border: "none", borderRadius: 12, fontSize: 15, fontWeight: 700, cursor: analyseEnCours ? "not-allowed" : "pointer", fontFamily: "'Inter', sans-serif", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, boxShadow: analyseEnCours ? "none" : "0 4px 16px rgba(212, 160, 23, 0.22)", transition: "all 200ms" }}
        >
          {analyseEnCours ? (
            <><SpinnerIcon />Analyse en cours...</>
          ) : (
            <><span style={{ fontSize: 18 }}>&#x1F916;</span>Analyser mon bilan avec l'IA</>
          )}
        </button>
      )}
      <div className="blv2-mode-tabs" style={{ display: "flex", gap: 4, padding: 4, background: "#F8FAFC", borderRadius: 12, marginBottom: 24 }}>
        <ModeTab active={mode === "photo"} onClick={() => setMode("photo")} icon="&#x1F4F8;" label="Photo" hasContent={!!bilan.photoUrl} />
        <ModeTab active={mode === "brouillon"} onClick={() => setMode("brouillon")} icon="&#x270F;" label="Brouillon" hasContent={bilan.brouillon.length > 0} />
        <ModeTab active={mode === "formulaire"} onClick={() => setMode("formulaire")} icon="&#x1F4CB;" label="Formulaire" hasContent={false} />
      </div>
      {mode === "photo" && <ModePhoto bilan={bilan} updateBilan={updateBilan} />}
      {mode === "brouillon" && <ModeBrouillon bilan={bilan} updateBilan={updateBilan} />}
      {mode === "formulaire" && <ModeFormulaire bilan={bilan} updateBilan={updateBilan} />}
      <div style={{ marginTop: 24, padding: 14, background: "#FFFBEB", borderRadius: 10, fontSize: 12, color: "#475569", display: "flex", gap: 10, alignItems: "flex-start" }}>
        <span style={{ fontSize: 16 }}>&#x1F4A1;</span>
        <div><strong style={{ color: "#7A5600" }}>Les 3 modes sont combinables</strong> -- photo + brouillon, clique <strong>Analyser</strong>, l'IA remplit le formulaire. Tu verifies et corriges.</div>
      </div>
    </div>
  );
};

const ModeTab: React.FC<{ active: boolean; onClick: () => void; icon: string; label: string; hasContent?: boolean }> = ({ active, onClick, icon, label, hasContent }) => {
  const [hovered, setHovered] = useState(false);
  return (
    <button onClick={onClick} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      style={{ flex: 1, padding: "10px 16px", background: active ? "#ffffff" : (hovered ? "#ffffff" : "transparent"), color: active ? "#7A5600" : "#64748B", border: "none", borderRadius: 8, fontSize: 13, fontWeight: active ? 600 : 500, cursor: "pointer", fontFamily: "'Inter', sans-serif", boxShadow: active ? "0 2px 8px rgba(15, 23, 42, 0.08)" : "none", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, transition: "all 150ms ease-out", position: "relative" as const }}>
      <span style={{ fontSize: 16 }}>{icon}</span>
      {label}
      {hasContent && <span style={{ width: 7, height: 7, background: "#22C55E", borderRadius: "50%", display: "inline-block", marginLeft: 2 }} />}
    </button>
  );
};

const SpinnerIcon: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ animation: "spin 0.8s linear infinite" }}>
    <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
  </svg>
);

const ModePhoto: React.FC<{ bilan: Bilan; updateBilan: (patch: Partial<Bilan>) => void }> = ({ bilan, updateBilan }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => { updateBilan({ photoUrl: evt.target?.result as string }); };
    reader.readAsDataURL(file);
  };
  return (
    <div>
      {bilan.photoUrl ? (
        <div>
          <div style={{ borderRadius: 12, overflow: "hidden", border: "1px solid #E2E8F0", marginBottom: 16, maxHeight: 500, background: "#F8FAFC" }}>
            <img src={bilan.photoUrl} alt="Bilan clinique" style={{ width: "100%", height: "auto", display: "block" }} />
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => inputRef.current?.click()} style={secondaryBtn}>&#x1F4F8; Remplacer la photo</button>
            <button onClick={() => updateBilan({ photoUrl: null })} style={{ ...secondaryBtn, color: "#EF4444", borderColor: "#FECACA" }}>&#x1F5D1; Supprimer</button>
          </div>
          <div style={{ marginTop: 12, padding: "10px 14px", background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 8, fontSize: 12, color: "#166534" }}>
            &#x1F4F8; Photo ajoutee -- clique sur <strong>&#x1F916; Analyser</strong> en haut pour que l'IA lise ta feuille.
          </div>
        </div>
      ) : (
        <div onClick={() => inputRef.current?.click()} style={{ border: "2px dashed #C7D2FE", borderRadius: 12, padding: "48px 24px", textAlign: "center", cursor: "pointer", background: "#F8FAFC", transition: "all 150ms" }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>&#x1F4F8;</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: "#475569", marginBottom: 4 }}>Photographier ma feuille de bilan</div>
          <div style={{ fontSize: 12, color: "#94A3B8" }}>Clique ou glisse une image ici (JPG, PNG)</div>
        </div>
      )}
      <input ref={inputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleFileChange} />
    </div>
  );
};

const ModeBrouillon: React.FC<{ bilan: Bilan; updateBilan: (patch: Partial<Bilan>) => void }> = ({ bilan, updateBilan }) => (
  <div>
    <textarea
      value={bilan.brouillon}
      onChange={(e) => updateBilan({ brouillon: e.target.value })}
      placeholder={"Exemple :\nPied droit douleur talon matin\nvalgus genou asymetrique gauche+\npense fasciite + BRC + talonnette"}
      style={{ width: "100%", minHeight: 160, padding: "14px 16px", fontSize: 13, border: "1.5px solid #E2E8F0", borderRadius: 12, outline: "none", fontFamily: "'Inter', sans-serif", color: "#0F172A", background: "#FAFAFA", resize: "vertical", boxSizing: "border-box" as const, lineHeight: 1.6 }}
    />
    {bilan.brouillon.length > 0 && (
      <button onClick={() => updateBilan({ brouillon: "" })} style={{ marginTop: 8, padding: "6px 12px", background: "transparent", color: "#94A3B8", border: "1px solid #E2E8F0", borderRadius: 6, fontSize: 12, cursor: "pointer" }}>
        &#x1F5D1; Effacer
      </button>
    )}
  </div>
);

const AnalyseMorphoPanel: React.FC<{ bilan: Bilan; updateBilan: (patch: Partial<Bilan>) => void }> = ({ bilan, updateBilan }) => {
  const profilGauche = getProfilMorpho(bilan, "gauche");
  const profilDroit = getProfilMorpho(bilan, "droit");
  const asymetrie = bilan.asymetriePieds || profilGauche.type !== profilDroit.type || Math.abs(profilGauche.score - profilDroit.score) >= 3;

  const setVoute = (cote: "gauche" | "droit", value: TypePied | null) => {
    updateBilan(cote === "gauche" ? { typePiedGauche: value } : { typePiedDroit: value });
  };

  const setAxe = (cote: "gauche" | "droit", axe: "neutre" | "valgus" | "varus") => {
    const patch = axe === "neutre"
      ? { [`valgus${cote === "gauche" ? "Gauche" : "Droit"}`]: 0, [`varus${cote === "gauche" ? "Gauche" : "Droit"}`]: 0 }
      : axe === "valgus"
      ? { [`valgus${cote === "gauche" ? "Gauche" : "Droit"}`]: 6, [`varus${cote === "gauche" ? "Gauche" : "Droit"}`]: 0 }
      : { [`valgus${cote === "gauche" ? "Gauche" : "Droit"}`]: 0, [`varus${cote === "gauche" ? "Gauche" : "Droit"}`]: 6 };
    updateBilan(patch as Partial<Bilan>);
  };

  const setAppui = (cote: "gauche" | "droit", appui: AppuiMarche) => {
    updateBilan(cote === "gauche" ? { appuiGauche: appui } : { appuiDroit: appui });
  };

  const setAttaque = (cote: "gauche" | "droit", attaque: AttaqueMarche) => {
    updateBilan(cote === "gauche" ? { attaqueGauche: attaque } : { attaqueDroit: attaque });
  };

  return (
    <div style={{ border: "1px solid #CBD5E1", borderRadius: 14, overflow: "hidden", background: "#FFFFFF" }}>
      <div style={{ padding: "14px 16px", background: "#F8FAFC", borderBottom: "1px solid #E2E8F0", display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
        <div>
          <strong style={{ fontSize: 14, color: "#0F172A" }}>Analyse morphologique rapide</strong>
          <div style={{ fontSize: 12, color: "#64748B", marginTop: 3 }}>Vue gauche/droite branchee sur les champs existants du bilan</div>
        </div>
        <button
          onClick={() => updateBilan({ asymetriePieds: !bilan.asymetriePieds })}
          style={{ padding: "7px 11px", border: `1px solid ${asymetrie ? "#F59E0B" : "#CBD5E1"}`, borderRadius: 8, background: asymetrie ? "#FFFBEB" : "#FFFFFF", color: asymetrie ? "#92400E" : "#475569", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
        >
          {asymetrie ? "Asymetrie detectee" : "Symetrie probable"}
        </button>
      </div>

      <div style={{ padding: 16, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <MorphoSideCard
          title="Pied gauche"
          profil={profilGauche}
          typePied={bilan.typePiedGauche}
          valgus={bilan.valgusGauche}
          varus={bilan.varusGauche}
          appui={bilan.appuiGauche}
          attaque={bilan.attaqueGauche}
          onVoute={(v) => setVoute("gauche", v)}
          onAxe={(v) => setAxe("gauche", v)}
          onAppui={(v) => setAppui("gauche", v)}
          onAttaque={(v) => setAttaque("gauche", v)}
        />
        <MorphoSideCard
          title="Pied droit"
          profil={profilDroit}
          typePied={bilan.typePiedDroit}
          valgus={bilan.valgusDroit}
          varus={bilan.varusDroit}
          appui={bilan.appuiDroit}
          attaque={bilan.attaqueDroit}
          onVoute={(v) => setVoute("droit", v)}
          onAxe={(v) => setAxe("droit", v)}
          onAppui={(v) => setAppui("droit", v)}
          onAttaque={(v) => setAttaque("droit", v)}
        />
      </div>

      <div style={{ padding: "12px 16px", borderTop: "1px solid #E2E8F0", background: "#FBFCFE", display: "grid", gridTemplateColumns: "1.1fr 1fr", gap: 12 }}>
        <div style={{ fontSize: 12, color: "#475569", lineHeight: 1.6 }}>
          <strong style={{ color: "#0F172A" }}>Synthese :</strong> {buildMorphoResume(profilGauche, profilDroit, asymetrie)}
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" as const }}>
          <QuickPreset label="Neutre bilat." onClick={() => updateBilan({ typePiedGauche: "normal", typePiedDroit: "normal", valgusGauche: 0, valgusDroit: 0, varusGauche: 0, varusDroit: 0, appuiGauche: "equilibre", appuiDroit: "equilibre", asymetriePieds: false })} />
          <QuickPreset label="Pronateur" onClick={() => updateBilan({ typePiedGauche: "plat-2", typePiedDroit: "plat-2", valgusGauche: 6, valgusDroit: 6, varusGauche: 0, varusDroit: 0, appuiGauche: "interne", appuiDroit: "interne" })} />
          <QuickPreset label="Supinateur" onClick={() => updateBilan({ typePiedGauche: "creux-1", typePiedDroit: "creux-1", valgusGauche: 0, valgusDroit: 0, varusGauche: 6, varusDroit: 6, appuiGauche: "externe", appuiDroit: "externe" })} />
        </div>
      </div>
    </div>
  );
};

const MorphoSideCard: React.FC<{
  title: string;
  profil: MorphoProfil;
  typePied: TypePied | null;
  valgus: number;
  varus: number;
  appui: AppuiMarche | null;
  attaque: AttaqueMarche | null;
  onVoute: (value: TypePied | null) => void;
  onAxe: (value: "neutre" | "valgus" | "varus") => void;
  onAppui: (value: AppuiMarche) => void;
  onAttaque: (value: AttaqueMarche) => void;
}> = ({ title, profil, typePied, valgus, varus, appui, attaque, onVoute, onAxe, onAppui, onAttaque }) => (
  <div style={{ border: "1px solid #E2E8F0", borderRadius: 12, padding: 12, background: "#FFFFFF" }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 12 }}>
      <div>
        <div style={{ fontSize: 12, fontWeight: 800, color: "#0F172A", textTransform: "uppercase" as const, letterSpacing: "0.04em" }}>{title}</div>
        <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 3 }}>Score morpho {profil.score > 0 ? "+" : ""}{profil.score}</div>
      </div>
      <span style={{ padding: "4px 8px", borderRadius: 99, background: profil.bg, color: profil.color, fontSize: 11, fontWeight: 800 }}>{profil.label}</span>
    </div>

    <MorphoRow label="Voute">
      <MorphoChoice active={typePied === "normal" || typePied === null} label="Normale" onClick={() => onVoute("normal")} />
      <MorphoChoice active={!!typePied?.includes("plat")} label="Plate" onClick={() => onVoute("plat-2")} />
      <MorphoChoice active={!!typePied?.includes("creux")} label="Creuse" onClick={() => onVoute("creux-1")} />
    </MorphoRow>

    <MorphoRow label={`Axe (${valgus > 0 ? `valgus ${valgus}deg` : varus > 0 ? `varus ${varus}deg` : "neutre"})`}>
      <MorphoChoice active={valgus === 0 && varus === 0} label="Neutre" onClick={() => onAxe("neutre")} />
      <MorphoChoice active={valgus > 0} label="Valgus" onClick={() => onAxe("valgus")} />
      <MorphoChoice active={varus > 0} label="Varus" onClick={() => onAxe("varus")} />
    </MorphoRow>

    <MorphoRow label="Appui">
      <MorphoChoice active={appui === "equilibre" || !appui} label="Equilibre" onClick={() => onAppui("equilibre")} />
      <MorphoChoice active={appui === "interne"} label="Interne" onClick={() => onAppui("interne")} />
      <MorphoChoice active={appui === "externe"} label="Externe" onClick={() => onAppui("externe")} />
    </MorphoRow>

    <MorphoRow label="Attaque">
      <MorphoChoice active={attaque === "talon" || !attaque} label="Talon" onClick={() => onAttaque("talon")} />
      <MorphoChoice active={attaque === "medio"} label="Medio" onClick={() => onAttaque("medio")} />
      <MorphoChoice active={attaque === "avant-pied"} label="Avant" onClick={() => onAttaque("avant-pied")} />
    </MorphoRow>
  </div>
);

const MorphoRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div style={{ marginTop: 10 }}>
    <div style={{ fontSize: 11, fontWeight: 700, color: "#64748B", marginBottom: 6 }}>{label}</div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 5 }}>{children}</div>
  </div>
);

const MorphoChoice: React.FC<{ active: boolean; label: string; onClick: () => void }> = ({ active, label, onClick }) => (
  <button onClick={onClick} style={{ padding: "7px 6px", border: `1px solid ${active ? "#31576A" : "#E2E8F0"}`, borderRadius: 8, background: active ? "#EAF2F5" : "#FFFFFF", color: active ? "#244B5D" : "#64748B", fontSize: 11, fontWeight: 800, cursor: "pointer" }}>
    {label}
  </button>
);

const QuickPreset: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
  <button onClick={onClick} style={{ padding: "7px 10px", border: "1px solid #CBD5E1", borderRadius: 8, background: "#FFFFFF", color: "#334155", fontSize: 12, fontWeight: 800, cursor: "pointer" }}>
    {label}
  </button>
);

type MorphoProfil = { type: "neutre" | "pronateur" | "supinateur"; label: string; score: number; color: string; bg: string };

function getProfilMorpho(bilan: Bilan, cote: "gauche" | "droit"): MorphoProfil {
  const typePied = cote === "gauche" ? bilan.typePiedGauche : bilan.typePiedDroit;
  const valgus = cote === "gauche" ? bilan.valgusGauche : bilan.valgusDroit;
  const varus = cote === "gauche" ? bilan.varusGauche : bilan.varusDroit;
  const appui = cote === "gauche" ? bilan.appuiGauche : bilan.appuiDroit;
  let score = 0;

  if (typePied?.includes("plat")) score += typePied === "plat-3" ? 3 : typePied === "plat-2" ? 2 : 1;
  if (typePied?.includes("creux")) score -= typePied === "creux-2" ? 2 : 1;
  score += Math.round(valgus / 4);
  score -= Math.round(varus / 4);
  if (appui === "interne") score += 1;
  if (appui === "externe") score -= 1;

  if (score >= 2) return { type: "pronateur", label: score >= 4 ? "Pronateur marque" : "Tendance pronatrice", score, color: "#31576A", bg: "#EAF2F5" };
  if (score <= -2) return { type: "supinateur", label: score <= -4 ? "Supinateur marque" : "Tendance supinatrice", score, color: "#9A5B20", bg: "#FFF4E6" };
  return { type: "neutre", label: "Profil neutre", score, color: "#2F7654", bg: "#EDF7F1" };
}

function buildMorphoResume(gauche: MorphoProfil, droit: MorphoProfil, asymetrie: boolean): string {
  const base = `Gauche : ${gauche.label.toLowerCase()} · Droit : ${droit.label.toLowerCase()}.`;
  if (asymetrie) return `${base} Asymetrie a confirmer avant validation clinique.`;
  if (gauche.type === "pronateur" && droit.type === "pronateur") return `${base} Orientation compatible avec un controle de pronation et soutien de voute.`;
  if (gauche.type === "supinateur" && droit.type === "supinateur") return `${base} Surveiller les appuis externes et les decharges avant-pied.`;
  return `${base} Profil globalement equilibre, a croiser avec douleurs et empreinte.`;
}

const ModeFormulaire: React.FC<{ bilan: Bilan; updateBilan: (patch: Partial<Bilan>) => void }> = ({ bilan, updateBilan }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
    <AnalyseMorphoPanel bilan={bilan} updateBilan={updateBilan} />
    <Section title="&#x1F9B6; Morphologie des pieds">
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <PiedSelector label="Pied GAUCHE" value={bilan.typePiedGauche} onChange={(v) => updateBilan({ typePiedGauche: v })} />
        <PiedSelector label="Pied DROIT" value={bilan.typePiedDroit} onChange={(v) => updateBilan({ typePiedDroit: v })} />
      </div>
    </Section>
    <Section title="&#x1F9B5; Troubles posturaux">
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <SliderField label={`Valgus G (${bilan.valgusGauche}deg)`} value={bilan.valgusGauche} min={0} max={20} onChange={(v) => updateBilan({ valgusGauche: v })} />
        <SliderField label={`Valgus D (${bilan.valgusDroit}deg)`} value={bilan.valgusDroit} min={0} max={20} onChange={(v) => updateBilan({ valgusDroit: v })} />
        <SliderField label={`Varus G (${bilan.varusGauche}deg)`} value={bilan.varusGauche} min={0} max={20} onChange={(v) => updateBilan({ varusGauche: v })} />
        <SliderField label={`Varus D (${bilan.varusDroit}deg)`} value={bilan.varusDroit} min={0} max={20} onChange={(v) => updateBilan({ varusDroit: v })} />
      </div>
      <div style={{ marginTop: 12 }}>
        <label style={labelStyle}>Asymetrie notable entre les 2 pieds</label>
        <input type="checkbox" checked={bilan.asymetrieNotable || false} onChange={(e) => updateBilan({ asymetrieNotable: e.target.checked })} />
      </div>
    </Section>
    <Section title="&#x1F4CF; Mesures">
      <SliderField label={`ILMI (${bilan.ilmiMm} mm)`} value={bilan.ilmiMm} min={0} max={30} onChange={(v) => updateBilan({ ilmiMm: v })} />
    </Section>
    <Section title="&#x1F9E0; Pathologies diagnostiquees">
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <PathologieSelector label="&#x1F525; Fasciite plantaire" value={bilan.fasciitePlantaire} onChange={(v) => updateBilan({ fasciitePlantaire: v as any })} />
        <PathologieSelector label="&#x1F534; Epine calcaneenne" value={bilan.epineCalcaneenne} onChange={(v) => updateBilan({ epineCalcaneenne: v as any })} />
        <PathologieSelector label="&#x1F4A0; Hallux valgus" value={bilan.halluxValgus} onChange={(v) => updateBilan({ halluxValgus: v as any })} />
        <PathologieSelector label="&#x26A1; Metatarsalgie" value={bilan.metatarsalgie} onChange={(v) => updateBilan({ metatarsalgie: v as any })} />
        <MortonSelector value={bilan.morton} onChange={(v) => updateBilan({ morton: v })} />
        <PathologieSelector label="&#x1F9F5; Tendinite Achille" value={bilan.tendiniteAchille} onChange={(v) => updateBilan({ tendiniteAchille: v as any })} />
      </div>
      <div style={{ marginTop: 12 }}>
        <label style={labelStyle}>Chirurgie pied</label>
        <input type="checkbox" checked={bilan.chirurgiePied || false} onChange={(e) => updateBilan({ chirurgiePied: e.target.checked })} />
        {bilan.chirurgiePied && (
          <input type="text" value={bilan.chirurgiePiedDetail || ""} onChange={(e) => updateBilan({ chirurgiePiedDetail: e.target.value })} placeholder="Detail..." style={{ ...inputStyle, marginTop: 8 }} />
        )}
      </div>
      <div style={{ marginTop: 12 }}>
        <label style={labelStyle}>Autre pathologie (texte libre)</label>
        <input type="text" value={bilan.autrePathologie || ""} onChange={(e) => updateBilan({ autrePathologie: e.target.value })} placeholder="Ex: tendon regulier, trouble..." style={inputStyle} />
      </div>
    </Section>
    <Section title="&#x1F6B6; Analyse de la marche">
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div>
          <label style={labelStyle}>Pied GAUCHE</label>
          <SelectField label="Attaque" value={bilan.attaqueGauche || ""} options={[{ value: "", label: "--" }, { value: "talon", label: "Talon" }, { value: "medio", label: "Medio" }, { value: "avant-pied", label: "Avant-pied" }]} onChange={(v) => updateBilan({ attaqueGauche: v as any })} />
          <SelectField label="Appui" value={bilan.appuiGauche || ""} options={[{ value: "", label: "-- " }, { value: "interne", label: "Interne" }, { value: "externe", label: "Externe" }, { value: "equilibre", label: "Equilibre" }]} onChange={(v) => updateBilan({ appuiGauche: v as any })} />
        </div>
        <div>
          <label style={labelStyle}>Pied DROIT</label>
          <SelectField label="Attaque" value={bilan.attaqueDroit || ""} options={[{ value: "", label: "-- " }, { value: "talon", label: "Talon" }, { value: "medio", label: "Medio" }, { value: "avant-pied", label: "Avant-pied" }]} onChange={(v) => updateBilan({ attaqueDroit: v as any })} />
          <SelectField label="Appui" value={bilan.appuiDroit || ""} options={[{ value: "", label: "-- " }, { value: "interne", label: "Interne" }, { value: "externe", label: "Externe" }, { value: "equilibre", label: "Equilibre" }]} onChange={(v) => updateBilan({ appuiDroit: v as any })} />
        </div>
      </div>
      <div style={{ marginTop: 12 }}>
        <label style={labelStyle}>Propulsion globale</label>
        <SelectField label="" value={bilan.propulsionGlobale || ""} options={[{ value: "", label: "-- " }, { value: "normale", label: "Normale" }, { value: "reduite", label: "Reduite" }, { value: "compensatoire", label: "Compensatoire" }]} onChange={(v) => updateBilan({ propulsionGlobale: v as any })} />
      </div>
    </Section>
    <Section title="&#x1F915; Douleurs declares">
      <DouleursManager douleurs={bilan.douleurs || []} onChange={(d) => updateBilan({ douleurs: d })} />
    </Section>
    <Section title="&#x1F4AC; Hypotheses et remarques">
      <textarea value={bilan.hypotheses || ""} onChange={(e) => updateBilan({ hypotheses: e.target.value })} placeholder="Ex: pense a un appui mixte + BRC + talonnette droite..." style={{ ...inputStyle, minHeight: 80, resize: "vertical" as const }} />
    </Section>
  </div>
);

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div style={{ border: "1px solid #E2E8F0", borderRadius: 12, overflow: "hidden" }}>
    <div style={{ padding: "12px 16px", background: "#F8FAFC", borderBottom: "1px solid #E2E8F0" }}>
      <strong style={{ fontSize: 13, color: "#0F172A" }}>{title}</strong>
    </div>
    <div style={{ padding: 16 }}>{children}</div>
  </div>
);

const PiedSelector: React.FC<{ label: string; value: TypePied | null; onChange: (v: TypePied | null) => void }> = ({ label, value, onChange }) => {
  const options: { value: TypePied | null; label: string }[] = [
    { value: null, label: "Normal" }, { value: "plat-1", label: "Plat 1" }, { value: "plat-2", label: "Plat 2" }, { value: "plat-3", label: "Plat 3" },
    { value: "creux-1", label: "Creux 1" }, { value: "creux-2", label: "Creux 2" },
  ];
  return (
    <div>
      <label style={labelStyle}>{label}</label>
      <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 4 }}>
        {options.map(opt => (
          <button key={String(opt.value)} onClick={() => onChange(opt.value)}
            style={{ padding: "5px 10px", background: value === opt.value ? "#D4A017" : "#ffffff", color: value === opt.value ? "#ffffff" : "#475569", border: `1px solid ${value === opt.value ? "transparent" : "#E2E8F0"}`, borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: "pointer", transition: "all 120ms" }}>
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
};

const SliderField: React.FC<{ label: string; value: number; min: number; max: number; onChange: (v: number) => void }> = ({ label, value, min, max, onChange }) => (
  <div>
    <label style={labelStyle}>{label}</label>
    <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ width: "100%", accentColor: "#D4A017" }} />
  </div>
);

const SelectField: React.FC<{ label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }> = ({ label, value, options, onChange }) => (
  <div style={{ marginBottom: 8 }}>
    {label && <label style={labelStyle}>{label}</label>}
    <select value={value} onChange={(e) => onChange(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
      {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
    </select>
  </div>
);

const PathologieSelector: React.FC<{ label: string; value: string; onChange: (v: string) => void }> = ({ label, value, onChange }) => {
  const options = ["non", "gauche", "droit", "bilateral"];
  const labels: Record<string, string> = { non: "Non", gauche: "G", droit: "D", bilateral: "G+D" };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 12px", background: "#F8FAFC", borderRadius: 8, border: "1px solid #E2E8F0" }}>
      <span style={{ flex: 1, fontSize: 12, color: "#0F172A", fontWeight: 500 }}>{label}</span>
      <div style={{ display: "flex", gap: 4 }}>
        {options.map(opt => (
          <button key={opt} onClick={() => onChange(opt)}
            style={{ padding: "4px 10px", background: value === opt ? (opt === "non" ? "#94A3B8" : "#D4A017") : "#ffffff", color: value === opt ? "#ffffff" : "#475569", border: `1px solid ${value === opt ? "transparent" : "#E2E8F0"}`, borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: "pointer", transition: "all 120ms" }}>
            {labels[opt]}
          </button>
        ))}
      </div>
    </div>
  );
};

const MortonSelector: React.FC<{ value: any; onChange: (v: any) => void }> = ({ value, onChange }) => {
  const cote = value?.cote || "non";
  const espace = value?.espace || null;
  const options = ["non", "gauche", "droit", "bilateral"];
  const espaces = ["M2-M3", "M3-M4", "M4-M5"];
  const labels: Record<string, string> = { non: "Non", gauche: "G", droit: "D", bilateral: "G+D" };
  return (
    <div style={{ padding: "8px 12px", background: "#F8FAFC", borderRadius: 8, border: "1px solid #E2E8F0" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ flex: 1, fontSize: 12, color: "#0F172A", fontWeight: 500 }}>&#x1F9B6; Nevrome de Morton</span>
        <div style={{ display: "flex", gap: 4 }}>
          {options.map(opt => (
            <button key={opt} onClick={() => onChange({ cote: opt, espace: opt === "non" ? null : espace })}
              style={{ padding: "4px 10px", background: cote === opt ? (opt === "non" ? "#94A3B8" : "#D4A017") : "#ffffff", color: cote === opt ? "#ffffff" : "#475569", border: `1px solid ${cote === opt ? "transparent" : "#E2E8F0"}`, borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: "pointer", transition: "all 120ms" }}>
              {labels[opt]}
            </button>
          ))}
        </div>
      </div>
      {cote !== "non" && (
        <div style={{ marginTop: 10, display: "flex", gap: 4 }}>
          {espaces.map(e => (
            <button key={e} onClick={() => onChange({ cote, espace: e })}
              style={{ flex: 1, padding: "6px 8px", background: espace === e ? "#D4A017" : "#ffffff", color: espace === e ? "#ffffff" : "#475569", border: `1px solid ${espace === e ? "transparent" : "#E2E8F0"}`, borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: "pointer", transition: "all 120ms" }}>
              {e}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const DouleursManager: React.FC<{ douleurs: Douleur[]; onChange: (d: Douleur[]) => void }> = ({ douleurs, onChange }) => {
  const addDouleur = () => onChange([...douleurs, { zone: "talon", cote: "gauche", intensite: 5, moment: "matinal" }]);
  const removeDouleur = (idx: number) => onChange(douleurs.filter((_, i) => i !== idx));
  const updateDouleur = (idx: number, patch: Partial<Douleur>) => onChange(douleurs.map((d, i) => i === idx ? { ...d, ...patch } : d));
  return (
    <div>
      {douleurs.length === 0 ? (
        <div style={{ padding: 20, textAlign: "center", background: "#F8FAFC", borderRadius: 8, color: "#94A3B8", fontSize: 13 }}>Aucune douleur declaree</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 10 }}>
          {douleurs.map((d, idx) => (
            <div key={idx} style={{ padding: 12, background: "#F8FAFC", borderRadius: 10, border: "1px solid #E2E8F0" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1.5fr 1fr 1.5fr auto", gap: 8, alignItems: "end" }}>
                <SelectField label="Zone" value={d.zone} options={[{ value: "talon", label: "Talon" }, { value: "voute", label: "Voute" }, { value: "avant-pied", label: "Avant" }, { value: "orteils", label: "Orteils" }, { value: "externe", label: "Ext." }, { value: "interne", label: "Int." }]} onChange={(v) => v && updateDouleur(idx, { zone: v as ZoneDouleur })} />
                <SelectField label="Cote" value={d.cote} options={[{ value: "gauche", label: "G" }, { value: "droit", label: "D" }, { value: "bilateral", label: "G+D" }]} onChange={(v) => v && updateDouleur(idx, { cote: v as Cote })} />
                <SliderField label={`EVA ${d.intensite}/10`} value={d.intensite} min={0} max={10} onChange={(v) => updateDouleur(idx, { intensite: v })} />
                <SelectField label="Moment" value={d.moment} options={[{ value: "matinal", label: "Matin" }, { value: "fin-journee", label: "Soir" }, { value: "marche", label: "Marche" }, { value: "repos", label: "Repos" }]} onChange={(v) => v && updateDouleur(idx, { moment: v as MomentDouleur })} />
                <button onClick={() => removeDouleur(idx)} style={{ padding: "8px 10px", background: "transparent", color: "#EF4444", border: "1px solid #FECACA", borderRadius: 6, cursor: "pointer", fontSize: 12 }}>&#x1F5D1;</button>
              </div>
            </div>
          ))}
        </div>
      )}
      <button onClick={addDouleur} style={{ width: "100%", padding: "10px", background: "#FFFBEB", color: "#7A5600", border: "1.5px dashed #F3C66A", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter', sans-serif", transition: "all 150ms" }}>
        + Ajouter une douleur
      </button>
    </div>
  );
};

const labelStyle: React.CSSProperties = { display: "block", fontSize: 11, fontWeight: 500, color: "#64748B", marginBottom: 4, fontFamily: "'Inter', sans-serif" };
const inputStyle: React.CSSProperties = { width: "100%", padding: "8px 12px", fontSize: 13, border: "1px solid #E2E8F0", borderRadius: 8, outline: "none", fontFamily: "'Inter', sans-serif", color: "#0F172A", background: "#ffffff", boxSizing: "border-box" as const };
const secondaryBtn: React.CSSProperties = { padding: "8px 14px", background: "#ffffff", color: "#475569", border: "1px solid #E2E8F0", borderRadius: 8, fontSize: 12, fontWeight: 500, cursor: "pointer", fontFamily: "'Inter', sans-serif" };



function detecterIncoherences(r: any): { niveau: "warning" | "info"; message: string }[] {
  const alertes: { niveau: "warning" | "info"; message: string }[] = [];

  // Valgus eleve sans pathologie genou
  if ((r.valgusGauche > 10 || r.valgusDroit > 10) && r.fasciitePlantaire === "non" && r.metatarsalgie === "non")
    alertes.push({ niveau: "warning", message: "Valgus important detecte sans pathologie associee -- verifier les contraintes sur la voute et le genou" });

  // Fasciite sans douleur talon
  if ((r.fasciitePlantaire && r.fasciitePlantaire !== "non") && !(r.douleurs || []).some((d: any) => d.zone === "talon"))
    alertes.push({ niveau: "warning", message: "Fasciite plantaire notee mais aucune douleur talon declaree -- confirmer la localisation" });

  // ILMI eleve sans compensation notee
  if (r.ilmiMm > 8 && r.valgusGauche === 0 && r.valgusDroit === 0)
    alertes.push({ niveau: "warning", message: `ILMI de ${r.ilmiMm}mm sans valgus compense -- verifier si compensation rachidienne` });

  // Pied plat sans valgus
  if ((r.typePiedGauche?.includes("plat") || r.typePiedDroit?.includes("plat")) && r.valgusGauche === 0 && r.valgusDroit === 0)
    alertes.push({ niveau: "info", message: "Pied plat note sans valgus associe -- verifier si pied plat rigide ou souple" });

  // Hallux valgus sans metatarsalgie
  if ((r.halluxValgus && r.halluxValgus !== "non") && (r.metatarsalgie === "non" || !r.metatarsalgie))
    alertes.push({ niveau: "info", message: "Hallux valgus sans metatarsalgie -- surveiller la progression" });

  // Douleur forte sans pathologie
  const douleurForte = (r.douleurs || []).find((d: any) => d.intensite >= 8);
  if (douleurForte && r.fasciitePlantaire === "non" && r.epineCalcaneenne === "non" && r.halluxValgus === "non")
    alertes.push({ niveau: "warning", message: `Douleur EVA ${douleurForte.intensite}/10 sans pathologie identifiee -- bilan complementaire conseille` });

  // Tendinite Achille sans attaque talon
  if ((r.tendiniteAchille && r.tendiniteAchille !== "non") && r.attaqueGauche !== "talon" && r.attaqueDroit !== "talon")
    alertes.push({ niveau: "info", message: "Tendinite achilleenne sans attaque talon -- verifier le schema de marche" });

  // Pied creux sans metatarsalgie
  if ((r.typePiedGauche?.includes("creux") || r.typePiedDroit?.includes("creux")) && (r.metatarsalgie === "non" || !r.metatarsalgie))
    alertes.push({ niveau: "info", message: "Pied creux sans metatarsalgie -- surveiller les appuis en avant-pied" });

  // Morton sans espace precise
  if (r.mortonCote && r.mortonCote !== "non" && !r.mortonEspace)
    alertes.push({ niveau: "info", message: "Nevrome de Morton note sans espace precise -- confirmer M2-M3, M3-M4 ou M4-M5" });

  return alertes;
}
const RetranscriptionIA: React.FC<{ resultat: any; onClose: () => void }> = ({ resultat, onClose }) => {
  const [visibleItems, setVisibleItems] = useState<number>(0);

  const sections = [
    {
      title: "Morphologie",
      icon: "&#x1F9B6;",
      color: "#6366F1",
      bg: "#EEF2FF",
      items: [
        resultat.typePiedGauche && { label: "Pied gauche", value: resultat.typePiedGauche },
        resultat.typePiedDroit && { label: "Pied droit", value: resultat.typePiedDroit },
        resultat.valgusGauche > 0 && { label: "Valgus gauche", value: `${resultat.valgusGauche}deg` },
        resultat.valgusDroit > 0 && { label: "Valgus droit", value: `${resultat.valgusDroit}deg` },
        resultat.varusGauche > 0 && { label: "Varus gauche", value: `${resultat.varusGauche}deg` },
        resultat.varusDroit > 0 && { label: "Varus droit", value: `${resultat.varusDroit}deg` },
        resultat.ilmiMm > 0 && { label: "ILMI", value: `${resultat.ilmiMm} mm` },
      ].filter(Boolean),
    },
    {
      title: "Pathologies",
      icon: "&#x1F9E0;",
      color: "#EF4444",
      bg: "#FEF2F2",
      items: [
        resultat.fasciitePlantaire && resultat.fasciitePlantaire !== "non" && { label: "Fasciite plantaire", value: resultat.fasciitePlantaire },
        resultat.epineCalcaneenne && resultat.epineCalcaneenne !== "non" && { label: "Epine calcaneenne", value: resultat.epineCalcaneenne },
        resultat.halluxValgus && resultat.halluxValgus !== "non" && { label: "Hallux valgus", value: resultat.halluxValgus },
        resultat.metatarsalgie && resultat.metatarsalgie !== "non" && { label: "Metatarsalgie", value: resultat.metatarsalgie },
        resultat.tendiniteAchille && resultat.tendiniteAchille !== "non" && { label: "Tendinite Achille", value: resultat.tendiniteAchille },
        resultat.mortonCote && resultat.mortonCote !== "non" && { label: "Morton", value: `${resultat.mortonCote}${resultat.mortonEspace ? " - " + resultat.mortonEspace : ""}` },
        resultat.chirurgiePied && { label: "Chirurgie", value: resultat.chirurgiePiedDetail || "Oui" },
        resultat.autrePathologie && { label: "Autre", value: resultat.autrePathologie },
      ].filter(Boolean),
    },
    {
      title: "Analyse de la marche",
      icon: "&#x1F6B6;",
      color: "#10B981",
      bg: "#F0FDF4",
      items: [
        resultat.attaqueGauche && { label: "Attaque gauche", value: resultat.attaqueGauche },
        resultat.attaqueDroit && { label: "Attaque droite", value: resultat.attaqueDroit },
        resultat.appuiGauche && { label: "Appui gauche", value: resultat.appuiGauche },
        resultat.appuiDroit && { label: "Appui droit", value: resultat.appuiDroit },
      ].filter(Boolean),
    },
    {
      title: "Douleurs",
      icon: "&#x26A1;",
      color: "#F97316",
      bg: "#FFF7ED",
      items: (resultat.douleurs || []).map((d: any) => ({
        label: `${d.zone} ${d.cote}`,
        value: `EVA ${d.intensite}/10 - ${d.moment}`,
      })),
    },
    {
      title: "Hypotheses",
      icon: "&#x1F4AC;",
      color: "#8B5CF6",
      bg: "#F5F3FF",
      items: [
        resultat.hypotheses && { label: "Piste clinique", value: resultat.hypotheses },
      ].filter(Boolean),
    },
  ].filter(s => s.items.length > 0);

  const totalItems = sections.reduce((acc, s) => acc + s.items.length, 0);

  useEffect(() => {
    setVisibleItems(0);
    if (totalItems === 0) return;
    let current = 0;
    const interval = setInterval(() => {
      current += 1;
      setVisibleItems(current);
      if (current >= totalItems) clearInterval(interval);
    }, 120);
    return () => clearInterval(interval);
  }, [resultat]);

  const incoherences = detecterIncoherences(resultat);
  const confianceConfig = ({
    haute: { bg: "#F0FDF4", border: "#86EFAC", text: "#166534", dot: "#22C55E", label: "Haute" },
    moyenne: { bg: "#FFFBEB", border: "#FCD34D", text: "#92400E", dot: "#F59E0B", label: "Moyenne" },
    faible: { bg: "#FEF2F2", border: "#FECACA", text: "#991B1B", dot: "#EF4444", label: "Faible" },
  } as any)[resultat.confiance] || { bg: "#F8FAFC", border: "#E2E8F0", text: "#475569", dot: "#94A3B8", label: "?" };

  let itemCounter = 0;

  return (
    <div style={{ marginBottom: 24, borderRadius: 16, border: "1.5px solid #E2E8F0", background: "#ffffff", overflow: "hidden", fontFamily: "'Inter', sans-serif", boxShadow: "0 4px 24px rgba(99,102,241,0.08)" }}>
      <div style={{ padding: "16px 20px", background: "linear-gradient(135deg, #6366F1, #8B5CF6)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: "rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>&#x1F916;</div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: "#ffffff" }}>Retranscription IA</div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.75)" }}>Analyse de ton bilan clinique</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 12px", background: "rgba(255,255,255,0.15)", borderRadius: 20, backdropFilter: "blur(4px)" }}>
            <div style={{ width: 7, height: 7, borderRadius: "50%", background: confianceConfig.dot }} />
            <span style={{ fontSize: 11, fontWeight: 600, color: "#ffffff" }}>Confiance {confianceConfig.label}</span>
          </div>
          <button onClick={onClose} style={{ background: "rgba(255,255,255,0.15)", border: "none", color: "#ffffff", cursor: "pointer", fontSize: 14, width: 28, height: 28, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center" }}>x</button>
        </div>
      </div>

      {resultat.notes_interpretation && (
        <div style={{ padding: "14px 20px", background: "#F8FAFC", borderBottom: "1px solid #E2E8F0", display: "flex", gap: 10, alignItems: "flex-start" }}>
          <span style={{ fontSize: 16, marginTop: 1 }}>&#x1F4AC;</span>
          <p style={{ margin: 0, fontSize: 13, color: "#475569", lineHeight: 1.7, fontStyle: "italic" }}>{resultat.notes_interpretation}</p>
        </div>
      )}

      {incoherences.length > 0 && (
        <div style={{ padding: "12px 20px", borderBottom: "1px solid #FEF3C7", background: "#FFFBEB" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#92400E", textTransform: "uppercase" as const, letterSpacing: "0.06em", marginBottom: 8 }}>&#x26A0; Points a verifier ({incoherences.length})</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {incoherences.map((alerte, idx) => (
              <div key={idx} style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "7px 12px", background: alerte.niveau === "warning" ? "#FEF3C7" : "#EFF6FF", borderRadius: 8, border: `1px solid ${alerte.niveau === "warning" ? "#FCD34D" : "#BFDBFE"}` }}>
                <span style={{ fontSize: 13, marginTop: 1 }}>{alerte.niveau === "warning" ? "&#x26A0;&#xFE0F;" : "&#x2139;&#xFE0F;"}</span>
                <span style={{ fontSize: 12, color: alerte.niveau === "warning" ? "#92400E" : "#1E40AF", lineHeight: 1.5 }}>{alerte.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 16 }}>
        {sections.map((section, si) => (
          <div key={si}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: section.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }} dangerouslySetInnerHTML={{ __html: section.icon }} />
              <span style={{ fontSize: 12, fontWeight: 700, color: section.color, textTransform: "uppercase" as const, letterSpacing: "0.06em" }}>{section.title}</span>
              <div style={{ flex: 1, height: 1, background: "#F1F5F9" }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {section.items.map((item: any, ii: number) => {
                const globalIdx = itemCounter++;
                const visible = visibleItems > globalIdx;
                return (
                  <div key={ii} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 14px", background: visible ? section.bg : "transparent", borderRadius: 8, border: `1px solid ${visible ? "transparent" : "#F1F5F9"}`, opacity: visible ? 1 : 0, transform: visible ? "translateX(0)" : "translateX(-8px)", transition: "all 0.3s ease", }}>
                    <span style={{ fontSize: 12, color: "#64748B", fontWeight: 500 }}>{item.label}</span>
                    <span style={{ fontSize: 13, color: section.color, fontWeight: 700, background: "white", padding: "2px 10px", borderRadius: 6, boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>{item.value}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div style={{ padding: "10px 20px", borderTop: "1px solid #F1F5F9", background: "#F8FAFC", display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 12 }}>&#x2705;</span>
        <span style={{ fontSize: 11, color: "#94A3B8" }}>Formulaire pre-rempli automatiquement -- verifie et corrige si besoin</span>
      </div>
    </div>
  );
};




