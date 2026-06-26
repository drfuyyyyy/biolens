import { useState, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Landmark, Measurement, Scores } from "@/types/posture";
import { OrthoticCorrection } from "@/components/DigitalTwin3D";
import { computeBiomechanicalMeasurements, computeScores } from "@/lib/poseDetection";
import { Zap, FileText, RotateCcw, ChevronDown, ChevronUp, Footprints, Activity } from "lucide-react";

interface OrthoticSimulatorProps {
  landmarks: Landmark[];
  originalMeasurements: Measurement[];
  originalScores: Scores;
  onCorrectionChange: (correction: OrthoticCorrection) => void;
}

// ─── TYPES ────────────────────────────────────────────────────────────────────

interface OrthoticPrescription {
  type: "rigide" | "semi-rigide" | "souple";
  typeLabel: string;
  leftHeelLift: number;
  rightHeelLift: number;
  leftPronation: number;
  rightPronation: number;
  leftSupination: number;
  rightSupination: number;
  elements: PrescriptionElement[];
  justification: string;
  priorite: "urgente" | "recommandée" | "optionnelle";
}

interface PrescriptionElement {
  nom: string;
  cote: "G" | "D" | "bilatéral";
  valeur: string;
  source: string;
  raison: string;
  zone: "arriere" | "milieu" | "avant" | "global";
}

// ─── PRESCRIPTION AUTOMATIQUE ─────────────────────────────────────────────────
// Basée sur les normes Smekens, Avagnina, Goldcher

