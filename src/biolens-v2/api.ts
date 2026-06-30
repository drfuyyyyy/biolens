// ════════════════════════════════════════════════════════════════
// BioLens v2 — Client API (persistance serveur SQLite)
// Remplace le stockage localStorage : dossiers patients + consultations
// + devis/commandes de fabrication sont stockés côté backend.
// L'en-tête X-App-Token est ajouté globalement par src/lib/backendAuth.ts.
// ════════════════════════════════════════════════════════════════

import { API_BASE } from "@/lib/api";
import { Patient, Consultation } from "./types";

async function req<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
  });
  if (!res.ok) {
    let detail = `Erreur backend : ${res.status}`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") detail = data.detail;
    } catch { /* réponse non JSON */ }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// ── Devis / commandes de fabrication ─────────────────────────────
export type FabricationOrder = {
  id: string;
  orthoPatientId: string | null;
  consultationId: string | null;
  patientLabel: string;
  cote: "gauche" | "droit" | "paire";
  modeFabrication: "impression_3d" | "fraisage" | "hybride";
  statut: "devis" | "commande" | "fabrication" | "livre" | "annule";
  prix: number;
  coutMatiere: number;
  nbElements: number;
  details: Record<string, unknown>;
  note: string;
  createdAt: string;
};

export type FabricationOrderCreate = {
  orthoPatientId?: string | null;
  consultationId?: string | null;
  patientLabel: string;
  cote: "gauche" | "droit" | "paire";
  modeFabrication: "impression_3d" | "fraisage" | "hybride";
  prix: number;
  coutMatiere: number;
  nbElements: number;
  details?: Record<string, unknown>;
  note?: string;
};

export const orthoApi = {
  // Patients
  listPatients: () => req<Patient[]>("/api/ortho/patients"),
  savePatient: (p: Patient) =>
    req<Patient>("/api/ortho/patients", { method: "POST", body: JSON.stringify(p) }),
  deletePatient: (id: string) =>
    req<{ ok: boolean }>(`/api/ortho/patients/${id}`, { method: "DELETE" }),

  // Consultations
  listConsultations: (patientId: string) =>
    req<Consultation[]>(`/api/ortho/patients/${patientId}/consultations`),
  saveConsultation: (c: Consultation) =>
    req<{ ok: boolean; id: string }>("/api/ortho/consultations", {
      method: "POST",
      body: JSON.stringify({ id: c.id, patientId: c.patientId, date: c.date, payload: c }),
    }),

  // Devis / commandes de fabrication
  listOrders: () => req<FabricationOrder[]>("/api/ortho/orders"),
  createOrder: (o: FabricationOrderCreate) =>
    req<FabricationOrder>("/api/ortho/orders", { method: "POST", body: JSON.stringify(o) }),
  updateOrderStatus: (id: string, statut: FabricationOrder["statut"]) =>
    req<FabricationOrder>(`/api/ortho/orders/${id}`, {
      method: "PUT",
      body: JSON.stringify({ statut }),
    }),
};

// ── Facturation / Stripe (déblocage des paires) ──────────────────
export type BillingConfig = { stripeActif: boolean; prixPaire: number; devise: string };
export type CheckoutResult = { url: string | null; sessionId: string; simulation: boolean; montant: number };

export const billingApi = {
  config: () => req<BillingConfig>("/api/billing/config"),
  checkout: (b: { consultationId?: string | null; montant?: number; label?: string }) =>
    req<CheckoutResult>("/api/billing/checkout", { method: "POST", body: JSON.stringify(b) }),
  confirm: (b: { consultationId?: string | null; sessionId?: string | null }) =>
    req<{ ok: boolean; deverrouille: boolean }>("/api/billing/confirm", {
      method: "POST",
      body: JSON.stringify(b),
    }),
};
