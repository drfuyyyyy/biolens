import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { ArrowLeft, Download, TrendingUp, Users, Stethoscope, Wallet, AlertTriangle } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { soinsApi, type SessionSummary } from "@/lib/api";

const MOIS = ["Jan","Fév","Mar","Avr","Mai","Jun","Jul","Aoû","Sep","Oct","Nov","Déc"];

function fmt(v: number) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(v);
}

function buildMonthlyData(sessions: SessionSummary[], year: number) {
  const map = Array.from({ length: 12 }, (_, i) => ({
    mois: MOIS[i],
    ca: 0, impaye: 0, soins: 0, retro: 0,
  }));

  sessions.forEach((s) => {
    const d = new Date(`${s.date}T12:00:00`);
    if (d.getFullYear() !== year) return;
    const m = d.getMonth();
    map[m].ca      += s.total_encaisse;
    map[m].impaye  += s.total_impaye;
    map[m].soins   += s.nb_soins_faits;
    map[m].retro   += s.total_retrocession ?? 0;
  });

  return map;
}

function buildSiteData(sessions: SessionSummary[], year: number) {
  const sites: Record<string, number> = {};
  sessions.forEach((s) => {
    const d = new Date(`${s.date}T12:00:00`);
    if (d.getFullYear() !== year) return;
    Object.entries(s.retrocession_par_site ?? {}).forEach(([site, val]) => {
      if (val) sites[site] = (sites[site] ?? 0) + (val as number);
    });
  });
  return Object.entries(sites).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }));
}

function buildModeData(sessions: SessionSummary[], year: number) {
  const modes: Record<string, number> = {};
  sessions.forEach((s) => {
    const d = new Date(`${s.date}T12:00:00`);
    if (d.getFullYear() !== year) return;
    Object.entries(s.encaisse_par_mode ?? {}).forEach(([mode, val]) => {
      if (val) modes[mode] = (modes[mode] ?? 0) + (val as number);
    });
  });
  const labels: Record<string, string> = { esp: "Espèces", cb: "CB", chq: "Chèque", vir: "Virement", teletransmission: "Télétrans." };
  return Object.entries(modes).map(([k, v]) => ({ name: labels[k] ?? k, value: Math.round(v) }));
}

const SITE_COLORS = ["#6366f1","#10b981","#f59e0b","#ef4444","#8b5cf6"];

