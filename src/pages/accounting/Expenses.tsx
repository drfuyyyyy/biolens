import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Plus, Trash2, Loader2, ArrowLeft, Receipt } from "lucide-react";
import { useNavigate } from "react-router-dom";
import AppHeader from "@/components/AppHeader";
import { API_BASE } from "@/lib/api";

const BACKEND = API_BASE;

const CATEGORIES = [
  { id: "medical_supplies", label: "Matériel médical" },
  { id: "loyer", label: "Loyer cabinet" },
  { id: "charges_sociales", label: "Charges sociales" },
  { id: "cotisations_pro", label: "Cotisations professionnelles" },
  { id: "formation", label: "Formation continue" },
  { id: "vehicule", label: "Frais de véhicule" },
  { id: "reception_deplacement", label: "Réception / déplacement" },
  { id: "tel_internet", label: "Téléphone, internet" },
  { id: "honoraires_retrocedes", label: "Honoraires rétrocédés" },
  { id: "autres", label: "Autres" },
];

function formatEuro(v: number) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(v);
}

async function fetchExpenses(year: number, month?: number) {
  const params = new URLSearchParams({ year: String(year) });
  if (month) params.set("month", String(month));
  const res = await fetch(`${BACKEND}/api/accounting/expenses?${params}`);
  if (!res.ok) throw new Error("Erreur");
  return res.json();
}

const defaultForm = {
  date: new Date().toISOString().slice(0, 10),
  amount: "",
  vendor: "",
  categoryId: "autres",
  description: "",
  paymentMethod: "cb",
};

