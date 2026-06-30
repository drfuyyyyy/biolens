// ════════════════════════════════════════════════════════════════
// ÉTAPE 6 — Export & Devis / commande de fabrication
// Pont monétaire : transforme la conception en devis chiffré, puis en
// commande (impression 3D / fraisage). Persisté côté backend.
// ════════════════════════════════════════════════════════════════

import React, { useEffect, useMemo, useState } from "react";
import { useBioLensStore } from "../store/bioLensStore";
import { LABELS_ELEMENTS } from "../moteur/moteurConception";
import { orthoApi, FabricationOrder } from "../api";
import { useVerrou, BadgeHote } from "./VerrouFabrication";

type Mode = "impression_3d" | "fraisage" | "hybride";
type Cote = "gauche" | "droit" | "paire";

const MODE_LABELS: Record<Mode, string> = {
  impression_3d: "Impression 3D (TPU)",
  fraisage: "Fraisage",
  hybride: "Hybride",
};

const STATUT_LABELS: Record<FabricationOrder["statut"], string> = {
  devis: "Devis",
  commande: "Commandé",
  fabrication: "En fabrication",
  livre: "Livré",
  annule: "Annulé",
};

const STATUT_COLORS: Record<FabricationOrder["statut"], string> = {
  devis: "#64748B",
  commande: "#6366F1",
  fabrication: "#F59E0B",
  livre: "#10B981",
  annule: "#EF4444",
};

const STATUT_SUIVANT: Partial<Record<FabricationOrder["statut"], FabricationOrder["statut"]>> = {
  devis: "commande",
  commande: "fabrication",
  fabrication: "livre",
};

// Estimation transparente — chiffres indicatifs, ajustables par le praticien.
function estimer(nbElements: number, cote: Cote, mode: Mode) {
  const facteurCote = cote === "paire" ? 1 : 0.6;
  const coutMatiere = Math.round((8 + nbElements * 1.5) * facteurCote);
  const baseVente = mode === "fraisage" ? 110 : mode === "hybride" ? 100 : 90;
  const prix = Math.round((baseVente + nbElements * 8) * facteurCote);
  return { coutMatiere, prix };
}

