import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, Coins, Gift, TrendingUp, Wallet, History as HistoryIcon,
  Sparkles, Copy, Check, X, ChevronRight, ArrowUpRight, ArrowDownLeft,
} from "lucide-react";
import { useToken } from "@/hooks/useToken";
import AppHeader from "@/components/AppHeader";

const PARTNERS = [
  { id: "p1", name: "Pédicurie Beauté Paris", discount: "20% sur la prochaine séance", cost: 50 },
  { id: "p2", name: "Podologie Sport Lyon",   discount: "15€ offerts",                cost: 40 },
  { id: "p3", name: "Centre Podologique Est", discount: "Bilan de marche offert",     cost: 80 },
];

const EARN_EMOJI: Record<string, string> = {
  soin_complete: "🦶",
  ordonnance_scannee: "📄",
  bilan_consulte: "📊",
  forum_post: "📝",
  forum_reply: "💬",
};

const TABS = [
  { id: "wallet", label: "Historique", icon: HistoryIcon },
  { id: "earn", label: "Gagner", icon: Sparkles },
  { id: "partners", label: "Partenaires", icon: Gift },
  { id: "withdraw", label: "Retirer", icon: Wallet },
] as const;
type TabId = (typeof TABS)[number]["id"];

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard?.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="inline-flex items-center gap-1 text-xs text-white/50 hover:text-white/90 transition-colors"
    >
      {copied ? <Check width={12} height={12} /> : <Copy width={12} height={12} />}
      {copied ? "Copié" : "Copier"}
    </button>
  );
}