export default function ExpensesPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const year = new Date().getFullYear();
  const [month, setMonth] = useState<number>(new Date().getMonth() + 1);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(defaultForm);

  const { data: expenses, isLoading } = useQuery({
    queryKey: ["expenses", year, month],
    queryFn: () => fetchExpenses(year, month),
    staleTime: 30_000,
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof form) => {
      const res = await fetch(`${BACKEND}/api/accounting/expenses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, amount: parseFloat(data.amount) }),
      });
      if (!res.ok) throw new Error("Erreur");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["accounting-report"] });
      setShowForm(false);
      setForm(defaultForm);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await fetch(`${BACKEND}/api/accounting/expenses/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["accounting-report"] });
    },
  });

  const total = (expenses || []).reduce((acc: number, e: any) => acc + e.amount, 0);
  const monthNames = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

  function catLabel(id: string) {
    return CATEGORIES.find((c) => c.id === id)?.label || id;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <AppHeader />
      <main style={{ flex: 1, maxWidth: 900, margin: "0 auto", width: "100%", padding: "24px 20px" }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
          <button
            onClick={() => navigate("/comptabilite")}
            style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid hsl(240 6% 88%)", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
          >
            <ArrowLeft width={14} height={14} />
          </button>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 18, fontWeight: 700, color: "hsl(240 10% 10%)" }}>Dépenses</h1>
          </div>
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, background: "#fff", cursor: "pointer" }}
          >
            {monthNames.map((m, i) => (
              <option key={i + 1} value={i + 1}>{m} {year}</option>
            ))}
          </select>
          <button
            onClick={() => setShowForm(!showForm)}
            style={{
              display: "flex", alignItems: "center", gap: 6,
              padding: "7px 14px", borderRadius: 8,
              background: "hsl(245 58% 51%)", color: "#fff",
              border: "none", cursor: "pointer",
              fontFamily: "IBM Plex Mono, monospace", fontSize: 12,
            }}
          >
            <Plus width={13} height={13} />
            Nouvelle dépense
          </button>
        </div>

        {/* Formulaire */}
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            style={{ borderRadius: 12, border: "1px solid hsl(245 58% 51% / 0.3)", background: "hsl(245 58% 51% / 0.03)", padding: 20, marginBottom: 20 }}
          >
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 12 }}>
              {[
                { label: "Date", key: "date", type: "date" },
                { label: "Montant (€)", key: "amount", type: "number" },
                { label: "Fournisseur", key: "vendor", type: "text" },
              ].map(({ label, key, type }) => (
                <div key={key}>
                  <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 50%)", marginBottom: 4 }}>{label}</div>
                  <input
                    type={type}
                    value={(form as any)[key]}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", fontFamily: "IBM Plex Mono, monospace", fontSize: 12, outline: "none", boxSizing: "border-box" }}
                  />
                </div>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 14 }}>
              <div>
                <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 50%)", marginBottom: 4 }}>Catégorie</div>
                <select
                  value={form.categoryId}
                  onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, background: "#fff", cursor: "pointer", boxSizing: "border-box" }}
                >
                  {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 50%)", marginBottom: 4 }}>Paiement</div>
                <select
                  value={form.paymentMethod}
                  onChange={(e) => setForm((f) => ({ ...f, paymentMethod: e.target.value }))}
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, background: "#fff", cursor: "pointer", boxSizing: "border-box" }}
                >
                  <option value="cb">Carte bancaire</option>
                  <option value="esp">Espèces</option>
                  <option value="chq">Chèque</option>
                  <option value="vir">Virement</option>
                </select>
              </div>
              <div>
                <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 50%)", marginBottom: 4 }}>Motif</div>
                <input
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Ex. achat semelles, loyer mars…"
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, outline: "none", boxSizing: "border-box" }}
                />
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button
                onClick={() => { setShowForm(false); setForm(defaultForm); }}
                style={{ padding: "7px 14px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", background: "#fff", cursor: "pointer", fontFamily: "IBM Plex Mono, monospace", fontSize: 12 }}
              >
                Annuler
              </button>
              <button
                onClick={() => createMutation.mutate(form)}
                disabled={!form.amount || createMutation.isPending}
                style={{
                  display: "flex", alignItems: "center", gap: 5,
                  padding: "7px 16px", borderRadius: 8,
                  background: "hsl(245 58% 51%)", color: "#fff",
                  border: "none", cursor: "pointer",
                  fontFamily: "IBM Plex Mono, monospace", fontSize: 12,
                }}
              >
                {createMutation.isPending && <Loader2 width={11} height={11} className="animate-spin" />}
                Enregistrer
              </button>
            </div>
          </motion.div>
        )}

        {/* Total */}
        {!isLoading && expenses && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 16px", borderRadius: 10, background: "hsl(38 92% 40% / 0.06)", border: "1px solid hsl(38 92% 40% / 0.15)", marginBottom: 16 }}>
            <span style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(38 92% 30%)" }}>
              Total dépenses — {monthNames[month - 1]}
            </span>
            <span style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 16, fontWeight: 700, color: "hsl(38 92% 25%)" }}>
              {formatEuro(total)}
            </span>
          </div>
        )}

        {/* Liste */}
        {isLoading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 32 }}>
            <Loader2 width={18} height={18} className="animate-spin" style={{ color: "hsl(245 58% 51%)" }} />
          </div>
        ) : (
          <div style={{ borderRadius: 12, border: "1px solid hsl(240 6% 88%)", background: "#fff", overflow: "hidden" }}>
            {(!expenses || expenses.length === 0) ? (
              <div style={{ padding: 32, textAlign: "center", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(240 5% 60%)" }}>
                <Receipt width={24} height={24} style={{ margin: "0 auto 10px", opacity: 0.3, display: "block" }} />
                Aucune dépense ce mois-ci
              </div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "hsl(240 5% 97%)", borderBottom: "1px solid hsl(240 6% 90%)" }}>
                    {["Date", "Fournisseur", "Catégorie", "Mode", "Montant", ""].map((h) => (
                      <th key={h} style={{ textAlign: "left", padding: "9px 14px", fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 50%)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((e: any) => (
                    <tr key={e.id} style={{ borderBottom: "1px solid hsl(240 6% 93%)" }}>
                      <td style={{ padding: "9px 14px", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(240 5% 40%)" }}>
                        {new Date(e.date + "T12:00:00").toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })}
                      </td>
                      <td style={{ padding: "9px 14px", fontFamily: "Space Grotesk, sans-serif", fontSize: 12, color: "hsl(240 10% 15%)" }}>
                        {e.vendor || "—"}
                        {e.description && <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 55%)", marginTop: 1 }}>{e.description}</div>}
                      </td>
                      <td style={{ padding: "9px 14px", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(240 5% 40%)" }}>
                        {catLabel(e.categoryId)}
                      </td>
                      <td style={{ padding: "9px 14px", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(240 5% 50%)", textTransform: "uppercase" }}>
                        {e.paymentMethod || "—"}
                      </td>
                      <td style={{ padding: "9px 14px", fontFamily: "Space Grotesk, sans-serif", fontSize: 13, fontWeight: 600, color: "hsl(38 92% 25%)" }}>
                        {formatEuro(e.amount)}
                      </td>
                      <td style={{ padding: "9px 14px" }}>
                        <button
                          onClick={() => deleteMutation.mutate(e.id)}
                          style={{ background: "none", border: "none", cursor: "pointer", color: "hsl(0 72% 55%)", display: "flex", alignItems: "center" }}
                        >
                          <Trash2 width={13} height={13} />
                        </button>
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
