import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, FileBarChart2, Info } from "lucide-react";
import { useNavigate } from "react-router-dom";
import AppHeader from "@/components/AppHeader";
import { API_BASE } from "@/lib/api";

const BACKEND = API_BASE;
const mono = "IBM Plex Mono, monospace";
const grotesk = "Space Grotesk, sans-serif";

function euro(v: number) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(v);
}
function pct(v: number) {
  return `${(v * 100).toFixed(1).replace(".", ",")} %`;
}

interface Report {
  year: number;
  recettes: { total: number; byCategory: Record<string, number> };
  depenses: { total: number; byCategory: Record<string, number> };
  amortissements?: { total: number };
  resultatEstime: number;
  legalNotice: string;
}

// ── Barème de l'impôt sur le revenu (indicatif, révisé chaque année) ──────────
const BRACKETS = [
  { upTo: 11497, rate: 0 },
  { upTo: 29315, rate: 0.11 },
  { upTo: 83823, rate: 0.30 },
  { upTo: 180294, rate: 0.41 },
  { upTo: Infinity, rate: 0.45 },
];
function impotParPart(q: number): number {
  let tax = 0, prev = 0;
  for (const b of BRACKETS) {
    if (q > b.upTo) { tax += (b.upTo - prev) * b.rate; prev = b.upTo; }
    else { tax += (q - prev) * b.rate; break; }
  }
  return Math.max(tax, 0);
}
function tmiPart(q: number): number {
  for (const b of BRACKETS) if (q <= b.upTo) return b.rate;
  return 0.45;
}

