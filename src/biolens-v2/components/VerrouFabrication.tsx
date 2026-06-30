// ════════════════════════════════════════════════════════════════
// Verrou de fabrication (monétisation par paire)
//  - Aperçu / réglages : gratuits et illimités
//  - Export STL/spec + commande : débloqués une fois par paire (payant)
//  - Hôte (toi) : tout gratuit, illimité (VITE_OWNER_MODE != "false")
//  - "Voir en tant que client" : laisse l'hôte tester le paywall
//
// Le paiement est SIMULÉ ici. Le point d'accroche Stripe est marqué ci-dessous.
// ════════════════════════════════════════════════════════════════

import React, { useState } from "react";
import { useBioLensStore } from "../store/bioLensStore";
import { billingApi } from "../api";

// Tarif de déblocage d'une paire (€) — ajustable.
export const PRIX_DEBLOCAGE_PAIRE = 39;

// L'install est en mode hôte sauf si VITE_OWNER_MODE="false" (build pilote/client).
function envOwnerMode(): boolean {
  return (import.meta.env.VITE_OWNER_MODE as string | undefined) !== "false";
}

export interface Verrou {
  autorise: boolean;         // l'export/commande est autorisé (hôte ou paire débloquée)
  hote: boolean;             // accès hôte gratuit actif
  garde: (action: () => void) => void; // exécute l'action si autorisé, sinon ouvre le paywall
  modal: React.ReactNode;    // à rendre dans le composant
}

export function useVerrou(): Verrou {
  const consultation = useBioLensStore((s) => s.getCurrentConsultation());
  const deverrouiller = useBioLensStore((s) => s.deverrouillerPaire);
  const simulerClient = useBioLensStore((s) => s.simulerClient);

  const [open, setOpen] = useState(false);
  const [paiement, setPaiement] = useState(false);

  const hote = envOwnerMode() && !simulerClient;
  const autorise = hote || !!consultation?.deverrouille;

  const garde = (action: () => void) => {
    if (autorise) action();
    else setOpen(true);
  };

  const confirmerPaiement = async () => {
    setPaiement(true);
    try {
      // 1) Crée la session de paiement (Stripe réel si clés présentes, sinon simulation).
      const r = await billingApi.checkout({ consultationId: consultation?.id, montant: PRIX_DEBLOCAGE_PAIRE });
      // 2a) Stripe réel : redirection vers la page de paiement.
      //     Au retour sur success_url, l'app devra confirmer puis débloquer.
      if (!r.simulation && r.url) {
        window.location.href = r.url;
        return;
      }
      // 2b) Simulation (pas de clés Stripe) : confirmation immédiate.
      await billingApi.confirm({ consultationId: consultation?.id, sessionId: r.sessionId });
      deverrouiller();
      setOpen(false);
    } catch (e) {
      console.error("[billing] paiement", e);
    } finally {
      setPaiement(false);
    }
  };

  const modal = open ? (
    <PaywallModal
      prix={PRIX_DEBLOCAGE_PAIRE}
      paiement={paiement}
      onPayer={confirmerPaiement}
      onClose={() => !paiement && setOpen(false)}
    />
  ) : null;

  return { autorise, hote, garde, modal };
}

// ── Modal paywall ────────────────────────────────────────────────
const PaywallModal: React.FC<{
  prix: number;
  paiement: boolean;
  onPayer: () => void;
  onClose: () => void;
}> = ({ prix, paiement, onPayer, onClose }) => (
  <div onClick={onClose} style={{
    position: "fixed", inset: 0, zIndex: 1100, background: "rgba(15,23,42,0.6)",
    backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center",
  }}>
    <div onClick={(e) => e.stopPropagation()} style={{
      width: "min(420px, calc(100vw - 32px))", background: "#fff", borderRadius: 18,
      padding: 28, boxShadow: "0 24px 64px rgba(0,0,0,0.28)", fontFamily: "'Inter', sans-serif", textAlign: "center",
    }}>
      <div style={{ fontSize: 32, marginBottom: 8 }}>🔓</div>
      <h2 style={{ margin: "0 0 6px 0", fontSize: 19, fontWeight: 700, color: "#0F172A" }}>
        Débloquer cette paire de semelles
      </h2>
      <p style={{ margin: "0 0 18px 0", fontSize: 13, color: "#64748B", lineHeight: 1.5 }}>
        L'aperçu et les réglages sont gratuits. Pour exporter le STL / la spec et lancer la
        fabrication, débloque cette paire (une seule fois).
      </p>
      <div style={{ fontSize: 40, fontWeight: 800, color: "#14b8a6", marginBottom: 18 }}>{prix} €</div>
      <button onClick={onPayer} disabled={paiement} style={{
        width: "100%", padding: "13px", borderRadius: 11, border: "none",
        background: paiement ? "#CBD5E1" : "linear-gradient(135deg,#14b8a6,#0d9488)", color: "#fff",
        fontSize: 14, fontWeight: 700, cursor: paiement ? "wait" : "pointer",
        boxShadow: paiement ? "none" : "0 6px 18px rgba(20,184,166,0.32)",
      }}>
        {paiement ? "Paiement…" : `Payer et débloquer · ${prix} €`}
      </button>
      <button onClick={onClose} disabled={paiement} style={{
        width: "100%", marginTop: 10, padding: "10px", borderRadius: 10,
        border: "1px solid #E2E8F0", background: "#fff", color: "#64748B", fontSize: 13, fontWeight: 600,
        cursor: paiement ? "not-allowed" : "pointer",
      }}>
        Continuer l'aperçu gratuit
      </button>
      <div style={{ marginTop: 14, fontSize: 11, color: "#94A3B8" }}>
        💳 Paiement simulé (démo) — Stripe sera branché ici.
      </div>
    </div>
  </div>
);

// ── Badge hôte + bascule "voir en tant que client" ──────────────
export const BadgeHote: React.FC = () => {
  const simulerClient = useBioLensStore((s) => s.simulerClient);
  const setSimulerClient = useBioLensStore((s) => s.setSimulerClient);
  const hote = envOwnerMode() && !simulerClient;

  if (!envOwnerMode()) return null; // build client : pas de bascule

  return (
    <div style={{
      display: "inline-flex", alignItems: "center", gap: 8, padding: "5px 12px", borderRadius: 999,
      background: hote ? "#F0FDF4" : "#FFF7ED", border: `1px solid ${hote ? "#86EFAC" : "#FED7AA"}`,
      fontSize: 11, fontWeight: 700, color: hote ? "#166534" : "#9A3412", fontFamily: "'Inter', sans-serif",
    }}>
      {hote ? "🔓 Accès hôte — gratuit" : "👁 Mode client (test)"}
      <button onClick={() => setSimulerClient(!simulerClient)} style={{
        border: "none", background: "transparent", textDecoration: "underline",
        cursor: "pointer", fontSize: 11, fontWeight: 700, color: "inherit", padding: 0,
      }}>
        {hote ? "voir en tant que client" : "revenir en hôte"}
      </button>
    </div>
  );
};
