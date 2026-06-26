import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Brain, Network, Plus, Check, X, Flame, Trophy, Loader2, ImagePlus } from "lucide-react";
import { API_BASE } from "@/lib/api";
import { notifyBiolEarned } from "@/lib/biol";

// ─── Types & API ───────────────────────────────────────────────────────────────

export interface ClinicalCase {
  id: string;
  author: string;
  title: string;
  prompt: string;
  options: string[];
  category: string | null;
  imageUrl: string | null;
  relatedIds: string[];
  totalVotes: number;
  myVote: number | null;
  revealed: boolean;
  correctIndex: number | null;
  explanation: string | null;
  counts: number[] | null;
  createdAt: string | null;
}

function viewer(): string {
  return localStorage.getItem("forum_author") ?? "Anonyme";
}

async function fetchCases(): Promise<ClinicalCase[]> {
  const res = await fetch(`${API_BASE}/api/cases?viewer=${encodeURIComponent(viewer())}`);
  if (!res.ok) return [];
  return res.json();
}

async function voteCase(id: string, optionIndex: number): Promise<ClinicalCase & { isCorrect: boolean; biolEarned: number }> {
  const res = await fetch(`${API_BASE}/api/cases/${id}/vote`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ author: viewer(), optionIndex }),
  });
  if (!res.ok) throw new Error("Vote impossible");
  return res.json();
}

// ─── Streak (local, basé sur la participation quotidienne) ──────────────────────

function bumpStreak(): number {
  const today = new Date().toISOString().slice(0, 10);
  const raw = localStorage.getItem("cases_streak");
  let count = 1;
  let last = "";
  if (raw) { try { const o = JSON.parse(raw); count = o.count; last = o.last; } catch { /* */ } }
  if (last === today) return count;
  const yest = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  count = last === yest ? count + 1 : 1;
  localStorage.setItem("cases_streak", JSON.stringify({ count, last: today }));
  return count;
}
function readStreak(): number {
  try {
    const o = JSON.parse(localStorage.getItem("cases_streak") || "{}");
    const today = new Date().toISOString().slice(0, 10);
    const yest = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    return o.last === today || o.last === yest ? o.count || 0 : 0;
  } catch { return 0; }
}

// ─── Carte de cas (diagnostic à l'aveugle) ──────────────────────────────────────

