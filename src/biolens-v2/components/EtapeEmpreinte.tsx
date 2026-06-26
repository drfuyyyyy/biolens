import React, { useState, useRef, useEffect } from "react";
import { useBioLensStore } from "../store/bioLensStore";
import { AnalyseEmpreinte, createEmptyAnalyseEmpreinte } from "../types";
import { analyserEmpreinte, empreinteVersBilan } from "../moteur/moteurEmpreinte";

// ================================================================
// VISUALISEUR EMPREINTE
// ================================================================
const VisualiseurEmpreinte: React.FC<{
  image: string;
  zones: { zone: string; pourcentage: number; intensite: number }[];
  typeVoute: string | null;
  scorePronation: number;
  cote: "gauche" | "droit";
}> = ({ image, zones, typeVoute, scorePronation, cote }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current || !image) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d")!;
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      // Overlay zones colorees
      const zoneColors: Record<string, string> = {
        talon: "rgba(239,68,68,0.3)",
        medio: "rgba(99,102,241,0.3)",
        "avant-pied": "rgba(16,185,129,0.3)",
        orteils: "rgba(245,158,11,0.3)",
      };
      const zonePositions: Record<string, number> = {
        talon: 0,
        medio: 0.25,
        "avant-pied": 0.70,
        orteils: 0.88,
      };
      const zoneHeights: Record<string, number> = {
        talon: 0.25,
        medio: 0.45,
        "avant-pied": 0.18,
        orteils: 0.12,
      };

      zones.forEach(z => {
        ctx.fillStyle = zoneColors[z.zone] || "rgba(0,0,0,0.1)";
        const y = zonePositions[z.zone] * img.height;
        const h = zoneHeights[z.zone] * img.height;
        ctx.fillRect(0, y, img.width, h);

        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.font = `bold ${Math.max(12, img.width * 0.08)}px Inter`;
        ctx.textAlign = "center";
        ctx.fillText(`${z.pourcentage}%`, img.width / 2, y + h / 2);
      });
    };
    img.src = image;
  }, [image, zones]);

  const pronationLabel = scorePronation > 3 ? "Pronateur" : scorePronation < -3 ? "Supinateur" : "Neutre";
  const pronationColor = scorePronation > 3 ? "#6366F1" : scorePronation < -3 ? "#F97316" : "#10B981";
  const vouteLabels: Record<string, string> = {
    "plate": "Pied plat", "normale": "Voute normale", "creuse": "Pied creux", "tres-creuse": "Pied tres creux",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ position: "relative", borderRadius: 12, overflow: "hidden", border: "1px solid #E2E8F0" }}>
        <canvas ref={canvasRef} style={{ width: "100%", height: "auto", display: "block" }} />
        <div style={{ position: "absolute", top: 8, left: 8, display: "flex", gap: 6 }}>
          <span style={{ padding: "3px 8px", background: pronationColor, color: "#fff", borderRadius: 6, fontSize: 11, fontWeight: 700 }}>{pronationLabel}</span>
          {typeVoute && <span style={{ padding: "3px 8px", background: "#0F172A", color: "#fff", borderRadius: 6, fontSize: 11, fontWeight: 700 }}>{vouteLabels[typeVoute] || typeVoute}</span>}
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        {zones.map(z => {
          const colors: Record<string, string> = { talon: "#EF4444", medio: "#6366F1", "avant-pied": "#10B981", orteils: "#F59E0B" };
          const color = colors[z.zone] || "#64748B";
          return (
            <div key={z.zone} style={{ padding: "8px 12px", background: "#F8FAFC", borderRadius: 8, border: "1px solid #E2E8F0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: color }} />
                <span style={{ fontSize: 11, color: "#64748B", fontWeight: 500, textTransform: "capitalize" as const }}>{z.zone}</span>
              </div>
              <span style={{ fontSize: 12, fontWeight: 700, color }}>{z.pourcentage}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ================================================================
// ZONE DE DEPOT IMAGE
// ================================================================
const ZoneDepot: React.FC<{
  cote: "gauche" | "droit";
  image: string | null;
  onImage: (base64: string) => void;
  loading: boolean;
}> = ({ cote, image, onImage, loading }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => onImage(e.target?.result as string);
    reader.readAsDataURL(file);
  };
  return (
    <div>
      {image ? (
        <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          <button onClick={() => inputRef.current?.click()} style={{ padding: "6px 12px", background: "#F1F5F9", border: "1px solid #E2E8F0", borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: "pointer", color: "#475569" }}>Changer</button>
          <button onClick={() => onImage("")} style={{ padding: "6px 12px", background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: "pointer", color: "#EF4444" }}>Supprimer</button>
        </div>
      ) : (
        <div onClick={() => inputRef.current?.click()} style={{ border: "2px dashed #C7D2FE", borderRadius: 12, padding: "32px 16px", textAlign: "center", cursor: "pointer", background: loading ? "#F8FAFC" : "#FAFBFF", transition: "all 150ms" }}>
          {loading ? (
            <div style={{ fontSize: 13, color: "#6366F1", fontWeight: 600 }}>Analyse en cours...</div>
          ) : (
            <>
              <div style={{ fontSize: 36, marginBottom: 8 }}>&#x1F4F8;</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#475569", marginBottom: 4 }}>Photo empreinte {cote}</div>
              <div style={{ fontSize: 11, color: "#94A3B8" }}>JPG, PNG -- empreinte a l encre ou papier</div>
            </>
          )}
        </div>
      )}
      <input ref={inputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
    </div>
  );
};

// ================================================================
// COMPARAISON GAUCHE / DROITE
// ================================================================
const ComparaisonAsymetrie: React.FC<{ analyse: AnalyseEmpreinte }> = ({ analyse }) => {
  if (!analyse.typeVouteGauche && !analyse.typeVouteDroit) return null;
  const diff = Math.abs(analyse.surfaceMedioGauche - analyse.surfaceMedioDroit);
  const asymetrie = diff > 15;
  return (
    <div style={{ padding: 16, background: asymetrie ? "#FFFBEB" : "#F0FDF4", border: `1px solid ${asymetrie ? "#FCD34D" : "#86EFAC"}`, borderRadius: 12 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: asymetrie ? "#92400E" : "#166534", marginBottom: 10 }}>
        {asymetrie ? "&#x26A0; Asymetrie detectee" : "&#x2705; Pieds symetriques"}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        {[
          { label: "Gauche", voute: analyse.typeVouteGauche, medio: analyse.surfaceMedioGauche, pronation: analyse.scorePronationGauche },
          { label: "Droit", voute: analyse.typeVouteDroit, medio: analyse.surfaceMedioDroit, pronation: analyse.scorePronationDroit },
        ].map(p => (
          <div key={p.label} style={{ padding: 12, background: "white", borderRadius: 8, border: "1px solid #E2E8F0" }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#0F172A", marginBottom: 8 }}>Pied {p.label}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
                <span style={{ color: "#64748B" }}>Voute</span>
                <span style={{ fontWeight: 600, color: "#0F172A" }}>{p.voute || "--"}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
                <span style={{ color: "#64748B" }}>Medio-pied</span>
                <span style={{ fontWeight: 600, color: "#6366F1" }}>{p.medio}%</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
                <span style={{ color: "#64748B" }}>Pronation</span>
                <span style={{ fontWeight: 600, color: p.pronation > 2 ? "#6366F1" : p.pronation < -2 ? "#F97316" : "#10B981" }}>
                  {p.pronation > 2 ? `+${p.pronation} Pronateur` : p.pronation < -2 ? `${p.pronation} Supinateur` : "Neutre"}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
      {asymetrie && (
        <div style={{ marginTop: 10, fontSize: 12, color: "#92400E" }}>
          Difference medio-pied : {diff}% -- verifier compensation rachidienne et ILMI
        </div>
      )}
    </div>
  );
};

// ================================================================
// COMPOSANT PRINCIPAL
// ================================================================
export const EtapeEmpreinte: React.FC = () => {
  const consultation = useBioLensStore((s) => s.getCurrentConsultation());
  const updateConsultation = useBioLensStore((s) => s.updateCurrentConsultation);
  const [analyse, setAnalyse] = useState<AnalyseEmpreinte>(createEmptyAnalyseEmpreinte());
  const [imageG, setImageG] = useState<string | null>(null);
  const [imageD, setImageD] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [etapeLoading, setEtapeLoading] = useState("");
  const [tempsEcoule, setTempsEcoule] = useState(0);
  const [done, setDone] = useState(false);
  const [applique, setApplique] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const timerRef = useRef<any>(null);

  if (!consultation) return null;

  const peutAnalyser = !!imageG && !!imageD && !loading;

  const lancerAnalyse = async () => {
    setLoading(true);
    setDone(false);
    setTempsEcoule(0);
    setApplique(false);
    timerRef.current = setInterval(() => setTempsEcoule(t => t + 1), 1000);
    try {
      setEtapeLoading("Analyse empreinte gauche...");
      const resultG = await analyserEmpreinte(imageG!, "gauche");
      setEtapeLoading("Analyse empreinte droite...");
      const resultD = await analyserEmpreinte(imageD!, "droit");
      setEtapeLoading("Comparaison bilaterale...");
      await new Promise(r => setTimeout(r, 600));
      const next: AnalyseEmpreinte = {
        ...createEmptyAnalyseEmpreinte(),
        ...resultG,
        ...resultD,
        imageGauche: imageG,
        imageDroit: imageD,
      };
      const asymetrie = !!(next.typeVouteGauche && next.typeVouteDroit && next.typeVouteGauche !== next.typeVouteDroit);
      const diffMedio = Math.abs(next.surfaceMedioGauche - next.surfaceMedioDroit);
      next.asymetrieDetectee = asymetrie || diffMedio > 15;
      next.asymetrieDescription = asymetrie
        ? `Voute ${next.typeVouteGauche} gauche vs ${next.typeVouteDroit} droit`
        : diffMedio > 15 ? `Difference medio-pied : ${diffMedio}%` : "";
      setAnalyse(next);
      setDone(true);
    } finally {
      clearInterval(timerRef.current);
      setLoading(false);
      setEtapeLoading("");
    }
  };

  const appliquerAuBilan = () => {
    const patch = empreinteVersBilan(analyse);
    updateConsultation({
      bilan: { ...consultation.bilan, ...patch },
      analyseEmpreinte: analyse,
    });
    setApplique(true);
  };

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ background: "#ffffff", borderRadius: 16, padding: 24, border: "1px solid #E2E8F0", boxShadow: "0 1px 3px rgba(15,23,42,0.05)" }}>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#0F172A" }}>Analyse Empreinte Plantaire</h2>
            <p style={{ margin: "4px 0 0 0", fontSize: 13, color: "#64748B" }}>Deposez les 2 empreintes puis lancez l analyse</p>
          </div>
          {done && !applique && (
            <button onClick={appliquerAuBilan} style={{ padding: "10px 18px", background: "linear-gradient(135deg, #6366F1, #8B5CF6)", color: "#fff", border: "none", borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
              Appliquer au bilan
            </button>
          )}
          {applique && (
            <div style={{ padding: "8px 14px", background: "#F0FDF4", border: "1px solid #86EFAC", borderRadius: 8, fontSize: 12, color: "#166534", fontWeight: 600 }}>
              &#x2705; Applique au bilan
            </div>
          )}
        </div>

        {showGuide && (
          <div style={{ marginBottom: 20, borderRadius: 12, border: "1px solid #E2E8F0", overflow: "hidden" }}>
            <div style={{ padding: "12px 16px", background: "#0F172A", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: "#ffffff" }}>Comment ca marche ?</span>
              <button onClick={() => setShowGuide(false)} style={{ background: "rgba(255,255,255,0.15)", border: "none", color: "#ffffff", borderRadius: 6, fontSize: 11, padding: "3px 10px", cursor: "pointer" }}>Masquer</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 0 }}>
              {[
                { num: "1", titre: "Prends les 2 photos", desc: "Empreinte a l encre sur papier blanc. Photo en vue du dessus, lumiere naturelle.", color: "#6366F1" },
                { num: "2", titre: "Lance l analyse", desc: "L IA analyse les 2 pieds simultanement : voute, pronation, zones d appui, asymetries.", color: "#8B5CF6" },
                { num: "3", titre: "Applique au bilan", desc: "Les resultats pre-remplissent le bilan et calibrent ta semelle 3D automatiquement.", color: "#10B981" },
              ].map((s, i) => (
                <div key={i} style={{ padding: "16px 20px", borderRight: i < 2 ? "1px solid #E2E8F0" : "none", borderTop: "1px solid #E2E8F0" }}>
                  <div style={{ width: 28, height: 28, borderRadius: 8, background: s.color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, color: "#fff", marginBottom: 10 }}>{s.num}</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#0F172A", marginBottom: 6 }}>{s.titre}</div>
                  <div style={{ fontSize: 12, color: "#64748B", lineHeight: 1.6 }}>{s.desc}</div>
                </div>
              ))}
            </div>
            <div style={{ padding: "10px 16px", background: "#F8FAFC", borderTop: "1px solid #E2E8F0", fontSize: 11, color: "#94A3B8" }}>
              Si la photo est floue ou mal cadree, Groq Vision prend le relais automatiquement.
            </div>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
          <ZoneDepot cote="gauche" image={imageG} onImage={setImageG} loading={false} />
          <ZoneDepot cote="droit" image={imageD} onImage={setImageD} loading={false} />
        </div>

        <button
          onClick={lancerAnalyse}
          disabled={!peutAnalyser}
          style={{
            width: "100%", padding: "16px", marginBottom: 20,
            background: peutAnalyser ? "linear-gradient(135deg, #6366F1, #8B5CF6)" : "#E2E8F0",
            color: peutAnalyser ? "#ffffff" : "#94A3B8",
            border: "none", borderRadius: 12, fontSize: 15, fontWeight: 700,
            cursor: peutAnalyser ? "pointer" : "not-allowed",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 12,
            transition: "all 200ms",
          }}
        >
          {loading ? (
            <>
              <SpinnerIcon />
              <span>{etapeLoading} ({tempsEcoule}s)</span>
            </>
          ) : !imageG || !imageD ? (
            <span>Deposez les 2 empreintes pour analyser</span>
          ) : (
            <span>Analyser les 2 empreintes</span>
          )}
        </button>

        {done && (
          <>
            <ComparaisonBilaterale analyse={analyse} />
            <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              {analyse.imageGauche && <VisualiseurEmpreinte image={analyse.imageGauche} zones={analyse.zonesGauche} typeVoute={analyse.typeVouteGauche} scorePronation={analyse.scorePronationGauche} cote="gauche" />}
              {analyse.imageDroit && <VisualiseurEmpreinte image={analyse.imageDroit} zones={analyse.zonesDroit} typeVoute={analyse.typeVouteDroit} scorePronation={analyse.scorePronationDroit} cote="droit" />}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const SpinnerIcon: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ animation: "spin 0.8s linear infinite" }}>
    <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
  </svg>
);

const ComparaisonBilaterale: React.FC<{ analyse: AnalyseEmpreinte }> = ({ analyse }) => {
  const diffMedio = Math.abs(analyse.surfaceMedioGauche - analyse.surfaceMedioDroit);
  const asymetrie = analyse.asymetrieDetectee;
  const rows = [
    { label: "Type de voute", g: analyse.typeVouteGauche || "--", d: analyse.typeVouteDroit || "--", alerte: analyse.typeVouteGauche !== analyse.typeVouteDroit },
    { label: "Surface medio-pied", g: `${analyse.surfaceMedioGauche}%`, d: `${analyse.surfaceMedioDroit}%`, alerte: diffMedio > 15 },
    { label: "Score pronation", g: analyse.scorePronationGauche > 0 ? `+${analyse.scorePronationGauche}` : `${analyse.scorePronationGauche}`, d: analyse.scorePronationDroit > 0 ? `+${analyse.scorePronationDroit}` : `${analyse.scorePronationDroit}`, alerte: Math.abs(analyse.scorePronationGauche - analyse.scorePronationDroit) > 3 },
    { label: "Largeur avant-pied", g: analyse.largeurAvantPiedGauche.toFixed(2), d: analyse.largeurAvantPiedDroit.toFixed(2), alerte: Math.abs(analyse.largeurAvantPiedGauche - analyse.largeurAvantPiedDroit) > 0.3 },
  ];
  return (
    <div style={{ borderRadius: 12, border: `1.5px solid ${asymetrie ? "#FCD34D" : "#86EFAC"}`, overflow: "hidden" }}>
      <div style={{ padding: "12px 16px", background: asymetrie ? "#FFFBEB" : "#F0FDF4", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: asymetrie ? "#92400E" : "#166534" }}>
          {asymetrie ? "Asymetrie detectee" : "Pieds symetriques"}
        </span>
        {asymetrie && <span style={{ fontSize: 12, color: "#92400E" }}>{analyse.asymetrieDescription}</span>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 120px 120px", background: "#F8FAFC", padding: "8px 16px", borderBottom: "1px solid #E2E8F0" }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: "#64748B" }}>MESURE</span>
        <span style={{ fontSize: 11, fontWeight: 600, color: "#6366F1", textAlign: "center" as const }}>GAUCHE</span>
        <span style={{ fontSize: 11, fontWeight: 600, color: "#6366F1", textAlign: "center" as const }}>DROIT</span>
      </div>
      {rows.map((row, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 120px 120px", padding: "10px 16px", borderBottom: "1px solid #F1F5F9", background: row.alerte ? "#FFFBEB" : "#ffffff" }}>
          <span style={{ fontSize: 12, color: "#475569", display: "flex", alignItems: "center", gap: 6 }}>
            {row.alerte && <span style={{ color: "#F59E0B", fontSize: 14 }}>&#x26A0;</span>}
            {row.label}
          </span>
          <span style={{ fontSize: 13, fontWeight: 600, color: "#0F172A", textAlign: "center" as const }}>{row.g}</span>
          <span style={{ fontSize: 13, fontWeight: 600, color: "#0F172A", textAlign: "center" as const }}>{row.d}</span>
        </div>
      ))}
    </div>
  );
};
