import { useState, useRef, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Heart, MessageCircle, Search, Plus, Flame, Clock, Pin, X } from "lucide-react";
import { useForum, type ForumPost } from "@/hooks/useForum";
import ExternalReels from "./ExternalReels";
import NewsTab from "./NewsTab";
import CasesTab from "./CasesTab";
import AppHeader from "@/components/AppHeader";
import { API_BASE } from "@/lib/api";

const API = API_BASE;

export const CATEGORIES = [
  { id: "feed",        label: "Feed",         color: "#6366f1", emoji: "🏠" },
  { id: "cas",         label: "Cas",          color: "#d946ef", emoji: "🧠" },
  { id: "reels",       label: "Reels",        color: "#ec4899", emoji: "🎬" },
  { id: "videos-ext",  label: "Vidéos",       color: "#ff0000", emoji: "▶️" },
  { id: "actus",       label: "Actus",        color: "#3b82f6", emoji: "📰" },
  { id: "aide-faq",    label: "Aide",         color: "#10b981", emoji: "💡" },
  { id: "astuces",     label: "Astuces",      color: "#f59e0b", emoji: "🩺" },
  { id: "discussion",  label: "Discussion",   color: "#a78bfa", emoji: "💬" },
];

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "à l'instant";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}j`;
}

function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const initials = name.slice(0, 2).toUpperCase();
  const hue = name.split("").reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <div style={{ width: size, height: size, background: `hsl(${hue},55%,38%)`, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.35, fontWeight: 700, flexShrink: 0, color: "white" }}>
      {initials}
    </div>
  );
}

// ── Post Card ─────────────────────────────────────────────────────────────────

function PostCard({ post, onTag }: { post: ForumPost; onTag: (tag: string) => void }) {
  const navigate = useNavigate();
  const cat = CATEGORIES.find(c => c.id === post.category) ?? CATEGORIES[0];
  const [liked, setLiked] = useState(false);
  const [likes, setLikes] = useState(post.likes_count);

  const open = () => navigate(`/forum/${post.id}`);

  const toggleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !liked;
    setLiked(next);
    setLikes(l => l + (next ? 1 : -1));
    try {
      await fetch(`${API}/forum/posts/${post.id}/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ author: localStorage.getItem("forum_author") ?? "Anonyme" }),
      });
    } catch {
      // rollback en cas d'échec réseau
      setLiked(!next);
      setLikes(l => l + (next ? -1 : 1));
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[#1a1a2e] border border-white/8 rounded-2xl overflow-hidden hover:border-white/15 transition-colors"
    >
      <div className="flex items-center gap-3 px-4 pt-4 pb-2">
        <Avatar name={post.author} />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm text-white truncate">{post.author}</p>
          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: cat.color }}>{cat.emoji} {cat.label}</span>
            <span className="text-xs text-white/30">· {timeAgo(post.created_at)}</span>
          </div>
        </div>
        {post.pinned && (
          <span className="flex items-center gap-1 text-[10px] text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full">
            <Pin width={10} height={10} /> Épinglé
          </span>
        )}
      </div>

      <div className="px-4 pb-3 cursor-pointer" onClick={open}>
        {post.title && <p className="font-semibold text-white mb-1">{post.title}</p>}
        <p className="text-white/65 text-sm leading-relaxed line-clamp-3">{post.content}</p>
      </div>

      {post.image_url && !post.video_url && (
        <img src={`${API}${post.image_url}`} alt="" className="w-full max-h-80 object-cover cursor-pointer" onClick={open} />
      )}
      {post.video_url && (
        <video src={`${API}${post.video_url}`} className="w-full max-h-64 object-cover cursor-pointer" muted playsInline onClick={open} />
      )}

      {post.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-4 pt-2.5">
          {post.tags.map(t => (
            <button
              key={t}
              onClick={(e) => { e.stopPropagation(); onTag(t); }}
              className="text-xs text-indigo-300/70 bg-indigo-500/10 hover:bg-indigo-500/20 px-2 py-0.5 rounded-full transition-colors"
            >
              #{t}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center gap-1 px-3 py-2.5 border-t border-white/5 mt-2">
        <button
          onClick={toggleLike}
          className={`flex items-center gap-1.5 flex-1 justify-center py-1.5 rounded-xl hover:bg-white/5 transition-colors text-sm ${liked ? "text-red-400" : "text-white/45 hover:text-red-400"}`}
        >
          <Heart width={16} height={16} fill={liked ? "currentColor" : "none"} />
          <span className="tabular-nums">{likes || ""}</span>
        </button>
        <button
          onClick={open}
          className="flex items-center gap-1.5 flex-1 justify-center py-1.5 rounded-xl hover:bg-white/5 text-white/45 hover:text-indigo-400 transition-colors text-sm"
        >
          <MessageCircle width={16} height={16} />
          <span className="tabular-nums">{post.replies_count || ""}</span>
        </button>
        <button
          onClick={open}
          className="flex items-center gap-1.5 flex-1 justify-center py-1.5 rounded-xl hover:bg-white/5 text-white/45 hover:text-white/80 transition-colors text-sm"
        >
          Ouvrir
        </button>
      </div>
    </motion.div>
  );
}

// ── Reel Player ───────────────────────────────────────────────────────────────

function ReelCard({ post }: { post: ForumPost }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likes, setLikes] = useState(post.likes_count);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          videoRef.current?.play().then(() => setPlaying(true)).catch(() => {});
        } else {
          videoRef.current?.pause();
          setPlaying(false);
        }
      },
      { threshold: 0.7 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) { videoRef.current.play(); setPlaying(true); }
    else { videoRef.current.pause(); setPlaying(false); }
  };

  const toggleLike = async () => {
    setLiked(l => !l);
    setLikes(l => liked ? l - 1 : l + 1);
    await fetch(`${API}/forum/posts/${post.id}/like`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ author: localStorage.getItem("forum_author") ?? "Anonyme" }),
    });
  };

  return (
    <div ref={containerRef} className="relative w-full bg-black rounded-2xl overflow-hidden" style={{ height: "75vh", maxHeight: 600, flexShrink: 0 }}>
      {post.video_url ? (
        <video ref={videoRef} src={`${API}${post.video_url}`} className="w-full h-full object-cover" loop muted playsInline onClick={togglePlay} />
      ) : post.image_url ? (
        <img src={`${API}${post.image_url}`} alt="" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-900 to-purple-900">
          <p className="text-white/60 text-lg p-8 text-center">{post.content}</p>
        </div>
      )}

      {post.video_url && !playing && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-16 h-16 rounded-full bg-black/40 backdrop-blur flex items-center justify-center">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="white"><path d="M8 5v14l11-7z"/></svg>
          </div>
        </div>
      )}

      <div className="absolute bottom-0 left-0 right-0 p-4" style={{ background: "linear-gradient(transparent, rgba(0,0,0,0.75))" }}>
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <Avatar name={post.author} size={28} />
              <span className="font-semibold text-sm text-white">{post.author}</span>
              <span className="text-xs text-white/50">{timeAgo(post.created_at)}</span>
            </div>
            {post.title && <p className="font-bold text-white text-sm">{post.title}</p>}
            <p className="text-white/75 text-xs line-clamp-2 mt-0.5">{post.content}</p>
            {post.tags.length > 0 && <p className="text-xs text-indigo-300 mt-1">{post.tags.map(t => `#${t}`).join(" ")}</p>}
          </div>
          <div className="flex flex-col items-center gap-4 pb-1">
            <button onClick={toggleLike} className="flex flex-col items-center gap-1">
              <Heart width={26} height={26} className={liked ? "text-red-500" : "text-white"} fill={liked ? "currentColor" : "none"} />
              <span className="text-xs text-white font-medium">{likes}</span>
            </button>
            <div className="flex flex-col items-center gap-1 text-white/80">
              <MessageCircle width={24} height={24} />
              <span className="text-xs font-medium">{post.replies_count}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Page principale ───────────────────────────────────────────────────────────

