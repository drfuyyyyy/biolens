import { useMemo } from "react";
import { motion } from "framer-motion";
import { Measurement, Scores, AnalysisResult } from "@/types/posture";
import { AlertTriangle, ArrowDown, ArrowUp, Minus } from "lucide-react";

interface CompensationModuleProps {
  results: Partial<Record<"front" | "back" | "side", AnalysisResult>>;
  globalScores: Scores | null;
}

// ─── TYPES ────────────────────────────────────────────────────────────────────

interface CompensationChain {
  id: string;
  titre: string;
  type: "ascendante" | "descendante" | "mixte";
  probabilite: number;
  severite: "mild" | "moderate" | "significant";
  origine: string;
  etapes: ChainStep[];
  source: string;
  correction_suggeree: string;
}

interface ChainStep {
  segment: string;
  deviation: string;
  consequence: string;
  valeur?: string;
  statut: "origine" | "compensation" | "consequence";
}

interface PathologieDetectee {
  nom: string;
  cote: "G" | "D" | "bilatéral";
  valeur: string;
  norme: string;
  source: string;
  impact: string;
  severite: "mild" | "moderate" | "significant";
}

// ─── ANALYSE CHAÎNES SMEKENS ──────────────────────────────────────────────────

function analyserChainesSmekens(
  measurements: Measurement[],
  scores: Scores
): { chains: CompensationChain[]; pathologies: PathologieDetectee[] } {
  const find = (name: string) =>
    measurements.find((m) => m.name.toLowerCase().includes(name.toLowerCase()) && m.available);

  const chains: CompensationChain[] = [];
  const pathologies: PathologieDetectee[] = [];

  // ── 1. ÉQUIN → CHAÎNE ASCENDANTE (Smekens p.56-57) ──────────────────────
  const chevG = find("angle cheville gauche");
  const chevD = find("angle cheville droite");

  [{ m: chevG, cote: "G" }, { m: chevD, cote: "D" }].forEach(({ m, cote }) => {
    if (m && m.value < 80) {
      const deficit = 90 - m.value;
      pathologies.push({
        nom: "Restriction dorsiflexion (signe d'équin)",
        cote: cote as "G" | "D",
        valeur: `${m.value.toFixed(1)}°`,
        norme: "85°-95° (neutre)",
        source: "Smekens — dorsiflexion min. 10° indispensable",
        impact: "Décollement talonnier précoce → transfert prématuré du poids",
        severite: m.value < 75 ? "significant" : "moderate",
      });

      chains.push({
        id: `equin_${cote}`,
        titre: `Équin fonctionnel ${cote} → Chaîne ascendante`,
        type: "ascendante",
        probabilite: 0.87,
        severite: m.value < 75 ? "significant" : "moderate",
        origine: `Restriction dorsiflexion ${cote} (${m.value.toFixed(1)}°)`,
        source: "Smekens Biomécanique Podologique — chaîne équin",
        correction_suggeree: `Relevé talon ${Math.min(Math.round(deficit * 0.6), 15)}mm côté ${cote} + étirements triceps sural`,
        etapes: [
          {
            segment: `Cheville ${cote}`,
            deviation: `Dorsiflexion réduite à ${m.value.toFixed(1)}°`,
            consequence: "Décollement talonnier précoce",
            valeur: `${m.value.toFixed(1)}°`,
            statut: "origine",
          },
          {
            segment: `Avant-pied ${cote}`,
            deviation: "Pronation compensatrice",
            consequence: "L'avant-pied s'étale pour compenser",
            statut: "compensation",
          },
          {
            segment: `Arrière-pied ${cote}`,
            deviation: "Éversion calcanéenne",
            consequence: "Valgus calcanéen secondaire",
            statut: "compensation",
          },
          {
            segment: `Genou ${cote}`,
            deviation: "Rotation interne tibiale",
            consequence: "Sollicitation ménisque interne",
            statut: "consequence",
          },
          {
            segment: "Bassin",
            deviation: "Antéversion pelvienne",
            consequence: "Hyperlordose lombaire compensatrice",
            statut: "consequence",
          },
        ],
      });
    }
  });

  // ── 2. AVANT-PIED VARUS → CHAÎNE ASCENDANTE (Smekens p.60-62) ───────────
  const valgusG = find("valgus calcanéen gauche");
  const valgusD = find("valgus calcanéen droit");
  const axeG = find("MI gauche");
  const axeD = find("MI droit");

  if (valgusG && valgusG.value > 8 && axeG) {
    const deviationAxe = Math.abs(180 - axeG.value);
    pathologies.push({
      nom: "Avant-pied varus compensé",
      cote: "G",
      valeur: `Valgus calcanéen ${valgusG.value.toFixed(1)}°`,
      norme: "0-6° (Smekens)",
      source: "Smekens — avant-pied varus : calcanéum doit s'éverser d'autant",
      impact: `Déformation valgus calcanéen ${valgusG.value.toFixed(1)}° pour permettre contact du 1er métatarsien`,
      severite: valgusG.value > 12 ? "significant" : "moderate",
    });

    chains.push({
      id: "avantpied_varus_g",
      titre: "Avant-pied varus G → Pied plat valgus apparent",
      type: "ascendante",
      probabilite: 0.82,
      severite: valgusG.value > 12 ? "significant" : "moderate",
      origine: `Avant-pied varus G — calcanéum éversé de ${valgusG.value.toFixed(1)}°`,
      source: "Smekens p.61 — avant-pied varus = pied plat valgus apparent",
      correction_suggeree: `Coin varus intrinsèque ${Math.min(Math.round(valgusG.value * 0.5), 6)}° + élément sous-astragalien`,
      etapes: [
        {
          segment: "Avant-pied G (1er rayon)",
          deviation: "Position varus fixée",
          consequence: "Impossible de faire contact du 1er métatarsien sans compensation",
          statut: "origine",
        },
        {
          segment: "Arrière-pied G",
          deviation: `Éversion calcanéenne ${valgusG.value.toFixed(1)}°`,
          consequence: "Calcanéum s'éverse pour amener la tête M1 au sol",
          valeur: `${valgusG.value.toFixed(1)}°`,
          statut: "compensation",
        },
        {
          segment: "Articulation sous-astragalienne G",
          deviation: "Hyperpronation",
          consequence: "Déverrouillage de la médiotarsienne — pied plat dynamique",
          statut: "compensation",
        },
        {
          segment: `Genou G`,
          deviation: `Valgus ${deviationAxe.toFixed(1)}°`,
          consequence: "Rotation interne tibiale — chute frontale du genou",
          valeur: `${deviationAxe.toFixed(1)}°`,
          statut: "consequence",
        },
        {
          segment: "Hanche G",
          deviation: "Rotation interne",
          consequence: "Surcharge ménisque interne + tendon rotulien",
          statut: "consequence",
        },
      ],
    });
  }

  // ── 3. INÉGALITÉ MI → CHAÎNE DESCENDANTE (Smekens p.53) ─────────────────
  const inegalite = find("inégalité longueur");
  if (inegalite && inegalite.value > 2) {
    const sideShort = inegalite.interpretation?.includes("gauche") ? "D" : "G";
    pathologies.push({
      nom: "Inégalité longueur membres inférieurs",
      cote: "bilatéral",
      valeur: `${inegalite.value.toFixed(1)}%`,
      norme: "< 1% (Smekens — différence > 1/3 = inégalité fonctionnelle)",
      source: "Smekens p.53 — inégalité > 1/3 souvent responsable de plaintes lombaires",
      impact: "Bascule pelvienne → scoliose fonctionnelle → douleurs lombaires",
      severite: inegalite.value > 3 ? "significant" : "moderate",
    });

    chains.push({
      id: "inegalite_mi",
      titre: "Inégalité MI → Bascule pelvienne → Scoliose fonctionnelle",
      type: "descendante",
      probabilite: 0.79,
      severite: inegalite.value > 3 ? "significant" : "moderate",
      origine: `Inégalité MI de ${inegalite.value.toFixed(1)}% — MI ${sideShort === "G" ? "gauche" : "droit"} plus court`,
      source: "Smekens p.53 — inégalité fonctionnelle responsable de lombalgies",
      correction_suggeree: `Talonnette compensatrice ${Math.min(Math.round(inegalite.value * 1.5), 12)}mm côté ${sideShort}`,
      etapes: [
        {
          segment: `MI ${sideShort === "G" ? "gauche" : "droit"}`,
          deviation: `Plus court de ${inegalite.value.toFixed(1)}%`,
          consequence: "Chute de l'épine iliaque postérieure du côté court",
          statut: "origine",
        },
        {
          segment: "Bassin",
          deviation: "Bascule frontale",
          consequence: "Inclinaison pelvienne vers le côté court",
          statut: "compensation",
        },
        {
          segment: "Rachis lombaire",
          deviation: "Inflexion compensatrice",
          consequence: "Scoliose fonctionnelle — convexité vers le côté long",
          statut: "compensation",
        },
        {
          segment: "Rachis dorsal",
          deviation: "Contre-courbure",
          consequence: "Tension asymétrique paravertébrale",
          statut: "consequence",
        },
        {
          segment: "Épaules",
          deviation: "Asymétrie secondaire",
          consequence: "Surcharge rachidienne — cervicalgies possibles",
          statut: "consequence",
        },
      ],
    });
  }

  // ── 4. ANGLE DE MARCHE EXCESSIF → COMPENSATION ROTATIVE (Avagnina) ──────
  const angleG = find("angle de marche pied gauche");
  const angleD = find("angle de marche pied droit");
  const diff = angleG && angleD ? Math.abs(angleG.value - angleD.value) : 0;

  if (diff > 8) {
    chains.push({
      id: "asymetrie_marche",
      titre: "Asymétrie angle de marche → Rotation transverse bassin",
      type: "ascendante",
      probabilite: 0.71,
      severite: diff > 12 ? "significant" : "moderate",
      origine: `Différence angle de marche G/D : ${angleG?.value.toFixed(1)}° vs ${angleD?.value.toFixed(1)}°`,
      source: "Avagnina — asymétrie angle marche = rotation transverse bassin",
      correction_suggeree: "Correction médiotarsienne du côté le plus ouvert",
      etapes: [
        {
          segment: "Pieds",
          deviation: `Asymétrie ${diff.toFixed(1)}° entre G et D`,
          consequence: "Rotation inégale des membres inférieurs",
          statut: "origine",
        },
        {
          segment: "Genoux",
          deviation: "Rotation inégale",
          consequence: "Le côté le plus ouvert fait une rotation externe plus longue",
          statut: "compensation",
        },
        {
          segment: "Bassin",
          deviation: "Rotation transverse asymétrique",
          consequence: "Torsion pelvienne — blocage sacro-iliaque possible",
          statut: "consequence",
        },
      ],
    });
  }

  // ── 5. SCORE GLOBAL FAIBLE = INSTABILITÉ GLOBALE ─────────────────────────
  if (scores.global < 55 && chains.length === 0) {
    chains.push({
      id: "instabilite_globale",
      titre: "Instabilité posturale globale — chaîne mixte",
      type: "mixte",
      probabilite: 0.65,
      severite: "moderate",
      origine: `Score biomécanique global : ${Math.round(scores.global)}/100`,
      source: "Mesquida — instabilité posturale multi-niveaux",
      correction_suggeree: "Orthèse proprioceptive globale — bilan clinique complet recommandé",
      etapes: [
        {
          segment: "Posture globale",
          deviation: `Score ${Math.round(scores.global)}/100`,
          consequence: "Déséquilibres multi-niveaux sans dominante claire",
          statut: "origine",
        },
        {
          segment: "Chaînes musculaires",
          deviation: "Tensions asymétriques",
          consequence: "Fatigue musculaire anormale — risque de blessures",
          statut: "consequence",
        },
      ],
    });
  }

  return { chains, pathologies };
}

