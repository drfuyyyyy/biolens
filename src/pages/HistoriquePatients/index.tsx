import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, History, Search, FolderOpen } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { soinsApi, type PatientSoin, type PatientHistoryItem } from "@/lib/api";
import { localPatients } from "@/lib/localDb";

// ── Historique des patients ───────────────────────────────────────────────────
// Vue globale : tous les patients (NOM Prénom) avec nb de passages, dernier
// passage et total encaissé. Clic = timeline chronologique détaillée.

const ACTE_LABELS: Record<PatientSoin["acte"], string> = {
  soin: "Soin",
  pod: "POD",
  siad: "SIAD",
  semelle: "Semelle",
  avsemelle: "Av. semelle",
  examen_postural: "Examen postural",
};
const acteLabel = (a: PatientSoin["acte"]) => ACTE_LABELS[a] ?? a;

const MODE_LABELS: Record<string, string> = {
  cb: "CB", esp: "Espèces", chq: "Chèque", teletransmission: "Télétrans.",
};
const modeLabel = (m: PatientHistoryItem["mode_paiement"]) => (m ? MODE_LABELS[m] ?? m : "");

const formatEuro = (v: number) => `${(Math.round(v * 100) / 100).toString().replace(".", ",")} €`;
const formatDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR");

interface Stats { count: number; last: string | null; total: number; }

// Charge les historiques avec une concurrence limitée pour ne pas saturer l'API.
async function loadHistoriesPooled(
  ids: number[],
  onOne: (id: number, items: PatientHistoryItem[]) => void,
  concurrency = 10,
) {
  let cursor = 0;
  const worker = async () => {
    while (cursor < ids.length) {
      const id = ids[cursor++];
      try {
        const items = await soinsApi.getPatientHistory(id);
        onOne(id, items);
      } catch {
        onOne(id, []);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, ids.length) }, worker));
}

function findLocalPatientId(nom: string, prenom: string): string | undefined {
  return localPatients.list().find(
    (p) =>
      p.last_name.toLowerCase() === nom.toLowerCase() &&
      p.first_name.toLowerCase() === (prenom || "").toLowerCase(),
  )?.id;
}