export default function ForumPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("feed");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"recent" | "popular">("recent");
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const cat = tab === "feed" || tab === "reels" || tab === "cas" ? undefined : tab;
  const { posts, loading } = useForum(cat);
  const [reels, setReels] = useState<ForumPost[]>([]);

  useEffect(() => {
    if (tab === "reels") {
      fetch(`${API}/forum/reels`).then(r => r.json()).then(setReels).catch(() => {});
    }
  }, [tab]);

  const isFeedLike = tab !== "reels" && tab !== "videos-ext" && tab !== "actus" && tab !== "cas";

  const filtered = useMemo(() => {
    let list = posts;
    if (search) list = list.filter(p => `${p.title} ${p.content}`.toLowerCase().includes(search.toLowerCase()));
    if (tagFilter) list = list.filter(p => p.tags.includes(tagFilter));
    if (sort === "popular") {
      list = [...list].sort((a, b) =>
        (Number(b.pinned) - Number(a.pinned)) ||
        ((b.likes_count + b.replies_count) - (a.likes_count + a.replies_count)),
      );
    }
    return list;
  }, [posts, search, tagFilter, sort]);

  return (
    <div className="min-h-screen bg-[#0d0d1a] text-white pb-28">
      <AppHeader />

      {/* En-tête forum (sous la nav flottante) */}
      <div className="sticky top-0 z-20 bg-[#0d0d1a]/96 backdrop-blur border-b border-white/5 px-4 pt-20 pb-0">
        <div className="max-w-xl mx-auto">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-xl font-bold tracking-tight">Communauté</h1>
            <button
              onClick={() => navigate("/forum/new")}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold transition-colors"
            >
              <Plus width={16} height={16} /> Post
            </button>
          </div>

          <div className="flex gap-0 overflow-x-auto scrollbar-none border-b border-white/8">
            {CATEGORIES.map(c => (
              <button
                key={c.id}
                onClick={() => { setTab(c.id); setTagFilter(null); }}
                className="flex items-center gap-1.5 px-4 py-3 text-xs font-semibold whitespace-nowrap transition-colors relative flex-shrink-0"
                style={{ color: tab === c.id ? c.color : "rgba(255,255,255,0.35)" }}
              >
                <span>{c.emoji}</span>
                {c.label}
                {tab === c.id && <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style={{ background: c.color }} />}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 pt-4">
        {isFeedLike && (
          <>
            <div className="relative mb-3">
              <Search width={15} height={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Rechercher…"
                className="w-full bg-white/5 border border-white/8 rounded-xl pl-9 pr-4 py-2.5 text-sm placeholder:text-white/25 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Tri + filtre tag actif */}
            <div className="flex items-center gap-2 mb-4">
              <div className="flex bg-white/5 rounded-lg p-0.5">
                {([["recent", "Récent", Clock], ["popular", "Populaire", Flame]] as const).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    onClick={() => setSort(id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      sort === id ? "bg-indigo-600 text-white" : "text-white/45 hover:text-white/70"
                    }`}
                  >
                    <Icon width={13} height={13} /> {label}
                  </button>
                ))}
              </div>
              {tagFilter && (
                <button
                  onClick={() => setTagFilter(null)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs bg-indigo-500/15 text-indigo-300"
                >
                  #{tagFilter} <X width={12} height={12} />
                </button>
              )}
            </div>
          </>
        )}

        {tab === "cas" && <CasesTab />}
        {tab === "videos-ext" && <ExternalReels />}
        {tab === "actus" && <NewsTab />}

        {tab === "reels" && (
          <div className="space-y-4">
            {reels.length === 0 ? (
              <div className="text-center py-20 text-white/30">
                <p className="text-4xl mb-3">🎬</p>
                <p className="font-medium">Aucun reel encore</p>
                <p className="text-sm mt-1">Publie une vidéo depuis « Nouveau post »</p>
              </div>
            ) : (
              reels.map(r => <ReelCard key={r.id} post={r} />)
            )}
          </div>
        )}

        {isFeedLike && (
          <div className="space-y-4">
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-40 bg-white/5 rounded-2xl animate-pulse" />)
            ) : filtered.length === 0 ? (
              <div className="text-center py-20 text-white/30">
                <p className="text-4xl mb-3">💬</p>
                <p className="font-medium">{tagFilter ? `Aucun post avec #${tagFilter}` : "Aucun post ici"}</p>
                <button onClick={() => navigate("/forum/new")} className="mt-3 text-indigo-400 text-sm hover:underline">
                  Sois le premier à publier
                </button>
              </div>
            ) : (
              filtered.map(post => <PostCard key={post.id} post={post} onTag={setTagFilter} />)
            )}
          </div>
        )}
      </div>
    </div>
  );
}
