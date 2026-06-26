import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Download, BookOpen, Loader2 } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { API_BASE } from "@/lib/api";

const BACKEND = API_BASE;

function formatEuro(v: number) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(v);
}

async function fetchSoins(year: number, month: number) {
  const y = year;
  const m = String(month).padStart(2, "0");
  const from = `${y}-${m}-01`;
  const lastDay = new Date(y, month, 0).getDate();
  const to = `${y}-${m}-${lastDay}`;
  const res = await fetch(`${BACKEND}/api/soins/list?from=${from}&to=${to}&statut=fait`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.soins || data || [];
}

export default function JournalsPage() {
  const navigate = useNavigate();
  const year = new Date().getFullYear();
  const [month, setMonth] = useState(new Date().getMonth() + 1);

  const { data: soins, isLoading } = useQuery({
    queryKey: ["journal-recettes", year, month],
    queryFn: () => fetchSoins(year, month),
    staleTime: 60_000,
  });

  const monthNames = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

  function exportCsv() {
    const rows = soins || [];
    const header = "Date,Patient,Acte,Mode paiement,Montant\n";
    const lines = rows.map((s: any) =>
      `"${s.session?.date || ""}","${s.patient?.nom || ""} ${s.patient?.prenom || ""}","${s.code_acte || ""}","${s.mode_paiement || ""}","${s.montant_total || 0}"`
    ).join("\n");
    const blob = new Blob([header + lines], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `journal-recettes-${year}-${String(month).padStart(2, "0")}.csv`;
    a.click();
  }

  const total = (soins || []).reduce((acc: number, s: any) => acc + (s.montant_total || s.montant || 0), 0);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <AppHeader />
      <main style={{ flex: 1, maxWidth: 900, margin: "0 auto", width: "100%", padding: "24px 20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
          <button
            onClick={() => navigate("/comptabilite")}
            style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid hsl(240 6% 88%)", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
          >
            <ArrowLeft width={14} height={14} />
          </button>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 18, fontWeight: 700, color: "hsl(240 10% 10%)" }}>Journal des recettes</h1>
            <p style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 55%)", marginTop: 2 }}>Généré automatiquement depuis le module Facturation</p>
          </div>
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, background: "#fff", cursor: "pointer" }}
          >
            {monthNames.map((m, i) => <option key={i + 1} value={i + 1}>{m} {year}</option>)}
          </select>
          <button
            onClick={exportCsv}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", background: "#fff", cursor: "pointer", fontFamily: "IBM Plex Mono, monospace", fontSize: 12 }}
          >
            <Download width={12} height={12} /> Exporter CSV
          </button>
        </div>

        {!isLoading && soins && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 16px", borderRadius: 10, background: "hsl(142 72% 30% / 0.06)", border: "1px solid hsl(142 72% 30% / 0.15)", marginBottom: 16 }}>
            <span style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(142 72% 25%)" }}>Total recettes — {monthNames[month - 1]}</span>
            <span style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 16, fontWeight: 700, color: "hsl(142 72% 20%)" }}>{formatEuro(total)}</span>
          </div>
        )}

        {isLoading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
            <Loader2 width={18} height={18} className="animate-spin" style={{ color: "hsl(245 58% 51%)" }} />
          </div>
        ) : (
          <div style={{ borderRadius: 12, border: "1px solid hsl(240 6% 88%)", background: "#fff", overflow: "hidden" }}>
            {(!soins || soins.length === 0) ? (
              <div style={{ padding: 32, textAlign: "center", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(240 5% 60%)" }}>
                <BookOpen width={24} height={24} style={{ margin: "0 auto 10px", opacity: 0.3, display: "block" }} />
                Aucune recette ce mois-ci
              </div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "hsl(240 5% 97%)", borderBottom: "1px solid hsl(240 6% 90%)" }}>
                    {["Date", "Patient", "Acte", "Mode de paiement", "Montant"].map((h) => (
                      <th key={h} style={{ textAlign: "left", padding: "9px 14px", fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 50%)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {soins.map((s: any) => (
                    <tr key={s.id} style={{ borderBottom: "1px solid hsl(240 6% 93%)" }}>
                      <td style={{ padding: "9px 14px", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(240 5% 40%)" }}>
                        {s.session?.date ? new Date(s.session.date + "T12:00:00").toLocaleDateString("fr-FR", { day: "2-digit", month: "short" }) : "—"}
                      </td>
                      <td style={{ padding: "9px 14px", fontFamily: "Space Grotesk, sans-serif", fontSize: 12, color: "hsl(240 10% 15%)" }}>
                        {s.patient?.prenom} {s.patient?.nom}
                      </td>
                      <td style={{ padding: "9px 14px", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(240 5% 45%)" }}>
                        {s.code_acte}
                      </td>
                      <td style={{ padding: "9px 14px", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(240 5% 50%)", textTransform: "uppercase" }}>
                        {s.mode_paiement || (s.tiers_payant_am ? "Tiers payant" : "—")}
                      </td>
                      <td style={{ padding: "9px 14px", fontFamily: "Space Grotesk, sans-serif", fontSize: 13, fontWeight: 600, color: "hsl(142 72% 25%)" }}>
                        {formatEuro(s.montant_total || s.montant || 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