export const EtapeExport: React.FC = () => {
  const consultation = useBioLensStore((s) => s.getCurrentConsultation());
  const patient = useBioLensStore((s) => s.getCurrentPatient());
  const verrou = useVerrou();

  const elementsGauche = consultation?.semelleGauche.elements ?? [];
  const elementsDroit = consultation?.semelleDroit.elements ?? [];
  const nbElements = elementsGauche.length + elementsDroit.length;

  const coteParDefaut: Cote =
    elementsGauche.length > 0 && elementsDroit.length > 0
      ? "paire"
      : elementsGauche.length > 0 ? "gauche" : "droit";

  const [cote, setCote] = useState<Cote>(coteParDefaut);
  const [mode, setMode] = useState<Mode>("impression_3d");
  const [note, setNote] = useState("");
  const [prix, setPrix] = useState<number>(0);
  const [prixTouche, setPrixTouche] = useState(false);
  const [orders, setOrders] = useState<FabricationOrder[]>([]);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const estimation = useMemo(() => estimer(nbElements, cote, mode), [nbElements, cote, mode]);

  // Le prix suggéré suit l'estimation tant que le praticien ne l'a pas modifié.
  useEffect(() => {
    if (!prixTouche) setPrix(estimation.prix);
  }, [estimation.prix, prixTouche]);

  const patientLabel = `${patient?.prenom ?? ""} ${patient?.nom ?? ""}`.trim() || "Patient";
  const margeNette = prix - estimation.coutMatiere;

  const chargerOrders = React.useCallback(() => {
    orthoApi.listOrders()
      .then((all) => setOrders(all.filter((o) => o.orthoPatientId === patient?.id)))
      .catch((e) => console.error("[ortho] list orders", e));
  }, [patient?.id]);

  useEffect(() => { if (patient?.id) chargerOrders(); }, [patient?.id, chargerOrders]);

  const creerDevis = async () => {
    if (!consultation) return;
    setBusy(true);
    setErreur(null);
    try {
      await orthoApi.createOrder({
        orthoPatientId: patient?.id ?? null,
        consultationId: consultation.id,
        patientLabel,
        cote,
        modeFabrication: mode,
        prix,
        coutMatiere: estimation.coutMatiere,
        nbElements,
        details: {
          gauche: elementsGauche.map((e) => LABELS_ELEMENTS[e.type]),
          droit: elementsDroit.map((e) => LABELS_ELEMENTS[e.type]),
        },
        note,
      });
      setNote("");
      chargerOrders();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Erreur lors de la création du devis");
    } finally {
      setBusy(false);
    }
  };

  const avancerStatut = async (o: FabricationOrder) => {
    const suivant = STATUT_SUIVANT[o.statut];
    if (!suivant) return;
    try {
      await orthoApi.updateOrderStatus(o.id, suivant);
      chargerOrders();
    } catch (e) {
      console.error("[ortho] update order", e);
    }
  };

  if (!consultation) return <Card titre="Export"><p style={pMuted}>Aucune consultation active.</p></Card>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div><BadgeHote /></div>
      {/* Récapitulatif conception */}
      <Card titre="Récapitulatif de la conception" sous={`${nbElements} élément(s) posé(s)`}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <RecapCote titre="Pied gauche" elements={elementsGauche.map((e) => LABELS_ELEMENTS[e.type])} />
          <RecapCote titre="Pied droit" elements={elementsDroit.map((e) => LABELS_ELEMENTS[e.type])} />
        </div>
        {nbElements === 0 && (
          <p style={{ ...pMuted, marginTop: 12 }}>
            ⚠ Aucun élément posé. Revenez à l'étape Conception avant d'établir un devis.
          </p>
        )}
      </Card>

      {/* Devis */}
      <Card titre="Devis de fabrication" sous="Estimation indicative — ajustez le prix avant de valider.">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
          <Field label="Côté">
            <select value={cote} onChange={(e) => setCote(e.target.value as Cote)} style={inputStyle}>
              <option value="paire">Paire (G + D)</option>
              <option value="gauche">Gauche seul</option>
              <option value="droit">Droit seul</option>
            </select>
          </Field>
          <Field label="Mode de fabrication">
            <select value={mode} onChange={(e) => setMode(e.target.value as Mode)} style={inputStyle}>
              {(Object.keys(MODE_LABELS) as Mode[]).map((m) => (
                <option key={m} value={m}>{MODE_LABELS[m]}</option>
              ))}
            </select>
          </Field>
        </div>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
          <Chiffre label="Coût matière estimé" value={`${estimation.coutMatiere} €`} tone="muted" />
          <Chiffre label="Prix patient" value={`${prix} €`} tone="primary" />
          <Chiffre label="Marge nette" value={`${margeNette} €`} tone={margeNette > 0 ? "ok" : "warn"} />
        </div>

        <Field label="Prix proposé au patient (€)">
          <input
            type="number"
            value={prix}
            onChange={(e) => { setPrixTouche(true); setPrix(Number(e.target.value) || 0); }}
            style={inputStyle}
          />
        </Field>

        <div style={{ marginTop: 12 }}>
          <Field label="Note (optionnel)">
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Délai, finition, remarque…" style={inputStyle} />
          </Field>
        </div>

        {erreur && <p style={{ color: "#EF4444", fontSize: 13, marginTop: 12 }}>{erreur}</p>}

        <button
          onClick={() => verrou.garde(creerDevis)}
          disabled={busy || nbElements === 0}
          style={{
            marginTop: 16, padding: "12px 24px",
            background: busy || nbElements === 0 ? "#CBD5E1" : (verrou.autorise ? "#6366F1" : "#14b8a6"),
            color: "#fff", border: "none", borderRadius: 10,
            fontSize: 14, fontWeight: 600, cursor: busy || nbElements === 0 ? "not-allowed" : "pointer",
            fontFamily: "'Inter', sans-serif",
          }}
        >
          {busy ? "Création…" : verrou.autorise ? "📄 Créer le devis" : "🔒 Débloquer & créer le devis"}
        </button>
      </Card>

      {/* Suivi des commandes */}
      {orders.length > 0 && (
        <Card titre="Devis & commandes" sous={`${orders.length} pour ce patient`}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {orders.map((o) => (
              <div key={o.id} style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                padding: "12px 14px", background: "#F8FAFC", borderRadius: 10, border: "1px solid #E2E8F0",
              }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "#0F172A" }}>
                    {o.prix} € · {o.cote} · {MODE_LABELS[o.modeFabrication as Mode] ?? o.modeFabrication}
                  </div>
                  <div style={{ fontSize: 12, color: "#64748B" }}>
                    Marge {Math.round(o.prix - o.coutMatiere)} € · {o.nbElements} élément(s) · {new Date(o.createdAt).toLocaleDateString("fr-FR")}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{
                    fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 999,
                    color: STATUT_COLORS[o.statut], background: `${STATUT_COLORS[o.statut]}18`,
                  }}>
                    {STATUT_LABELS[o.statut]}
                  </span>
                  {STATUT_SUIVANT[o.statut] && (
                    <button onClick={() => avancerStatut(o)} style={{
                      fontSize: 12, fontWeight: 600, padding: "6px 10px", borderRadius: 8,
                      border: "1px solid #E2E8F0", background: "#fff", cursor: "pointer", color: "#475569",
                    }}>
                      → {STATUT_LABELS[STATUT_SUIVANT[o.statut]!]}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
      {verrou.modal}
    </div>
  );
};

// ── Sous-composants ──────────────────────────────────────────────
const cardStyle: React.CSSProperties = {
  background: "#fff", borderRadius: 16, padding: 24,
  boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)", border: "1px solid #E2E8F0",
  fontFamily: "'Inter', sans-serif",
};
const pMuted: React.CSSProperties = { fontSize: 13, color: "#94A3B8", margin: 0 };
const inputStyle: React.CSSProperties = {
  width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #E2E8F0",
  fontSize: 14, fontFamily: "'Inter', sans-serif", boxSizing: "border-box", background: "#fff",
};

const Card: React.FC<{ titre: string; sous?: string; children: React.ReactNode }> = ({ titre, sous, children }) => (
  <div style={cardStyle}>
    <h2 style={{ fontSize: 18, fontWeight: 600, color: "#0F172A", margin: "0 0 2px 0" }}>{titre}</h2>
    {sous && <p style={{ fontSize: 13, color: "#64748B", margin: "0 0 16px 0" }}>{sous}</p>}
    {children}
  </div>
);

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label style={{ display: "block" }}>
    <span style={{ display: "block", fontSize: 12, fontWeight: 500, color: "#475569", marginBottom: 6 }}>{label}</span>
    {children}
  </label>
);