function genererPrescription(measurements: Measurement[], scores: Scores): OrthoticPrescription {
  const find = (name: string) => measurements.find((m) => m.name.toLowerCase().includes(name.toLowerCase()) && m.available);

  const elements: PrescriptionElement[] = [];
  let leftHeel = 0, rightHeel = 0;
  let leftPron = 0, rightPron = 0;
  let leftSup = 0, rightSup = 0;
  let priorite: OrthoticPrescription["priorite"] = "optionnelle";
  let type: OrthoticPrescription["type"] = "souple";

  // ── 1. VALGUS CALCANÉEN (Smekens : normal 0-6°, pathologique > 8°) ──
  const valgusG = find("valgus calcanéen gauche");
  const valgusD = find("valgus calcanéen droit");

  if (valgusG && valgusG.value > 6) {
    const correction = Math.min(Math.round((valgusG.value - 6) * 0.8), 6);
    leftSup = correction;
    elements.push({
      nom: "Coin supinateur arrière-pied",
      cote: "G",
      valeur: `${correction}°`,
      source: "Smekens — valgus calcanéen > 6° = correction nécessaire",
      raison: `Valgus calcanéen G mesuré à ${valgusG.value.toFixed(1)}° (norme 0-6°)`,
      zone: "arriere",
    });
    if (valgusG.value > 8) priorite = "urgente";
    else priorite = "recommandée";
    type = valgusG.value > 10 ? "rigide" : "semi-rigide";
  }

  if (valgusD && valgusD.value > 6) {
    const correction = Math.min(Math.round((valgusD.value - 6) * 0.8), 6);
    rightSup = correction;
    elements.push({
      nom: "Coin supinateur arrière-pied",
      cote: "D",
      valeur: `${correction}°`,
      source: "Smekens — valgus calcanéen > 6°",
      raison: `Valgus calcanéen D mesuré à ${valgusD.value.toFixed(1)}° (norme 0-6°)`,
      zone: "arriere",
    });
    if (valgusD.value > 8 && priorite !== "urgente") priorite = "recommandée";
  }

  // ── 2. INÉGALITÉ MI (Avagnina : relever le côté court) ──
  const inegalite = find("inégalité longueur");
  if (inegalite && inegalite.value > 2) {
    const liftMm = Math.min(Math.round(inegalite.value * 1.5), 15);
    const sideShort = inegalite.interpretation?.includes("gauche") ? "G" : "D";
    if (sideShort === "G") leftHeel = Math.max(leftHeel, liftMm);
    else rightHeel = Math.max(rightHeel, liftMm);
    elements.push({
      nom: "Talonnette compensatrice",
      cote: sideShort,
      valeur: `${liftMm}mm`,
      source: "Avagnina — inégalité MI > 2% = compensation talonnière",
      raison: `Inégalité MI de ${inegalite.value.toFixed(1)}% — MI ${sideShort === "G" ? "gauche" : "droit"} plus court`,
      zone: "arriere",
    });
    if (inegalite.value > 3) priorite = "urgente";
    else if (priorite === "optionnelle") priorite = "recommandée";
    type = "semi-rigide";
  }

  // ── 3. ANGLE DE MARCHE EXCESSIF (Avagnina : > 20° = correction) ──
  const angleG = find("angle de marche pied gauche");
  const angleD = find("angle de marche pied droit");

  if (angleG && angleG.value > 20) {
    elements.push({
      nom: "Barre métatarsienne + élément médiotarsien",
      cote: "G",
      valeur: "anti-pronation",
      source: "Avagnina — angle de marche > 20° = rotation externe MI",
      raison: `Angle de marche G à ${angleG.value.toFixed(1)}° — rotation externe excessive`,
      zone: "milieu",
    });
    leftPron = Math.min(Math.round((angleG.value - 20) * 0.5), 5);
    if (priorite === "optionnelle") priorite = "recommandée";
  }

  if (angleD && angleD.value > 20) {
    elements.push({
      nom: "Barre métatarsienne + élément médiotarsien",
      cote: "D",
      valeur: "anti-pronation",
      source: "Avagnina — angle de marche > 20°",
      raison: `Angle de marche D à ${angleD.value.toFixed(1)}° — rotation externe excessive`,
      zone: "milieu",
    });
    rightPron = Math.min(Math.round((angleD.value - 20) * 0.5), 5);
  }

  // ── 4. VOÛTE PLANTAIRE (Goldcher : pied plat = soutien voûte) ──
  const voûteG = find("index voûte plantaire gauche");
  const voûteD = find("index voûte plantaire droite");

  if (voûteG && voûteG.value < 15) {
    elements.push({
      nom: "Soutien voûte interne",
      cote: "G",
      valeur: "éléments naviculaire + cuboïde",
      source: "Goldcher — index voûte < 15% = pied plat",
      raison: `Voûte plantaire G affaissée — index ${voûteG.value.toFixed(1)}% (norme > 15%)`,
      zone: "milieu",
    });
    type = type === "souple" ? "semi-rigide" : type;
    if (priorite === "optionnelle") priorite = "recommandée";
  }

  if (voûteD && voûteD.value < 15) {
    elements.push({
      nom: "Soutien voûte interne",
      cote: "D",
      valeur: "éléments naviculaire + cuboïde",
      source: "Goldcher — index voûte < 15%",
      raison: `Voûte plantaire D affaissée — index ${voûteD.value.toFixed(1)}%`,
      zone: "milieu",
    });
  }

  // ── 5. SCORE GLOBAL FAIBLE = ORTHÈSE COMPLÈTE ──
  if (scores.global < 60) {
    elements.push({
      nom: "Coque talonnière stabilisatrice",
      cote: "bilatéral",
      valeur: "berceaux calcanéens",
      source: "Smekens — instabilité globale",
      raison: `Score biomécanique global de ${Math.round(scores.global)}/100 — instabilité posturale globale`,
      zone: "global",
    });
    type = "rigide";
    if (priorite === "optionnelle") priorite = "recommandée";
  }

  // ── 6. PAS DE PATHOLOGIE = ORTHÈSE PRÉVENTIVE ──
  if (elements.length === 0) {
    elements.push({
      nom: "Semelle de confort proprioceptive",
      cote: "bilatéral",
      valeur: "mousse viscoélastique",
      source: "Mesquida — optimisation posturale",
      raison: "Paramètres dans les normes — semelle de confort préventive recommandée",
      zone: "global",
    });
    type = "souple";
  }

  const justifications: Record<OrthoticPrescription["priorite"], string> = {
    urgente: "Corrections orthétiques urgentes — déviations significatives impactant la chaîne cinétique",
    recommandée: "Corrections orthétiques recommandées — déviations modérées à corriger pour prévenir les compensations",
    optionnelle: "Corrections orthétiques optionnelles — paramètres globalement dans les normes",
  };

  const typeLabels: Record<OrthoticPrescription["type"], string> = {
    rigide: "Orthèse plantaire rigide (résine thermoplastique)",
    "semi-rigide": "Orthèse plantaire semi-rigide (EVA + résine)",
    souple: "Orthèse plantaire souple (mousse viscoélastique)",
  };

  return {
    type,
    typeLabel: typeLabels[type],
    leftHeelLift: leftHeel,
    rightHeelLift: rightHeel,
    leftPronation: leftPron,
    rightPronation: rightPron,
    leftSupination: leftSup,
    rightSupination: rightSup,
    elements,
    justification: justifications[priorite],
    priorite,
  };
}