// ─── COMPOSANTS UI ────────────────────────────────────────────────────────────

function SeverityDot({ severite }: { severite: "mild" | "moderate" | "significant" }) {
  const colors = {
    mild: "bg-green-500",
    moderate: "bg-amber-500",
    significant: "bg-red-500",
  };
  const labels = { mild: "léger", moderate: "modéré", significant: "significatif" };
  return (
    <span className="flex items-center gap-1">
      <span className={`w-2 h-2 rounded-full ${colors[severite]}`} />
      <span className="text-[10px] font-mono" style={{ color: severite === "significant" ? "#ef4444" : severite === "moderate" ? "#f59e0b" : "#22c55e" }}>
        {labels[severite]}
      </span>
    </span>
  );
}

function ChainStepBadge({ statut }: { statut: ChainStep["statut"] }) {
  const styles = {
    origine: { bg: "hsl(0 80% 50% / 0.15)", border: "hsl(0 80% 50% / 0.4)", text: "hsl(0 80% 70%)", label: "origine" },
    compensation: { bg: "hsl(38 90% 55% / 0.15)", border: "hsl(38 90% 55% / 0.4)", text: "hsl(38 90% 70%)", label: "compensation" },
    consequence: { bg: "hsl(196 90% 48% / 0.1)", border: "hsl(196 90% 48% / 0.3)", text: "hsl(196 90% 65%)", label: "conséquence" },
  };
  const s = styles[statut];
  return (
    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded" style={{ background: s.bg, border: `1px solid ${s.border}`, color: s.text }}>
      {s.label}
    </span>
  );
}

