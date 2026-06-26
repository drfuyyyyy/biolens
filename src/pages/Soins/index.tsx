import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  Banknote,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Euro,
  Landmark,
  MapPin,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import AppHeader from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { soinsApi, type SessionSummary, type Soin } from "@/lib/api";
import { planningConfig, localDepots, type LocalDepot } from "@/lib/localDb";

const inputClass =
  "h-9 rounded-md border border-input bg-background px-3 text-sm outline-none transition-colors focus:border-primary";

const todayIso = () => new Date().toISOString().slice(0, 10);

const toIsoDate = (date: Date) => {
  const copy = new Date(date);
  copy.setHours(12, 0, 0, 0);
  return copy.toISOString().slice(0, 10);
};

const formatLongDate = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00`).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });

const monthLabel = (date: Date) =>
  date.toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
  });

const formatEuro = (value: number) => `${value.toFixed(2)} EUR`;

const modePaiementLabel = (mode: string) => {
  if (mode === "esp") return "Esp";
  if (mode === "cb") return "CB";
  if (mode === "chq") return "Chq";
  if (mode === "vir") return "Vir";
  if (mode === "teletransmission") return "Télétrans.";
  return mode.toUpperCase();
};

const DAY_KEYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"] as const;

const getPlanningInfo = (isoDate: string) => {
  const config = planningConfig.get();
  const dayIndex = new Date(`${isoDate}T12:00:00`).getDay();
  const key = DAY_KEYS[dayIndex];
  const ville = key !== "dimanche" ? (config as Record<string, string>)[key] ?? "" : "";
  return { ville: ville || "", planned: Boolean(ville) };
};

const getMonthDays = (monthDate: Date) => {
  const firstDay = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1, 12);
  const lastDay = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0, 12);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const days: { iso: string; inMonth: boolean }[] = [];

  for (let index = startOffset; index > 0; index -= 1) {
    const date = new Date(firstDay);
    date.setDate(firstDay.getDate() - index);
    days.push({ iso: toIsoDate(date), inMonth: false });
  }

  for (let day = 1; day <= lastDay.getDate(); day += 1) {
    const date = new Date(monthDate.getFullYear(), monthDate.getMonth(), day, 12);
    days.push({ iso: toIsoDate(date), inMonth: true });
  }

  while (days.length % 7 !== 0) {
    const date = new Date(`${days[days.length - 1].iso}T12:00:00`);
    date.setDate(date.getDate() + 1);
    days.push({ iso: toIsoDate(date), inMonth: false });
  }

  return days;
};

const getSessionStatus = (session?: SessionSummary) => {
  if (!session || (session.nb_soins === 0 && !session.cloturee)) {
    return { label: "A creer", tone: "border-slate-200 bg-white text-slate-500" };
  }
  if (session.cloturee) return { label: "Cloturee", tone: "border-emerald-200 bg-emerald-50 text-emerald-700" };
  return { label: "En cours", tone: "border-blue-200 bg-blue-50 text-blue-700" };
};

const hasSessionActivity = (session?: SessionSummary) => {
  return Boolean(session && (session.nb_soins > 0 || session.cloturee));
};

const getDayCellTone = (day: { iso: string; inMonth: boolean }, session?: SessionSummary) => {
  const planning = getPlanningInfo(day.iso);
  const active = hasSessionActivity(session);

  if (!day.inMonth) return "border-slate-100 bg-slate-50/60 text-slate-400";
  if (session?.cloturee) return "border-emerald-200 bg-emerald-50/80 text-slate-900";
  if (active) return "border-blue-200 bg-blue-50/60 text-slate-900";
  if (planning.planned) return "border-emerald-100 bg-white text-slate-900";
  return "border-slate-100 bg-white text-slate-700";
};

const VILLE_PALETTES = [
  "border-teal-200 bg-teal-50 text-teal-700",
  "border-indigo-200 bg-indigo-50 text-indigo-700",
  "border-amber-200 bg-amber-50 text-amber-700",
  "border-rose-200 bg-rose-50 text-rose-700",
  "border-violet-200 bg-violet-50 text-violet-700",
  "border-cyan-200 bg-cyan-50 text-cyan-700",
];

const getVillePalette = (() => {
  const cache = new Map<string, string>();
  let idx = 0;
  return (ville: string) => {
    if (!cache.has(ville)) cache.set(ville, VILLE_PALETTES[idx++ % VILLE_PALETTES.length]);
    return cache.get(ville)!;
  };
})();

const getRetroBase = (soin: Soin) => {
  if (soin.patient.acte === "pod") return 30;
  if (soin.patient.acte !== "soin") return 0;
  if (soin.montant === 37) return 33;
  if (soin.montant === 40) return 34;
  if (soin.montant === 33 || soin.montant === 34) return soin.montant;
  return 0;
};
const getDeplacement = (soin: Soin) => {
  if (soin.patient.lieu !== "domicile") return 0;
  if (soin.patient.acte !== "soin" && soin.patient.acte !== "pod") return 0;
  return Math.max(0, soin.montant - getRetroBase(soin));
};

const getWorkBadgeTone = (isoDate: string) => {
  const { ville } = getPlanningInfo(isoDate);
  return ville ? getVillePalette(ville) : "border-amber-200 bg-amber-50 text-amber-700";
};

const SoinsPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [monthDate, setMonthDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1, 12);
  });

  const config = planningConfig.get();
  const configuredVilles = [...new Set(
    Object.values(config).filter(Boolean)
  )] as string[];

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const data = await soinsApi.listSessions();
        if (mounted) setSessions(data);
      } catch {
        toast.error("Impossible de charger l'agenda soins");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, []);

  const sessionByDate = useMemo(() => {
    return new Map(sessions.map((session) => [session.date, session]));
  }, [sessions]);

  const days = useMemo(() => getMonthDays(monthDate), [monthDate]);

  const monthSessions = useMemo(() => {
    return sessions.filter((session) => {
      const date = new Date(`${session.date}T12:00:00`);
      return date.getMonth() === monthDate.getMonth() && date.getFullYear() === monthDate.getFullYear();
    });
  }, [monthDate, sessions]);

  // Per-site stats from session summaries (no extra fetch needed)
  // Uses planning ville (not patient city) — consistent with the JourneePage fix
  const siteStats = useMemo(() => {
    const map: Record<string, {
      ville: string;
      encaisse: number;
      impaye: number;
      retrocession: number;
      parMode: Record<string, number>;
      journees: number;
    }> = {};
    monthSessions.forEach((s) => {
      const { ville } = getPlanningInfo(s.date);
      const key = ville || "__autre__";
      if (!map[key]) map[key] = { ville: ville || "Autre / Remplacement", encaisse: 0, impaye: 0, retrocession: 0, parMode: {}, journees: 0 };
      if (s.nb_soins_faits > 0) {
        map[key].encaisse += s.total_encaisse;
        map[key].impaye += s.total_impaye;
        map[key].retrocession += s.total_retrocession ?? 0;
        map[key].journees += 1;
        Object.entries(s.encaisse_par_mode ?? {}).forEach(([mode, amount]) => {
          map[key].parMode[mode] = (map[key].parMode[mode] ?? 0) + (amount as number);
        });
      }
    });
    return Object.values(map).filter((s) => s.journees > 0);
  }, [monthSessions]);

  type RetroLigne = { nom: string; prenom: string; date: string; montant: number; base: number; retro: number; deplacement: number; domicile: boolean };
  type SiteDetail = {
    counts: Record<string, number>;
    impayes: { nom: string; prenom: string; montant: number }[];
    retroLignes: RetroLigne[];
  };
  const [siteDetail, setSiteDetail] = useState<Record<string, SiteDetail>>({});
  const [countsLoading, setCountsLoading] = useState(false);

  useEffect(() => {
    const activeSessions = monthSessions.filter((s) => s.nb_soins_faits > 0);
    if (activeSessions.length === 0) { setSiteDetail({}); return; }
    setCountsLoading(true);
    Promise.allSettled(
      activeSessions.map((s) => soinsApi.listSoins(s.date).then((soins) => ({ date: s.date, soins })))
    ).then((results) => {
      const detail: Record<string, SiteDetail> = {};
      results.forEach((r) => {
        if (r.status !== "fulfilled") return;
        const { date, soins } = r.value;
        const { ville } = getPlanningInfo(date);
        const key = ville || "__autre__";
        if (!detail[key]) detail[key] = { counts: {}, impayes: [], retroLignes: [] };
        soins.forEach((soin) => {
          if (soin.statut !== "fait") return;
          if (soin.paye && soin.mode_paiement) {
            detail[key].counts[soin.mode_paiement] = (detail[key].counts[soin.mode_paiement] ?? 0) + 1;
          }
          if (!soin.paye) {
            detail[key].impayes.push({ nom: soin.patient.nom, prenom: soin.patient.prenom || "", montant: soin.montant });
          }
          const base = getRetroBase(soin);
          if (base > 0) {
            detail[key].retroLignes.push({
              nom: soin.patient.nom,
              prenom: soin.patient.prenom || "",
              date,
              montant: soin.montant,
              base,
              retro: base * 0.3,
              deplacement: getDeplacement(soin),
              domicile: soin.patient.lieu === "domicile",
            });
          }
        });
      });
      setSiteDetail(detail);
    }).finally(() => setCountsLoading(false));
  }, [monthSessions]);

  // Caisse & dépôt banque
  const periode = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, "0")}`;
  const [depots, setDepots] = useState<LocalDepot[]>(() => localDepots.list(periode));
  const [noteInput, setNoteInput] = useState("");

  useEffect(() => {
    setDepots(localDepots.list(periode));
  }, [periode]);

  const saveDepot = () => {
    const trimmed = noteInput.trim();
    if (!trimmed) return;
    const d = localDepots.add(periode, trimmed);
    setDepots((prev) => [d, ...prev]);
    setNoteInput("");
  };

  const deleteDepot = (id: string) => {
    localDepots.delete(id);
    setDepots((prev) => prev.filter((d) => d.id !== id));
  };

  // Totaux par mode pour le mois entier (pour le récap caisse)
  const caisseParMode = useMemo(() => {
    const map: Record<string, { montant: number; count: number }> = {};
    siteStats.forEach((site) => {
      Object.entries(site.parMode).forEach(([mode, montant]) => {
        if (!map[mode]) map[mode] = { montant: 0, count: 0 };
        map[mode].montant += montant;
      });
    });
    Object.entries(siteDetail).forEach(([, d]) => {
      Object.entries(d.counts).forEach(([mode, count]) => {
        if (!map[mode]) map[mode] = { montant: 0, count: 0 };
        map[mode].count += count;
      });
    });
    return map;
  }, [siteStats, siteDetail]);

  const totals = useMemo(() => {
    return monthSessions.reduce(
      (acc, session) => {
        acc.encaisse += session.total_encaisse;
        acc.impaye += session.total_impaye;
        acc.retrocession += session.total_retrocession ?? 0;
        acc.retroCourchelettes += session.retrocession_par_site?.courchelettes ?? 0;
        acc.retroLibercourt += session.retrocession_par_site?.libercourt ?? 0;
        acc.retroAutre += session.retrocession_par_site?.autre ?? 0;
        Object.entries(session.encaisse_par_mode ?? {}).forEach(([mode, amount]) => {
          acc.encaisseParMode[mode] = (acc.encaisseParMode[mode] ?? 0) + amount;
        });
        acc.soins += session.nb_soins_faits;
        if (session.cloturee) acc.cloturees += 1;
        return acc;
      },
      {
        encaisse: 0,
        impaye: 0,
        retrocession: 0,
        retroCourchelettes: 0,
        retroLibercourt: 0,
        retroAutre: 0,
        encaisseParMode: {} as Record<string, number>,
        soins: 0,
        cloturees: 0,
      },
    );
  }, [monthSessions]);

  const encaisseModeDetail = useMemo(() => {
    return ["esp", "chq", "cb", "vir", "teletransmission"]
      .map((mode) => ({ mode, amount: totals.encaisseParMode[mode] ?? 0 }))
      .filter((item) => item.amount > 0)
      .map((item) => `${modePaiementLabel(item.mode)} ${formatEuro(item.amount)}`)
      .join(" · ");
  }, [totals.encaisseParMode]);

  const plannedDays = days.filter((day) => day.inMonth && getPlanningInfo(day.iso).planned);
  const upcomingPlanned = plannedDays
    .filter((day) => day.iso >= todayIso())
    .slice(0, 6);

  const changeMonth = (amount: number) => {
    setMonthDate((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1, 12));
  };

  const openDay = (isoDate: string) => {
    navigate(`/soins/${isoDate}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <main className="mx-auto flex w-full max-w-[1500px] flex-col gap-4 p-4 md:p-5">
        <section className="flex flex-col gap-4 rounded-lg border bg-card p-5 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <CalendarDays className="h-4 w-4 text-primary" />
              Planning soins
            </div>
            <h1 className="mt-2 text-3xl font-semibold capitalize tracking-normal text-foreground">
              {monthLabel(monthDate)}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              {configuredVilles.length > 0
                ? configuredVilles.join(", ") + " — et remplacements selon les besoins."
                : "Configurez vos lieux dans Gestion → Planning des lieux."}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {configuredVilles.map((v) => (
                <span key={v} className={`rounded-md border px-2 py-1 font-medium ${getVillePalette(v)}`}>
                  {v}
                </span>
              ))}
              <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 font-medium text-blue-700">
                En cours
              </span>
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 font-medium text-emerald-700">
                Cloturee
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => changeMonth(-1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <input
              type="month"
              value={`${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, "0")}`}
              onChange={(event) => {
                const [year, month] = event.target.value.split("-").map(Number);
                setMonthDate(new Date(year, month - 1, 1, 12));
              }}
              className={inputClass}
            />
            <Button variant="outline" size="icon" onClick={() => changeMonth(1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button onClick={() => openDay(todayIso())}>
              <Clock className="h-4 w-4" />
              Aujourd'hui
            </Button>
          </div>
        </section>

        <section className="grid gap-3 md:grid-cols-5">
          {[
            {
              label: "Encaisse mois",
              value: formatEuro(totals.encaisse),
              detail: encaisseModeDetail || "Aucun paiement",
              icon: Euro,
              tone: "border-emerald-200 bg-emerald-50 text-emerald-800",
            },
            { label: "Impayes", value: formatEuro(totals.impaye), icon: BarChart3, tone: "border-amber-200 bg-amber-50 text-amber-800" },
            { label: "Retro Courchelettes", value: formatEuro(totals.retroCourchelettes), icon: Landmark, tone: "border-teal-200 bg-teal-50 text-teal-800" },
            { label: "Retro Libercourt", value: formatEuro(totals.retroLibercourt), icon: Landmark, tone: "border-indigo-200 bg-indigo-50 text-indigo-800" },
            { label: "Soins faits", value: totals.soins, icon: CheckCircle2, tone: "border-blue-200 bg-blue-50 text-blue-800" },
            { label: "Journees cloturees", value: totals.cloturees, icon: CalendarDays, tone: "border-violet-200 bg-violet-50 text-violet-800" },
          ].map(({ label, value, detail, icon: Icon, tone }) => (
            <div key={label} className={`rounded-lg border p-3 shadow-sm ${tone}`}>
              <div className="flex items-center gap-2 text-xs uppercase opacity-75">
                <Icon className="h-3.5 w-3.5" />
                {label}
              </div>
              <div className="mt-2 text-xl font-semibold">{value}</div>
              {detail && <div className="mt-1 text-[11px] font-medium leading-snug opacity-80">{detail}</div>}
            </div>
          ))}
        </section>

        <section className="grid gap-4 xl:grid-cols-[1fr_360px]">
          <div className="rounded-lg border bg-card p-4 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">Vue mensuelle</h2>
                <p className="text-xs text-muted-foreground">Les jours vides restent sobres, les jours travaillés ressortent.</p>
              </div>
              <div className="text-right text-xs text-muted-foreground">
                {plannedDays.length} jours habituels ce mois-ci
              </div>
            </div>

            <div className="mb-2 grid grid-cols-7 gap-2 text-center text-[11px] font-semibold uppercase text-muted-foreground">
              {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((day) => (
                <div key={day}>{day}</div>
              ))}
            </div>

            {loading ? (
              <div className="rounded-lg border border-dashed bg-muted/30 py-16 text-center text-sm text-muted-foreground">
                Chargement de l'agenda...
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-2">
                {days.map((day) => {
                  const session = sessionByDate.get(day.iso);
                  const planning = getPlanningInfo(day.iso);
                  const status = getSessionStatus(session);
                  const active = hasSessionActivity(session);
                  const isToday = day.iso === todayIso();
                  const amount = session?.total_encaisse ?? 0;
                  const workBadgeTone = getWorkBadgeTone(day.iso);
                  const cellTone = getDayCellTone(day, session);

                  return (
                    <button
                      key={day.iso}
                      type="button"
                      onClick={() => openDay(day.iso)}
                      className={`min-h-[108px] rounded-lg border p-2.5 text-left transition-colors hover:border-primary hover:shadow-sm ${cellTone} ${
                        isToday ? "ring-2 ring-primary/35" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-base font-semibold leading-none">
                            {new Date(`${day.iso}T12:00:00`).getDate()}
                          </span>
                          {isToday && <div className="mt-1 text-[10px] font-semibold uppercase text-primary">Aujourd'hui</div>}
                        </div>
                        {(active || planning.planned) && (
                          <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${status.tone}`}>
                            {status.label}
                          </span>
                        )}
                      </div>

                      <div className="mt-3 space-y-2">
                        {planning.planned ? (
                          <div className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${workBadgeTone}`}>
                            <MapPin className="h-3 w-3" />
                            {planning.ville}
                          </div>
                        ) : active ? (
                          <div className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${workBadgeTone}`}>
                            <Plus className="h-3 w-3" />
                            Remplacement
                          </div>
                        ) : null}

                        {active ? (
                          <div className="pt-1 text-xs text-muted-foreground">
                            <div className="text-sm font-semibold text-foreground">{amount.toFixed(2)} EUR</div>
                            <div>
                              {session!.nb_soins_faits} faits · {session!.total_impaye.toFixed(2)} EUR impayes
                            </div>
                            {(session!.nb_absents > 0 || session!.nb_annules > 0) && (
                              <div>
                                {session!.nb_absents} abs. · {session!.nb_annules} ann.
                              </div>
                            )}
                          </div>
                        ) : planning.planned ? (
                          <div className="text-[11px] text-muted-foreground">Jour habituel</div>
                        ) : (
                          <div className="text-[11px] text-muted-foreground/70">Libre</div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <aside className="flex flex-col gap-4">
            <section className="rounded-lg border bg-card p-4 shadow-sm">
              <h2 className="text-sm font-semibold text-foreground">Prochains jours habituels</h2>
              <div className="mt-3 grid gap-2">
                {upcomingPlanned.length === 0 ? (
                  <div className="rounded-lg border border-dashed bg-muted/30 p-4 text-sm text-muted-foreground">
                    Aucun jour habituel restant ce mois-ci.
                  </div>
                ) : (
                  upcomingPlanned.map((day) => {
                    const session = sessionByDate.get(day.iso);
                    const planning = getPlanningInfo(day.iso);
                    const status = getSessionStatus(session);
                    return (
                      <button
                        key={day.iso}
                        type="button"
                        onClick={() => openDay(day.iso)}
                        className="rounded-lg border bg-background p-3 text-left hover:border-primary"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold capitalize">{formatLongDate(day.iso)}</div>
                            <div className="text-xs text-muted-foreground">{planning.ville}</div>
                          </div>
                          <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${status.tone}`}>
                            {status.label}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            {siteStats.length > 0 && (
              <section className="rounded-lg border bg-card p-4 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-foreground">Résumé par cabinet</h2>
                  {countsLoading && <span className="text-[10px] text-muted-foreground animate-pulse">chargement…</span>}
                </div>
                <div className="flex flex-col gap-3">
                  {siteStats.map((site) => {
                    const palette = getVillePalette(site.ville);
                    const detail = siteDetail[site.ville] ?? siteDetail["__autre__"] ?? { counts: {}, impayes: [], retroLignes: [] };
                    const modes = [
                      { key: "chq", label: "Chèque" },
                      { key: "cb",  label: "CB" },
                      { key: "esp", label: "Espèces" },
                      { key: "vir", label: "Virement" },
                    ].filter((m) => (site.parMode[m.key] ?? 0) > 0);
                    return (
                      <div key={site.ville} className="rounded-lg border p-3 flex flex-col gap-2">
                        {/* Header */}
                        <div className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold w-fit ${palette}`}>
                          <MapPin className="h-3 w-3" />
                          {site.ville}
                          <span className="opacity-60">· {site.journees}j</span>
                        </div>

                        {/* Encaissé / impayé / retro */}
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">Encaissé</span>
                            <span className="font-semibold text-emerald-700">{formatEuro(site.encaisse)}</span>
                          </div>
                          {site.impaye > 0 && (
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="flex items-center gap-1 text-amber-700">
                                  <AlertTriangle className="h-3 w-3" />
                                  Impayés
                                </span>
                                <span className="font-semibold text-amber-700">{formatEuro(site.impaye)}</span>
                              </div>
                              {detail.impayes.length > 0 && (
                                <div className="ml-4 flex flex-col gap-0.5">
                                  {detail.impayes.map((p, i) => (
                                    <div key={i} className="flex items-center justify-between text-[10px] text-amber-600">
                                      <span>{p.nom} {p.prenom}</span>
                                      <span>{formatEuro(p.montant)}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                          {site.retrocession > 0 && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground">Rétrocession 30%</span>
                              <span className="font-semibold text-violet-700">{formatEuro(site.retrocession)}</span>
                            </div>
                          )}
                        </div>

                        {/* Modes de paiement */}
                        {modes.length > 0 && (
                          <div className="flex flex-col gap-1 border-t pt-2">
                            {modes.map((m) => (
                              <div key={m.key} className="flex items-center justify-between text-[11px]">
                                <div className="flex items-center gap-1.5 text-muted-foreground">
                                  <CreditCard className="h-3 w-3" />
                                  <span>{m.label}</span>
                                  {detail.counts[m.key] != null && (
                                    <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                      ×{detail.counts[m.key]}
                                    </span>
                                  )}
                                </div>
                                <span className="font-semibold">{formatEuro(site.parMode[m.key])}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Détail rétrocessions */}
                        {(site.retrocession > 0 || detail.retroLignes.length > 0) && (
                          <div className="border-t pt-2">
                            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-violet-600">
                              Rétrocession 30% — détail
                            </div>
                            {detail.retroLignes.length > 0 ? (
                              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                                <thead>
                                  <tr style={{ borderBottom: "1px solid hsl(262 40% 90%)" }}>
                                    <th style={{ padding: "3px 4px", textAlign: "left", fontWeight: 600, color: "hsl(240 5% 50%)", fontSize: 9, textTransform: "uppercase" }}>Patient</th>
                                    <th style={{ padding: "3px 4px", textAlign: "right", fontWeight: 600, color: "hsl(240 5% 50%)", fontSize: 9, textTransform: "uppercase" }}>Acte</th>
                                    <th style={{ padding: "3px 4px", textAlign: "right", fontWeight: 600, color: "hsl(240 5% 50%)", fontSize: 9, textTransform: "uppercase" }}>Base</th>
                                    <th style={{ padding: "3px 4px", textAlign: "right", fontWeight: 600, color: "hsl(262 58% 50%)", fontSize: 9, textTransform: "uppercase" }}>30%</th>
                                    <th style={{ padding: "3px 4px", textAlign: "right", fontWeight: 600, color: "hsl(142 50% 40%)", fontSize: 9, textTransform: "uppercase" }}>Garde</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {detail.retroLignes.map((l, i) => (
                                    <tr key={i} style={{ borderBottom: "1px solid hsl(240 6% 95%)" }}>
                                      <td style={{ padding: "4px 4px", color: "hsl(240 5% 20%)", fontWeight: 500 }}>
                                        {l.nom}
                                        {l.domicile && <span style={{ marginLeft: 4, fontSize: 8, background: "hsl(210 60% 92%)", color: "hsl(210 60% 40%)", borderRadius: 3, padding: "1px 4px" }}>dom</span>}
                                      </td>
                                      <td style={{ padding: "4px 4px", textAlign: "right", color: "hsl(240 5% 50%)" }}>{l.montant.toFixed(2)}</td>
                                      <td style={{ padding: "4px 4px", textAlign: "right", color: "hsl(240 5% 50%)" }}>{l.base.toFixed(2)}</td>
                                      <td style={{ padding: "4px 4px", textAlign: "right", fontWeight: 700, color: "hsl(262 58% 50%)" }}>{l.retro.toFixed(2)}</td>
                                      <td style={{ padding: "4px 4px", textAlign: "right", color: "hsl(142 50% 40%)" }}>
                                        {l.deplacement > 0 ? `+${l.deplacement.toFixed(2)}` : "—"}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                                <tfoot>
                                  <tr style={{ borderTop: "2px solid hsl(262 40% 85%)", background: "hsl(262 58% 97%)" }}>
                                    <td colSpan={3} style={{ padding: "5px 4px", fontWeight: 700, fontSize: 11 }}>Total</td>
                                    <td style={{ padding: "5px 4px", textAlign: "right", fontWeight: 800, color: "hsl(262 58% 50%)", fontSize: 12 }}>
                                      {detail.retroLignes.reduce((s, l) => s + l.retro, 0).toFixed(2)} €
                                    </td>
                                    <td style={{ padding: "5px 4px", textAlign: "right", fontWeight: 700, color: "hsl(142 50% 40%)" }}>
                                      {detail.retroLignes.reduce((s, l) => s + l.deplacement, 0) > 0
                                        ? `+${detail.retroLignes.reduce((s, l) => s + l.deplacement, 0).toFixed(2)}`
                                        : "—"}
                                    </td>
                                  </tr>
                                </tfoot>
                              </table>
                            ) : (
                              <p className="text-[10px] text-muted-foreground italic">Chargement…</p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="rounded-lg border bg-card p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <Banknote className="h-4 w-4 text-emerald-600" />
                <h2 className="text-sm font-semibold text-foreground">Caisse & dépôt banque</h2>
              </div>

              {/* Ce que tu dois avoir */}
              {Object.keys(caisseParMode).length > 0 && (
                <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                  <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                    Ce que tu dois avoir ce mois
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {[
                      { key: "esp", label: "Espèces", badge: "bg-yellow-100 text-yellow-800", info: "à déposer" },
                      { key: "chq", label: "Chèques", badge: "bg-blue-100 text-blue-800", info: "à déposer" },
                      { key: "cb",  label: "CB", badge: "bg-slate-100 text-slate-700", info: "déjà crédité" },
                      { key: "vir", label: "Virement", badge: "bg-slate-100 text-slate-700", info: "déjà crédité" },
                    ].filter((m) => caisseParMode[m.key]?.montant > 0).map((m) => (
                      <div key={m.key} className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${m.badge}`}>{m.label}</span>
                          {caisseParMode[m.key].count > 0 && (
                            <span className="text-[10px] font-semibold text-slate-500">×{caisseParMode[m.key].count}</span>
                          )}
                          <span className="text-[10px] text-muted-foreground italic">{m.info}</span>
                        </div>
                        <span className="text-xs font-bold">{formatEuro(caisseParMode[m.key].montant)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Notepad dépôt */}
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Note de dépôt
              </div>
              <textarea
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) saveDepot(); }}
                placeholder={`Ex : Déposé le ${new Date().toLocaleDateString("fr-FR")} — 3 chèques + 93€ espèces`}
                rows={3}
                style={{
                  width: "100%", resize: "vertical", borderRadius: 8, border: "1px solid hsl(240 6% 82%)",
                  padding: "8px 10px", fontSize: 12, fontFamily: "'Inter',sans-serif",
                  color: "hsl(240 5% 20%)", outline: "none", background: "#fff",
                  boxSizing: "border-box",
                }}
              />
              <button
                onClick={saveDepot}
                disabled={!noteInput.trim()}
                style={{
                  marginTop: 6, width: "100%", padding: "8px", borderRadius: 8,
                  border: "none", background: noteInput.trim() ? "#059669" : "hsl(240 6% 88%)",
                  color: noteInput.trim() ? "#fff" : "hsl(240 5% 55%)",
                  fontSize: 12, fontWeight: 600, cursor: noteInput.trim() ? "pointer" : "default",
                  fontFamily: "'Inter',sans-serif", transition: "background 0.2s",
                }}
              >
                Enregistrer le dépôt
              </button>

              {/* Historique des dépôts */}
              {depots.length > 0 && (
                <div className="mt-3 flex flex-col gap-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Historique — {new Date(`${periode}-01`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
                  </div>
                  {depots.map((d) => (
                    <div key={d.id} className="group flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                      <div className="flex-1 min-w-0">
                        <div className="text-[10px] text-muted-foreground mb-0.5">
                          {new Date(d.created_at).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </div>
                        <div className="text-xs text-slate-800 whitespace-pre-wrap">{d.note}</div>
                      </div>
                      <button
                        onClick={() => deleteDepot(d.id)}
                        className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-lg border bg-card p-4 shadow-sm">
              <h2 className="text-sm font-semibold text-foreground">Raccourcis</h2>
              <div className="mt-3 grid gap-2">
                <Button type="button" variant="outline" className="justify-start" onClick={() => openDay(todayIso())}>
                  <CalendarDays className="h-4 w-4" />
                  Ouvrir aujourd'hui
                </Button>
                {(Object.entries(config) as [string, string][])
                  .filter(([, ville]) => Boolean(ville))
                  .map(([dayKey, ville]) => {
                    const dayNames = ["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"];
                    const targetDayIndex = dayNames.indexOf(dayKey);
                    if (targetDayIndex === -1) return null;
                    return (
                      <Button
                        key={dayKey}
                        type="button"
                        variant="outline"
                        className="justify-start"
                        onClick={() => {
                          const next = new Date();
                          const diff = (targetDayIndex - next.getDay() + 7) % 7 || 7;
                          next.setDate(next.getDate() + diff);
                          openDay(toIsoDate(next));
                        }}
                      >
                        <MapPin className="h-4 w-4" />
                        Prochain {ville}
                      </Button>
                    );
                  })}
              </div>
            </section>
          </aside>
        </section>
      </main>
    </div>
  );
};

export default SoinsPage;