// ─── SVG SEMELLE ──────────────────────────────────────────────────────────────

function InsoleSVG({
  side, elements, heelLift, pronation, supination,
}: {
  side: "G" | "D";
  elements: PrescriptionElement[];
  heelLift: number;
  pronation: number;
  supination: number;
}) {
  const hasHeel = heelLift > 0;
  const hasPron = pronation > 0;
  const hasSup = supination > 0;
  const hasArch = elements.some((e) => e.nom.includes("voûte") && (e.cote === side || e.cote === "bilatéral"));
  const hasCoque = elements.some((e) => e.nom.includes("coque") && (e.cote === side || e.cote === "bilatéral"));

  return (
    <svg viewBox="0 0 120 220" width="100%" style={{ maxWidth: 110 }}>
      {/* Contour semelle */}
      <path
        d={side === "G"
          ? "M60,10 C85,10 100,30 105,60 C110,90 108,130 100,160 C92,185 75,210 60,215 C45,210 28,185 20,160 C12,130 10,90 15,60 C20,30 35,10 60,10Z"
          : "M60,10 C35,10 20,30 15,60 C10,90 12,130 20,160 C28,185 45,210 60,215 C75,210 92,185 100,160 C108,130 110,90 105,60 C100,30 85,10 60,10Z"
        }
        fill="hsl(220 20% 12%)"
        stroke="hsl(196 90% 48% / 0.4)"
        strokeWidth="1.5"
      />

      {/* Zone talon */}
      <ellipse cx="60" cy="185" rx="30" ry="25"
        fill={hasHeel ? "hsl(38 90% 55% / 0.4)" : "hsl(220 20% 18%)"}
        stroke={hasHeel ? "hsl(38 90% 55%)" : "transparent"}
        strokeWidth="1"
      />
      {hasHeel && (
        <text x="60" y="188" textAnchor="middle" fill="hsl(38 90% 70%)" fontSize="8" fontFamily="monospace">
          +{heelLift}mm
        </text>
      )}

      {/* Zone voûte */}
      <ellipse
        cx={side === "G" ? 45 : 75} cy="135" rx="18" ry="28"
        fill={hasArch ? "hsl(196 90% 48% / 0.35)" : "transparent"}
        stroke={hasArch ? "hsl(196 90% 48%)" : "transparent"}
        strokeWidth="1"
      />
      {hasArch && (
        <text x={side === "G" ? 45 : 75} y="138" textAnchor="middle" fill="hsl(196 90% 70%)" fontSize="7" fontFamily="monospace">
          voûte
        </text>
      )}

      {/* Zone métatarsienne */}
      <ellipse cx="60" cy="75" rx="32" ry="18"
        fill={hasPron || hasSup ? "hsl(158 68% 42% / 0.3)" : "transparent"}
        stroke={hasPron || hasSup ? "hsl(158 68% 42%)" : "transparent"}
        strokeWidth="1"
      />
      {(hasPron || hasSup) && (
        <text x="60" y="78" textAnchor="middle" fill="hsl(158 68% 60%)" fontSize="7" fontFamily="monospace">
          {hasPron ? `pron ${pronation}°` : `sup ${supination}°`}
        </text>
      )}

      {/* Coque talonnière */}
      {hasCoque && (
        <path
          d={side === "G"
            ? "M30,160 C25,170 22,180 25,195 C35,212 50,215 60,215 C70,215 85,212 95,195 C98,180 95,170 90,160"
            : "M30,160 C25,170 22,180 25,195 C35,212 50,215 60,215 C70,215 85,212 95,195 C98,180 95,170 90,160"
          }
          fill="transparent"
          stroke="hsl(280 80% 65%)"
          strokeWidth="2"
          strokeDasharray="4 2"
        />
      )}

      {/* Label côté */}
      <text x="60" y="25" textAnchor="middle" fill="hsl(196 90% 48%)" fontSize="10" fontFamily="monospace" fontWeight="bold">
        {side === "G" ? "GAUCHE" : "DROIT"}
      </text>
    </svg>
  );
}