function CaseCard({ c, onStreak }: { c: ClinicalCase; onStreak: (n: number) => void }) {
  const qc = useQueryClient();
  const [picked, setPicked] = useState<number | null>(null);

  const mutation = useMutation({
    mutationFn: (idx: number) => voteCase(c.id, idx),
    onSuccess: (data) => {
      qc.setQueryData<ClinicalCase[]>(["cases"], (old) =>
        (old || []).map((x) => (x.id === c.id ? { ...x, ...data } : x)),
      );
      notifyBiolEarned(data.biolEarned, "Bon diagnostic 🎯");
      onStreak(bumpStreak());
    },
  });

  const revealed = c.revealed;
  const total = c.counts ? c.counts.reduce((a, b) => a + b, 0) : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[#1a1a2e] border border-white/8 rounded-2xl overflow-hidden"
    >
      <div className="px-4 pt-4 pb-2 flex items-center gap-2">
        <span className="w-8 h-8 rounded-lg bg-fuchsia-500/15 text-fuchsia-300 flex items-center justify-center text-sm">🧠</span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white truncate">{c.title}</p>
          <p className="text-[11px] text-white/35">{c.author}{c.category ? ` · ${c.category}` : ""}</p>
        </div>
        {revealed && c.myVote === c.correctIndex && (
          <span className="text-[10px] text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full flex items-center gap-1">
            <Check width={10} height={10} /> Juste
          </span>
        )}
      </div>

      {c.imageUrl && (
        <img src={`${API_BASE}${c.imageUrl}`} alt="" className="w-full max-h-72 object-cover" />
      )}

      <div className="px-4 py-3">
        <p className="text-sm text-white/80 mb-3">{c.prompt}</p>

        <div className="space-y-2">
          {c.options.map((opt, i) => {
            const isCorrect = revealed && i === c.correctIndex;
            const isMine = c.myVote === i || picked === i;
            const pct = revealed && total ? Math.round(((c.counts?.[i] ?? 0) / total) * 100) : 0;
            return (
              <button
                key={i}
                disabled={revealed || mutation.isPending}
                onClick={() => { setPicked(i); mutation.mutate(i); }}
                className={`relative w-full text-left rounded-xl border px-3 py-2.5 text-sm overflow-hidden transition-colors ${
                  isCorrect
                    ? "border-emerald-500/50 text-emerald-200"
                    : revealed && isMine
                    ? "border-red-500/40 text-red-200"
                    : revealed
                    ? "border-white/8 text-white/55"
                    : "border-white/12 text-white/85 hover:border-fuchsia-400/50 hover:bg-white/[0.03]"
                }`}
              >
                {/* Barre de consensus (après révélation) */}
                {revealed && (
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.5 }}
                    className={`absolute inset-y-0 left-0 ${isCorrect ? "bg-emerald-500/15" : "bg-white/5"}`}
                  />
                )}
                <span className="relative flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    {isCorrect && <Check width={14} height={14} />}
                    {revealed && isMine && !isCorrect && <X width={14} height={14} />}
                    {opt}
                  </span>
                  {revealed && <span className="tabular-nums text-xs opacity-70">{pct}%</span>}
                </span>
              </button>
            );
          })}
        </div>

        {!revealed && (
          <p className="text-[11px] text-white/30 mt-2.5">
            {mutation.isPending ? "Enregistrement…" : "Choisis ton diagnostic — le consensus se révèle après ton vote"}
          </p>
        )}

        <AnimatePresence>
          {revealed && c.explanation && (
            <motion.div
              initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
              className="mt-3 rounded-xl bg-fuchsia-500/8 border border-fuchsia-500/20 px-3 py-2.5"
            >
              <p className="text-[11px] uppercase tracking-wider text-fuchsia-300/70 mb-1">Révélation</p>
              <p className="text-sm text-white/80">{c.explanation}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {revealed && (
          <p className="text-[11px] text-white/30 mt-2.5">{c.totalVotes} praticien{c.totalVotes > 1 ? "s ont" : " a"} diagnostiqué ce cas</p>
        )}
      </div>
    </motion.div>
  );
}

// ─── Vue Lattice (graphe de cas reliés) ─────────────────────────────────────────

