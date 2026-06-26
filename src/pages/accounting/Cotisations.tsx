import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Landmark, Info } from "lucide-react";
import { useNavigate } from "react-router-dom";
import AppHeader from "@/components/AppHeader";
import { API_BASE } from "@/lib/api";

const BACKEND = API_BASE;
const mono = "IBM Plex Mono, monospace";
const grotesk = "Space Grotesk, sans-serif";

function euro(v: number) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(v);
}

interface Composant { label: string; taux: string; montant: number; note: string; }
interface CotisData {
  year: number;
  benefice: number;
  passAnnuel: number;
  composants: Composant[];
  total: number;
  tauxGlobal: number;
  notice: string;
}

export default function CotisationsPage() {
  const navigate = useNavigate();
  const year = new Date().getFullYear();
  const [revenu, setRevenu] = useState("");

  const override = revenu.trim() ? parseFloat(revenu.replace(",", ".")) : null;
  const { data, isLoading } = useQuery<CotisData>({
    queryKey: ["cotisations", year, override],
    queryFn: async () => {
      const url = `${BACKEND}/api/accounting/cotisations/${year}` + (override != null && !isNaN(override) ? `?revenu=${override}` : "");
      return (await fetch(url)).json();
    },
    staleTime: 30_000,
  });

  const card: React.CSSProperties = { background: "#fff", borderRadius: 14, border: "1px solid hsl(240 6% 88%)", padding: 20, marginBottom: 16 };
  const input: React.CSSProperties = { width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", fontFamily: mono, fontSize: 13, outline: "none", boxSizing: "border-box" };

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
            <Landmark width={18} height={18} style={{ color: "hsl(38 92% 40%)" }} />
            <h1 style={{ fontFamily: grotesk, fontSize: 18, fontWeight: 700, color: "hsl(240 10% 10%)" }}>Cotisations sociales {year}</h1>
          </div>
        </div>

        {isLoading || !data ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
            <Loader2 width={18} height={18} className="animate-spin" style={{ color: "hsl(38 92% 40%)" }} />
          </div>
        ) : (
          <>
            {/* Base de calcul */}
            <div style={card}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, alignItems: "end" }}>
                <div>
                  <div style={{ fontFamily: mono, fontSize: 10, color: "hsl(240 5% 50%)", marginBottom: 4 }}>Revenu de référence (€)</div>
                  <input type="number" value={revenu} onChange={(e) => setRevenu(e.target.value)}
                    placeholder={`Bénéfice réel : ${data.benefice.toFixed(0)}`} style={input} />
                  <div style={{ fontFamily: mono, fontSize: 9, color: "hsl(240 5% 55%)", marginTop: 4 }}>
                    Vide = bénéfice 2035 réel. Saisis un montant pour simuler (revenu prévisionnel).
                  </div>
                </div>
                <div style={{ padding: "12px 16px", borderRadius: 10, background: "hsl(38 92% 40% / 0.06)", border: "1px solid hsl(38 92% 40% / 0.18)" }}>
                  <div style={{ fontFamily: mono, fontSize: 10, color: "hsl(38 92% 30%)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Cotisations totales</div>
                  <div style={{ fontFamily: grotesk, fontSize: 22, fontWeight: 800, color: "hsl(38 92% 25%)", marginTop: 2 }}>{euro(data.total)}</div>
                  <div style={{ fontFamily: mono, fontSize: 9, color: "hsl(38 92% 32%)", marginTop: 2 }}>
                    soit {(data.tauxGlobal * 100).toFixed(1).replace(".", ",")} % du bénéfice ({euro(data.benefice)})
                  </div>
                </div>
              </div>
            </div>

            {/* Détail */}
            <div style={card}>
              <div style={{ fontFamily: grotesk, fontSize: 14, fontWeight: 700, color: "hsl(240 10% 12%)", marginBottom: 8 }}>Détail des cotisations</div>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid hsl(240 6% 88%)" }}>
                    {["Cotisation", "Taux", "Montant"].map((h, k) => (
                      <th key={h} style={{ textAlign: k === 2 ? "right" : "left", padding: "6px 8px", fontFamily: mono, fontSize: 9, color: "hsl(240 5% 50%)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.composants.map((c) => (
                    <tr key={c.label} style={{ borderBottom: "1px solid hsl(240 6% 94%)" }}>
                      <td style={{ padding: "8px 8px", fontFamily: grotesk, fontSize: 12.5, color: "hsl(240 10% 18%)", fontWeight: 600 }}>
                        {c.label}
                        {c.note && <div style={{ fontFamily: mono, fontSize: 9, color: "hsl(240 5% 55%)", fontWeight: 400, marginTop: 1 }}>{c.note}</div>}
                      </td>
                      <td style={{ padding: "8px 8px", fontFamily: mono, fontSize: 10.5, color: "hsl(240 5% 45%)" }}>{c.taux}</td>
                      <td style={{ padding: "8px 8px", textAlign: "right", fontFamily: grotesk, fontSize: 13, fontWeight: 600, color: "hsl(38 92% 28%)" }}>{euro(c.montant)}</td>
                    </tr>
                  ))}
                  <tr>
                    <td colSpan={2} style={{ padding: "10px 8px", fontFamily: grotesk, fontSize: 13, fontWeight: 800, color: "hsl(240 10% 12%)" }}>Total cotisations</td>
                    <td style={{ padding: "10px 8px", textAlign: "right", fontFamily: grotesk, fontSize: 16, fontWeight: 800, color: "hsl(38 92% 22%)" }}>{euro(data.total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Avertissement */}
            <div style={{ display: "flex", gap: 8, padding: "12px 14px", borderRadius: 10, background: "hsl(38 92% 40% / 0.06)", border: "1px solid hsl(38 92% 40% / 0.2)" }}>
              <Info width={14} height={14} style={{ color: "hsl(38 92% 35%)", flexShrink: 0, marginTop: 1 }} />
              <span style={{ fontFamily: mono, fontSize: 10, color: "hsl(38 92% 28%)", lineHeight: 1.6 }}>{data.notice}</span>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
