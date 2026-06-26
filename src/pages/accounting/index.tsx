import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  BookOpen,
  TrendingUp,
  Receipt,
  FileBarChart2,
  ChevronRight,
  Loader2,
  AlertTriangle,
  Package,
  Landmark,
} from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { API_BASE } from "@/lib/api";

const BACKEND = API_BASE;

function formatEuro(v: number) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(v);
}

export default function AccountingDashboard() {
  const navigate = useNavigate();
  const year = new Date().getFullYear();

  const { data, isLoading } = useQuery({
    queryKey: ["accounting-report", year],
    queryFn: async () => {
      const res = await fetch(`${BACKEND}/api/accounting/report/${year}`);
      if (!res.ok) throw new Error("Erreur");
      return res.json();
    },
    staleTime: 60_000,
  });

  const groups = [
    {
      title: "1 · Saisir",
      subtitle: "Au quotidien — les recettes sont automatiques depuis tes soins",
      items: [
        { icon: Receipt, label: "Dépenses", desc: "Date · montant · motif", path: "/comptabilite/depenses", color: "hsl(38 92% 40%)" },
        { icon: Package, label: "Immobilisations & amortissements", desc: "Matériel amorti sur plusieurs années", path: "/comptabilite/immobilisations", color: "hsl(265 60% 50%)" },
      ],
    },
    {
      title: "2 · Déclarer",
      subtitle: "Ce que tu dois à l'État, estimé automatiquement",
      items: [
        { icon: FileBarChart2, label: "Déclaration 2035 & impôt", desc: "Bénéfice + impôt sur le revenu estimé", path: "/comptabilite/2035", color: "hsl(195 85% 35%)" },
        { icon: Landmark, label: "Cotisations sociales", desc: "URSSAF / CARPIMKO détaillées", path: "/comptabilite/cotisations", color: "hsl(38 92% 40%)" },
      ],
    },
    {
      title: "3 · Consulter",
      subtitle: "Journaux et statistiques d'activité",
      items: [
        { icon: BookOpen, label: "Journal des recettes", desc: "Encaissements + export CSV", path: "/comptabilite/journaux", color: "hsl(142 72% 30%)" },
        { icon: TrendingUp, label: "Statistiques annuelles", desc: "CA, soins, modes de paiement", path: "/comptabilite/bilan", color: "hsl(200 90% 45%)" },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <AppHeader />
      <main style={{ flex: 1, maxWidth: 900, margin: "0 auto", width: "100%", padding: "24px 20px" }}>
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 20, fontWeight: 700, color: "hsl(240 10% 10%)" }}>
            Comptabilité BNC
          </h1>
          <p style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 55%)", marginTop: 3 }}>
            Journaux automatiques · Formulaire 2035 préparatoire
          </p>
        </div>

        {/* Chiffres clés */}
        {isLoading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 24 }}>
            <Loader2 width={18} height={18} className="animate-spin" style={{ color: "hsl(245 58% 51%)" }} />
          </div>
        ) : data ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 24 }}>
            <div style={{ padding: "16px 20px", borderRadius: 12, border: "1px solid hsl(142 72% 30% / 0.25)", background: "hsl(142 72% 30% / 0.04)" }}>
              <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(142 72% 25%)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Recettes {year}</div>
              <div style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 20, fontWeight: 700, color: "hsl(142 72% 20%)" }}>{formatEuro(data.recettes.total)}</div>
            </div>
            <div style={{ padding: "16px 20px", borderRadius: 12, border: "1px solid hsl(38 92% 40% / 0.25)", background: "hsl(38 92% 40% / 0.04)" }}>
              <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(38 92% 30%)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Dépenses {year}</div>
              <div style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 20, fontWeight: 700, color: "hsl(38 92% 25%)" }}>{formatEuro(data.depenses.total)}</div>
            </div>
            <div style={{ padding: "16px 20px", borderRadius: 12, border: "1px solid hsl(265 60% 50% / 0.25)", background: "hsl(265 60% 50% / 0.04)" }}>
              <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(265 60% 42%)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Amortissements</div>
              <div style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 20, fontWeight: 700, color: "hsl(265 60% 38%)" }}>{formatEuro(data.amortissements?.total ?? 0)}</div>
            </div>
            <div style={{ padding: "16px 20px", borderRadius: 12, border: "1px solid hsl(245 58% 51% / 0.25)", background: "hsl(245 58% 51% / 0.04)" }}>
              <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(245 58% 45%)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Résultat estimé</div>
              <div style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 20, fontWeight: 700, color: data.resultatEstime >= 0 ? "hsl(142 72% 20%)" : "hsl(0 72% 40%)" }}>
                {formatEuro(data.resultatEstime)}
              </div>
            </div>
          </div>
        ) : null}

        {/* Alertes */}
        {data?.alerts?.length > 0 && (
          <div style={{ marginBottom: 20, display: "flex", flexDirection: "column", gap: 6 }}>
            {data.alerts.map((alert: string, i: number) => (
              <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "10px 14px", borderRadius: 9, background: "hsl(38 92% 40% / 0.07)", border: "1px solid hsl(38 92% 40% / 0.2)" }}>
                <AlertTriangle width={13} height={13} style={{ color: "hsl(38 92% 35%)", marginTop: 1, flexShrink: 0 }} />
                <span style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(38 92% 30%)" }}>{alert}</span>
              </div>
            ))}
          </div>
        )}

        {/* Sections groupées */}
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          {groups.map((g) => (
            <div key={g.title}>
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 13, fontWeight: 700, color: "hsl(240 10% 18%)", letterSpacing: "0.02em" }}>{g.title}</div>
                <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 55%)", marginTop: 2 }}>{g.subtitle}</div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12 }}>
                {g.items.map((s) => (
                  <motion.button
                    key={s.path}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    onClick={() => navigate(s.path)}
                    style={{
                      display: "flex", alignItems: "center", gap: 14,
                      padding: "14px 16px",
                      borderRadius: 12, border: "1px solid hsl(240 6% 88%)",
                      background: "#fff", cursor: "pointer", textAlign: "left",
                    }}
                    whileHover={{ boxShadow: "0 2px 10px -3px rgba(99,102,241,0.12)" }}
                  >
                    <div style={{
                      width: 38, height: 38, borderRadius: 10,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      background: `${s.color}12`, border: `1px solid ${s.color}25`, flexShrink: 0,
                    }}>
                      <s.icon width={16} height={16} style={{ color: s.color }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 14, fontWeight: 600, color: "hsl(240 10% 10%)" }}>{s.label}</div>
                      <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 9.5, color: "hsl(240 5% 55%)", marginTop: 2 }}>{s.desc}</div>
                    </div>
                    <ChevronRight width={14} height={14} style={{ color: "hsl(240 5% 65%)", flexShrink: 0 }} />
                  </motion.button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 20, padding: "12px 16px", borderRadius: 10, background: "hsl(195 85% 35% / 0.05)", border: "1px solid hsl(195 85% 35% / 0.15)" }}>
          <p style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(195 85% 25%)", lineHeight: 1.6 }}>
            BioLens assiste votre comptabilité — il ne remplace pas votre expert-comptable. Le bilan 2035 généré est un document préparatoire.
          </p>
        </div>
      </main>
    </div>
  );
}