export default function TokenPage() {
  const navigate = useNavigate();
  const { balance, history, rules, loading, redeem, withdraw } = useToken();
  const [tab, setTab] = useState<TabId>("wallet");
  const [coupon, setCoupon] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [extAddress, setExtAddress] = useState("");
  const [extAmount, setExtAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const earnedThisMonth = useMemo(() => {
    const now = new Date();
    return history
      .filter((e) => {
        const d = new Date(e.created_at);
        return e.delta > 0 && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      })
      .reduce((s, e) => s + e.delta, 0);
  }, [history]);

  const nextRewardCost = Math.min(...PARTNERS.map((p) => p.cost));
  const progress = Math.min(1, nextRewardCost ? balance / nextRewardCost : 0);
  const toNextReward = Math.max(0, nextRewardCost - balance);

  async function handleRedeem(partner: typeof PARTNERS[0]) {
    if (balance < partner.cost) {
      setError(`Solde insuffisant (${balance} BIOL, besoin de ${partner.cost} BIOL)`);
      return;
    }
    setProcessing(true);
    setError(null);
    try {
      const res = await redeem(partner.cost, partner.name, partner.discount);
      setCoupon(res.coupon_code);
      setTab("wallet");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Erreur");
    } finally {
      setProcessing(false);
    }
  }

  async function handleWithdraw() {
    const amount = parseInt(extAmount, 10);
    if (!amount || amount <= 0) { setError("Montant invalide"); return; }
    if (!extAddress.startsWith("0x") || extAddress.length !== 42) {
      setError("Adresse Ethereum invalide (doit commencer par 0x, 42 caractères)");
      return;
    }
    setProcessing(true);
    setError(null);
    try {
      const res = await withdraw(amount, extAddress);
      setTxHash(res.tx_hash);
      setExtAddress("");
      setExtAmount("");
      setTab("wallet");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Erreur");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white">
      <AppHeader />

      {/* Halo décoratif */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-violet-600/15 to-transparent" />

      <div className="relative max-w-xl mx-auto px-5 pt-20 pb-28 space-y-6">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-white/40 hover:text-white/80 transition-colors text-sm"
        >
          <ArrowLeft width={18} height={18} /> Retour
        </button>

        {/* ── Hero solde ── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl border border-violet-500/25 bg-gradient-to-br from-violet-600/30 via-indigo-600/15 to-transparent p-6"
        >
          <div className="absolute -right-8 -top-8 opacity-20">
            <Coins width={120} height={120} className="text-violet-300" />
          </div>
          <div className="relative">
            <p className="text-white/50 text-xs uppercase tracking-wider mb-2">Solde BIOL</p>
            {loading ? (
              <div className="h-12 w-40 bg-white/10 rounded-xl animate-pulse" />
            ) : (
              <div className="flex items-end gap-2">
                <span className="text-5xl font-bold tracking-tight tabular-nums">{balance}</span>
                <span className="text-2xl font-semibold text-violet-300 mb-1">BIOL</span>
              </div>
            )}

            {/* Progression vers la prochaine récompense */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs text-white/50 mb-1.5">
                <span>{toNextReward > 0 ? `Plus que ${toNextReward} BIOL pour un bon` : "Une récompense est débloquée 🎉"}</span>
                <span>{balance}/{nextRewardCost}</span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progress * 100}%` }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                  className="h-full rounded-full bg-gradient-to-r from-violet-400 to-emerald-400"
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* ── Mini-stats ── */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/5 border border-white/8 p-4">
            <div className="flex items-center gap-2 text-emerald-400 mb-1">
              <TrendingUp width={15} height={15} />
              <span className="text-xs text-white/50">Gagnés ce mois</span>
            </div>
            <p className="text-xl font-bold tabular-nums">+{earnedThisMonth}</p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/8 p-4">
            <div className="flex items-center gap-2 text-violet-300 mb-1">
              <HistoryIcon width={15} height={15} />
              <span className="text-xs text-white/50">Transactions</span>
            </div>
            <p className="text-xl font-bold tabular-nums">{history.length}</p>
          </div>
        </div>

        {/* Coupon / tx */}
        <AnimatePresence>
          {coupon && (
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }}
              className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center"
            >
              <p className="text-xs text-emerald-400/70 mb-1">Code bon de réduction</p>
              <p className="text-2xl font-mono font-bold text-emerald-300 tracking-widest">{coupon}</p>
              <div className="flex items-center justify-center gap-4 mt-3">
                <CopyButton value={coupon} />
                <button onClick={() => setCoupon(null)} className="text-xs text-white/30 hover:text-white/60">Fermer</button>
              </div>
            </motion.div>
          )}
          {txHash && (
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }}
              className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 text-center"
            >
              <p className="text-xs text-blue-400/70 mb-1">Retrait envoyé sur Polygon</p>
              <p className="font-mono text-xs text-blue-300 break-all">{txHash}</p>
              <div className="flex items-center justify-center gap-4 mt-3">
                <CopyButton value={txHash} />
                <button onClick={() => setTxHash(null)} className="text-xs text-white/30 hover:text-white/60">Fermer</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Tabs (segmented animé) ── */}
        <div className="flex gap-1 bg-white/5 rounded-2xl p-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => { setTab(t.id); setError(null); }}
                className="relative flex-1 flex items-center justify-center gap-1.5 text-xs sm:text-sm py-2.5 rounded-xl font-medium transition-colors"
              >
                {active && (
                  <motion.div
                    layoutId="tokenTab"
                    className="absolute inset-0 rounded-xl bg-violet-600 shadow-lg shadow-violet-900/40"
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  />
                )}
                <span className={`relative flex items-center gap-1.5 ${active ? "text-white" : "text-white/40 hover:text-white/70"}`}>
                  <Icon width={14} height={14} /> {t.label}
                </span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-400">{error}</div>
        )}

        {/* ── Contenu ── */}
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {tab === "wallet" && (
              <div className="space-y-2">
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-14 bg-white/5 rounded-xl animate-pulse" />)
                ) : history.length === 0 ? (
                  <div className="text-center py-12 text-white/30">
                    <p className="text-4xl mb-2">🪙</p>
                    <p>Aucune transaction encore</p>
                    <p className="text-xs mt-1">Réalisez des soins ou animez le forum pour gagner des BIOL</p>
                  </div>
                ) : (
                  history.map((e) => (
                    <div key={e.id} className="flex items-center justify-between bg-white/5 hover:bg-white/[0.08] rounded-2xl px-4 py-3 transition-colors">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${
                          e.delta > 0 ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-400"
                        }`}>
                          {e.delta > 0 ? <ArrowDownLeft width={16} height={16} /> : <ArrowUpRight width={16} height={16} />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm text-white/90 truncate">{e.description}</p>
                          <p className="text-xs text-white/30">{new Date(e.created_at).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
                        </div>
                      </div>
                      <p className={`font-bold text-sm tabular-nums shrink-0 ${e.delta > 0 ? "text-emerald-400" : "text-red-400"}`}>
                        {e.delta > 0 ? "+" : ""}{e.delta}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "earn" && (
              <div className="space-y-3">
                <p className="text-xs text-white/40 px-1">
                  Chaque action dans BioLens vous rapporte des jetons BIOL, crédités automatiquement.
                </p>
                {rules.length === 0 ? (
                  <div className="text-center py-10 text-white/30 text-sm">Chargement des règles…</div>
                ) : (
                  rules.map((r) => (
                    <div key={r.action} className="flex items-center justify-between bg-white/5 hover:bg-white/[0.08] rounded-2xl px-4 py-3.5 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="text-xl w-9 h-9 rounded-full bg-white/5 flex items-center justify-center">{EARN_EMOJI[r.action] ?? "✨"}</span>
                        <p className="text-sm text-white/90">{r.label}</p>
                      </div>
                      <span className="font-bold text-sm text-emerald-400 tabular-nums shrink-0">+{r.amount}</span>
                    </div>
                  ))
                )}
                <p className="text-[11px] text-white/30 px-1 pt-1">Les gains forum sont plafonnés par jour pour rester fair-play.</p>
              </div>
            )}

            {tab === "partners" && (
              <div className="space-y-3">
                <p className="text-xs text-white/40 px-1">Échangez vos BIOL contre des bons chez nos partenaires podologues et pédicures.</p>
                {PARTNERS.map((p) => {
                  const affordable = balance >= p.cost;
                  return (
                    <div key={p.id} className="bg-white/5 rounded-2xl p-4 border border-white/8">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-medium text-white/90">{p.name}</p>
                          <p className="text-sm text-violet-300 mt-0.5">{p.discount}</p>
                        </div>
                        <span className={`shrink-0 text-xs px-2 py-1 rounded-full ${affordable ? "bg-emerald-500/15 text-emerald-300" : "bg-white/5 text-white/40"}`}>
                          {p.cost} BIOL
                        </span>
                      </div>
                      <button
                        onClick={() => handleRedeem(p)}
                        disabled={processing || !affordable}
                        className="mt-3 w-full flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        {processing ? "..." : affordable ? <>Obtenir le bon <ChevronRight width={14} height={14} /></> : `Encore ${p.cost - balance} BIOL`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === "withdraw" && (
              <div className="space-y-4">
                <p className="text-xs text-white/40 px-1">Transférez vos BIOL vers votre wallet externe (MetaMask, Coinbase Wallet…) sur le réseau Polygon.</p>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-white/50 block mb-1">Adresse Ethereum (0x…)</label>
                    <input
                      value={extAddress}
                      onChange={(e) => setExtAddress(e.target.value)}
                      placeholder="0xABCDEF…"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm font-mono text-white placeholder:text-white/20 focus:outline-none focus:border-violet-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/50 block mb-1">Montant BIOL (solde : {balance})</label>
                    <input
                      value={extAmount}
                      onChange={(e) => setExtAmount(e.target.value)}
                      type="number"
                      min={1}
                      max={balance}
                      placeholder="ex : 100"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-violet-500"
                    />
                  </div>
                  <button
                    onClick={handleWithdraw}
                    disabled={processing || !extAddress || !extAmount}
                    className="w-full py-3 rounded-xl font-medium bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    {processing ? "Envoi en cours…" : "Retirer vers mon wallet"}
                  </button>
                </div>
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 px-4 py-3 text-xs text-amber-300/80">
                  Les retraits nécessitent que le contrat BioLToken soit déployé sur Polygon et configuré dans le backend.
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