// ─── BADGE PRIORITÉ ───────────────────────────────────────────────────────────

function PrioriteBadge({ priorite }: { priorite: OrthoticPrescription["priorite"] }) {
  const styles = {
    urgente: "bg-red-500/15 text-red-400 border-red-500/30",
    recommandée: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    optionnelle: "bg-green-500/15 text-green-400 border-green-500/30",
  };
  const labels = {
    urgente: "⚠ Urgente",
    recommandée: "● Recommandée",
    optionnelle: "✓ Optionnelle",
  };
  return (
    <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${styles[priorite]}`}>
      {labels[priorite]}
    </span>
  );
}

// ─── COMPOSANT PRINCIPAL ──────────────────────────────────────────────────────

const defaultCorrection: OrthoticCorrection = {
  leftHeelLift: 0, rightHeelLift: 0,
  leftPronation: 0, rightPronation: 0,
  leftSupination: 0, rightSupination: 0,
};

const OrthoticSimulator = ({
  landmarks, originalMeasurements, originalScores, onCorrectionChange,
}: OrthoticSimulatorProps) => {
  const [correction, setCorrection] = useState<OrthoticCorrection>(defaultCorrection);
  const [mode, setMode] = useState<"prescription" | "manuel">("prescription");
  const [showDetails, setShowDetails] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiText, setAiText] = useState("");
  const [prescriptionApplied, setPrescriptionApplied] = useState(false);

  // Prescription automatique basée sur les mesures
  const prescription = useMemo(() =>
    genererPrescription(originalMeasurements, originalScores),
  [originalMeasurements, originalScores]);

  const updateCorrection = (key: keyof OrthoticCorrection, value: number) => {
    const newC = { ...correction, [key]: value };
    setCorrection(newC);
    onCorrectionChange(newC);
  };

  const appliquerPrescription = useCallback(() => {
    const newC: OrthoticCorrection = {
      leftHeelLift: prescription.leftHeelLift,
      rightHeelLift: prescription.rightHeelLift,
      leftPronation: prescription.leftPronation,
      rightPronation: prescription.rightPronation,
      leftSupination: prescription.leftSupination,
      rightSupination: prescription.rightSupination,
    };
    setCorrection(newC);
    onCorrectionChange(newC);
    setPrescriptionApplied(true);
  }, [prescription]);

  const reset = () => {
    setCorrection(defaultCorrection);
    onCorrectionChange(defaultCorrection);
    setPrescriptionApplied(false);
    setAiText("");
  };

  const genererInterpretationIA = async () => {
    setAiLoading(true);
    try {
      const response = await fetch("http://127.0.0.1:8000/api/analyse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mesures: Object.fromEntries(
            originalMeasurements
              .filter((m) => m.available)
              .map((m) => [m.name, m.value])
          ),
          vue: "front",
          type_demande: "prescription_orthetique",
        }),
      });
      if (response.ok) {
        const data = await response.json();
        setAiText(data.synthese || "");
      }
    } catch {
      setAiText(
        `Prescription générée automatiquement (${prescription.typeLabel}) — ${prescription.elements.length} éléments correcteurs identifiés. ` +
        prescription.elements.map((e) => `${e.nom} (${e.cote}) : ${e.raison}`).join(". ") +
        `. Priorité : ${prescription.priorite}.`
      );
    }
    setAiLoading(false);
  };

  // Recalcul avec corrections
  const correctedLandmarks = useMemo(() => landmarks.map((l) => {
    const nl = { ...l };
    const isLeft = l.name.toLowerCase().includes("gauche");
    const isRight = l.name.toLowerCase().includes("droit");
    if (l.name.toLowerCase().includes("talon") || l.name.toLowerCase().includes("cheville")) {
      const lift = isLeft ? correction.leftHeelLift : isRight ? correction.rightHeelLift : 0;
      nl.y = l.y - lift * 0.001;
    }
    if (l.name.toLowerCase().includes("genou")) {
      const lift = isLeft ? correction.leftHeelLift : isRight ? correction.rightHeelLift : 0;
      nl.y = l.y - lift * 0.0006;
    }
    if (l.name.toLowerCase().includes("eias") || l.name.toLowerCase().includes("bassin")) {
      const avg = (correction.leftHeelLift + correction.rightHeelLift) / 2;
      const diff = correction.rightHeelLift - correction.leftHeelLift;
      nl.y = l.y - avg * 0.0004;
      nl.x = l.x + diff * 0.0002;
    }
    return nl;
  }), [landmarks, correction]);

  const correctedMeasurements = useMemo(() =>
    computeBiomechanicalMeasurements(correctedLandmarks, "front"),
  [correctedLandmarks]);

  const correctedScores = useMemo(() =>
    computeScores(correctedLandmarks, correctedMeasurements),
  [correctedLandmarks, correctedMeasurements]);

  const scoreDelta = correctedScores.global - originalScores.global;
  const hasCorrection = Object.values(correction).some((v) => v !== 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-panel glow-border rounded-xl p-5 space-y-5"
    >
      {/* ── HEADER ── */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display text-sm tracking-wider text-primary flex items-center gap-2">
            <Footprints className="w-4 h-4" />
            Simulation & Prescription Orthétique
          </h3>
          <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
            Prescription automatique basée sur les normes Smekens, Avagnina, Goldcher
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setMode(mode === "prescription" ? "manuel" : "prescription")}
            className="text-[10px] font-mono text-primary/70 hover:text-primary px-2 py-1 rounded border border-border transition-colors"
          >
            {mode === "prescription" ? "Mode manuel" : "Prescription auto"}
          </button>
          {hasCorrection && (
            <button onClick={reset} className="text-[10px] font-mono text-destructive hover:text-destructive/80 px-2 py-1 rounded bg-destructive/10 transition-colors">
              <RotateCcw className="w-3 h-3 inline mr-1" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* ── MODE PRESCRIPTION AUTOMATIQUE ── */}
      {mode === "prescription" && (
        <div className="space-y-4">

          {/* Carte prescription */}
          <div className="rounded-lg p-4 space-y-3" style={{ border: "1px solid hsl(196 90% 48% / 0.25)", background: "hsl(196 90% 48% / 0.05)" }}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-display text-xs text-primary">Prescription suggérée</span>
                <PrioriteBadge priorite={prescription.priorite} />
              </div>
              <span className="text-[10px] font-mono text-muted-foreground">{prescription.typeLabel}</span>
            </div>

            <p className="text-[11px] text-muted-foreground font-mono">{prescription.justification}</p>

            {/* Visualisation semelles */}
            <div className="flex gap-4 justify-center py-2">
              <div className="text-center">
                <InsoleSVG
                  side="G"
                  elements={prescription.elements}
                  heelLift={prescription.leftHeelLift}
                  pronation={prescription.leftPronation}
                  supination={prescription.leftSupination}
                />
              </div>
              <div className="text-center">
                <InsoleSVG
                  side="D"
                  elements={prescription.elements}
                  heelLift={prescription.rightHeelLift}
                  pronation={prescription.rightPronation}
                  supination={prescription.rightSupination}
                />
              </div>
            </div>

            {/* Légende */}
            <div className="flex flex-wrap gap-3 text-[10px] font-mono">
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-sm inline-block" style={{ background: "hsl(38 90% 55% / 0.4)", border: "1px solid hsl(38 90% 55%)" }} />
                Talonnette
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-sm inline-block" style={{ background: "hsl(196 90% 48% / 0.35)", border: "1px solid hsl(196 90% 48%)" }} />
                Voûte
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-sm inline-block" style={{ background: "hsl(158 68% 42% / 0.3)", border: "1px solid hsl(158 68% 42%)" }} />
                Métatarse
              </span>
            </div>

            {/* Éléments détaillés */}
            <button
              onClick={() => setShowDetails(!showDetails)}
              className="flex items-center gap-1 text-[10px] font-mono text-muted-foreground hover:text-foreground transition-colors"
            >
              {showDetails ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              {prescription.elements.length} éléments correcteurs
            </button>

            <AnimatePresence>
              {showDetails && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-2"
                >
                  {prescription.elements.map((el, i) => (
                    <div key={i} className="p-2 rounded-md text-[10px] font-mono space-y-0.5" style={{ background: "hsl(220 20% 10%)", border: "1px solid hsl(var(--border))" }}>
                      <div className="flex items-center gap-2">
                        <span className="text-primary font-medium">{el.nom}</span>
                        <span className="px-1.5 py-0.5 rounded text-[9px]" style={{ background: "hsl(196 90% 48% / 0.15)", color: "hsl(196 90% 65%)" }}>
                          {el.cote} — {el.valeur}
                        </span>
                      </div>
                      <div className="text-muted-foreground">{el.raison}</div>
                      <div className="text-muted-foreground/60 italic">{el.source}</div>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Boutons action */}
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={appliquerPrescription}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-[11px] font-mono transition-all"
              style={{
                background: prescriptionApplied ? "hsl(158 68% 42% / 0.2)" : "hsl(196 90% 48% / 0.15)",
                border: `1px solid ${prescriptionApplied ? "hsl(158 68% 42% / 0.4)" : "hsl(196 90% 48% / 0.4)"}`,
                color: prescriptionApplied ? "hsl(158 68% 60%)" : "hsl(196 90% 65%)",
              }}
            >
              <Zap className="w-3.5 h-3.5" />
              {prescriptionApplied ? "✓ Appliquée sur le jumeau" : "Appliquer sur le jumeau 3D"}
            </button>

            <button
              onClick={genererInterpretationIA}
              disabled={aiLoading}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-[11px] font-mono transition-all"
              style={{
                background: "hsl(280 80% 60% / 0.1)",
                border: "1px solid hsl(280 80% 60% / 0.3)",
                color: "hsl(280 80% 70%)",
                opacity: aiLoading ? 0.6 : 1,
              }}
            >
              <FileText className="w-3.5 h-3.5" />
              {aiLoading ? "Génération IA..." : "Interprétation IA"}
            </button>
          </div>

          {/* Texte IA */}
          <AnimatePresence>
            {aiText && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3 rounded-lg text-[11px] font-mono leading-relaxed"
                style={{ background: "hsl(280 80% 60% / 0.08)", border: "1px solid hsl(280 80% 60% / 0.2)", color: "hsl(280 80% 80%)" }}
              >
                <div className="flex items-center gap-1 mb-2 text-[10px] text-muted-foreground">
                  <Activity className="w-3 h-3" />
                  Interprétation clinique IA
                </div>
                {aiText}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* ── MODE MANUEL ── */}
      {mode === "manuel" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { side: "Pied Gauche", heel: "leftHeelLift", pron: "leftPronation", sup: "leftSupination" },
            { side: "Pied Droit", heel: "rightHeelLift", pron: "rightPronation", sup: "rightSupination" },
          ].map((foot) => (
            <div key={foot.side} className="space-y-3 p-3 rounded-lg bg-muted/20">
              <span className="data-label">{foot.side}</span>
              {[
                { label: "Talonnette", key: foot.heel as keyof OrthoticCorrection, max: 20, unit: "mm" },
                { label: "Coin pronateur", key: foot.pron as keyof OrthoticCorrection, max: 10, unit: "°" },
                { label: "Coin supinateur", key: foot.sup as keyof OrthoticCorrection, max: 10, unit: "°" },
              ].map((ctrl) => (
                <div key={ctrl.key}>
                  <div className="flex justify-between">
                    <span className="text-[10px] font-mono text-muted-foreground">{ctrl.label}</span>
                    <span className="text-[10px] font-mono text-primary">{correction[ctrl.key]}{ctrl.unit}</span>
                  </div>
                  <input
                    type="range" min={0} max={ctrl.max} step={1}
                    value={correction[ctrl.key]}
                    onChange={(e) => updateCorrection(ctrl.key, Number(e.target.value))}
                    className="w-full h-1 bg-muted rounded-full appearance-none cursor-pointer accent-primary"
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* ── IMPACT BIOMÉCANIQUE ── */}
      <AnimatePresence>
        {hasCorrection && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-3"
          >
            <div className="flex items-center gap-2">
              <div className="w-1 h-4 rounded bg-primary" />
              <span className="data-label">Impact biomécanique simulé</span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "Score global", orig: originalScores.global, corr: correctedScores.global },
                { label: "Symétrie", orig: originalScores.symmetry, corr: correctedScores.symmetry },
                { label: "Alignement", orig: originalScores.alignment, corr: correctedScores.alignment },
                { label: "Stabilité", orig: originalScores.stability, corr: correctedScores.stability },
              ].map((item) => {
                const delta = item.corr - item.orig;
                return (
                  <div key={item.label} className="p-3 rounded-lg bg-muted/20 text-center">
                    <span className="data-label block">{item.label}</span>
                    <div className="flex items-center justify-center gap-1 mt-1">
                      <span className="font-mono text-lg text-foreground">{Math.round(item.corr)}</span>
                      {delta !== 0 && (
                        <span className={`text-xs font-mono ${delta > 0 ? "text-green-400" : "text-red-400"}`}>
                          {delta > 0 ? "+" : ""}{delta.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <div className="text-[9px] text-muted-foreground mt-0.5">avant: {Math.round(item.orig)}</div>
                  </div>
                );
              })}
            </div>

            {scoreDelta > 2 && (
              <div className="p-2 rounded-md text-[10px] font-mono text-green-400" style={{ background: "hsl(158 68% 42% / 0.1)", border: "1px solid hsl(158 68% 42% / 0.25)" }}>
                ✓ La correction améliore le score global de +{scoreDelta.toFixed(1)} points
              </div>
            )}

            <p className="text-[9px] font-mono text-muted-foreground italic">
              ⚠ Simulation hypothétique — à corréler impérativement avec l'évaluation clinique directe.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default OrthoticSimulator;