export default function AnnualReportPage() {
  const navigate = useNavigate();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    soinsApi.listSessions().then((data) => { setSessions(data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const monthly   = useMemo(() => buildMonthlyData(sessions, year), [sessions, year]);
  const siteData  = useMemo(() => buildSiteData(sessions, year), [sessions, year]);
  const modeData  = useMemo(() => buildModeData(sessions, year), [sessions, year]);

  const kpis = useMemo(() => {
    const yr = sessions.filter(s => new Date(`${s.date}T12:00:00`).getFullYear() === year);
    const ca       = yr.reduce((a, s) => a + s.total_encaisse, 0);
    const impaye   = yr.reduce((a, s) => a + s.total_impaye, 0);
    const soins    = yr.reduce((a, s) => a + s.nb_soins_faits, 0);
    const retro    = yr.reduce((a, s) => a + (s.total_retrocession ?? 0), 0);
    const journees = yr.filter(s => s.nb_soins > 0).length;
    return { ca, impaye, soins, retro, journees };
  }, [sessions, year]);

  const bestMonth = useMemo(() => {
    return monthly.reduce((best, m) => m.ca > best.ca ? m : best, monthly[0]);
  }, [monthly]);

  const years = useMemo(() => {
    const ys = new Set(sessions.map(s => new Date(`${s.date}T12:00:00`).getFullYear()));
    ys.add(currentYear);
    return [...ys].sort((a, b) => b - a);
  }, [sessions]);

  const CustomTooltipCA = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div style={{ background: "#fff", border: "1px solid hsl(240 6% 88%)", borderRadius: 10, padding: "10px 14px", fontFamily: "'Inter',sans-serif", fontSize: 12 }}>
        <div style={{ fontWeight: 700, marginBottom: 4 }}>{label}</div>
        {payload.map((p: any) => (
          <div key={p.dataKey} style={{ color: p.color }}>{p.name} : {fmt(p.value)}</div>
        ))}
      </div>
    );
  };

  const CustomTooltipSoins = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div style={{ background: "#fff", border: "1px solid hsl(240 6% 88%)", borderRadius: 10, padding: "10px 14px", fontFamily: "'Inter',sans-serif", fontSize: 12 }}>
        <div style={{ fontWeight: 700, marginBottom: 4 }}>{label}</div>
        <div style={{ color: "#6366f1" }}>Soins : {payload[0]?.value}</div>
      </div>
    );
  };

  return (
    <div style={{ minHeight: "100vh", background: "hsl(240 6% 97%)", fontFamily: "'Inter', sans-serif" }}>
      <AppHeader />
      <main style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 20px" }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
          <button onClick={() => navigate("/comptabilite")} style={{ width: 34, height: 34, borderRadius: 9, border: "1.5px solid hsl(240 6% 88%)", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <ArrowLeft size={14} />
          </button>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: "hsl(240 5% 12%)", margin: 0 }}>Statistiques annuelles</h1>
            <p style={{ fontSize: 12, color: "hsl(240 5% 50%)", marginTop: 2 }}>Vue d'ensemble de l'activité · données soins</p>
          </div>

          {/* Sélecteur année */}
          <div style={{ display: "flex", gap: 4 }}>
            {years.map(y => (
              <button key={y} onClick={() => setYear(y)} style={{
                padding: "6px 14px", borderRadius: 8, border: "1.5px solid",
                borderColor: year === y ? "hsl(245 58% 51%)" : "hsl(240 6% 85%)",
                background: year === y ? "hsl(245 58% 51%)" : "#fff",
                color: year === y ? "#fff" : "hsl(240 5% 40%)",
                fontSize: 13, fontWeight: 700, cursor: "pointer", transition: "all 0.15s",
              }}>{y}</button>
            ))}
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: 60, color: "hsl(240 5% 50%)", fontSize: 14 }}>Chargement…</div>
        ) : (
          <>
            {/* KPIs */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 12, marginBottom: 24 }}>
              {[
                { label: "CA encaissé", value: fmt(kpis.ca), icon: Wallet, color: "#10b981", bg: "hsl(142 58% 38% / 0.07)" },
                { label: "Impayés", value: fmt(kpis.impaye), icon: AlertTriangle, color: "#f59e0b", bg: "hsl(38 92% 40% / 0.07)" },
                { label: "Soins réalisés", value: kpis.soins, icon: Stethoscope, color: "#6366f1", bg: "hsl(245 58% 51% / 0.07)" },
                { label: "Journées", value: kpis.journees, icon: TrendingUp, color: "#0ea5e9", bg: "hsl(200 90% 45% / 0.07)" },
                { label: "Rétrocessions", value: fmt(kpis.retro), icon: Users, color: "#8b5cf6", bg: "hsl(262 80% 55% / 0.07)" },
              ].map(({ label, value, icon: Icon, color, bg }) => (
                <div key={label} style={{ padding: "16px 18px", borderRadius: 14, background: bg, border: `1.5px solid ${color}30` }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 8 }}>
                    <Icon size={14} color={color} />
                    <span style={{ fontSize: 10, fontWeight: 700, color, textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</span>
                  </div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: "hsl(240 5% 12%)" }}>{value}</div>
                </div>
              ))}
            </div>

            {/* Meilleur mois */}
            {bestMonth.ca > 0 && (
              <div style={{ padding: "10px 16px", borderRadius: 10, background: "hsl(245 58% 51% / 0.06)", border: "1px solid hsl(245 58% 51% / 0.2)", marginBottom: 20, fontSize: 12, color: "hsl(245 58% 40%)" }}>
                🏆 Meilleur mois : <strong>{bestMonth.mois}</strong> avec <strong>{fmt(bestMonth.ca)}</strong> encaissés
              </div>
            )}

            {/* Graphique CA mensuel */}
            <div style={{ background: "#fff", borderRadius: 16, border: "1.5px solid hsl(240 6% 88%)", padding: "20px 24px", marginBottom: 16, boxShadow: "0 2px 8px rgba(15,23,42,0.04)" }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: "hsl(240 5% 12%)", marginBottom: 4 }}>CA mensuel {year}</div>
              <div style={{ fontSize: 11, color: "hsl(240 5% 50%)", marginBottom: 20 }}>Encaissé et impayés par mois</div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={monthly} barGap={2}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 6% 93%)" vertical={false} />
                  <XAxis dataKey="mois" tick={{ fontSize: 11, fill: "hsl(240 5% 50%)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(240 5% 50%)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}€`} />
                  <Tooltip content={<CustomTooltipCA />} />
                  <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                  <Bar dataKey="ca" name="Encaissé" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="impaye" name="Impayé" fill="#fbbf24" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
              {/* Soins par mois */}
              <div style={{ background: "#fff", borderRadius: 16, border: "1.5px solid hsl(240 6% 88%)", padding: "20px 24px", boxShadow: "0 2px 8px rgba(15,23,42,0.04)" }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "hsl(240 5% 12%)", marginBottom: 4 }}>Soins par mois</div>
                <div style={{ fontSize: 11, color: "hsl(240 5% 50%)", marginBottom: 20 }}>Nombre d'actes réalisés</div>
                <ResponsiveContainer width="100%" height={180}>
                  <AreaChart data={monthly}>
                    <defs>
                      <linearGradient id="colorSoins" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 6% 93%)" vertical={false} />
                    <XAxis dataKey="mois" tick={{ fontSize: 11, fill: "hsl(240 5% 50%)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "hsl(240 5% 50%)" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltipSoins />} />
                    <Area type="monotone" dataKey="soins" name="Soins" stroke="#6366f1" strokeWidth={2} fill="url(#colorSoins)" dot={{ fill: "#6366f1", r: 3 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Modes de paiement */}
              <div style={{ background: "#fff", borderRadius: 16, border: "1.5px solid hsl(240 6% 88%)", padding: "20px 24px", boxShadow: "0 2px 8px rgba(15,23,42,0.04)" }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "hsl(240 5% 12%)", marginBottom: 4 }}>Modes de paiement</div>
                <div style={{ fontSize: 11, color: "hsl(240 5% 50%)", marginBottom: 20 }}>Répartition du CA encaissé</div>
                {modeData.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "40px 0", fontSize: 12, color: "hsl(240 5% 55%)" }}>Aucune donnée</div>
                ) : (
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={modeData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 6% 93%)" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: "hsl(240 5% 50%)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}€`} />
                      <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "hsl(240 5% 50%)" }} axisLine={false} tickLine={false} width={72} />
                      <Tooltip formatter={(v: number) => fmt(v)} />
                      <Bar dataKey="value" name="Montant" fill="#6366f1" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Rétrocessions par site */}
            {siteData.length > 0 && (
              <div style={{ background: "#fff", borderRadius: 16, border: "1.5px solid hsl(240 6% 88%)", padding: "20px 24px", boxShadow: "0 2px 8px rgba(15,23,42,0.04)", marginBottom: 24 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "hsl(240 5% 12%)", marginBottom: 4 }}>Rétrocessions par site</div>
                <div style={{ fontSize: 11, color: "hsl(240 5% 50%)", marginBottom: 20 }}>Total annuel par lieu d'exercice</div>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                  {siteData.map(({ name, value }, i) => (
                    <div key={name} style={{ flex: 1, minWidth: 140, padding: "16px 20px", borderRadius: 12, background: `${SITE_COLORS[i % SITE_COLORS.length]}10`, border: `1.5px solid ${SITE_COLORS[i % SITE_COLORS.length]}30` }}>
                      <div style={{ fontSize: 10, fontWeight: 700, color: SITE_COLORS[i % SITE_COLORS.length], textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>{name}</div>
                      <div style={{ fontSize: 22, fontWeight: 800, color: "hsl(240 5% 12%)" }}>{fmt(value)}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