const HistoriquePatients = () => {
  const navigate = useNavigate();
  const [patients, setPatients] = useState<PatientSoin[]>([]);
  const [histories, setHistories] = useState<Map<number, PatientHistoryItem[]>>(new Map());
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await soinsApi.listPatients();
        if (cancelled) return;
        const sorted = [...list].sort((a, b) =>
          `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, "fr"),
        );
        setPatients(sorted);
        setLoading(false);
        // Chargement progressif des historiques (stats + timeline).
        await loadHistoriesPooled(
          sorted.map((p) => p.id),
          (id, items) => {
            if (cancelled) return;
            setHistories((prev) => {
              const next = new Map(prev);
              next.set(id, items);
              return next;
            });
          },
        );
      } catch {
        if (!cancelled) setLoading(false);
      } finally {
        if (!cancelled) setStatsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const statsOf = (id: number): Stats | null => {
    const items = histories.get(id);
    if (!items) return null;
    const total = items.reduce((s, it) => s + (it.montant || 0), 0);
    const last = items.reduce<string | null>((acc, it) => (!acc || it.date > acc ? it.date : acc), null);
    return { count: items.length, last, total };
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter((p) =>
      `${p.nom} ${p.prenom} ${p.ville} ${p.tel}`.toLowerCase().includes(q),
    );
  }, [patients, search]);

  const openDossier = (p: PatientSoin) => {
    const nom = p.nom?.trim() || "";
    const prenom = p.prenom?.trim() || "";
    let id = findLocalPatientId(nom, prenom);
    if (!id) {
      localPatients.upsertFromSoins(nom, prenom);
      id = findLocalPatientId(nom, prenom);
    }
    if (id) navigate(`/patients/${id}`);
  };

  return (
    <div style={{ minHeight: "100vh", background: "hsl(240 6% 97%)", fontFamily: "'Inter', sans-serif" }}>
      <AppHeader />
      <main style={{ maxWidth: 920, margin: "0 auto", padding: "24px 20px 120px" }}>
        <button onClick={() => navigate("/patients")} style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", cursor: "pointer", color: "hsl(240 5% 45%)", fontSize: 14, marginBottom: 18 }}>
          <ArrowLeft size={18} /> Dossiers
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: "hsl(210 88% 50% / 0.1)", border: "1.5px solid hsl(210 88% 50% / 0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <History size={22} color="hsl(210 88% 44%)" strokeWidth={1.8} />
          </div>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: "hsl(240 5% 12%)", margin: 0 }}>Historique des patients</h1>
            <p style={{ fontSize: 13, color: "hsl(240 5% 50%)", margin: "2px 0 0" }}>
              {loading ? "Chargement…" : `${patients.length} patient${patients.length > 1 ? "s" : ""}`}
              {!loading && statsLoading && " · calcul des passages…"}
            </p>
          </div>
        </div>

        {/* Recherche */}
        <div style={{ position: "relative", marginBottom: 16 }}>
          <Search size={16} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "hsl(240 5% 60%)" }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par nom, prénom, ville…"
            style={{ width: "100%", boxSizing: "border-box", padding: "11px 12px 11px 36px", borderRadius: 12, border: "1.5px solid hsl(240 6% 88%)", fontSize: 14, fontFamily: "'Inter', sans-serif", outline: "none", background: "#fff" }}
          />
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: 60, color: "hsl(240 5% 55%)" }}>Chargement…</div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: 60, color: "hsl(240 5% 55%)", border: "2px dashed hsl(240 6% 88%)", borderRadius: 16 }}>
            {search ? "Aucun patient ne correspond." : "Aucun patient."}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {filtered.map((p) => {
              const st = statsOf(p.id);
              const items = [...(histories.get(p.id) ?? [])].sort((a, b) => (a.date < b.date ? 1 : -1));
              return (
                <div key={p.id} style={{ background: "#fff", borderRadius: 14, border: "1.5px solid hsl(240 6% 90%)", overflow: "hidden" }}>
                  {/* En-tête patient — toujours visible */}
                  <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 16px", background: "hsl(210 88% 50% / 0.04)", borderBottom: "1px solid hsl(240 6% 93%)" }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 17, fontWeight: 800, color: "hsl(240 5% 12%)" }}>
                        <span style={{ textTransform: "uppercase" }}>{p.nom}</span>
                        {p.prenom && <span style={{ fontWeight: 500, color: "hsl(240 5% 42%)", marginLeft: 7 }}>{p.prenom}</span>}
                      </div>
                      <div style={{ fontSize: 12, color: "hsl(240 5% 55%)", marginTop: 2 }}>
                        {[p.ville, p.tel].filter(Boolean).join(" · ") || "—"}
                      </div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0, fontSize: 12 }}>
                      {st === null ? (
                        <span style={{ color: "hsl(240 5% 70%)" }}>chargement…</span>
                      ) : st.count === 0 ? (
                        <span style={{ color: "hsl(240 5% 65%)" }}>Aucun passage</span>
                      ) : (
                        <>
                          <div style={{ fontWeight: 800, color: "hsl(210 88% 42%)" }}>{st.count} passage{st.count > 1 ? "s" : ""}</div>
                          <div style={{ color: "hsl(240 5% 55%)", marginTop: 1 }}>
                            {st.last && `dern. ${formatDate(st.last)}`} · {formatEuro(st.total)}
                          </div>
                        </>
                      )}
                    </div>
                    <button
                      onClick={() => openDossier(p)}
                      title="Ouvrir le dossier patient"
                      style={{ flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, borderRadius: 9, border: "1.5px solid hsl(199 89% 85%)", background: "#fff", color: "hsl(199 89% 38%)", cursor: "pointer" }}
                    >
                      <FolderOpen size={16} />
                    </button>
                  </div>

                  {/* Timeline — toujours visible */}
                  <div style={{ padding: "10px 16px 12px" }}>
                    {st === null ? (
                      <div style={{ fontSize: 12, color: "hsl(240 5% 55%)" }}>Chargement de l'historique…</div>
                    ) : items.length === 0 ? (
                      <div style={{ fontSize: 12, color: "hsl(240 5% 60%)" }}>Aucun passage enregistré.</div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {items.map((it) => (
                          <div key={`${it.date}-${it.montant}-${it.statut}-${it.note}`}
                            style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, background: "hsl(240 6% 98%)", borderRadius: 9, border: "1px solid hsl(240 6% 93%)", padding: "8px 11px", fontSize: 12.5 }}>
                            <span style={{ fontWeight: 600, color: "hsl(240 5% 20%)" }}>
                              {formatDate(it.date)} · {acteLabel(it.acte)}
                              {it.lieu && <span style={{ color: "hsl(240 5% 55%)", fontWeight: 400 }}> · {it.lieu === "domicile" ? "domicile" : "cabinet"}</span>}
                            </span>
                            <span style={{ color: "hsl(240 5% 50%)" }}>
                              {it.statut} · {formatEuro(it.montant)}
                              {modeLabel(it.mode_paiement) && ` · ${modeLabel(it.mode_paiement)}`}
                              {it.certif ? " · certif" : ""}
                              {it.note ? ` · ${it.note}` : ""}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default HistoriquePatients;