export default function Form2035Page() {
  const navigate = useNavigate();
  const year = new Date().getFullYear();
  const [parts, setParts] = useState("1");
  const [autresRevenus, setAutresRevenus] = useState("");
  // Estimation grossière des cotisations sociales (URSSAF + CARPIMKO) — module précis à venir.
  const [tauxCotis, setTauxCotis] = useState("25");

  const { data, isLoading } = useQuery<Report>({
    queryKey: ["accounting-report", year],
    queryFn: async () => (await fetch(`${BACKEND}/api/accounting/report/${year}`)).json(),
    staleTime: 30_000,
  });

  const benefice = data?.resultatEstime ?? 0;
  const autres = parseFloat(autresRevenus.replace(",", ".")) || 0;
  const nbParts = Math.max(parseFloat(parts.replace(",", ".")) || 1, 1);
  const revenuImposable = Math.max(benefice + autres, 0);
  const quotient = revenuImposable / nbParts;
  const ir = impotParPart(quotient) * nbParts;
  const tmi = tmiPart(quotient);
  const tauxMoyen = revenuImposable > 0 ? ir / revenuImposable : 0;

  const cotisations = Math.max(benefice, 0) * ((parseFloat(tauxCotis.replace(",", ".")) || 0) / 100);
  const reste = benefice - ir - cotisations;

  const card: React.CSSProperties = { background: "#fff", borderRadius: 14, border: "1px solid hsl(240 6% 88%)", padding: 20, marginBottom: 16 };
  const label: React.CSSProperties = { fontFamily: mono, fontSize: 10, color: "hsl(240 5% 50%)", marginBottom: 4 };
  const input: React.CSSProperties = { width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", fontFamily: mono, fontSize: 13, outline: "none", boxSizing: "border-box" };

  const Row = ({ k, v, strong, color }: { k: string; v: string; strong?: boolean; color?: string }) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid hsl(240 6% 94%)" }}>
      <span style={{ fontFamily: mono, fontSize: 12, color: color || "hsl(240 5% 40%)", fontWeight: strong ? 700 : 400 }}>{k}</span>
      <span style={{ fontFamily: grotesk, fontSize: strong ? 15 : 13, fontWeight: strong ? 800 : 600, color: color || "hsl(240 10% 15%)" }}>{v}</span>
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <AppHeader />
      <main style={{ flex: 1, maxWidth: 760, margin: "0 auto", width: "100%", padding: "24px 20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
          <button onClick={() => navigate("/comptabilite")}
            style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid hsl(240 6% 88%)", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <ArrowLeft width={14} height={14} />
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <FileBarChart2 width={18} height={18} style={{ color: "hsl(195 85% 35%)" }} />
            <h1 style={{ fontFamily: grotesk, fontSize: 18, fontWeight: 700, color: "hsl(240 10% 10%)" }}>Déclaration 2035 & impôt estimé {year}</h1>
          </div>
        </div>

        {isLoading || !data ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
            <Loader2 width={18} height={18} className="animate-spin" style={{ color: "hsl(195 85% 35%)" }} />
          </div>
        ) : (
          <>
            {/* ── Récapitulatif 2035 ── */}
            <div style={card}>
              <div style={{ fontFamily: grotesk, fontSize: 14, fontWeight: 700, color: "hsl(240 10% 12%)", marginBottom: 10 }}>Récapitulatif 2035 (BNC — déclaration contrôlée)</div>

              <Row k="Recettes encaissées" v={euro(data.recettes.total)} color="hsl(142 72% 28%)" />
              {Object.entries(data.depenses.byCategory).map(([k, v]) => (
                <Row key={k} k={`— ${k}`} v={`– ${euro(v)}`} />
              ))}
              <Row k="Total dépenses professionnelles" v={`– ${euro(data.depenses.total)}`} color="hsl(38 92% 32%)" />
              <Row k="Dotation aux amortissements" v={`– ${euro(data.amortissements?.total ?? 0)}`} color="hsl(265 60% 42%)" />
              <div style={{ marginTop: 6 }}>
                <Row k="= Bénéfice imposable (résultat)" v={euro(benefice)} strong color={benefice >= 0 ? "hsl(142 72% 22%)" : "hsl(0 72% 40%)"} />
              </div>
            </div>

            {/* ── Estimation de l'impôt ── */}
            <div style={card}>
              <div style={{ fontFamily: grotesk, fontSize: 14, fontWeight: 700, color: "hsl(240 10% 12%)", marginBottom: 12 }}>Estimation de ton impôt sur le revenu</div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 16 }}>
                <div>
                  <div style={label}>Nombre de parts</div>
                  <input type="number" step="0.5" min="1" value={parts} onChange={(e) => setParts(e.target.value)} style={input} />
                </div>
                <div>
                  <div style={label}>Autres revenus foyer (€)</div>
                  <input type="number" value={autresRevenus} onChange={(e) => setAutresRevenus(e.target.value)} placeholder="0" style={input} />
                </div>
                <div>
                  <div style={label}>Taux cotisations (%)</div>
                  <input type="number" value={tauxCotis} onChange={(e) => setTauxCotis(e.target.value)} style={input} />
                </div>
              </div>

              <Row k="Revenu imposable du foyer" v={euro(revenuImposable)} />
              <Row k="Quotient (revenu / parts)" v={euro(quotient)} />
              <Row k="Tranche marginale (TMI)" v={pct(tmi)} />
              <Row k="Taux moyen d'imposition" v={pct(tauxMoyen)} />
              <div style={{ marginTop: 6 }}>
                <Row k="≈ Impôt sur le revenu" v={euro(ir)} strong color="hsl(245 58% 45%)" />
              </div>
            </div>

            {/* ── Ce qu'il te reste ── */}
            <div style={card}>
              <div style={{ fontFamily: grotesk, fontSize: 14, fontWeight: 700, color: "hsl(240 10% 12%)", marginBottom: 10 }}>Ce qu'il te reste, net (estimation)</div>
              <Row k="Bénéfice" v={euro(benefice)} />
              <Row k="– Impôt sur le revenu (sur ta part)" v={`– ${euro(ir)}`} color="hsl(245 58% 45%)" />
              <Row k="– Cotisations sociales (URSSAF/CARPIMKO)" v={`– ${euro(cotisations)}`} color="hsl(38 92% 32%)" />
              <div style={{ marginTop: 6 }}>
                <Row k="≈ Reste estimé" v={euro(reste)} strong color={reste >= 0 ? "hsl(142 72% 22%)" : "hsl(0 72% 40%)"} />
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 12, padding: "10px 12px", borderRadius: 9, background: "hsl(38 92% 40% / 0.07)", border: "1px solid hsl(38 92% 40% / 0.2)" }}>
                <Info width={14} height={14} style={{ color: "hsl(38 92% 35%)", flexShrink: 0, marginTop: 1 }} />
                <span style={{ fontFamily: mono, fontSize: 10.5, color: "hsl(38 92% 28%)", lineHeight: 1.6 }}>
                  Les <strong>cotisations sociales</strong> sont ici une estimation grossière (taux modifiable). Le module URSSAF/CARPIMKO précis arrive ensuite.
                </span>
              </div>
            </div>

            {/* Avertissement légal */}
            <div style={{ padding: "12px 14px", borderRadius: 10, background: "hsl(195 85% 35% / 0.05)", border: "1px solid hsl(195 85% 35% / 0.15)" }}>
              <span style={{ fontFamily: mono, fontSize: 10, color: "hsl(195 85% 25%)", lineHeight: 1.6 }}>
                {data.legalNotice} Barème de l'impôt indicatif (révisé chaque année) ; le calcul ne tient pas compte du plafonnement du quotient familial, de la décote ni des crédits/réductions d'impôt.
              </span>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
