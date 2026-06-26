import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Search, Filter, Download, Shield, Loader2 } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { API_BASE } from "@/lib/api";

const BACKEND = API_BASE;

const ACTION_LABELS: Record<string, string> = {
  PATIENT_VIEW: "Fiche consultée",
  PATIENT_CREATE: "Patient créé",
  PATIENT_UPDATE: "Patient modifié",
  PATIENT_DELETE: "Patient supprimé",
  PATIENT_ANONYMIZE: "Patient anonymisé",
  PATIENT_EXPORT: "Données exportées",
  CARE_CREATE: "Soin créé",
  CARE_UPDATE: "Soin modifié",
  CARE_DELETE: "Soin supprimé",
  INVOICE_CREATE: "Facture créée",
  INVOICE_UPDATE: "Facture modifiée",
  INVOICE_DELETE: "Facture supprimée",
  LOGIN_SUCCESS: "Connexion réussie",
  LOGIN_FAILED: "Tentative de connexion échouée",
  LOGOUT: "Déconnexion",
  DATA_EXPORT: "Export de données",
  SETTINGS_UPDATE: "Réglages modifiés",
  PRESCRIPTION_SCAN: "Ordonnance scannée",
  PRESCRIPTION_VIEW: "Ordonnance consultée",
};

const ACTION_COLORS: Record<string, string> = {
  PATIENT_DELETE: "hsl(0 72% 45%)",
  PATIENT_ANONYMIZE: "hsl(38 92% 40%)",
  LOGIN_FAILED: "hsl(0 72% 45%)",
  PATIENT_EXPORT: "hsl(245 58% 51%)",
};

async function fetchLogs(params: Record<string, string>) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${BACKEND}/api/audit/logs?${qs}`);
  if (!res.ok) throw new Error("Erreur chargement logs");
  return res.json();
}

export default function AuditLogPage() {
  const [search, setSearch] = useState("");
  const [actionType, setActionType] = useState("");
  const [page, setPage] = useState(1);

  const params: Record<string, string> = {
    page: String(page),
    page_size: "50",
  };
  if (search) params.search = search;
  if (actionType) params.action_type = actionType;

  const { data, isLoading } = useQuery({
    queryKey: ["audit-logs", params],
    queryFn: () => fetchLogs(params),
    staleTime: 30_000,
  });

  function exportCsv() {
    const rows = data?.items || [];
    const header = "Date,Utilisateur,Action,Entité,Label\n";
    const lines = rows
      .map(
        (l: any) =>
          `"${l.timestamp}","${l.userName}","${l.actionType}","${l.entityType}","${l.entityLabel}"`
      )
      .join("\n");
    const blob = new Blob([header + lines], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `journal-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <AppHeader />
      <main style={{ flex: 1, maxWidth: 960, margin: "0 auto", width: "100%", padding: "24px 20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: "rgba(245,58,51,0.08)",
              border: "1px solid rgba(245,58,51,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Shield width={16} height={16} style={{ color: "hsl(0 72% 45%)" }} />
          </div>
          <div>
            <h1 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 18, fontWeight: 700, color: "hsl(240 10% 10%)" }}>
              Journal d'audit
            </h1>
            <p style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 55%)", marginTop: 2 }}>
              Toutes les actions sensibles — conservation 3 ans
            </p>
          </div>
          <div style={{ flex: 1 }} />
          <button
            onClick={exportCsv}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "7px 14px",
              borderRadius: 8,
              border: "1px solid hsl(240 6% 88%)",
              background: "#fff",
              fontSize: 12,
              fontFamily: "IBM Plex Mono, monospace",
              cursor: "pointer",
            }}
          >
            <Download width={12} height={12} />
            Exporter CSV
          </button>
        </div>

        {/* Filtres */}
        <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              flex: 1,
              padding: "7px 12px",
              borderRadius: 8,
              border: "1px solid hsl(240 6% 88%)",
              background: "#fff",
            }}
          >
            <Search width={12} height={12} style={{ color: "hsl(240 5% 55%)" }} />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Rechercher un patient, une action…"
              style={{
                border: "none",
                outline: "none",
                fontFamily: "IBM Plex Mono, monospace",
                fontSize: 12,
                flex: 1,
                background: "transparent",
                color: "hsl(240 10% 10%)",
              }}
            />
          </div>
          <select
            value={actionType}
            onChange={(e) => { setActionType(e.target.value); setPage(1); }}
            style={{
              padding: "7px 12px",
              borderRadius: 8,
              border: "1px solid hsl(240 6% 88%)",
              background: "#fff",
              fontFamily: "IBM Plex Mono, monospace",
              fontSize: 11,
              color: "hsl(240 10% 10%)",
              cursor: "pointer",
            }}
          >
            <option value="">Toutes les actions</option>
            {Object.keys(ACTION_LABELS).map((k) => (
              <option key={k} value={k}>{ACTION_LABELS[k]}</option>
            ))}
          </select>
        </div>

        {/* Table */}
        {isLoading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
            <Loader2 width={20} height={20} className="animate-spin" style={{ color: "hsl(245 58% 51%)" }} />
          </div>
        ) : (
          <div
            style={{
              borderRadius: 12,
              border: "1px solid hsl(240 6% 88%)",
              background: "#fff",
              overflow: "hidden",
            }}
          >
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "hsl(240 5% 97%)", borderBottom: "1px solid hsl(240 6% 90%)" }}>
                  {["Date", "Utilisateur", "Action", "Entité"].map((h) => (
                    <th
                      key={h}
                      style={{
                        textAlign: "left",
                        padding: "10px 14px",
                        fontFamily: "IBM Plex Mono, monospace",
                        fontSize: 10,
                        color: "hsl(240 5% 50%)",
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                        fontWeight: 600,
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(data?.items || []).map((log: any) => {
                  const color = ACTION_COLORS[log.actionType] || "hsl(240 5% 50%)";
                  return (
                    <tr
                      key={log.id}
                      style={{ borderBottom: "1px solid hsl(240 6% 93%)" }}
                    >
                      <td style={{ padding: "9px 14px", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(240 5% 40%)" }}>
                        {new Date(log.timestamp).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                      </td>
                      <td style={{ padding: "9px 14px", fontFamily: "Space Grotesk, sans-serif", fontSize: 12, color: "hsl(240 10% 15%)" }}>
                        {log.userName}
                      </td>
                      <td style={{ padding: "9px 14px" }}>
                        <span
                          style={{
                            fontFamily: "IBM Plex Mono, monospace",
                            fontSize: 10,
                            padding: "2px 7px",
                            borderRadius: 999,
                            background: `${color}15`,
                            color,
                            border: `1px solid ${color}25`,
                          }}
                        >
                          {ACTION_LABELS[log.actionType] || log.actionType}
                        </span>
                      </td>
                      <td style={{ padding: "9px 14px", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(240 5% 40%)" }}>
                        {log.entityLabel || log.entityId}
                      </td>
                    </tr>
                  );
                })}
                {(data?.items || []).length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "center", padding: 32, fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(240 5% 60%)" }}>
                      Aucun événement trouvé
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {data && data.total > 50 && (
          <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 16 }}>
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", background: "#fff", cursor: page === 1 ? "default" : "pointer", fontSize: 12 }}
            >
              ←
            </button>
            <span style={{ padding: "6px 12px", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(240 5% 50%)" }}>
              Page {page} / {Math.ceil(data.total / 50)}
            </span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page * 50 >= data.total}
              style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", background: "#fff", cursor: page * 50 >= data.total ? "default" : "pointer", fontSize: 12 }}
            >
              →
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
