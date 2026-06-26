import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Plus, Trash2, Loader2, ArrowLeft, Package, ChevronDown, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import AppHeader from "@/components/AppHeader";
import { API_BASE } from "@/lib/api";

const BACKEND = API_BASE;

interface PlanRow { annee: number; dotation: number; cumul: number; vnc: number; }
interface Immo {
  id: string;
  designation: string;
  dateAcquisition: string;
  montant: number;
  dureeAnnees: number;
  categorie: string | null;
  note: string | null;
  tauxPct: number;
  dotationAnnee: number;
  cumulAmorti: number;
  vnc: number;
  plan: PlanRow[];
}
interface Duree { id: string; label: string; duree: number; }

function euro(v: number) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(v);
}

const mono = "IBM Plex Mono, monospace";
const grotesk = "Space Grotesk, sans-serif";

export default function ImmobilisationsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const year = new Date().getFullYear();
  const [showForm, setShowForm] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const defaultForm = {
    designation: "",
    dateAcquisition: new Date().toISOString().slice(0, 10),
    montant: "",
    dureeAnnees: "7",
    categorie: "materiel_medical",
    note: "",
  };
  const [form, setForm] = useState(defaultForm);

  const { data: durees } = useQuery<Duree[]>({
    queryKey: ["immo-durees"],
    queryFn: async () => (await fetch(`${BACKEND}/api/accounting/immobilisations/durees`)).json(),
    staleTime: Infinity,
  });

  const { data: immos, isLoading } = useQuery<Immo[]>({
    queryKey: ["immobilisations", year],
    queryFn: async () => (await fetch(`${BACKEND}/api/accounting/immobilisations?year=${year}`)).json(),
    staleTime: 30_000,
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof form) => {
      const res = await fetch(`${BACKEND}/api/accounting/immobilisations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          designation: data.designation,
          dateAcquisition: data.dateAcquisition,
          montant: parseFloat(data.montant),
          dureeAnnees: parseInt(data.dureeAnnees, 10),
          categorie: data.categorie,
          note: data.note || null,
        }),
      });
      if (!res.ok) throw new Error("Erreur");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["immobilisations"] });
      qc.invalidateQueries({ queryKey: ["accounting-report"] });
      setShowForm(false);
      setForm(defaultForm);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await fetch(`${BACKEND}/api/accounting/immobilisations/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["immobilisations"] });
      qc.invalidateQueries({ queryKey: ["accounting-report"] });
    },
  });

  const totalDotation = (immos || []).reduce((s, i) => s + i.dotationAnnee, 0);
  const totalVNC = (immos || []).reduce((s, i) => s + i.vnc, 0);

  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)",
    fontFamily: mono, fontSize: 12, outline: "none", boxSizing: "border-box",
  };
  const labelStyle: React.CSSProperties = { fontFamily: mono, fontSize: 10, color: "hsl(240 5% 50%)", marginBottom: 4 };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <AppHeader />
      <main style={{ flex: 1, maxWidth: 900, margin: "0 auto", width: "100%", padding: "24px 20px" }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <button onClick={() => navigate("/comptabilite")}
            style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid hsl(240 6% 88%)", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <ArrowLeft width={14} height={14} />
          </button>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontFamily: grotesk, fontSize: 18, fontWeight: 700, color: "hsl(240 10% 10%)" }}>Immobilisations & amortissements</h1>
          </div>
          <button onClick={() => setShowForm(!showForm)}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", borderRadius: 8, background: "hsl(195 85% 35%)", color: "#fff", border: "none", cursor: "pointer", fontFamily: mono, fontSize: 12 }}>
            <Plus width={13} height={13} /> Nouveau bien
          </button>
        </div>
        <p style={{ fontFamily: mono, fontSize: 10, color: "hsl(240 5% 55%)", marginBottom: 20, marginLeft: 42 }}>
          Matériel &gt; 500 € amorti sur plusieurs années — la dotation réduit ton résultat 2035.
        </p>

        {/* Formulaire */}
        {showForm && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
            style={{ borderRadius: 12, border: "1px solid hsl(195 85% 35% / 0.3)", background: "hsl(195 85% 35% / 0.03)", padding: 20, marginBottom: 20 }}>
            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 12, marginBottom: 12 }}>
              <div>
                <div style={labelStyle}>Désignation</div>
                <input value={form.designation} onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))}
                  placeholder="Ex. Autoclave, fauteuil de soins…" style={inputStyle} />
              </div>
              <div>
                <div style={labelStyle}>Date d'acquisition</div>
                <input type="date" value={form.dateAcquisition} onChange={(e) => setForm((f) => ({ ...f, dateAcquisition: e.target.value }))} style={inputStyle} />
              </div>
              <div>
                <div style={labelStyle}>Montant (€)</div>
                <input type="number" step="0.01" value={form.montant} onChange={(e) => setForm((f) => ({ ...f, montant: e.target.value }))} placeholder="0.00" style={inputStyle} />
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 12, marginBottom: 14 }}>
              <div>
                <div style={labelStyle}>Type de bien (fixe la durée)</div>
                <select value={form.categorie}
                  onChange={(e) => {
                    const d = durees?.find((x) => x.id === e.target.value);
                    setForm((f) => ({ ...f, categorie: e.target.value, dureeAnnees: d ? String(d.duree) : f.dureeAnnees }));
                  }}
                  style={{ ...inputStyle, cursor: "pointer", background: "#fff" }}>
                  {(durees || []).map((d) => <option key={d.id} value={d.id}>{d.label} ({d.duree} ans)</option>)}
                </select>
              </div>
              <div>
                <div style={labelStyle}>Durée (années)</div>
                <input type="number" min={1} max={40} value={form.dureeAnnees} onChange={(e) => setForm((f) => ({ ...f, dureeAnnees: e.target.value }))} style={inputStyle} />
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button onClick={() => { setShowForm(false); setForm(defaultForm); }}
                style={{ padding: "7px 14px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", background: "#fff", cursor: "pointer", fontFamily: mono, fontSize: 12 }}>
                Annuler
              </button>
              <button onClick={() => createMutation.mutate(form)}
                disabled={!form.designation || !form.montant || createMutation.isPending}
                style={{ display: "flex", alignItems: "center", gap: 5, padding: "7px 16px", borderRadius: 8, background: "hsl(195 85% 35%)", color: "#fff", border: "none", cursor: "pointer", fontFamily: mono, fontSize: 12, opacity: (!form.designation || !form.montant) ? 0.5 : 1 }}>
                {createMutation.isPending && <Loader2 width={11} height={11} className="animate-spin" />}
                Enregistrer
              </button>
            </div>
          </motion.div>
        )}

        {/* Totaux */}
        {!isLoading && immos && immos.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
            <div style={{ padding: "12px 16px", borderRadius: 10, background: "hsl(195 85% 35% / 0.06)", border: "1px solid hsl(195 85% 35% / 0.15)" }}>
              <div style={{ fontFamily: mono, fontSize: 10, color: "hsl(195 85% 28%)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Dotation aux amortissements {year}</div>
              <div style={{ fontFamily: grotesk, fontSize: 18, fontWeight: 700, color: "hsl(195 85% 22%)", marginTop: 2 }}>{euro(totalDotation)}</div>
              <div style={{ fontFamily: mono, fontSize: 9, color: "hsl(195 85% 30%)", marginTop: 2 }}>déduite de ton résultat 2035</div>
            </div>
            <div style={{ padding: "12px 16px", borderRadius: 10, background: "hsl(240 5% 97%)", border: "1px solid hsl(240 6% 90%)" }}>
              <div style={{ fontFamily: mono, fontSize: 10, color: "hsl(240 5% 45%)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Valeur nette comptable</div>
              <div style={{ fontFamily: grotesk, fontSize: 18, fontWeight: 700, color: "hsl(240 10% 20%)", marginTop: 2 }}>{euro(totalVNC)}</div>
              <div style={{ fontFamily: mono, fontSize: 9, color: "hsl(240 5% 55%)", marginTop: 2 }}>restant à amortir</div>
            </div>
          </div>
        )}

        {/* Liste */}
        {isLoading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 32 }}>
            <Loader2 width={18} height={18} className="animate-spin" style={{ color: "hsl(195 85% 35%)" }} />
          </div>
        ) : !immos || immos.length === 0 ? (
          <div style={{ borderRadius: 12, border: "1px dashed hsl(240 6% 84%)", background: "#fff", padding: 36, textAlign: "center", fontFamily: mono, fontSize: 11, color: "hsl(240 5% 60%)" }}>
            <Package width={24} height={24} style={{ margin: "0 auto 10px", opacity: 0.3, display: "block" }} />
            Aucune immobilisation enregistrée
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {immos.map((i) => {
              const open = openId === i.id;
              return (
                <div key={i.id} style={{ borderRadius: 12, border: "1px solid hsl(240 6% 88%)", background: "#fff", overflow: "hidden" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px" }}>
                    <button onClick={() => setOpenId(open ? null : i.id)}
                      style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10, background: "none", border: "none", cursor: "pointer", textAlign: "left", padding: 0 }}>
                      {open ? <ChevronDown width={15} height={15} color="hsl(240 5% 55%)" /> : <ChevronRight width={15} height={15} color="hsl(240 5% 55%)" />}
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontFamily: grotesk, fontSize: 14, fontWeight: 600, color: "hsl(240 10% 12%)" }}>{i.designation}</div>
                        <div style={{ fontFamily: mono, fontSize: 10, color: "hsl(240 5% 55%)", marginTop: 1 }}>
                          {new Date(i.dateAcquisition + "T12:00:00").toLocaleDateString("fr-FR")} · {euro(i.montant)} · {i.dureeAnnees} ans ({i.tauxPct} %)
                        </div>
                      </div>
                    </button>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div style={{ fontFamily: grotesk, fontSize: 13, fontWeight: 700, color: "hsl(195 85% 28%)" }}>{euro(i.dotationAnnee)}</div>
                      <div style={{ fontFamily: mono, fontSize: 9, color: "hsl(240 5% 55%)" }}>VNC {euro(i.vnc)}</div>
                    </div>
                    <button onClick={() => deleteMutation.mutate(i.id)} title="Supprimer"
                      style={{ background: "none", border: "none", cursor: "pointer", color: "hsl(0 72% 55%)", display: "flex", flexShrink: 0 }}>
                      <Trash2 width={13} height={13} />
                    </button>
                  </div>

                  {open && (
                    <div style={{ borderTop: "1px solid hsl(240 6% 92%)", background: "hsl(240 5% 98.5%)", padding: "10px 16px 14px" }}>
                      <div style={{ fontFamily: mono, fontSize: 10, color: "hsl(240 5% 50%)", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" }}>Plan d'amortissement (linéaire)</div>
                      <table style={{ width: "100%", borderCollapse: "collapse" }}>
                        <thead>
                          <tr style={{ borderBottom: "1px solid hsl(240 6% 88%)" }}>
                            {["Année", "Dotation", "Cumul", "Valeur nette"].map((h, k) => (
                              <th key={h} style={{ textAlign: k === 0 ? "left" : "right", padding: "5px 8px", fontFamily: mono, fontSize: 9, color: "hsl(240 5% 50%)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {i.plan.map((r) => (
                            <tr key={r.annee} style={{ borderBottom: "1px solid hsl(240 6% 94%)", background: r.annee === year ? "hsl(195 85% 35% / 0.06)" : "transparent" }}>
                              <td style={{ padding: "5px 8px", fontFamily: mono, fontSize: 11, color: "hsl(240 5% 30%)", fontWeight: r.annee === year ? 700 : 400 }}>{r.annee}</td>
                              <td style={{ padding: "5px 8px", textAlign: "right", fontFamily: mono, fontSize: 11, color: "hsl(195 85% 28%)" }}>{euro(r.dotation)}</td>
                              <td style={{ padding: "5px 8px", textAlign: "right", fontFamily: mono, fontSize: 11, color: "hsl(240 5% 45%)" }}>{euro(r.cumul)}</td>
                              <td style={{ padding: "5px 8px", textAlign: "right", fontFamily: mono, fontSize: 11, color: "hsl(240 10% 25%)" }}>{euro(r.vnc)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
