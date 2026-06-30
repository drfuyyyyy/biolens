// ════════════════════════════════════════════════════════════════
// Accueil de l'onglet Orthèses — liste des dossiers + nouveau dossier
// + suivi des devis/commandes. Point d'entrée clair (plus de formulaire
// vide auto-créé au chargement).
// ════════════════════════════════════════════════════════════════

import React, { useEffect, useMemo, useState } from "react";
import { useBioLensStore } from "../store/bioLensStore";
import { orthoApi, FabricationOrder } from "../api";

const STATUT_LABELS: Record<FabricationOrder["statut"], string> = {
  devis: "Devis", commande: "Commandé", fabrication: "En fabrication", livre: "Livré", annule: "Annulé",
};
const STATUT_COLORS: Record<FabricationOrder["statut"], string> = {
  devis: "#64748B", commande: "#6366F1", fabrication: "#F59E0B", livre: "#10B981", annule: "#EF4444",
};

export const OrthesesHome: React.FC<{
  onNouveau: () => void;
  onOuvrir: (patientId: string) => void;
}> = ({ onNouveau, onOuvrir }) => {
  const patients = useBioLensStore((s) => s.patients);
  const hydrated = useBioLensStore((s) => s.hydrated);
  const supprimerDossierOrtho = useBioLensStore((s) => s.supprimerDossierOrtho);
  const [query, setQuery] = useState("");
  const [orders, setOrders] = useState<FabricationOrder[]>([]);

  useEffect(() => {
    orthoApi.listOrders().then(setOrders).catch((e) => console.error("[ortho] orders", e));
  }, []);

  const filtres = useMemo(() => {
    const q = query.trim().toLowerCase();
    const named = patients.filter((p) => p.nom || p.prenom);
    if (!q) return named;
    return named.filter((p) => `${p.prenom} ${p.nom}`.toLowerCase().includes(q));
  }, [patients, query]);

  const ordersActifs = orders.filter((o) => o.statut !== "livre" && o.statut !== "annule");

  return (
    <div style={{ maxWidth: 1000, margin: "0 auto", padding: "32px 24px", fontFamily: "'Inter', sans-serif", display: "flex", flexDirection: "column", gap: 20 }}>
      {/* En-tête */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#0F172A" }}>Atelier orthèses</h1>
          <p style={{ margin: "4px 0 0 0", fontSize: 13, color: "#64748B" }}>
            Conception de semelles sur mesure — du bilan clinique au devis de fabrication.
          </p>
        </div>
        <button onClick={onNouveau} style={{
          padding: "12px 22px", background: "linear-gradient(135deg,#14b8a6,#0d9488)", color: "#fff",
          border: "none", borderRadius: 11, fontSize: 14, fontWeight: 700, cursor: "pointer",
          boxShadow: "0 6px 18px rgba(20,184,166,0.32)",
        }}>
          + Nouveau dossier semelle
        </button>
      </div>

      {/* Dossiers */}
      <div style={card}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <h2 style={cardTitle}>Mes dossiers {filtres.length > 0 && <span style={{ color: "#94A3B8", fontWeight: 500 }}>({filtres.length})</span>}</h2>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un patient…"
            style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #E2E8F0", fontSize: 13, width: 240, fontFamily: "'Inter', sans-serif" }}
          />
        </div>

        {!hydrated ? (
          <Empty texte="Chargement des dossiers…" />
        ) : filtres.length === 0 ? (
          <Empty texte={patients.some((p) => p.nom || p.prenom) ? "Aucun résultat." : "Aucun dossier. Crée ton premier dossier semelle."} />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {filtres.map((p) => (
              <div key={p.id} style={ligne}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                  <div style={avatar}>{(p.prenom || p.nom || "?").charAt(0).toUpperCase()}</div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: "#0F172A" }}>{p.prenom} {p.nom}</div>
                    <div style={{ fontSize: 12, color: "#64748B" }}>
                      {[p.age ? `${p.age} ans` : null, p.pointure ? `pointure ${p.pointure}` : null, p.activite].filter(Boolean).join(" · ") || "—"}
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <button onClick={() => onOuvrir(p.id)} style={btnOuvrir}>Ouvrir →</button>
                  <button
                    onClick={() => { if (confirm(`Supprimer le dossier semelle de ${p.prenom} ${p.nom} ?\n(Le patient reste dans l'onglet Dossiers.)`)) supprimerDossierOrtho(p.id); }}
                    style={btnSuppr} title="Supprimer le dossier semelle">🗑</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Devis & commandes */}
      {ordersActifs.length > 0 && (
        <div style={card}>
          <h2 style={{ ...cardTitle, marginBottom: 14 }}>Devis & commandes en cours</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {ordersActifs.map((o) => (
              <div key={o.id} style={ligne}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "#0F172A" }}>{o.patientLabel || "Dossier"}</div>
                  <div style={{ fontSize: 12, color: "#64748B" }}>{o.prix} € · {o.cote} · {new Date(o.createdAt).toLocaleDateString("fr-FR")}</div>
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, padding: "4px 11px", borderRadius: 999, color: STATUT_COLORS[o.statut], background: `${STATUT_COLORS[o.statut]}18` }}>
                  {STATUT_LABELS[o.statut]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const card: React.CSSProperties = { background: "#fff", borderRadius: 16, padding: 24, border: "1px solid #E2E8F0", boxShadow: "0 1px 3px rgba(15,23,42,0.05)" };
const cardTitle: React.CSSProperties = { margin: 0, fontSize: 16, fontWeight: 700, color: "#0F172A" };
const ligne: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px", background: "#F8FAFC", borderRadius: 10, border: "1px solid #E2E8F0" };
const avatar: React.CSSProperties = { width: 38, height: 38, borderRadius: "50%", background: "linear-gradient(135deg,#14b8a6,#0d9488)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 15, flexShrink: 0 };
const btnOuvrir: React.CSSProperties = { padding: "8px 16px", background: "#0F172A", color: "#fff", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer" };
const btnSuppr: React.CSSProperties = { padding: "8px 10px", background: "#FEF2F2", color: "#EF4444", border: "1px solid #FECACA", borderRadius: 8, fontSize: 13, cursor: "pointer" };

const Empty: React.FC<{ texte: string }> = ({ texte }) => (
  <div style={{ padding: "32px 16px", textAlign: "center", color: "#94A3B8", fontSize: 13 }}>{texte}</div>
);