function Lattice({ cases, onFocus, focusId }: { cases: ClinicalCase[]; onFocus: (id: string) => void; focusId: string | null }) {
  const W = 400, H = 360, cx = W / 2, cy = H / 2, R = 135;

  const pos = useMemo(() => {
    const m = new Map<string, { x: number; y: number }>();
    const n = cases.length;
    cases.forEach((c, i) => {
      if (n === 1) { m.set(c.id, { x: cx, y: cy }); return; }
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      m.set(c.id, { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) });
    });
    return m;
  }, [cases]);

  const edges = useMemo(() => {
    const seen = new Set<string>();
    const list: [string, string][] = [];
    for (const c of cases) {
      for (const r of c.relatedIds) {
        const key = [c.id, r].sort().join("|");
        if (!seen.has(key) && pos.has(c.id) && pos.has(r)) { seen.add(key); list.push([c.id, r]); }
      }
    }
    return list;
  }, [cases, pos]);

  const neighbors = useMemo(() => {
    if (!focusId) return new Set<string>();
    const s = new Set<string>();
    edges.forEach(([a, b]) => { if (a === focusId) s.add(b); if (b === focusId) s.add(a); });
    return s;
  }, [edges, focusId]);

  return (
    <div className="rounded-2xl bg-[#13131f] border border-white/8 p-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 360 }}>
        {edges.map(([a, b], i) => {
          const pa = pos.get(a)!, pb = pos.get(b)!;
          const active = focusId === a || focusId === b;
          return (
            <line key={i} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y}
              stroke={active ? "rgba(217,70,239,0.6)" : "rgba(255,255,255,0.12)"} strokeWidth={active ? 2 : 1} />
          );
        })}
        {cases.map((c) => {
          const p = pos.get(c.id)!;
          const isFocus = focusId === c.id;
          const isNeighbor = neighbors.has(c.id);
          const r = 10 + Math.min(10, c.totalVotes * 1.5);
          const dim = focusId && !isFocus && !isNeighbor;
          return (
            <g key={c.id} onClick={() => onFocus(c.id)} style={{ cursor: "pointer", opacity: dim ? 0.35 : 1 }}>
              <circle cx={p.x} cy={p.y} r={r}
                fill={c.revealed ? "rgba(217,70,239,0.25)" : "rgba(99,102,241,0.25)"}
                stroke={isFocus ? "#d946ef" : c.revealed ? "rgba(217,70,239,0.7)" : "rgba(129,140,248,0.6)"}
                strokeWidth={isFocus ? 3 : 1.5} />
              <text x={p.x} y={p.y + r + 11} textAnchor="middle" fontSize="9" fill="rgba(255,255,255,0.6)">
                {c.title.length > 14 ? c.title.slice(0, 13) + "…" : c.title}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="text-center text-[11px] text-white/30 pb-1">
        Touche un nœud pour explorer le cas et ses voisins · 🟣 voté · 🔵 à diagnostiquer
      </p>
    </div>
  );
}

// ─── Modale de création ─────────────────────────────────────────────────────────

function CreateModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [correct, setCorrect] = useState(0);
  const [explanation, setExplanation] = useState("");
  const [category, setCategory] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: async () => {
      const opts = options.map((o) => o.trim()).filter(Boolean);
      if (!title.trim() || !prompt.trim()) throw new Error("Titre et question requis");
      if (opts.length < 2) throw new Error("Au moins 2 propositions");
      if (correct >= opts.length) throw new Error("Sélectionne la bonne réponse");
      const res = await fetch(`${API_BASE}/api/cases`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author: viewer(), title, prompt, options: opts, correctIndex: correct,
          explanation: explanation || null, category: category || null,
        }),
      });
      if (!res.ok) throw new Error("Création impossible");
      const created = await res.json();
      if (file && created.id) {
        const fd = new FormData(); fd.append("file", file);
        await fetch(`${API_BASE}/api/cases/${created.id}/image`, { method: "POST", body: fd });
      }
      return created;
    },
    onSuccess: (created) => {
      notifyBiolEarned(created.biolEarned, "Cas clinique partagé");
      qc.invalidateQueries({ queryKey: ["cases"] });
      onClose();
    },
    onError: (e: unknown) => setErr(e instanceof Error ? e.message : "Erreur"),
  });

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <motion.div
        initial={{ y: 30 }} animate={{ y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-[#15151f] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-white">Nouveau cas clinique</h3>
          <button onClick={onClose} className="text-white/40 hover:text-white"><X width={18} height={18} /></button>
        </div>

        {err && <div className="mb-3 text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">{err}</div>}

        <div className="space-y-3">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre du cas"
            className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-fuchsia-500" />
          <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="La question / présentation clinique…" rows={2}
            className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-fuchsia-500 resize-none" />

          <div className="space-y-2">
            <p className="text-xs text-white/50">Propositions (coche la bonne)</p>
            {options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <button onClick={() => setCorrect(i)}
                  className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${correct === i ? "bg-emerald-500 border-emerald-500" : "border-white/20"}`}>
                  {correct === i && <Check width={13} height={13} className="text-white" />}
                </button>
                <input value={o} onChange={(e) => setOptions((arr) => arr.map((x, j) => (j === i ? e.target.value : x)))}
                  placeholder={`Proposition ${i + 1}`}
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-fuchsia-500" />
                {options.length > 2 && (
                  <button onClick={() => { setOptions((a) => a.filter((_, j) => j !== i)); if (correct >= i) setCorrect(Math.max(0, correct - 1)); }} className="text-white/30 hover:text-red-400"><X width={15} height={15} /></button>
                )}
              </div>
            ))}
            {options.length < 4 && (
              <button onClick={() => setOptions((a) => [...a, ""])} className="text-xs text-fuchsia-300 hover:underline flex items-center gap-1"><Plus width={12} height={12} /> Ajouter une proposition</button>
            )}
          </div>

          <textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} placeholder="Révélation : ce que tu as réellement fait (facultatif)" rows={2}
            className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-fuchsia-500 resize-none" />

          <div className="flex gap-2">
            <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Spécialité (ex : diabétique)"
              className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-fuchsia-500" />
            <label className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white/60 cursor-pointer hover:bg-white/10">
              <ImagePlus width={15} height={15} /> {file ? "1 image" : "Image"}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>

          <button onClick={() => { setErr(null); create.mutate(); }} disabled={create.isPending}
            className="w-full py-3 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 disabled:opacity-50 font-semibold text-white flex items-center justify-center gap-2">
            {create.isPending ? <Loader2 className="animate-spin" width={16} height={16} /> : <Brain width={16} height={16} />}
            Publier le cas (+5 BIOL)
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Onglet principal ───────────────────────────────────────────────────────────

export default function CasesTab() {
  const { data: cases, isLoading } = useQuery({ queryKey: ["cases"], queryFn: fetchCases, staleTime: 20_000 });
  const [mode, setMode] = useState<"feed" | "lattice">("feed");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [streak, setStreak] = useState(readStreak());

  const list = cases || [];
  const focused = list.find((c) => c.id === focusId) || null;

  return (
    <div className="space-y-4">
      {/* Barre d'action */}
      <div className="flex items-center gap-2">
        <div className="flex bg-white/5 rounded-xl p-0.5">
          {([["feed", "Cas du jour", Brain], ["lattice", "Lattice", Network]] as const).map(([id, label, Icon]) => (
            <button key={id} onClick={() => { setMode(id); setFocusId(null); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${mode === id ? "bg-fuchsia-600 text-white" : "text-white/45 hover:text-white/70"}`}>
              <Icon width={13} height={13} /> {label}
            </button>
          ))}
        </div>
        {streak > 0 && (
          <span className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-500/15 text-orange-300 text-xs font-medium">
            <Flame width={13} height={13} /> {streak} j
          </span>
        )}
        <button onClick={() => setCreating(true)}
          className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-xs font-semibold text-white">
          <Plus width={14} height={14} /> Cas
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-52 bg-white/5 rounded-2xl animate-pulse" />)}</div>
      ) : list.length === 0 ? (
        <div className="text-center py-16 text-white/30">
          <Trophy width={38} height={38} className="mx-auto mb-3 opacity-50" />
          <p className="font-medium">Aucun cas pour l'instant</p>
          <button onClick={() => setCreating(true)} className="mt-3 text-fuchsia-400 text-sm hover:underline">Propose le premier diagnostic</button>
        </div>
      ) : mode === "feed" ? (
        <div className="space-y-4">
          {list.map((c) => <CaseCard key={c.id} c={c} onStreak={setStreak} />)}
        </div>
      ) : (
        <div className="space-y-4">
          <Lattice cases={list} onFocus={setFocusId} focusId={focusId} />
          {focused && <CaseCard c={focused} onStreak={setStreak} />}
        </div>
      )}

      <AnimatePresence>
        {creating && <CreateModal onClose={() => setCreating(false)} />}
      </AnimatePresence>
    </div>
  );
}
