import { useNavigate } from "react-router-dom";
import { ArrowLeft, FileText } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { FactureRapideForm } from "@/components/FactureRapide/FactureRapideForm";

// ── Module « Factures rapides » ───────────────────────────────────────────────
// Page autonome. Le moteur vit dans <FactureRapideForm /> et est aussi réutilisé
// dans chaque dossier patient (pré-rempli avec le nom/prénom).

const FacturesRapides = () => {
  const navigate = useNavigate();

  return (
    <div style={{ minHeight: "100vh", background: "hsl(240 6% 97%)", fontFamily: "'Inter', sans-serif" }}>
      <AppHeader />
      <main style={{ maxWidth: 1080, margin: "0 auto", padding: "24px 20px 120px" }}>
        {/* En-tête */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
          <button onClick={() => navigate("/gestion")} style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", cursor: "pointer", color: "hsl(240 5% 45%)", fontSize: 14 }}>
            <ArrowLeft size={18} /> Gestion
          </button>
          <div style={{ flex: 1 }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: "hsl(210 88% 50% / 0.1)", border: "1.5px solid hsl(210 88% 50% / 0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <FileText size={22} color="hsl(210 88% 44%)" strokeWidth={1.8} />
          </div>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: "hsl(240 5% 12%)", margin: 0 }}>Factures rapides</h1>
            <p style={{ fontSize: 13, color: "hsl(240 5% 50%)", margin: "2px 0 0" }}>Génère une facture PDF en quelques secondes.</p>
          </div>
        </div>

        <FactureRapideForm />
      </main>
    </div>
  );
};

export default FacturesRapides;
