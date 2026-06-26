import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Shield, BookOpen, UserCheck, ChevronRight } from "lucide-react";
import AppHeader from "@/components/AppHeader";

export default function CompliancePage() {
  const navigate = useNavigate();

  const modules = [
    {
      icon: BookOpen,
      title: "Registre des traitements",
      desc: "Art. 30 RGPD — liste de tous les traitements de données effectués dans BioLens. Pré-rempli, exportable en PDF.",
      path: "/conformite/registre",
      color: "hsl(245 58% 51%)",
    },
    {
      icon: Shield,
      title: "Journal d'audit",
      desc: "Historique de toutes les actions sensibles : consultations, modifications, connexions. Filtrable, exportable en CSV.",
      path: "/conformite/audit",
      color: "hsl(0 72% 45%)",
    },
    {
      icon: UserCheck,
      title: "Droits patients",
      desc: "Exercez les droits RGPD depuis la fiche de chaque patient : exporter les données, anonymiser, ou supprimer.",
      path: "/patients",
      color: "hsl(142 72% 30%)",
    },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <AppHeader />
      <main style={{ flex: 1, maxWidth: 800, margin: "0 auto", width: "100%", padding: "32px 20px" }}>
        <div style={{ marginBottom: 32 }}>
          <h1
            style={{
              fontFamily: "Space Grotesk, sans-serif",
              fontSize: 22,
              fontWeight: 700,
              color: "hsl(240 10% 10%)",
              marginBottom: 6,
            }}
          >
            Conformité RGPD
          </h1>
          <p
            style={{
              fontFamily: "IBM Plex Mono, monospace",
              fontSize: 11,
              color: "hsl(240 5% 50%)",
              lineHeight: 1.6,
              maxWidth: 600,
            }}
          >
            BioLens génère automatiquement les outils de conformité. Vous restez responsable de traitement — BioLens vous outille pour être en règle.
          </p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {modules.map((m, i) => (
            <motion.button
              key={m.path}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              onClick={() => navigate(m.path)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 16,
                padding: "18px 20px",
                borderRadius: 12,
                border: "1px solid hsl(240 6% 88%)",
                background: "#fff",
                cursor: "pointer",
                textAlign: "left",
                transition: "box-shadow 0.15s",
              }}
              whileHover={{ boxShadow: "0 2px 12px -3px rgba(99,102,241,0.15)" }}
            >
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 11,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: `${m.color}12`,
                  border: `1px solid ${m.color}25`,
                  flexShrink: 0,
                }}
              >
                <m.icon width={18} height={18} style={{ color: m.color }} />
              </div>
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    fontFamily: "Space Grotesk, sans-serif",
                    fontSize: 14,
                    fontWeight: 600,
                    color: "hsl(240 10% 10%)",
                    marginBottom: 3,
                  }}
                >
                  {m.title}
                </div>
                <div
                  style={{
                    fontFamily: "IBM Plex Mono, monospace",
                    fontSize: 11,
                    color: "hsl(240 5% 50%)",
                    lineHeight: 1.5,
                  }}
                >
                  {m.desc}
                </div>
              </div>
              <ChevronRight width={16} height={16} style={{ color: "hsl(240 5% 65%)", flexShrink: 0 }} />
            </motion.button>
          ))}
        </div>

        <div
          style={{
            marginTop: 32,
            padding: "14px 18px",
            borderRadius: 10,
            background: "hsl(245 58% 51% / 0.04)",
            border: "1px solid hsl(245 58% 51% / 0.12)",
          }}
        >
          <p
            style={{
              fontFamily: "IBM Plex Mono, monospace",
              fontSize: 10,
              color: "hsl(245 58% 40%)",
              lineHeight: 1.7,
            }}
          >
            <strong>Note légale :</strong> BioLens est un outil d'aide à la conformité. Il ne constitue pas un conseil juridique. En cas de doute sur vos obligations RGPD, consultez un professionnel du droit ou le site de la CNIL (cnil.fr).
          </p>
        </div>
      </main>
    </div>
  );
}