const Chiffre: React.FC<{ label: string; value: string; tone: "muted" | "primary" | "ok" | "warn" }> = ({ label, value, tone }) => {
  const colors = { muted: "#64748B", primary: "#6366F1", ok: "#10B981", warn: "#F59E0B" };
  return (
    <div style={{ flex: 1, minWidth: 140, padding: "12px 14px", background: "#F8FAFC", borderRadius: 10, border: "1px solid #E2E8F0" }}>
      <div style={{ fontSize: 11, color: "#94A3B8", marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700, color: colors[tone] }}>{value}</div>
    </div>
  );
};

const RecapCote: React.FC<{ titre: string; elements: string[] }> = ({ titre, elements }) => (
  <div style={{ padding: "12px 14px", background: "#F8FAFC", borderRadius: 10, border: "1px solid #E2E8F0" }}>
    <div style={{ fontSize: 13, fontWeight: 600, color: "#334155", marginBottom: 8 }}>{titre}</div>
    {elements.length === 0 ? (
      <div style={pMuted}>Aucun élément</div>
    ) : (
      <ul style={{ margin: 0, paddingLeft: 16 }}>
        {elements.map((e, i) => (
          <li key={i} style={{ fontSize: 13, color: "#475569", marginBottom: 2 }}>{e}</li>
        ))}
      </ul>
    )}
  </div>
);