function ChainCard({ chain }: { chain: CompensationChain }) {
  const typeColors = {
    ascendante: { icon: <ArrowUp className="w-3 h-3" />, color: "hsl(196 90% 48%)", bg: "hsl(196 90% 48% / 0.08)" },
    descendante: { icon: <ArrowDown className="w-3 h-3" />, color: "hsl(280 80% 65%)", bg: "hsl(280 80% 65% / 0.08)" },
    mixte: { icon: <Minus className="w-3 h-3" />, color: "hsl(38 90% 55%)", bg: "hsl(38 90% 55% / 0.08)" },
  };
  const tc = typeColors[chain.type];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl p-4 space-y-3"
      style={{ background: tc.bg, border: `1px solid ${tc.color}30` }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-1">
          <span style={{ color: tc.color }}>{tc.icon}</span>
          <span className="font-display text-xs font-medium" style={{ color: tc.color }}>
            {chain.titre}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <SeverityDot severite={chain.severite} />
          <span className="text-[10px] font-mono text-muted-foreground">{Math.round(chain.probabilite * 100)}%</span>
        </div>
      </div>

      {/* Étapes chaîne */}
      <div className="space-y-1.5">
        {chain.etapes.map((step, i) => (
          <div key={i} className="flex items-start gap-2">
            {/* Connecteur vertical */}
            <div className="flex flex-col items-center mt-1">
              <div className="w-1.5 h-1.5 rounded-full" style={{ background: tc.color, opacity: 0.8 }} />
              {i < chain.etapes.length - 1 && (
                <div className="w-px flex-1 mt-0.5" style={{ background: tc.color, opacity: 0.25, minHeight: 12 }} />
              )}
            </div>
            <div className="flex-1 min-w-0 pb-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-mono text-foreground">{step.segment}</span>
                {step.valeur && (
                  <span className="text-[10px] font-mono px-1 rounded" style={{ background: "hsl(220 20% 15%)", color: tc.color }}>
                    {step.valeur}
                  </span>
                )}
                <ChainStepBadge statut={step.statut} />
              </div>
              <div className="text-[10px] font-mono text-muted-foreground mt-0.5">{step.deviation}</div>
              <div className="text-[10px] font-mono text-muted-foreground/70 mt-0.5 italic">→ {step.consequence}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Correction suggérée */}
      <div className="pt-2 border-t border-border/30">
        <div className="text-[10px] font-mono text-muted-foreground">
          <span className="text-green-400 mr-1">✓ Correction :</span>
          {chain.correction_suggeree}
        </div>
        <div className="text-[9px] font-mono text-muted-foreground/50 mt-0.5 italic">{chain.source}</div>
      </div>
    </motion.div>
  );
}

function PathologieCard({ p }: { p: PathologieDetectee }) {
  const colors = {
    mild: { bg: "hsl(158 68% 42% / 0.08)", border: "hsl(158 68% 42% / 0.3)", text: "hsl(158 68% 60%)" },
    moderate: { bg: "hsl(38 90% 55% / 0.08)", border: "hsl(38 90% 55% / 0.3)", text: "hsl(38 90% 65%)" },
    significant: { bg: "hsl(0 80% 50% / 0.08)", border: "hsl(0 80% 50% / 0.3)", text: "hsl(0 80% 65%)" },
  };
  const c = colors[p.severite];

  return (
    <div className="rounded-lg p-3 space-y-1" style={{ background: c.bg, border: `1px solid ${c.border}` }}>
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-mono font-medium" style={{ color: c.text }}>{p.nom}</span>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded" style={{ background: "hsl(220 20% 15%)", color: c.text }}>
          {p.cote} — {p.valeur}
        </span>
      </div>
      <div className="text-[10px] font-mono text-muted-foreground">{p.impact}</div>
      <div className="text-[9px] font-mono text-muted-foreground/60 italic">Norme : {p.norme} — {p.source}</div>
    </div>
  );
}

// ─── COMPOSANT PRINCIPAL ──────────────────────────────────────────────────────

const CompensationModule = ({ results, globalScores }: CompensationModuleProps) => {
  const allMeasurements = useMemo(() => {
    return Object.values(results)
      .filter(Boolean)
      .flatMap((r) => r!.measurements)
      .filter((m) => m.available);
  }, [results]);

  const { chains, pathologies } = useMemo(() => {
    if (!globalScores || allMeasurements.length === 0) {
      return { chains: [], pathologies: [] };
    }
    return analyserChainesSmekens(allMeasurements, globalScores);
  }, [allMeasurements, globalScores]);

  if (allMeasurements.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground font-mono text-sm">
        Lancez une analyse pour voir les chaînes de compensation
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* ── PATHOLOGIES DÉTECTÉES ── */}
      {pathologies.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span className="font-display text-sm text-amber-400 tracking-wider">
              Déviations détectées ({pathologies.length})
            </span>
          </div>
          <div className="space-y-2">
            {pathologies.map((p, i) => <PathologieCard key={i} p={p} />)}
          </div>
        </div>
      )}

      {/* ── CHAÎNES DE COMPENSATION ── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-display text-sm text-primary tracking-wider">
            Chaînes de compensation ({chains.length})
          </span>
          <div className="flex gap-3 text-[10px] font-mono text-muted-foreground">
            <span className="flex items-center gap-1">
              <ArrowUp className="w-3 h-3 text-sky-400" /> ascendante
            </span>
            <span className="flex items-center gap-1">
              <ArrowDown className="w-3 h-3 text-purple-400" /> descendante
            </span>
          </div>
        </div>
        <p className="text-[10px] font-mono text-muted-foreground">
          Analyse basée sur la hiérarchie clinique Smekens (équin → avant-pied → arrière-pied) et Avagnina
        </p>

        {chains.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground font-mono text-sm rounded-lg" style={{ border: "1px solid hsl(var(--border))" }}>
            ✓ Aucune chaîne de compensation significative détectée
          </div>
        ) : (
          <div className="space-y-3">
            {chains.map((chain) => <ChainCard key={chain.id} chain={chain} />)}
          </div>
        )}
      </div>

      {/* ── SCORE GLOBAL ── */}
      {globalScores && (
        <div className="p-3 rounded-lg text-[10px] font-mono text-muted-foreground" style={{ background: "hsl(220 20% 8%)", border: "1px solid hsl(var(--border))" }}>
          Score biomécanique global : {Math.round(globalScores.global)}/100 —
          Symétrie {Math.round(globalScores.symmetry)} · Alignement {Math.round(globalScores.alignment)} · Stabilité {Math.round(globalScores.stability)}
          <br />
          <span className="text-muted-foreground/60 italic">
            ⚠ Ces résultats sont des indicateurs d'aide à la décision — à corréler avec l'examen clinique direct (Smekens, Avagnina, Mesquida)
          </span>
        </div>
      )}
    </div>
  );
};

export default CompensationModule;
