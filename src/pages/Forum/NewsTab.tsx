import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { API_BASE } from "@/lib/api";

const API = API_BASE;

interface Article {
  id: string;
  title: string;
  summary: string;
  url: string;
  image: string | null;
  source: string;
  emoji: string;
  published: string;
}

function timeAgo(iso: string) {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return "< 1h";
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}j`;
}

function ArticleCard({ article, index }: { article: Article; index: number }) {
  return (
    <motion.a
      href={article.url}
      target="_blank"
      rel="noopener noreferrer"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 28, delay: index * 0.04 }}
      whileHover={{ scale: 1.01, y: -2 }}
      whileTap={{ scale: 0.99 }}
      style={{
        display: "flex",
        gap: 14,
        padding: "14px 16px",
        borderRadius: 18,
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.07)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        boxShadow: "0 4px 20px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.05)",
        textDecoration: "none",
        cursor: "pointer",
        transition: "box-shadow 0.2s",
      }}
    >
      {/* Image ou emoji */}
      <div style={{ flexShrink: 0 }}>
        {article.image ? (
          <img
            src={article.image}
            alt=""
            style={{ width: 72, height: 72, borderRadius: 12, objectFit: "cover", display: "block" }}
            onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
          />
        ) : (
          <div style={{
            width: 72, height: 72, borderRadius: 12,
            background: "rgba(99,102,241,0.12)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 28, border: "1px solid rgba(99,102,241,0.2)",
          }}>
            {article.emoji}
          </div>
        )}
      </div>

      {/* Texte */}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div>
          <p style={{ fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,0.9)", lineHeight: 1.4, marginBottom: 4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {article.title}
          </p>
          <p style={{ fontSize: 11.5, color: "rgba(255,255,255,0.4)", lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {article.summary}
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
          <span style={{
            fontSize: 10.5, fontWeight: 600, color: "rgba(99,102,241,0.9)",
            background: "rgba(99,102,241,0.12)", padding: "2px 8px",
            borderRadius: 20, border: "1px solid rgba(99,102,241,0.2)",
          }}>
            {article.emoji} {article.source}
          </span>
          {article.published && (
            <span style={{ fontSize: 10.5, color: "rgba(255,255,255,0.25)" }}>{timeAgo(article.published)}</span>
          )}
          <span style={{ marginLeft: "auto", fontSize: 11, color: "rgba(99,102,241,0.6)" }}>Lire →</span>
        </div>
      </div>
    </motion.a>
  );
}

export default function NewsTab() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState("Tous");

  const sources = ["Tous", ...Array.from(new Set(articles.map(a => a.source)))];

  const fetchNews = async (force = false) => {
    if (force) setRefreshing(true);
    try {
      if (force) await fetch(`${API}/external/news/refresh`, { method: "POST" });
      const res = await fetch(`${API}/external/news`);
      setArticles(await res.json());
    } catch { /* offline */ }
    finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchNews(); }, []);

  const filtered = filter === "Tous" ? articles : articles.filter(a => a.source === filter);

  return (
    <div className="space-y-4">
      {/* Header actions */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <p style={{ fontSize: 12, color: "rgba(255,255,255,0.35)" }}>
          {filtered.length} article{filtered.length !== 1 ? "s" : ""}
        </p>
        <motion.button
          whileTap={{ scale: 0.9, rotate: 180 }}
          onClick={() => fetchNews(true)}
          disabled={refreshing}
          style={{
            display: "flex", alignItems: "center", gap: 6,
            padding: "6px 12px", borderRadius: 10,
            background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)",
            color: "rgba(255,255,255,0.5)", fontSize: 12, cursor: "pointer",
          }}
        >
          <motion.span animate={refreshing ? { rotate: 360 } : { rotate: 0 }}
            transition={refreshing ? { duration: 0.8, repeat: Infinity, ease: "linear" } : {}}>
            ↻
          </motion.span>
          {refreshing ? "Actualisation..." : "Actualiser"}
        </motion.button>
      </div>

      {/* Filtres sources */}
      {!loading && articles.length > 0 && (
        <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
          {sources.map(s => (
            <motion.button
              key={s}
              whileTap={{ scale: 0.95 }}
              onClick={() => setFilter(s)}
              style={{
                padding: "5px 12px", borderRadius: 20, fontSize: 11.5, fontWeight: 600,
                whiteSpace: "nowrap", cursor: "pointer", flexShrink: 0,
                background: filter === s ? "rgba(99,102,241,0.2)" : "rgba(255,255,255,0.05)",
                color: filter === s ? "#a5b4fc" : "rgba(255,255,255,0.4)",
                border: filter === s ? "1px solid rgba(99,102,241,0.4)" : "1px solid transparent",
                transition: "all 0.15s",
              }}
            >
              {s}
            </motion.button>
          ))}
        </div>
      )}

      {/* Articles */}
      {loading ? (
        Array.from({ length: 5 }).map((_, i) => (
          <div key={i} style={{ height: 100, borderRadius: 18, background: "rgba(255,255,255,0.04)" }} className="animate-pulse" />
        ))
      ) : filtered.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="text-center py-16" style={{ color: "rgba(255,255,255,0.25)" }}>
          <p style={{ fontSize: 40, marginBottom: 12 }}>📰</p>
          <p style={{ fontSize: 15, fontWeight: 500 }}>Aucun article disponible</p>
          <p style={{ fontSize: 13, marginTop: 6 }}>Clique sur Actualiser pour charger les dernières infos</p>
        </motion.div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {filtered.map((a, i) => <ArticleCard key={a.id || i} article={a} index={i} />)}
        </div>
      )}
    </div>
  );
}
